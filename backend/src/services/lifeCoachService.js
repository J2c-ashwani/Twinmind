import { supabaseAdmin } from '../config/supabase.js';
import aiService from './aiService.js';
import logger from '../config/logger.js';
import { withTimeout, extractAiText } from '../utils/aiHelpers.js';
import { buildFallbackDayContent } from '../db/life_coach_days_seed.js';
import { addExperiencePoints, updateStreak } from './gamificationService.js';
import {
    CRISIS_RESPONSE,
    crisisCheck,
    logCrisisEvent,
    applyOutputSafetyGuard,
} from './conversationSafety.js';

/**
 * Life Coach Service - Manages structured coaching programs and sessions
 */

/**
 * Get all available life coach programs
 */
export async function getPrograms() {
    try {
        const { data, error } = await supabaseAdmin
            .from('life_coach_programs')
            .select('*')
            .order('created_at', { ascending: true });

        if (error) throw error;
        return data;
    } catch (error) {
        logger.error('Error fetching programs:', error);
        throw error;
    }
}

/**
 * Start a program for a user
 */
export async function startProgram(userId, programId) {
    try {
        // Check if already started
        const { data: existing } = await supabaseAdmin
            .from('user_program_progress')
            .select('*')
            .eq('user_id', userId)
            .eq('program_id', programId)
            .maybeSingle();

        if (existing) {
            return existing;
        }

        // Start new
        const { data, error } = await supabaseAdmin
            .from('user_program_progress')
            .insert({
                user_id: userId,
                program_id: programId,
                current_day: 1,
                status: 'active'
            })
            .select()
            .single();

        if (error) throw error;
        return data;
    } catch (error) {
        logger.error('Error starting program:', error);
        throw error;
    }
}

/**
 * Get current session content for a user
 */
export async function getSession(userId, programId) {
    try {
        // Get progress & program metadata
        const [{ data: progress }, { data: program }] = await Promise.all([
            supabaseAdmin
                .from('user_program_progress')
                .select('*')
                .eq('user_id', userId)
                .eq('program_id', programId)
                .maybeSingle(),
            supabaseAdmin
                .from('life_coach_programs')
                .select('id, title, duration_days, category, is_premium')
                .eq('id', programId)
                .maybeSingle(),
        ]);

        if (!progress) {
            const err = new Error('Program not started');
            err.statusCode = 404;
            throw err;
        }

        // Fetch day content and session chat history concurrently once progress is known
        const [
            { data: dayContent },
            { data: sessionMessages }
        ] = await Promise.all([
            supabaseAdmin
                .from('program_days')
                .select('*')
                .eq('program_id', programId)
                .eq('day_number', progress.current_day)
                .maybeSingle(),
            supabaseAdmin
                .from('chat_history')
                .select('sender, message, created_at')
                .eq('user_id', userId)
                .eq('mode', 'coaching')
                .contains('metadata', { program_id: programId, day_number: progress.current_day })
                .order('created_at', { ascending: false })
                .limit(30)
        ]);

        const resolvedDayContent = dayContent || buildFallbackDayContent(program || { id: programId }, progress.current_day);

        const orderedMessages = (sessionMessages || []).slice().reverse();

        return {
            progress,
            program: program || null,
            content: resolvedDayContent,
            session_history: orderedMessages.map((m) => ({
                sender_type: m.sender,
                content: m.message,
                created_at: m.created_at,
            })),
        };
    } catch (error) {
        logger.error('Error getting session:', error);
        throw error;
    }
}

/**
 * Process a message in a coaching session using shared safety guardrails and server-owned history
 */
export async function processSessionMessage(userId, programId, userMessage) {
    try {
        const { progress, content, session_history } = await getSession(userId, programId);
        const sessionMeta = { program_id: programId, day_number: progress.current_day };

        if (crisisCheck(userMessage)) {
            await logCrisisEvent(userId, userMessage, 'life_coach');
            await supabaseAdmin.from('chat_history').insert([
                { user_id: userId, message: userMessage, sender: 'user', mode: 'coaching', metadata: sessionMeta },
                { user_id: userId, message: CRISIS_RESPONSE, sender: 'ai', mode: 'coaching', metadata: sessionMeta },
            ]);
            return CRISIS_RESPONSE;
        }

        const systemPrompt = `
You are a compassionate and wise AI Life Coach guiding the user through Day ${content.day_number} of their program.
Title: "${content.title}"
Goal: "${content.goal}"

Your role is to:
1. Help the user achieve today's goal.
2. Ask thoughtful, open-ended questions.
3. Listen deeply and validate their feelings.
4. Provide specific, actionable advice related to the topic.
5. Keep responses concise (2-3 sentences) and conversational.
Do not claim clinical licensure or diagnose medical conditions.

Current Exercise Instructions: "${content.exercise_instructions}"

If the user seems ready to move on, suggest completing the daily exercise.
`;

        let response = null;
        try {
            response = await withTimeout(
                aiService.generateChatResponse({
                    userMessage,
                    conversationHistory: session_history.slice(-12),
                    systemPrompt,
                    taskType: 'emotional_support',
                }),
                22000,
                'Life coach generation'
            );
        } catch (aiErr) {
            logger.warn(`Life coach AI timeout/failure for user ${userId}: ${aiErr.message}`);
        }

        let replyText =
            extractAiText(response) ||
            'Take a steady breath and share what feels most important about today’s step.';

        replyText = applyOutputSafetyGuard(String(replyText), userId);

        const now = new Date();
        const aiTime = new Date(now.getTime() + 100);
        const { error: persistErr } = await supabaseAdmin.from('chat_history').insert([
            {
                user_id: userId,
                message: userMessage,
                sender: 'user',
                mode: 'coaching',
                metadata: sessionMeta,
                created_at: now.toISOString(),
            },
            {
                user_id: userId,
                message: replyText,
                sender: 'ai',
                mode: 'coaching',
                metadata: sessionMeta,
                created_at: aiTime.toISOString(),
            },
        ]);

        if (persistErr) {
            throw new Error(`Failed to persist coaching turn: ${persistErr.message}`);
        }

        return replyText;
    } catch (error) {
        logger.error('Error processing session message:', error);
        throw error;
    }
}

/**
 * Complete the current day/session
 */
export async function completeSession(userId, programId, notes = '') {
    try {
        const { progress, program } = await getSession(userId, programId);

        if (progress.status === 'completed') {
            return { ...progress, alreadyCompleted: true, xpAwarded: 0 };
        }

        // Record completion idempotently for this day
        const { error: completionError } = await supabaseAdmin
            .from('user_daily_completions')
            .insert({
                progress_id: progress.id,
                day_number: progress.current_day,
                user_notes: notes
            });

        if (completionError && completionError.code !== '23505') {
            throw completionError;
        }

        const totalDays = program?.duration_days || progress.current_day;
        let updateData = {};

        if (progress.current_day >= totalDays) {
            updateData = { status: 'completed', completed_at: new Date().toISOString() };
        } else {
            updateData = { current_day: progress.current_day + 1 };
        }

        // Update progress
        const { data, error } = await supabaseAdmin
            .from('user_program_progress')
            .update(updateData)
            .eq('id', progress.id)
            .select()
            .single();

        if (error) throw error;

        let xpAwarded = 0;
        if (!completionError) {
            xpAwarded = 25;
            try {
                await addExperiencePoints(userId, xpAwarded);
                await updateStreak(userId, 'daily_checkin');
            } catch (gamErr) {
                logger.warn(`Life coach XP/streak update non-fatal error for user ${userId}: ${gamErr.message}`);
            }
        }

        return { ...data, xpAwarded };
    } catch (error) {
        logger.error('Error completing session:', error);
        throw error;
    }
}

export default {
    getPrograms,
    startProgram,
    getSession,
    processSessionMessage,
    completeSession
};

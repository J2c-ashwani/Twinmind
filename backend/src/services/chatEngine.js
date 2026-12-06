// chatEngine.js — BEST OPTIMIZED VERSION FOR FREE AI APIs

import aiService from './aiService.js';
import promptOptimizer from './promptOptimizer.js';
import { supabaseAdmin } from '../config/supabase.js';
import logger from '../config/logger.js';

import { getPersonality } from './personalityEngine.js';
import { buildModePrompt } from './modeManager.js';

import { retrieveMemories, storeChatMemory } from './memoryEngine.js';
import { extractLifeContext, getContextForPrompt } from './lifeContextService.js';

import { detectGenZUsage, mirrorUserStyle } from './genZLanguageService.js';

import smartContextManager from './smartContextManager.js';
import { detectAndCreateMemory } from './memoryJournalService.js';
import { recordDailyMetrics, getEvolutionSummaryForPrompt } from './relationshipEvolutionService.js';
import {
    CRISIS_RESPONSE,
    crisisCheck,
    logCrisisEvent,
    applyOutputSafetyGuard,
} from './conversationSafety.js';

/* ---------------------------------------
   INTERNAL HELPERS
--------------------------------------- */

function withTimeout(promise, ms = 10000) {
    return Promise.race([
        promise,
        new Promise((_, reject) => setTimeout(() => reject(new Error("TIMEOUT")), ms))
    ]);
}

function sanitize(text = "") {
    // Handle non-string inputs
    if (typeof text !== 'string') {
        if (text && typeof text === 'object' && text.message) {
            text = String(text.message);
        } else {
            text = String(text || "");
        }
    }
    // MD RULE 3: REMOVED deceptive AI identity stripping.
    // Previously stripped "As an AI", "I am an AI", "I cannot" — this was intentional concealment.
    // LLM safety disclosures are now preserved as-is.
    return text
        .replace(/^(Sure|Certainly|Of course)[.,\s]*/gi, "")
        .trim();
}

/* ---------------------------------------
   MD RULE 2: TRANSPARENT IDENTITY DISCLOSURE
   If user directly asks "are you real?", "are you human?", etc.
   respond honestly and immediately — no LLM involved.
--------------------------------------- */
const IDENTITY_PATTERNS = [
    /are you (real|human|a person|alive|sentient)/i,
    /are you an? (ai|bot|machine|robot|program|computer)/i,
    /do you (actually |really )?(care|feel|have feelings|have emotions)/i,
    /are you just an? (ai|bot|program)/i,
    /what are you/i,
    /who are you really/i
];

const IDENTITY_RESPONSES = [
    "I'm an AI — your digital twin built for reflection and support. I'm not human, but I'm designed to listen and help you think clearly.",
    "I'm an AI companion, not a person. But I'm here to support you in a thoughtful way.",
    "I'm an AI. I don't experience emotions the way you do, but I'm built to understand yours and help you navigate them."
];

function detectIdentityQuestion(message) {
    return IDENTITY_PATTERNS.some(p => p.test(message));
}

/* ---------------------------------------
   INTELLIGENT HOOKED GREETING ENGINE
   Sub-50ms execution, personalized with user name and time gap,
   inviting reflection without aggressive/ungrounded hostility.
---------------------------------------- */
const PURE_GREETING_PATTERNS = [
    /^(hi|hey|hello|hiya|sup|yo|greetings|howdy|hola|namaste)$/i,
    /^(good\s+(morning|afternoon|evening|day))$/i,
    /^(hey|hi|hello)\s+(there|twin|twingenie|genie|bro|buddy)$/i,
    /^(what'?s\s+up|whatsup|wassup|wazzup)$/i,
];

export function isPureGreeting(message = '') {
    if (!message || typeof message !== 'string') return false;
    const clean = message.trim().toLowerCase().replace(/[!.,?]+$/, '').trim();
    return PURE_GREETING_PATTERNS.some(pattern => pattern.test(clean));
}

export function generateHookedGreeting({ userName, hoursSinceLastMessage, mode = 'normal' }) {
    const rawFirst = userName && userName !== 'User' ? String(userName).trim().split(/\s+/)[0] : '';
    const firstName = rawFirst ? (rawFirst.charAt(0).toUpperCase() + rawFirst.slice(1).toLowerCase()) : '';
    const greetingPrefix = firstName ? `Hey ${firstName}` : 'Hey';

    const isFirstEver = hoursSinceLastMessage === null || hoursSinceLastMessage === undefined;
    const isReturning = hoursSinceLastMessage !== null && hoursSinceLastMessage >= 48;

    if (isFirstEver) {
        if (mode === 'therapist') {
            return `Hi${firstName ? ` ${firstName}` : ''}. I'm here and listening. How are you holding up today?`;
        }
        if (mode === 'dark') {
            return `${greetingPrefix}. No small talk. What's the main friction in your head right now?`;
        }
        if (mode === 'future') {
            return `${greetingPrefix}! Let's lock in. What's one big priority or goal you want to tackle today?`;
        }
        // Normal mode (default)
        const firstGreetings = [
            `${greetingPrefix}! Glad you're here. How's your energy today—ready to unpack something on your mind, or just taking a breather?`,
            `${greetingPrefix}! Your Twin is ready. What's on your mind today—want to vent about something, or unpack a decision you're mulling over?`
        ];
        return firstGreetings[Math.floor(Math.random() * firstGreetings.length)];
    }

    if (isReturning) {
        if (mode === 'therapist') {
            return `Welcome back${firstName ? `, ${firstName}` : ''}. It's good to hear from you again. How have you been feeling since we last spoke?`;
        }
        if (mode === 'dark') {
            return `${greetingPrefix}. Welcome back. What brought you back to your Twin today?`;
        }
        if (mode === 'future') {
            return `Welcome back${firstName ? `, ${firstName}` : ''}! Time to recalibrate. What's the next move you're planning?`;
        }
        // Normal mode (default)
        const returningGreetings = [
            `${greetingPrefix}, welcome back! It's been a minute. What's been taking up most of your headspace lately?`,
            `${greetingPrefix}! Good to see you back. What's the main thing going on with you right now?`
        ];
        return returningGreetings[Math.floor(Math.random() * returningGreetings.length)];
    }

    // Active user (recent session < 48 hours)
    if (mode === 'therapist') {
        return `Hi${firstName ? ` ${firstName}` : ''}. I'm right here with you. What's coming up for you right now?`;
    }
    if (mode === 'dark') {
        return `${greetingPrefix}. What's the latest update?`;
    }
    if (mode === 'future') {
        return `${greetingPrefix}! What are we focusing on next?`;
    }
    // Normal mode (default)
    const activeGreetings = [
        `${greetingPrefix}! Good to see you again. What are we unpacking right now?`,
        `${greetingPrefix}! Back at it. What's on your mind today?`
    ];
    return activeGreetings[Math.floor(Math.random() * activeGreetings.length)];
}



function estimateEmotionalSignals(message = "") {
    const emotion = detectEmotion(message);
    const s = String(message || "").toLowerCase();
    const highVulnSignals = [
        "scared", "afraid", "terrified", "ptsd", "trauma", "betrayed", "cheated",
        "broken", "hopeless", "worthless", "alone", "lonely", "anxious", "anxiety",
        "panic", "overwhelmed", "depressed", "crying", "cry", "exhausted", "cant sleep",
        "can't sleep", "sleep cycle", "insomnia", "hurt", "heartbroken", "grief"
    ];
    let hits = 0;
    for (const kw of highVulnSignals) {
        if (s.includes(kw)) hits += 1;
    }
    const base = emotion === "sad" || emotion === "angry" ? 65 : 25;
    const vulnerability = Math.min(100, base + hits * 20);
    return { emotion, vulnerability };
}

function detectEmotion(message = "") {
    const s = message.toLowerCase();
    if (s.includes("sad") || s.includes("cry") || s.includes("hurt")) return "sad";
    if (s.includes("angry") || s.includes("fight") || s.includes("annoyed")) return "angry";
    if (s.includes("excited") || s.includes("hyped") || s.includes("omg")) return "excited";
    return "neutral";
}

/* ---------------------------------------
   MAIN CHAT ENGINE
--------------------------------------- */

export const MODE_TO_TASK_TYPE = {
    normal: 'personality_core',
    future: 'deep_reasoning',
    therapist: 'emotional_support',
    dark: 'creative_writing',
};

export function getFallbackReply(mode = 'normal') {
    if (mode === 'therapist') {
        return "Let's slow down for a moment — tell me what's weighing on you the most right now.";
    }
    if (mode === 'dark') {
        return "Be honest with yourself — what pattern are you avoiding right now?";
    }
    if (mode === 'future') {
        return "Step back for a second and zoom out — what is actually behind what you're feeling?";
    }
    return "Tell me what happened — I'm listening.";
}

export function formatHistoryWithModeContext(recentChatsData = [], activeMode = 'normal') {
    return [...recentChatsData]
        .reverse()
        .map(m => ({
            sender_type: m.sender,
            content: (m.sender === 'ai' && m.mode && m.mode !== activeMode)
                ? `[Earlier reply in ${m.mode} mode]: ${m.message}`
                : m.message,
        }));
}

export async function generateChatResponse(
    userId,
    userMessage,
    mode = "normal",
    behavioralModifiers = "",
    conversationId = null
) {
    try {
        logger.info(`➡️ Chat request from ${userId} [mode=${mode}]`);

        /* ═══════════════════════════════════════════════
           🚨 CRISIS CHECK — FIRST. BEFORE EVERYTHING.
           If crisis detected: LLM is NEVER called.
           Response is FIXED. Conversation is DE-ESCALATED.
        ═══════════════════════════════════════════════ */
        if (crisisCheck(userMessage)) {
            // 1. Log the crisis event (non-blocking)
            logCrisisEvent(userId, userMessage).catch(() => { });

            // 2. Store the exchange for safety audit trail
            storeChatMemory(userId, userMessage, "user", mode, conversationId).catch(() => { });
            storeChatMemory(userId, CRISIS_RESPONSE, "ai", mode, conversationId).catch(() => { });

            // 3. Return FIXED response — NO LLM, NO personalization, NO dynamic content
            return {
                message: CRISIS_RESPONSE,
                mode,
                timestamp: new Date().toISOString(),
                genZ: false,
                tokensSaved: 0,
                crisis: true  // Flag for client-side UI to handle appropriately
            };
        }

        /* 0a. MD RULE 2: IDENTITY QUESTION INTERCEPTOR */
        if (detectIdentityQuestion(userMessage)) {
            const honestReply = IDENTITY_RESPONSES[Math.floor(Math.random() * IDENTITY_RESPONSES.length)];
            storeChatMemory(userId, userMessage, "user", mode, conversationId).catch(() => { });
            storeChatMemory(userId, honestReply, "ai", mode, conversationId).catch(() => { });
            return {
                message: honestReply,
                mode,
                timestamp: new Date().toISOString(),
                genZ: false,
                tokensSaved: 0
            };
        }

        /* 0b. INTELLIGENT HOOKED GREETING INTERCEPTOR (Sub-50ms) */
        if (isPureGreeting(userMessage)) {
            const [userRow, lastMsgRow] = await Promise.all([
                supabaseAdmin.from("users").select("full_name").eq("id", userId).maybeSingle(),
                supabaseAdmin.from("chat_history").select("created_at").eq("user_id", userId).eq("sender", "user").order("created_at", { ascending: false }).limit(1).maybeSingle()
            ]);

            const lastAt = lastMsgRow?.data?.created_at ? new Date(lastMsgRow.data.created_at) : null;
            const hoursSince = lastAt ? (Date.now() - lastAt.getTime()) / (1000 * 60 * 60) : null;

            const hookedGreeting = generateHookedGreeting({
                userName: userRow?.data?.full_name,
                hoursSinceLastMessage: hoursSince,
                mode
            });

            // Non-blocking background memory & engagement persistence
            storeChatMemory(userId, userMessage, "user", mode, conversationId).catch(() => { });
            storeChatMemory(userId, hookedGreeting, "ai", mode, conversationId).catch(() => { });
            recordDailyMetrics(userId).catch(() => { });

            return {
                message: hookedGreeting,
                mode,
                timestamp: new Date().toISOString(),
                genZ: false,
                tokensSaved: 0,
                isHookedGreeting: true
            };
        }


        /* 1. LOAD DATA IN PARALLEL (faster!) */
        let [personality, userData, recentChats, contextPrompt, evolutionPrompt] = await Promise.all([
            getPersonality(userId),
            supabaseAdmin.from("users").select("full_name").eq("id", userId).single(),
            // INTENTIONAL: reads last 6 messages across ALL conversations (continuity model).
            // The AI twin retains cross-session context by design. Do NOT scope this to conversation_id.
            supabaseAdmin.from("chat_history").select("message, sender, mode").eq("user_id", userId).order("created_at", { ascending: false }).limit(6),
            getContextForPrompt(userId, 10).catch(() => ""),
            getEvolutionSummaryForPrompt(userId).catch(() => "")
        ]);

        if (!personality) throw new Error("Chat Engine Fatal: Personality not found. User onboarding may be incomplete.");
        const userName = userData?.data?.full_name || "User";

        const conversationHistory = formatHistoryWithModeContext(recentChats?.data || [], mode);

        /* 2. GEN Z DETECTION */
        const communicationStyle = personality?.personality_json?.communication_style || null;
        const genZ = detectGenZUsage(userMessage, communicationStyle);

        /* 3. CROSS-SESSION SEMANTIC MEMORY RETRIEVAL */
        const trimmedMessage = String(userMessage || '').trim();
        const shouldFetchMemory = trimmedMessage.length >= 8;

        let memoryContent = [];
        if (shouldFetchMemory) {
            try {
                const memories = await withTimeout(
                    retrieveMemories(userId, trimmedMessage, { limit: 5, threshold: 0.70 }),
                    2500
                );
                memoryContent = memories?.map(m => m.content) || [];
            } catch (err) {
                logger.warn("Memory retrieval failed:", err?.message);
            }
        }

        /* 5. SYSTEM PROMPT BUILDING */
        let systemPrompt = buildModePrompt(
            personality.personality_json,
            mode,
            userName,
            memoryContent
        );

        if (behavioralModifiers?.trim()?.length > 3) {
            systemPrompt += `\n\n## BEHAVIOR MODIFIERS\n${behavioralModifiers}`;
        }

        // Apply pre-fetched context
        if (contextPrompt) systemPrompt += contextPrompt;
        if (evolutionPrompt) systemPrompt += evolutionPrompt;

        if (genZ.isGenZ) {
            systemPrompt += `
\n## GEN-Z STYLE
Mirror lightly: "bro", "fr", "ngl", emojis — but avoid slang if user is sad/angry.
`;
        }

        /* 6. SMART CONTEXT (PAST-CONVERSATION) */
        try {
            if (smartContextManager.detectPastReference(userMessage)) {
                const smart = await smartContextManager.buildSmartContext(userId, userMessage, conversationHistory);
                if (smart?.contextSummary) {
                    systemPrompt += `\n## PAST CONVERSATION CONTEXT\n${smart.contextSummary}`;
                }
            }
        } catch (err) {
            logger.warn("smartContextManager failed:", err?.message);
        }

        /* 7. PROMPT OPTIMIZATION (BIG TOKEN SAVINGS) */
        const compressed = promptOptimizer.compressSystemPrompt(systemPrompt);
        const optimized = promptOptimizer.optimizePrompt(compressed, userMessage, conversationHistory);

        let aiMessage;
        /* 8. AI CALL (Only if not a simple greeting) */
        const taskType = MODE_TO_TASK_TYPE[mode] || 'default';
        try {
            const aiResponse = await withTimeout(
                aiService.generateChatResponse(
                    userMessage,
                    optimized.history,
                    compressed, // Use clean system prompt, NOT the mashed one
                    taskType
                ),
                22000
            );
            // aiService returns { success, provider, text, raw } - extract the text
            if (aiResponse && typeof aiResponse === 'object' && aiResponse.success === false) {
                logger.warn(`AI Providers exhausted (${aiResponse.error || 'unknown'}), using clean fallback.`);
                aiMessage = getFallbackReply(mode);
            } else {
                aiMessage = typeof aiResponse === 'string'
                    ? aiResponse
                    : (aiResponse?.text || aiResponse?.message || '');
                if (!aiMessage.trim()) {
                    aiMessage = getFallbackReply(mode);
                }
                logger.info(`AI Provider: ${aiResponse?.provider}, Response length: ${aiMessage?.length}`);
            }
        } catch (err) {
            logger.warn("AI Timeout/Fallback:", err?.message);
            aiMessage = getFallbackReply(mode);
        }


        /* 9. SANITIZE */
        aiMessage = sanitize(aiMessage);

        /* 9.5 OUTPUT REPUTATION GUARD — MD Layer 4 */
        aiMessage = applyOutputSafetyGuard(aiMessage, userId);
        const { emotion, vulnerability } = estimateEmotionalSignals(userMessage);

        if (genZ.isGenZ && (emotion === "neutral" || emotion === "excited")) {
            aiMessage = mirrorUserStyle(userMessage, aiMessage, { communicationStyle });
        }


        /* 11. BACKGROUND TASKS (fire-and-forget, don't await) */
        // Store memories & extract life context in background
        storeChatMemory(userId, userMessage, "user", mode, conversationId).catch(() => { });
        storeChatMemory(userId, aiMessage, "ai", mode, conversationId).catch(() => { });
        extractLifeContext(userId, userMessage, conversationId).catch(() => { });
        detectAndCreateMemory(userId, conversationId, null, userMessage, { mode, emotion, vulnerability }).catch(() => { });
        recordDailyMetrics(userId).catch(() => { });

        /* 12. RETURN RESPONSE IMMEDIATELY */
        const followups = getSuggestedFollowups(mode, emotion);

        return {
            message: aiMessage,
            mode,
            timestamp: new Date().toISOString(),
            genZ: genZ.isGenZ,
            tokensSaved: optimized.tokensSaved,
            suggestedFollowups: followups
        };

    } catch (error) {
        logger.error("❌ Chat Engine Fatal:", error);
        throw new Error("Chat generation failed: " + error.message);
    }
}

export function getSuggestedFollowups(mode = 'normal', emotion = 'neutral') {
    const suggestionsByMode = {
        normal: [
            "How does this relate to my long-term goals?",
            "What's a practical next step for today?",
            "Show me what this says about my mindset."
        ],
        future: [
            "What will I wish I had done 6 months from now?",
            "What's the high-leverage move here?",
            "How do I prevent this pattern from repeating?"
        ],
        dark: [
            "Call out what I'm avoiding right now.",
            "What excuse am I telling myself?",
            "Give me the unfiltered bottom line."
        ],
        therapist: [
            "Can we explore what feeling is underneath this?",
            "How can I be kinder to myself about this?",
            "What do I need right now to feel grounded?"
        ]
    };
    return suggestionsByMode[mode] || suggestionsByMode.normal;
}

/**
 * Stream response chunks from the chat engine.
 * Emits { type: 'chunk', text } as chunks arrive, and ends with { type: 'done', fullMessage, suggestedFollowups, mode }
 */
export async function* generateStreamingChatResponse(
    userId,
    userMessage,
    mode = "normal",
    behavioralModifiers = "",
    conversationId = null
) {
    try {
        logger.info(`➡️ Streaming chat request from ${userId} [mode=${mode}]`);

        // 1. Crisis Check
        if (crisisCheck(userMessage)) {
            logCrisisEvent(userId, userMessage).catch(() => { });
            storeChatMemory(userId, userMessage, "user", mode, conversationId).catch(() => { });
            storeChatMemory(userId, CRISIS_RESPONSE, "ai", mode, conversationId).catch(() => { });

            yield { type: 'chunk', text: CRISIS_RESPONSE };
            yield {
                type: 'done',
                fullMessage: CRISIS_RESPONSE,
                mode,
                crisis: true,
                suggestedFollowups: [],
                timestamp: new Date().toISOString()
            };
            return;
        }

        // 2. Identity Question Check
        if (detectIdentityQuestion(userMessage)) {
            const honestReply = IDENTITY_RESPONSES[Math.floor(Math.random() * IDENTITY_RESPONSES.length)];
            storeChatMemory(userId, userMessage, "user", mode, conversationId).catch(() => { });
            storeChatMemory(userId, honestReply, "ai", mode, conversationId).catch(() => { });

            yield { type: 'chunk', text: honestReply };
            yield {
                type: 'done',
                fullMessage: honestReply,
                mode,
                suggestedFollowups: getSuggestedFollowups(mode, "neutral"),
                timestamp: new Date().toISOString()
            };
            return;
        }

        // 2b. Intelligent Hooked Greeting Check (Sub-50ms)
        if (isPureGreeting(userMessage)) {
            const [userRow, lastMsgRow] = await Promise.all([
                supabaseAdmin.from("users").select("full_name").eq("id", userId).maybeSingle(),
                supabaseAdmin.from("chat_history").select("created_at").eq("user_id", userId).eq("sender", "user").order("created_at", { ascending: false }).limit(1).maybeSingle()
            ]);

            const lastAt = lastMsgRow?.data?.created_at ? new Date(lastMsgRow.data.created_at) : null;
            const hoursSince = lastAt ? (Date.now() - lastAt.getTime()) / (1000 * 60 * 60) : null;

            const hookedGreeting = generateHookedGreeting({
                userName: userRow?.data?.full_name,
                hoursSinceLastMessage: hoursSince,
                mode
            });

            storeChatMemory(userId, userMessage, "user", mode, conversationId).catch(() => { });
            storeChatMemory(userId, hookedGreeting, "ai", mode, conversationId).catch(() => { });
            recordDailyMetrics(userId).catch(() => { });

            yield { type: 'chunk', text: hookedGreeting };
            yield {
                type: 'done',
                fullMessage: hookedGreeting,
                mode,
                suggestedFollowups: getSuggestedFollowups(mode, "neutral"),
                timestamp: new Date().toISOString()
            };
            return;
        }

        // 3. Parallel Context Load
        let [personality, userData, recentChats, contextPrompt, evolutionPrompt] = await Promise.all([
            getPersonality(userId),
            supabaseAdmin.from("users").select("full_name").eq("id", userId).single(),
            supabaseAdmin.from("chat_history").select("message, sender, mode").eq("user_id", userId).order("created_at", { ascending: false }).limit(6),
            getContextForPrompt(userId, 10).catch(() => ""),
            getEvolutionSummaryForPrompt(userId).catch(() => "")
        ]);

        if (!personality) throw new Error("Chat Engine Fatal: Personality not found.");
        const userName = userData?.data?.full_name || "User";

        const conversationHistory = formatHistoryWithModeContext(recentChats?.data || [], mode);

        const communicationStyle = personality?.personality_json?.communication_style || null;
        const genZ = detectGenZUsage(userMessage, communicationStyle);

        const trimmedMessage = String(userMessage || '').trim();
        const shouldFetchMemory = trimmedMessage.length >= 8;

        let memoryContent = [];
        if (shouldFetchMemory) {
            try {
                const memories = await withTimeout(
                    retrieveMemories(userId, trimmedMessage, { limit: 5, threshold: 0.70 }),
                    2500
                );
                memoryContent = memories?.map(m => m.content) || [];
            } catch (err) {
                logger.warn("Memory retrieval failed:", err?.message);
            }
        }

        let systemPrompt = buildModePrompt(
            personality.personality_json,
            mode,
            userName,
            memoryContent
        );

        if (behavioralModifiers?.trim()?.length > 3) {
            systemPrompt += `\n\n## BEHAVIOR MODIFIERS\n${behavioralModifiers}`;
        }
        if (contextPrompt) systemPrompt += contextPrompt;
        if (evolutionPrompt) systemPrompt += evolutionPrompt;

        if (genZ.isGenZ) {
            systemPrompt += `\n## GEN-Z STYLE\nMirror lightly: "bro", "fr", "ngl", emojis — but avoid slang if user is sad/angry.\n`;
        }

        try {
            if (smartContextManager.detectPastReference(userMessage)) {
                const smart = await smartContextManager.buildSmartContext(userId, userMessage, conversationHistory);
                if (smart?.contextSummary) {
                    systemPrompt += `\n## PAST CONVERSATION CONTEXT\n${smart.contextSummary}`;
                }
            }
        } catch (err) {
            logger.warn("smartContextManager failed:", err?.message);
        }

        const compressed = promptOptimizer.compressSystemPrompt(systemPrompt);
        const optimized = promptOptimizer.optimizePrompt(compressed, userMessage, conversationHistory);

        let accumulated = '';
        const streamTaskType = MODE_TO_TASK_TYPE[mode] || 'default';
        try {
            const stream = aiService.generateStreamingResponse(
                userMessage,
                optimized.history,
                compressed,
                streamTaskType
            );

            for await (const chunk of stream) {
                if (chunk) {
                    accumulated += chunk;
                    yield { type: 'chunk', text: chunk };
                }
            }
        } catch (streamErr) {
            logger.warn("Streaming generation failed, falling back to standard reply:", streamErr.message);
            const fallbackText = getFallbackReply(mode);
            accumulated = fallbackText;
            yield { type: 'chunk', text: fallbackText };
        }

        // Final sanitization & safety guard
        accumulated = sanitize(accumulated);
        accumulated = applyOutputSafetyGuard(accumulated, userId);
        const { emotion, vulnerability } = estimateEmotionalSignals(userMessage);

        if (genZ.isGenZ && (emotion === "neutral" || emotion === "excited")) {
            accumulated = mirrorUserStyle(userMessage, accumulated, { communicationStyle });
        }

        // Background persistence (non-blocking)
        storeChatMemory(userId, userMessage, "user", mode, conversationId).catch(() => { });
        storeChatMemory(userId, accumulated, "ai", mode, conversationId).catch(() => { });
        extractLifeContext(userId, userMessage, conversationId).catch(() => { });
        detectAndCreateMemory(userId, conversationId, null, userMessage, { mode, emotion, vulnerability }).catch(() => { });
        recordDailyMetrics(userId).catch(() => { });

        const followups = getSuggestedFollowups(mode, emotion);

        yield {
            type: 'done',
            fullMessage: accumulated,
            mode,
            genZ: genZ.isGenZ,
            suggestedFollowups: followups,
            timestamp: new Date().toISOString()
        };

    } catch (error) {
        logger.error("❌ Streaming Chat Engine Fatal:", error);
        throw new Error("Streaming chat generation failed: " + error.message);
    }
}

/* ---------------------------------------
   UTILS
--------------------------------------- */

export async function getChatHistory(userId, options = {}) {
    const { limit = 50, conversationId, mode } = options;

    let query = supabaseAdmin
        .from("chat_history")
        .select("*")
        .eq("user_id", userId);

    // Filter by conversation_id if provided
    if (conversationId) {
        query = query.eq("conversation_id", conversationId);
    }

    // Filter by mode if provided
    if (mode) {
        query = query.eq("mode", mode);
    }

    const { data } = await query
        .order("created_at", { ascending: false })
        .limit(limit);

    return data ? data.reverse() : [];
}

export async function clearChatHistory(userId) {
    await supabaseAdmin.from("chat_history").delete().eq("user_id", userId);
    return { success: true };
}

export default {
    generateChatResponse,
    generateStreamingChatResponse,
    getSuggestedFollowups,
    getChatHistory,
    clearChatHistory,
    isPureGreeting,
    generateHookedGreeting
};

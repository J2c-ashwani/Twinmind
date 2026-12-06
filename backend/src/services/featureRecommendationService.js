import { supabaseAdmin } from '../config/supabase.js';
import { isEffectivePro } from '../middleware/subscriptionMiddleware.js';
import pushNotificationService from './pushNotificationService.js';
import logger from '../config/logger.js';

/**
 * Curated catalog metadata matching live `life_coach_programs` rows so we can
 * accurately detect when a chatting user needs structured Life Coach support
 * without extra DB round-trips on every turn.
 */
export const LIFE_COACH_PROGRAM_RULES = [
    {
        id: 'f55d1ab0-9734-4678-adca-c2958b9be674',
        title: '7-Day Anxiety Reset',
        category: 'anxiety',
        isPremium: false,
        keywords: [
            'anxious', 'anxiety', 'panic', 'worried', 'worry', 'overthinking',
            'overwhelmed', 'overwhelm', 'restless', 'nervous', 'sleep cycle',
            'poor sleep', 'cant sleep', "can't sleep", 'insomnia', 'slept all day',
            'routine messed', 'routine is messed', 'burnout', 'stressed out', 'stress',
            'lonely', 'exhausted', 'heartbreak'
        ],
        promptHook: "You've been carrying a lot of stress and tension lately.",
    },
    {
        id: 'af98527d-2e85-41d9-88da-e56ca81b8d63',
        title: 'Anxiety Relief Journey',
        category: 'anxiety',
        isPremium: false,
        keywords: ['anxiety', 'panic', 'spiral', 'racing thoughts', 'scared', 'fear'],
        promptHook: 'Step-by-step calming exercises might bring relief right now.',
    },
    {
        id: 'a756507b-e4e8-4371-b7c9-a6bd46243178',
        title: 'Relationship Healing',
        category: 'anxiety',
        isPremium: true,
        keywords: [
            'relationship', 'breakup', 'broke up', 'cheated', 'betrayal', 'betrayed',
            'partner', 'girlfriend', 'boyfriend', 'wife', 'husband', 'ex', 'heartbreak',
            'trust issues', 'argument', 'lonely', 'toxic'
        ],
        promptHook: 'Working through relationship pain is easier with guided structure.',
    },
    {
        id: 'b63fd9d4-55d8-4982-ab00-9cc85efea5cf',
        title: '5-Day Confidence Boost',
        category: 'growth',
        isPremium: false,
        keywords: [
            'confidence', 'insecure', 'self-doubt', 'self doubt', 'doubt myself',
            'shy', 'awkward', 'imposter', 'not good enough', 'low esteem',
            'afraid to speak', 'hesitation', 'hesitate'
        ],
        promptHook: 'A quick 5-day reset can help rebuild your self-belief.',
    },
    {
        id: 'd214f79d-e710-41fb-b579-f25d26d9bf96',
        title: 'Confidence Builder',
        category: 'growth',
        isPremium: false,
        keywords: ['confidence', 'assertive', 'boundaries', 'speak up', 'self-respect', 'procrastinate', 'procrastinating', 'interview'],
        promptHook: 'Daily small exercises can sharpen your assertiveness.',
    },
    {
        id: 'ec03bfe9-0fea-43d2-af7d-50dfac8b102f',
        title: 'Career Growth Accelerator',
        category: 'growth',
        isPremium: true,
        keywords: [
            'career', 'job', 'interview', 'promotion', 'boss', 'workplace',
            'productivity', 'procrastinate', 'procrastinating', 'unemployed', 'startup'
        ],
        promptHook: 'Turn your career questions into a structured daily action plan.',
    },
    {
        id: '5f7eb1fa-9049-492f-a287-492585a8667c',
        title: 'Emotional Intelligence Mastery',
        category: 'mindfulness',
        isPremium: true,
        keywords: [
            'angry', 'anger', 'triggered', 'defensive', 'mood swings', 'numb',
            'emotional control', 'overreact'
        ],
        promptHook: 'Guided EQ practices help turn heavy reactions into clarity.',
    },
    {
        id: '903821c0-ec3f-4100-b23c-90734db65f21',
        title: 'Daily Mindfulness Practice',
        category: 'mindfulness',
        isPremium: false,
        keywords: [
            'mindfulness', 'meditate', 'meditation', 'calm', 'breathe', 'breathing',
            'unfocused', 'scattered', 'head is noisy', 'mind racing', 'peace'
        ],
        promptHook: 'A few guided mindful minutes each day can quiet mental noise.',
    },
    {
        id: '0ea18930-ffd4-4252-a100-9e0ff82f98a9',
        title: 'Daily Gratitude Practice',
        category: 'growth',
        isPremium: false,
        keywords: [
            'gratitude', 'grateful', 'thankful', 'negative', 'hopeless', 'empty',
            'nothing works', 'everything sucks'
        ],
        promptHook: 'Small daily gratitude shifts can lift a heavy mindset.',
    },
];

function containsKeyword(lowerText, keyword) {
    if (keyword.includes(' ') || keyword.includes("'") || keyword.includes('-')) {
        return lowerText.includes(keyword);
    }
    const escaped = keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`\\b${escaped}\\b`, 'i').test(lowerText);
}

/**
 * Pure matching helper to detect if recent chat content indicates a user would
 * benefit from a specific Life Coach program they have not started yet.
 */
export function detectNeededLifeCoachProgram(
    messages = [],
    { startedProgramIds = [], isPro = false } = {}
) {
    const text = (Array.isArray(messages) ? messages : [messages])
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .trim();

    if (text.length < 12) return null;

    const started = new Set((startedProgramIds || []).map(String));

    let bestMatch = null;
    for (const program of LIFE_COACH_PROGRAM_RULES) {
        if (started.has(program.id)) continue;
        // Never send a free user straight into a locked Pro paywall as their unsolicited nudge
        if (program.isPremium && !isPro) continue;

        let hits = 0;
        const matchedKeywords = [];
        for (const kw of program.keywords) {
            if (containsKeyword(text, kw)) {
                hits += 1;
                matchedKeywords.push(kw);
            }
        }

        if (hits > 0 && (!bestMatch || hits > bestMatch.hits)) {
            bestMatch = { program, hits, matchedKeywords };
        }
    }

    if (!bestMatch) return null;

    const { program, matchedKeywords } = bestMatch;
    return {
        program,
        matchedKeywords,
        title: `Guided Help: ${program.title}`,
        body: `${program.promptHook} Try Day 1 of "${program.title}" in Life Coach.`,
        type: 'life_coach_recommendation',
        data: {
            type: 'life_coach_recommendation',
            action: 'life_coach',
            route: '/life-coach',
            programId: program.id,
            programTitle: program.title,
        },
    };
}

/**
 * Choose a balanced non-chat feature notification (prioritizing contextual
 * Life Coach first, then rotating unused features without repeating recent ones).
 */
export function pickFeatureNotification({
    recentMessages = [],
    startedProgramIds = [],
    isPro = false,
    recentNotifTypes = [],
    hasLoggedMoodRecently = false,
    hasCompletedChallengeRecently = false,
    hasCircle = false,
    messageCount = 0,
} = {}) {
    const recentSet = new Set(recentNotifTypes || []);

    if (!recentSet.has('life_coach_recommendation')) {
        const coachRec = detectNeededLifeCoachProgram(recentMessages, {
            startedProgramIds,
            isPro,
        });
        if (coachRec) {
            return coachRec;
        }
    }

    const candidates = [];

    if (!hasCompletedChallengeRecently && !recentSet.has('daily_challenge')) {
        candidates.push({
            title: 'Today’s 2-Minute Check-In & XP',
            body: 'Complete a quick Daily Challenge or Mood Check-in to build your streak and earn XP.',
            type: 'daily_challenge',
            data: {
                type: 'daily_challenge',
                action: 'daily_challenges',
                route: '/daily-challenges',
            },
        });
    }

    if (!hasLoggedMoodRecently && !recentSet.has('mood_checkin')) {
        candidates.push({
            title: 'Track Today’s Mood Pixel',
            body: 'Log how you feel in 5 seconds to unlock your Growth Story emotional trends.',
            type: 'mood_checkin',
            data: {
                type: 'mood_checkin',
                action: 'growth_story',
                route: '/growth-story',
            },
        });
    }

    if (messageCount >= 4 && !recentSet.has('weekly_insight')) {
        candidates.push({
            title: 'Your Weekly Patterns Are Ready',
            body: 'See the top themes, emotions, and personal tips your Twin noticed in Insights.',
            type: 'weekly_insight',
            data: {
                type: 'weekly_insight',
                action: 'insights',
                route: '/insights',
            },
        });
    }

    if (startedProgramIds.length === 0 && !recentSet.has('life_coach_recommendation')) {
        candidates.push({
            title: 'Try Guided Life Coach Programs',
            body: 'Explore 5–30 day guided programs for anxiety reset, confidence, mindfulness, and gratitude.',
            type: 'life_coach_recommendation',
            data: {
                type: 'life_coach_recommendation',
                action: 'life_coach',
                route: '/life-coach',
            },
        });
    }

    if (messageCount >= 6 && !recentSet.has('motivation_card')) {
        candidates.push({
            title: 'Your Personalized Motivation Quote',
            body: 'Check your Weekly Motivation Card crafted from your real conversations.',
            type: 'motivation_card',
            data: {
                type: 'motivation_card',
                action: 'profile',
                route: '/profile',
            },
        });
    }

    if (!hasCircle && messageCount >= 3 && !recentSet.has('growth_circle')) {
        candidates.push({
            title: 'Grow Faster With Friends',
            body: 'Start or join a Growth Circle to share accountability streaks with up to 5 friends.',
            type: 'growth_circle',
            data: {
                type: 'growth_circle',
                action: 'growth_circles',
                route: '/growth-circles',
            },
        });
    }

    return candidates[0] || null;
}

/**
 * Evaluate whether a real-time chat turn signals clear need for Life Coach
 * and send a single non-spammy in-app + push recommendation (max once per 7 days).
 */
export async function maybeNotifyLifeCoachNeedFromChat(userId, userMessage) {
    try {
        if (!userId || !userMessage || String(userMessage).trim().length < 18) {
            return null;
        }

        const quickMatch = detectNeededLifeCoachProgram([userMessage], { isPro: false });
        if (!quickMatch) return null;

        const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
        const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();

        const [progressRes, subRes, recentCoachNotifRes, anyRecentNotifRes] = await Promise.all([
            supabaseAdmin
                .from('user_program_progress')
                .select('program_id')
                .eq('user_id', userId),
            supabaseAdmin
                .from('subscriptions')
                .select('*')
                .eq('user_id', userId)
                .maybeSingle(),
            supabaseAdmin
                .from('notifications')
                .select('id')
                .eq('user_id', userId)
                .eq('type', 'life_coach_recommendation')
                .gte('created_at', sevenDaysAgo)
                .limit(1),
            supabaseAdmin
                .from('notifications')
                .select('id')
                .eq('user_id', userId)
                .gte('created_at', oneDayAgo)
                .limit(1),
        ]);

        if ((recentCoachNotifRes.data || []).length > 0) return null;
        if ((anyRecentNotifRes.data || []).length > 0) return null;

        const startedProgramIds = (progressRes.data || []).map((r) => r.program_id);
        const isPro = isEffectivePro(subRes.data);

        const rec = detectNeededLifeCoachProgram([userMessage], { startedProgramIds, isPro });
        if (!rec) return null;

        await supabaseAdmin.from('notifications').insert({
            user_id: userId,
            title: rec.title,
            body: rec.body,
            type: rec.type,
            data: rec.data,
        });

        await pushNotificationService.sendPushNotification(
            userId,
            rec.title,
            rec.body,
            rec.data
        );

        logger.info(`Sent contextual Life Coach recommendation (${rec.program.title}) for user ${userId}`);
        return rec;
    } catch (error) {
        logger.warn('Contextual Life Coach notification skipped:', error.message);
        return null;
    }
}

export default {
    LIFE_COACH_PROGRAM_RULES,
    detectNeededLifeCoachProgram,
    pickFeatureNotification,
    maybeNotifyLifeCoachNeedFromChat,
};

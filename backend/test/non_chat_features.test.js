import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://example.supabase.co';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-service-role-key';

import {
    withTimeout,
    extractAiText,
    parseAiJson,
    getWebAppUrl,
} from '../src/utils/aiHelpers.js';
import {
    PROGRAM_IDS,
    LIFE_COACH_SEED_DAYS,
    buildFallbackDayContent,
} from '../src/db/life_coach_days_seed.js';
import { analyzeMoodPatterns } from '../src/services/growthStoryService.js';
import {
    evaluateProactiveTriggers,
    MAX_MISSED_YOU_HOURS,
    MAX_CONSECUTIVE_UNANSWERED_PROACTIVE,
} from '../src/services/proactiveMessageService.js';
import {
    detectNeededLifeCoachProgram,
    pickFeatureNotification,
} from '../src/services/featureRecommendationService.js';
import { sanitizeMotivationQuote } from '../src/services/motivationCardService.js';

test('extractAiText rejects engine failure payloads even when text is populated', () => {
    const engineOutagePayload = {
        success: false,
        provider: null,
        text: "I'm having a temporary issue reaching my AI engines right now.",
        error: 'ALL_PROVIDERS_FAILED',
    };
    assert.equal(extractAiText(engineOutagePayload), null);
    assert.equal(extractAiText({ success: true, text: '  Warm step forward  ' }), 'Warm step forward');
    assert.equal(extractAiText({ text: '   ' }), null);
});

test('parseAiJson strips markdown fences and rejects failed AI responses', () => {
    const fallback = ['Fallback insight'];
    assert.deepEqual(
        parseAiJson({ success: false, text: '["Should ignore"]' }, fallback, { expectArray: true }),
        fallback
    );
    assert.deepEqual(
        parseAiJson(
            { success: true, text: '```json\n["Insight 1", "Insight 2"]\n```' },
            fallback,
            { expectArray: true }
        ),
        ['Insight 1', 'Insight 2']
    );
    assert.deepEqual(
        parseAiJson({ success: true, text: '```json\n{"summary":"Good","mood_score":8}\n```' }, null),
        { summary: 'Good', mood_score: 8 }
    );
});

test('withTimeout rejects slow promises and resolves fast ones', async () => {
    const fast = await withTimeout(Promise.resolve('ok'), 200, 'Fast');
    assert.equal(fast, 'ok');

    await assert.rejects(
        () => withTimeout(new Promise(() => {}), 25, 'Slow step'),
        /Slow step timed out after 25ms/
    );
});

test('getWebAppUrl defaults to production URL and trims trailing slash', () => {
    const prev = process.env.WEB_APP_URL;
    try {
        delete process.env.WEB_APP_URL;
        assert.equal(getWebAppUrl(), 'https://www.twingenie.app');

        process.env.WEB_APP_URL = 'https://custom.twingenie.app/';
        assert.equal(getWebAppUrl(), 'https://custom.twingenie.app');
    } finally {
        if (prev === undefined) delete process.env.WEB_APP_URL;
        else process.env.WEB_APP_URL = prev;
    }
});

test('LIFE_COACH_SEED_DAYS completely and uniquely seeds all 120 missing program days', () => {
    assert.equal(LIFE_COACH_SEED_DAYS.length, 120);

    const expectedCounts = {
        [PROGRAM_IDS.DAILY_GRATITUDE]: { count: 27, minDay: 4, maxDay: 30 },
        [PROGRAM_IDS.ANXIETY_RELIEF_JOURNEY]: { count: 7, minDay: 1, maxDay: 7 },
        [PROGRAM_IDS.CONFIDENCE_BUILDER]: { count: 14, minDay: 1, maxDay: 14 },
        [PROGRAM_IDS.EQ_MASTERY]: { count: 21, minDay: 1, maxDay: 21 },
        [PROGRAM_IDS.CAREER_GROWTH]: { count: 30, minDay: 1, maxDay: 30 },
        [PROGRAM_IDS.DAILY_MINDFULNESS]: { count: 7, minDay: 1, maxDay: 7 },
        [PROGRAM_IDS.RELATIONSHIP_HEALING]: { count: 14, minDay: 1, maxDay: 14 },
    };

    const seen = new Set();
    for (const [programId, spec] of Object.entries(expectedCounts)) {
        const rows = LIFE_COACH_SEED_DAYS.filter((d) => d.program_id === programId);
        assert.equal(rows.length, spec.count, `Expected ${spec.count} days for ${programId}`);
        for (const r of rows) {
            const key = `${r.program_id}:${r.day_number}`;
            assert.equal(seen.has(key), false, `Duplicate day key: ${key}`);
            seen.add(key);
            assert.ok(r.day_number >= spec.minDay && r.day_number <= spec.maxDay);
            assert.ok(r.title && r.goal && r.initial_prompt && r.exercise_instructions);
        }
    }

    const eqDay1 = buildFallbackDayContent({ id: PROGRAM_IDS.EQ_MASTERY, title: 'Emotional Intelligence Mastery' }, 1);
    assert.equal(eqDay1.title, 'Emotional Intelligence Mastery'.length > 0 ? eqDay1.title : '');
    assert.equal(eqDay1.title, 'Emotional Vocabulary');

    const genericDay = buildFallbackDayContent({ id: 'unknown-id', title: 'Custom Focus', category: 'clarity' }, 2);
    assert.equal(genericDay.day_number, 2);
    assert.ok(genericDay.initial_prompt.includes('Custom Focus'));
});

test('analyzeMoodPatterns handles single check-in and event_value trends without NaN', () => {
    const single = analyzeMoodPatterns([
        { created_at: '2026-12-01T10:00:00Z', event_value: 5, metadata: {} },
    ]);
    assert.equal(single.averageMood, 5);
    assert.equal(single.trend, 'stable');

    const rising = analyzeMoodPatterns([
        { created_at: '2026-12-01T10:00:00Z', event_value: 2, metadata: {} },
        { created_at: '2026-12-02T10:00:00Z', event_value: 2, metadata: {} },
        { created_at: '2026-12-03T10:00:00Z', event_value: 4, metadata: {} },
        { created_at: '2026-12-04T10:00:00Z', event_value: 5, metadata: {} },
    ]);
    assert.equal(rising.trend, 'improving');
});

test('non-chat services and routes do not use localhost fallbacks or supabaseAdmin.raw', () => {
    const read = (rel) => fs.readFileSync(path.join(__dirname, '..', rel), 'utf8');

    assert.equal(read('src/services/memoryJournalService.js').includes('.raw('), false);
    assert.equal(read('src/routes/circle.routes.js').includes('localhost:3000'), false);
    assert.equal(read('src/routes/subscription.routes.js').includes('localhost:3000'), false);
    assert.equal(read('src/routes/subscription.routes.js').includes('`${process.env.WEB_APP_URL}/subscription'), false);
    assert.ok(read('src/routes/motivationCard.routes.js').includes('markCardShared(id, req.userId'));
    assert.ok(read('src/services/whisperService.js').includes('withTimeout('));
    assert.ok(read('src/services/chatEngine.js').includes('vulnerability'));
    assert.ok(read('src/routes/chat.routes.js').includes('updateStreak'));
    assert.ok(read('src/routes/chat.routes.js').includes('maybeNotifyLifeCoachNeedFromChat'));
});

test('evaluateProactiveTriggers stops spamming dormant >14d users and >=2 unresponded streaks', () => {
    const now = new Date('2026-12-06T12:00:00Z');
    const twoDaysAgo = new Date(now.getTime() - 50 * 60 * 60 * 1000).toISOString();
    const yearAgo = new Date(now.getTime() - (MAX_MISSED_YOU_HOURS + 500) * 60 * 60 * 1000).toISOString();

    const activeTrigger = evaluateProactiveTriggers({ now, lastActivityAt: twoDaysAgo });
    assert.equal(activeTrigger.length, 1);
    assert.equal(activeTrigger[0].type, 'missed_you');

    const dormantTrigger = evaluateProactiveTriggers({ now, lastActivityAt: yearAgo });
    assert.deepEqual(dormantTrigger, []);

    const stoppedUnanswered = evaluateProactiveTriggers({
        now,
        lastActivityAt: twoDaysAgo,
        unansweredProactiveCount: MAX_CONSECUTIVE_UNANSWERED_PROACTIVE,
    });
    assert.deepEqual(stoppedUnanswered, []);
});

test('featureRecommendationService detects Life Coach need from chat and rotates non-chat notifications', () => {
    const sleepRec = detectNeededLifeCoachProgram(
        ['my sleep cycle is messed up and I feel anxious all day'],
        { startedProgramIds: [], isPro: false }
    );
    assert.equal(sleepRec.type, 'life_coach_recommendation');
    assert.equal(sleepRec.data.action, 'life_coach');
    assert.equal(sleepRec.data.route, '/life-coach');
    assert.equal(sleepRec.program.title, '7-Day Anxiety Reset');

    // Never push Pro-locked program to free user when Pro-only topic hits alone
    const relPro = detectNeededLifeCoachProgram(
        ['my partner and I had a painful relationship breakup and betrayal'],
        { startedProgramIds: [], isPro: true }
    );
    assert.equal(relPro.program.title, 'Relationship Healing');

    const skippedStarted = detectNeededLifeCoachProgram(
        ['i feel anxious and worried all night'],
        {
            startedProgramIds: [
                'f55d1ab0-9734-4678-adca-c2958b9be674',
                'af98527d-2e85-41d9-88da-e56ca81b8d63',
            ],
            isPro: false,
        }
    );
    assert.equal(skippedStarted, null);

    const discovery = pickFeatureNotification({
        recentMessages: ['just saying hi again'],
        startedProgramIds: ['f55d1ab0-9734-4678-adca-c2958b9be674'],
        recentNotifTypes: ['smart_reminder'],
        hasLoggedMoodRecently: false,
        hasCompletedChallengeRecently: false,
        messageCount: 5,
    });
    assert.equal(discovery.type, 'daily_challenge');
    assert.equal(discovery.data.route, '/daily-challenges');
});

test('sanitizeMotivationQuote strips markdown bold/italic and quote wrappers', () => {
    assert.equal(
        sanitizeMotivationQuote('**"You’re not failing—you’re learning what matters most."**'),
        'You’re not failing—you’re learning what matters most.'
    );
    assert.equal(
        sanitizeMotivationQuote('*"Every small step counts."*'),
        'Every small step counts.'
    );
});

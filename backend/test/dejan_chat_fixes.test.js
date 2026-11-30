import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://example.supabase.co';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-service-role-key';

import {
    detectGenZUsage,
    isFormalCommunicationStyle,
    mirrorUserStyle,
} from '../src/services/genZLanguageService.js';
import emotionalStateEngine, {
    detectEmotionalEvents,
} from '../src/services/emotionalStateEngine.js';
import { detectEmotionalContent } from '../src/services/behavioralEngine.js';

const { determineEmotionalState } = emotionalStateEngine;

test('Gen-Z detector ignores substrings like "fr" in "from" and everyday letters "w"/"l"', () => {
    const dejanMessage = 'can i give you sumup of some of the things which are going on from the theme inwrote with chat GPT?';
    const result = detectGenZUsage(dejanMessage);
    assert.equal(result.isGenZ, false);
    assert.deepEqual(result.indicators, []);

    const falsePositiveSentence = 'everything is broken right now, quick fix later with capable help';
    assert.equal(detectGenZUsage(falsePositiveSentence).isGenZ, false);
});

test('Gen-Z detector matches real standalone slang and respects formal communication profiles', () => {
    const reservedProfile = {
        tone: 'Reserved, serious, and direct',
        formality: 'Moderate to high',
        expressiveness: 'Reserved',
    };
    assert.equal(isFormalCommunicationStyle(reservedProfile), true);

    // Casual user using standalone "fr" mirrors naturally on non-question replies
    const casual = detectGenZUsage('fr that happened again today');
    assert.equal(casual.isGenZ, true);
    assert.ok(casual.indicators.includes('fr'));
    assert.equal(
        mirrorUserStyle('fr that happened again today', 'Let us unpack that pattern.'),
        'Let us unpack that pattern. fr'
    );

    // Question replies or formal profiles do not get " fr" tacked onto the end
    assert.equal(
        mirrorUserStyle('fr that happened', 'What started it?', {}),
        'What started it?'
    );
    assert.equal(
        mirrorUserStyle('fr that happened', 'Let us unpack that pattern.', {
            communicationStyle: reservedProfile,
        }),
        'Let us unpack that pattern.'
    );

    // Formal user with a single casual token is not labeled Gen-Z, but 2+ explicit tokens still register
    assert.equal(detectGenZUsage('that gave weird vibes', reservedProfile).isGenZ, false);
    assert.equal(detectGenZUsage('ngl bro this is lowkey funny', reservedProfile).isGenZ, true);
});

test('Emotional state engine keeps brand-new users in new_user instead of detaching on turn 1', () => {
    assert.equal(
        determineEmotionalState({ engagement_frequency: 4, trust_level: 3 }, 'new_user'),
        'new_user'
    );
    assert.equal(
        determineEmotionalState({ engagement_frequency: 4, trust_level: 25 }, 'bonding'),
        'detaching'
    );
    assert.equal(
        determineEmotionalState({ engagement_frequency: 24, trust_level: 15 }, 'detaching'),
        'bonding'
    );
});

test('Relationship conflict & feeling misunderstood trigger emotional detection instead of zero', () => {
    const msg = 'Being understood incorrectly. Having arguments way too often and being labeled as the only one who is responsible for them.';
    const events = detectEmotionalEvents(msg);
    const names = events.map((e) => e.name);
    assert.ok(names.includes('anger') || names.includes('stress'), `expected conflict emotion in ${JSON.stringify(names)}`);
    assert.equal(detectEmotionalContent(msg), true);
});

test('5000-char backend validation remains intact in chat.routes.js and SQL migration guards detaching', () => {
    const routeSource = fs.readFileSync(
        path.join(__dirname, '../src/routes/chat.routes.js'),
        'utf8'
    );
    assert.ok(routeSource.includes('if (message.length > 5000)'));
    assert.ok(routeSource.includes('Message too long. Maximum 5000 characters.'));

    const sql = fs.readFileSync(
        path.join(__dirname, '../../database/migrations/20261130_fix_emotional_detaching_and_metrics.sql'),
        'utf8'
    );
    assert.ok(sql.includes("IF v_prev_state IN ('bonding', 'attached', 'emotionally_dependent')"));
});

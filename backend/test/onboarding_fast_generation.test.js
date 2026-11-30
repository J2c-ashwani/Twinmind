import test from 'node:test';
import assert from 'node:assert/strict';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://example.supabase.co';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-service-role-key';

import aiService from '../src/services/aiService.js';
import { supabaseAdmin } from '../src/config/supabase.js';
import { generatePersonality } from '../src/services/personalityEngine.js';

test('generatePersonality returns deterministic baseline immediately without blocking on slow LLM enrichment', async () => {
    const origGenerate = aiService.generateChatResponse;
    const origFrom = supabaseAdmin.from;

    let backgroundUpdateSeen = false;
    let backgroundModelSeen = null;

    aiService.generateChatResponse = async () => {
        await new Promise((r) => setTimeout(r, 450));
        return {
            success: true,
            provider: 'gemini-enrichment',
            parsed: {
                summary: 'AI enriched deep summary.',
                strengths: ['Strategic planning'],
                weaknesses: ['Overthinking'],
            },
        };
    };

    supabaseAdmin.from = (table) => {
        assert.equal(table, 'personality_profiles');
        return {
            upsert(payload) {
                return {
                    select() {
                        return {
                            async single() {
                                return { data: payload, error: null };
                            },
                        };
                    },
                };
            },
            update(payload) {
                backgroundUpdateSeen = true;
                backgroundModelSeen = payload.ai_model;
                return {
                    async eq() {
                        return { error: null };
                    },
                };
            },
        };
    };

    try {
        const answers = [
            { question_id: 1, question: 'Approach new experiences?', selected_option: 'Cautious but willing' },
            { question_id: 6, question: 'Organized day-to-day?', selected_option: 'Very organized' },
        ];

        const t0 = Date.now();
        const fastRes = await generatePersonality('11111111-1111-4111-8111-111111111111', answers, {
            name: 'Carla',
        });
        const elapsedMs = Date.now() - t0;

        assert.equal(fastRes.success, true);
        assert.equal(fastRes.aiModel, 'deterministic_baseline');
        assert.ok(fastRes.twinName.includes('Carla'));
        assert.ok(elapsedMs < 250, `Expected non-blocking onboarding response <250ms, got ${elapsedMs}ms`);
        assert.equal(backgroundUpdateSeen, false);

        // Wait for background enrichment to complete
        await new Promise((r) => setTimeout(r, 600));
        assert.equal(backgroundUpdateSeen, true);
        assert.equal(backgroundModelSeen, 'gemini-enrichment');

        // Explicit awaitAiEnrichment: true (used by /regenerate) waits synchronously
        backgroundUpdateSeen = false;
        const syncRes = await generatePersonality(
            '11111111-1111-4111-8111-111111111111',
            answers,
            { name: 'Carla' },
            { awaitAiEnrichment: true }
        );
        assert.equal(syncRes.aiModel, 'gemini-enrichment');
        assert.equal(backgroundUpdateSeen, true);
    } finally {
        aiService.generateChatResponse = origGenerate;
        supabaseAdmin.from = origFrom;
    }
});

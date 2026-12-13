import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://example.supabase.co';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-service-role-key';

import aiService from '../src/services/aiService.js';
import geminiService, { normalizeGeminiModel } from '../src/services/geminiService.js';
import { normalizeGroqModel } from '../src/services/groqService.js';
import { normalizeMistralModel } from '../src/services/mistralService.js';
import { getFallbackReply } from '../src/services/chatEngine.js';

test('getFallbackReply avoids "bro" slang across all Twin modes', () => {
    for (const mode of ['normal', 'future', 'dark', 'therapist']) {
        const reply = getFallbackReply(mode);
        assert.ok(reply.length > 10);
        assert.equal(/\bbro\b/i.test(reply), false, `Fallback for ${mode} must not use "bro": ${reply}`);
    }
});

test('aiService locks out 403 permission failures like HuggingFace router 403 and keeps fast provider budgets', () => {
    const before = { ...aiService.providerStatus.HuggingFace };
    try {
        aiService.markProviderError(
            'HuggingFace',
            new Error('This authentication method does not have sufficient permissions to call Inference Providers (403)')
        );
        assert.equal(aiService.providerStatus.HuggingFace.isExhausted, true);
    } finally {
        aiService.providerStatus.HuggingFace = before;
    }

    assert.ok(aiService.getTimeoutForProvider('Gemini') <= 8500);
    assert.ok(aiService.getTimeoutForProvider('Groq') <= 6000);
    assert.ok(aiService.getTimeoutForProvider('Mistral') <= 6500);
    assert.ok(aiService.getTimeoutForProvider('OpenRouter') <= 8000);
});

test('chatEngine outer timeout exceeds primary Gemini cap so fallback providers can respond', () => {
    const src = fs.readFileSync(
        path.join(__dirname, '../src/services/chatEngine.js'),
        'utf8'
    );
    assert.ok(src.includes('22000'));
    assert.equal(src.includes('Bro, tell me quickly'), false);
});

test('geminiService does not waste extra seconds retrying fallback models on 429 quota or timeout errors', async () => {
    const origGenAI = geminiService.genAI;
    const origApiKey = geminiService.apiKey;
    const calledModels = [];

    geminiService.apiKey = 'test-key';
    geminiService.genAI = {
        getGenerativeModel({ model }) {
            calledModels.push(model);
            return {
                startChat() {
                    return {
                        async sendMessage() {
                            throw new Error('429 Resource exhausted');
                        },
                    };
                },
            };
        },
    };

    try {
        await assert.rejects(
            () => geminiService.generateChatResponse({ userMessage: 'Hi', systemPrompt: 'Test' }),
            /429/
        );
        assert.equal(calledModels.length, 1, 'Should bail cleanly to aiService on 429 instead of retrying multiple Gemini models');
    } finally {
        geminiService.genAI = origGenAI;
        geminiService.apiKey = origApiKey;
    }
});

test('aiService does not lock out Cloudflare on INVALID_JSON_OUTPUT and auto-recovers expired cooldowns', () => {
    const cfBefore = { ...aiService.providerStatus.Cloudflare };
    const groqBefore = { ...aiService.providerStatus.Groq };
    try {
        aiService.markProviderError('Cloudflare', new Error('INVALID_JSON_OUTPUT'));
        assert.equal(aiService.providerStatus.Cloudflare.isExhausted, false);
        assert.equal(aiService.providerStatus.Cloudflare.cooldownUntil, null);

        aiService.markProviderError('Groq', new Error('429 rate limit exceeded'));
        assert.equal(aiService.providerStatus.Groq.isExhausted, true);
        aiService.providerStatus.Groq.cooldownUntil = new Date(Date.now() - 1000);
        assert.equal(aiService.isProviderAvailable({ name: 'Groq', dailyLimit: 2500, service: { isConfigured: true } }), true);
        assert.equal(aiService.providerStatus.Groq.isExhausted, false);

        assert.equal(normalizeGroqModel('llama-3.1-8b-instant', 'openai/gpt-oss-120b'), 'openai/gpt-oss-120b');
        assert.equal(normalizeGeminiModel('models/gemini-2.0-flash', 'gemini-4-hydrogen'), 'gemini-4-hydrogen');
        assert.equal(normalizeGeminiModel('gemini-2.5-flash', 'gemini-4-hydrogen'), 'gemini-4-hydrogen');
        assert.equal(normalizeMistralModel('mistral-small-latest', 'ministral-8b-latest'), 'ministral-8b-latest');
        assert.deepEqual(geminiService._getThinkingConfigForModel('gemini-4-hydrogen'), { thinkingLevel: 'low' });
        assert.deepEqual(geminiService._getThinkingConfigForModel('gemini-3.8-flash'), { thinkingLevel: 'low' });
        assert.deepEqual(geminiService._getThinkingConfigForModel('gemini-3.5-flash-lite'), { thinkingLevel: 'minimal' });
    } finally {
        aiService.providerStatus.Cloudflare = cfBefore;
        aiService.providerStatus.Groq = groqBefore;
    }
});

test('aiService allows Cloudflare on 7500-char personality prompts and fails over past empty responses', async () => {
    const origStatuses = JSON.parse(JSON.stringify(aiService.providerStatus));
    const origServices = aiService.providers.map(p => p.service);
    let groqCalls = 0;
    let cfCalls = 0;

    try {
        aiService.providers.forEach((p) => {
            aiService.providerStatus[p.name] = {
                requestsToday: 0, errorsToday: 0, consecutiveFailures: 0,
                isExhausted: false, cooldownUntil: null, lastError: null, lastSuccess: null,
            };
            if (p.name === 'Groq') {
                p.service = { isConfigured: true, async generateChatResponse() { groqCalls++; return '   '; } };
            } else if (p.name === 'Cloudflare') {
                p.service = { isConfigured: true, async generateChatResponse() { cfCalls++; return 'Real Cloudflare reply'; } };
            } else if (p.name === 'Mistral') {
                p.service = { isConfigured: true, async generateChatResponse() { throw new Error('429 rate limit exceeded'); } };
            } else {
                p.service = { isConfigured: false };
            }
        });

        const res = await aiService.generateChatResponse({
            userMessage: 'tell me about my personality',
            systemPrompt: 'x'.repeat(7500),
            taskType: 'personality_core',
        });
        assert.equal(res.success, true);
        assert.equal(res.provider, 'Cloudflare');
        assert.equal(res.text, 'Real Cloudflare reply');
        assert.equal(groqCalls, 1);
        assert.equal(cfCalls, 1);
    } finally {
        aiService.providers.forEach((p, idx) => { p.service = origServices[idx]; });
        aiService.providerStatus = origStatuses;
    }
});

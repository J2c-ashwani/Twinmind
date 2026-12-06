import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://example.supabase.co';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-service-role-key';

import aiService from '../src/services/aiService.js';
import geminiService from '../src/services/geminiService.js';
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

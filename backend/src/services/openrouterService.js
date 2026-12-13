import fetch from 'node-fetch';

const RETIRED_OPENROUTER_PATTERN = /^meta-llama\/llama-3\.[13]-.*:free$|^google\/gemini-2\.0-/i;

class OpenRouterService {
    constructor() {
        this.apiKey = process.env.OPENROUTER_API_KEY;
        this.baseUrl = 'https://openrouter.ai/api/v1';

        const configuredModel = String(process.env.OPENROUTER_MODEL || '').trim();
        const defaultModels = [
            'openrouter/free',
            'nvidia/nemotron-3.5-lightning:free',
        ];
        this.models = configuredModel && !RETIRED_OPENROUTER_PATTERN.test(configuredModel)
            ? [...new Set([configuredModel, ...defaultModels])]
            : defaultModels;

        this.currentModelIndex = 0;

        if (this.apiKey) {
            console.log(`✅ OpenRouter Service initialized (Primary: ${this.models[0]})`);
        } else {
            console.log('⚠️  OpenRouter API key not found');
        }
    }

    get isConfigured() {
        return !!this.apiKey;
    }

    /**
     * Get current model
     */
    getCurrentModel() {
        const model = this.models[this.currentModelIndex];
        this.currentModelIndex = (this.currentModelIndex + 1) % this.models.length;
        return model;
    }

    /**
     * Unified generateChatResponse accepting object contract or legacy positional arguments
     */
    async generateChatResponse(input, legacyUserMessage, legacyHistory) {
        if (!this.apiKey) {
            throw new Error('OpenRouter not configured');
        }

        let messagesArray = [];
        let responseFormat = 'text';

        if (input && typeof input === 'object' && !Array.isArray(input)) {
            messagesArray = input.messages || [];
            responseFormat = input.responseFormat || 'text';
            if (messagesArray.length === 0 && input.userMessage) {
                messagesArray = [
                    ...(input.systemPrompt ? [{ role: 'system', content: input.systemPrompt }] : []),
                    { role: 'user', content: input.userMessage }
                ];
            }
        } else if (Array.isArray(input)) {
            messagesArray = input;
        }

        let lastErr;
        for (const model of this.models.slice(0, 2)) {
            try {
                const bodyPayload = {
                    model,
                    messages: messagesArray,
                    temperature: 0.7,
                    max_tokens: 2048,
                };

                if (responseFormat === 'json') {
                    bodyPayload.response_format = { type: "json_object" };
                }

                const response = await fetch(`${this.baseUrl}/chat/completions`, {
                    method: 'POST',
                    headers: {
                        'Authorization': `Bearer ${this.apiKey}`,
                        'Content-Type': 'application/json',
                        'HTTP-Referer': 'https://twingenie.app',
                        'X-Title': 'TwinGenie',
                    },
                    body: JSON.stringify(bodyPayload),
                    signal: typeof AbortSignal?.timeout === 'function' ? AbortSignal.timeout(6000) : undefined,
                });

                if (!response.ok) {
                    const error = await response.text();
                    throw new Error(`OpenRouter API error (${response.status}): ${error}`);
                }

                const data = await response.json();
                const text = (data?.choices?.[0]?.message?.content || '').trim();
                if (!text) {
                    throw new Error(`OpenRouter model ${model} returned empty content`);
                }
                return text;
            } catch (error) {
                lastErr = error;
                console.warn(`OpenRouter model ${model} failed: ${error.message}`);
                if (/timeout|aborted/i.test(error.message)) break;
            }
        }
        console.error('OpenRouter API Error:', lastErr?.message || lastErr);
        throw lastErr;
    }

    /**
     * Generate with system context
     */
    async generateWithContext(systemPrompt, userMessage) {
        if (!this.apiKey) {
            throw new Error('OpenRouter not configured');
        }

        try {
            const model = this.getCurrentModel();

            const response = await fetch(`${this.baseUrl}/chat/completions`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${this.apiKey}`,
                    'Content-Type': 'application/json',
                    'HTTP-Referer': 'https://twinmind.app',
                    'X-Title': 'TwinGenie',
                },
                body: JSON.stringify({
                    model: model,
                    messages: [
                        { role: 'system', content: systemPrompt },
                        { role: 'user', content: userMessage },
                    ],
                    temperature: 0.7,
                    max_tokens: 800,
                }),
            });

            if (!response.ok) {
                const error = await response.text();
                throw new Error(`OpenRouter API error: ${error}`);
            }

            const data = await response.json();
            return data.choices[0].message.content;
        } catch (error) {
            console.error('OpenRouter Context Error:', error.message);
            throw error;
        }
    }
}

export default new OpenRouterService();

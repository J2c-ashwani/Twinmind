import Groq from 'groq-sdk';
import fs from 'fs';

const RETIRED_GROQ_MODELS = new Set([
    'llama-3.1-8b-instant',
    'llama-3.3-70b-versatile',
    'llama3-8b-8192',
    'llama3-70b-8192',
    'mixtral-8x7b-32768',
    'gemma2-9b-it',
]);

export function normalizeGroqModel(modelId, fallback) {
    const clean = String(modelId || '').trim();
    return (!clean || RETIRED_GROQ_MODELS.has(clean)) ? fallback : clean;
}

class GroqService {
    constructor() {
        this.apiKey = process.env.GROQ_API_KEY;
        this.model = normalizeGroqModel(process.env.GROQ_MODEL, 'openai/gpt-oss-120b');
        this.fallbackModel = normalizeGroqModel(process.env.GROQ_FALLBACK_MODEL, 'qwen/qwen3.8-27b');
        this.secondaryFallbackModel = 'openai/gpt-oss-20b';
        
        if (this.apiKey) {
            this.groq = new Groq({ apiKey: this.apiKey });
            console.log(`✅ Groq Service initialized (Model: ${this.model})`);
        } else {
            this.groq = null;
            console.log('⚠️  Groq API key not found');
        }
        this.isEnabled = !!this.apiKey;
    }

    get isConfigured() {
        return !!this.apiKey;
    }

    /**
     * Unified generateChatResponse accepting object contract or legacy positional arguments
     */
    async generateChatResponse(input, legacyUserMessage, legacyHistory) {
        if (!this.isEnabled || !this.groq) {
            throw new Error('Groq API key not configured');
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

        const callGroq = async (modelId) => {
            const completionParams = {
                messages: messagesArray,
                model: modelId,
                temperature: 0.7,
                max_tokens: 2048,
            };

            if (responseFormat === 'json') {
                completionParams.response_format = { type: 'json_object' };
            }

            const completion = await this.groq.chat.completions.create(completionParams);
            const text = (completion.choices?.[0]?.message?.content || '').trim();
            if (!text) {
                throw new Error(`Groq model ${modelId} returned empty content`);
            }
            return text;
        };

        const candidates = [...new Set([this.model, this.fallbackModel, this.secondaryFallbackModel].filter(Boolean))];
        let lastErr;
        for (const modelId of candidates) {
            try {
                return await callGroq(modelId);
            } catch (error) {
                lastErr = error;
                console.warn(`Groq model ${modelId} failed, trying next if available: ${error.message}`);
            }
        }
        console.error('Groq API error:', lastErr);
        throw new Error('Failed to generate AI response: ' + (lastErr?.message || 'unknown'));
    }

    /**
     * Generate with system context
     */
    async generateWithContext(systemPrompt, userMessage) {
        if (!this.isEnabled) {
            throw new Error('Groq API key not configured');
        }

        try {
            const completion = await this.groq.chat.completions.create({
                messages: [
                    { role: 'system', content: systemPrompt },
                    { role: 'user', content: userMessage },
                ],
                model: this.model || 'openai/gpt-oss-120b',
                temperature: 0.9,
                max_tokens: 2048,
            });

            return completion.choices[0].message.content;
        } catch (error) {
            console.error('Groq API error:', error);
            throw new Error('Failed to generate AI response');
        }
    }

    /**
     * Stream response chunks from Groq
     */
    async * generateStreamingResponse(input) {
        if (!this.isEnabled || !this.groq) {
            throw new Error('Groq API key not configured');
        }

        let messagesArray = [];
        if (input && typeof input === 'object' && !Array.isArray(input)) {
            messagesArray = input.messages || [];
            if (messagesArray.length === 0 && input.userMessage) {
                messagesArray = [
                    ...(input.systemPrompt ? [{ role: 'system', content: input.systemPrompt }] : []),
                    { role: 'user', content: input.userMessage }
                ];
            }
        } else if (Array.isArray(input)) {
            messagesArray = input;
        }

        const stream = await this.groq.chat.completions.create({
            messages: messagesArray,
            model: this.model,
            temperature: 0.7,
            max_tokens: 2048,
            stream: true,
        });

        for await (const chunk of stream) {
            const content = chunk.choices[0]?.delta?.content || '';
            if (content) yield content;
        }
    }

    /**
     * Transcribe audio file using Groq Whisper (Distil-V3)
     */
    async transcribeAudio(filePath) {
        if (!this.isEnabled) {
            throw new Error('Groq API key not configured');
        }

        try {
            // Groq requires a ReadStream for the file
            const transcription = await this.groq.audio.transcriptions.create({
                file: fs.createReadStream(filePath),
                model: 'whisper-large-v3-turbo', // Replacement for deprecated distil-whisper-large-v3-en
                response_format: 'json',
            });

            return transcription.text;
        } catch (error) {
            console.error('Groq Transcription Error:', error.message);
            throw error;
        }
    }
}

export default new GroqService();

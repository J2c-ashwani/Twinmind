import { GoogleGenerativeAI, TaskType } from '@google/generative-ai';
import { logger } from '../config/logger.js';

const RETIRED_GEMINI_MODEL_PATTERN = /^(?:gemini-(?:1\.|2\.|3\.[57]-flash$))/i;

export function normalizeGeminiModel(modelId, fallback) {
    const clean = String(modelId || '').replace(/^models\//, '').trim();
    return (!clean || RETIRED_GEMINI_MODEL_PATTERN.test(clean)) ? fallback : clean;
}

class GeminiService {
    constructor(apiKey) {
        this.apiKey = apiKey || process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || process.env.GOOGLE_GENERATIVE_AI_API_KEY;
        this.modelName = normalizeGeminiModel(process.env.GEMINI_MODEL, 'gemini-4-hydrogen');
        this.fallbackModelName = normalizeGeminiModel(process.env.GEMINI_FALLBACK_MODEL, 'gemini-3.5-flash-lite');
        this.embeddingModelName = (process.env.GEMINI_EMBEDDING_MODEL || 'gemini-embedding-001').replace(/^models\//, '');
        this.embeddingDimensions = parseInt(process.env.EMBEDDING_DIMENSIONS, 10) || 1536;

        if (this.apiKey) {
            this.genAI = new GoogleGenerativeAI(this.apiKey);
            this.flashModel = this.genAI.getGenerativeModel({
                model: this.modelName,
                generationConfig: {
                    temperature: 0.8,
                    maxOutputTokens: 2048,
                },
            });
            this.embeddingModel = this.genAI.getGenerativeModel({ model: this.embeddingModelName });
            console.log(`✅ Gemini Service initialized (Configured model: ${this.modelName}, Embeddings: ${this.embeddingModelName})`);
        } else {
            console.log('⚠️  Gemini API key not found');
        }
    }

    get isConfigured() {
        return !!this.apiKey;
    }

    /**
     * Helper to format conversation history for Gemini
     */
    _formatHistory(conversationHistory) {
        return conversationHistory.map(msg => ({
            role: msg.sender_type === 'user' ? 'user' : 'model',
            parts: [{ text: msg.content || ' ' }],
        }));
    }

    /**
     * Normalize non-system messages into valid alternating Gemini history
     * starting with role 'user' (startChat rejects leading 'model' turns).
     */
    _normalizeGeminiHistory(finalHistory = []) {
        const mapped = [];
        for (const m of finalHistory) {
            const role = m.role === 'user' ? 'user' : 'model';
            const text = (m.content || ' ').trim() || ' ';
            if (mapped.length === 0 && role !== 'user') {
                // Gemini startChat requires history[0].role === 'user'
                continue;
            }
            const prev = mapped[mapped.length - 1];
            if (prev && prev.role === role) {
                prev.parts[0].text += `\n${text}`;
            } else {
                mapped.push({ role, parts: [{ text }] });
            }
        }
        return mapped;
    }

    _getThinkingConfigForModel(modelId, responseFormat = 'text') {
        if (responseFormat === 'json') return undefined;
        if (/^(?:gemini-4-|gemini-3\.8-)/i.test(modelId)) {
            return { thinkingLevel: 'low' };
        }
        const minimalSupported = new Set([
            'gemini-3.5-flash-lite',
            'gemini-3.1-flash-lite',
            'gemini-3.6-flash',
            'gemini-3-flash-preview',
        ]);
        if (minimalSupported.has(modelId)) {
            return { thinkingLevel: 'minimal' };
        }
        return undefined;
    }

    /**
     * Unified generateChatResponse accepting object contract or legacy positional arguments
     */
    async generateChatResponse(input, legacyUserMessage, legacyHistory) {
        if (!this.genAI) {
            throw new Error('Gemini not configured');
        }

        let messagesArray = [];
        let userMessage = '';
        let systemPrompt = null;
        let responseFormat = 'text';

        if (input && typeof input === 'object' && !Array.isArray(input)) {
            messagesArray = input.messages || [];
            userMessage = input.userMessage || '';
            systemPrompt = input.systemPrompt || null;
            responseFormat = input.responseFormat || 'text';
        } else {
            messagesArray = input || [];
            userMessage = legacyUserMessage || '';
        }

        try {
            // Extract System Prompt if not explicitly provided
            if (!systemPrompt) {
                const systemMsg = messagesArray.find(m => m.role === 'system');
                systemPrompt = systemMsg ? systemMsg.content : null;
            }

            let finalHistory = messagesArray.filter(m => m.role !== 'system');
            const lastMsg = finalHistory[finalHistory.length - 1];
            let currentPrompt = userMessage;

            if (lastMsg && lastMsg.role === 'user' && lastMsg.content === userMessage) {
                finalHistory.pop();
            } else if (!userMessage && lastMsg && lastMsg.role === 'user') {
                currentPrompt = finalHistory.pop().content;
            }

            const geminiHistory = this._normalizeGeminiHistory(finalHistory);

            const sendWithModel = async (modelId, timeoutMs = 7000) => {
                const thinkingConfig = this._getThinkingConfigForModel(modelId, responseFormat);
                const usesGemini38Plus = /^(?:gemini-4-|gemini-3\.[678]-)/i.test(modelId);
                const generationConfig = {
                    ...(usesGemini38Plus ? {} : { temperature: 0.7 }),
                    maxOutputTokens: 2048,
                    ...(thinkingConfig ? { thinkingConfig } : {}),
                    ...(responseFormat === 'json' ? { responseMimeType: 'application/json' } : {})
                };

                const model = this.genAI.getGenerativeModel({
                    model: modelId,
                    systemInstruction: systemPrompt ? { parts: [{ text: systemPrompt }], role: 'model' } : undefined,
                    generationConfig,
                });

                const chat = model.startChat({ history: geminiHistory });
                const timeoutPromise = new Promise((_, reject) =>
                    setTimeout(() => reject(new Error(`Gemini API timeout (${timeoutMs}ms)`)), timeoutMs)
                );

                const result = await Promise.race([
                    chat.sendMessage(currentPrompt),
                    timeoutPromise
                ]);

                const response = await result.response;
                return response.text();
            };

            // Try primary Gemini model first; only fall back to one alternate Gemini model if
            // primary rejected for a model/unsupported error (not timeout or 429 quota limit,
            // so aiService can immediately switch to Groq/Mistral/Cohere instead of stalling).
            const primaryModel = this.modelName || 'gemini-4-hydrogen';
            try {
                return await sendWithModel(primaryModel, 7000);
            } catch (primaryErr) {
                const msg = String(primaryErr?.message || '').toLowerCase();
                const shouldBailImmediately =
                    msg.includes('timeout') ||
                    msg.includes('429') ||
                    msg.includes('quota') ||
                    msg.includes('resource_exhausted') ||
                    msg.includes('402') ||
                    msg.includes('payment') ||
                    msg.includes('credit') ||
                    msg.includes('billing') ||
                    msg.includes('401') ||
                    msg.includes('403');
                const fallbackModel = this.fallbackModelName && this.fallbackModelName !== primaryModel
                    ? this.fallbackModelName
                    : null;

                if (!shouldBailImmediately && fallbackModel) {
                    logger.warn(`Gemini model ${primaryModel} failed (${primaryErr.message}). Trying ${fallbackModel}...`);
                    return await sendWithModel(fallbackModel, 5000);
                }
                throw primaryErr;
            }
        } catch (error) {
            console.error('Gemini API error:', error);
            throw new Error('Failed to generate AI response: ' + error.message);
        }
    }

    /**
     * Stream response chunks from Gemini
     */
    async * generateStreamingResponse(input, legacyUserMessage, legacyHistory) {
        if (!this.genAI) {
            throw new Error('Gemini not configured');
        }

        let messagesArray = [];
        let userMessage = '';
        let systemPrompt = null;

        if (input && typeof input === 'object' && !Array.isArray(input)) {
            messagesArray = input.messages || [];
            userMessage = input.userMessage || '';
            systemPrompt = input.systemPrompt || null;
        } else {
            messagesArray = input || [];
            userMessage = legacyUserMessage || '';
        }

        if (!systemPrompt) {
            const systemMsg = messagesArray.find(m => m.role === 'system');
            systemPrompt = systemMsg ? systemMsg.content : null;
        }

        let finalHistory = messagesArray.filter(m => m.role !== 'system');
        const lastMsg = finalHistory[finalHistory.length - 1];
        let currentPrompt = userMessage;

        if (lastMsg && lastMsg.role === 'user' && lastMsg.content === userMessage) {
            finalHistory.pop();
        } else if (!userMessage && lastMsg && lastMsg.role === 'user') {
            currentPrompt = finalHistory.pop().content;
        }

        const geminiHistory = this._normalizeGeminiHistory(finalHistory);
        const thinkingConfig = this._getThinkingConfigForModel(this.modelName, 'text');

        const model = this.genAI.getGenerativeModel({
            model: this.modelName,
            systemInstruction: systemPrompt ? { parts: [{ text: systemPrompt }], role: 'model' } : undefined,
            generationConfig: {
                temperature: 0.7,
                maxOutputTokens: 2048,
                ...(thinkingConfig ? { thinkingConfig } : {}),
            },
        });

        const chat = model.startChat({ history: geminiHistory });
        const result = await chat.sendMessageStream(currentPrompt || 'Hello');

        for await (const chunk of result.stream) {
            const chunkText = chunk.text();
            if (chunkText) yield chunkText;
        }
    }

    /**
     * Generate response with system instructions
     */
    async generateWithContext(systemPrompt, userMessage) {
        try {
            const fullPrompt = `${systemPrompt}\n\nUser: ${userMessage}\n\nAssistant:`;
            const result = await this.flashModel.generateContent(fullPrompt);
            const response = await result.response;
            return response.text();
        } catch (error) {
            console.error('Gemini API error:', error);
            throw new Error('Failed to generate AI response');
        }
    }

    /**
     * Analyze emotional state from text
     */
    async analyzeEmotion(text) {
        try {
            const prompt = `Analyze the emotional state of this message and return a JSON object with these scores (0-100):
{
  "trust": <score>,
  "dependency": <score>,
  "vulnerability": <score>,
  "openness": <score>,
  "engagement": <score>,
  "valence": <score from -100 to 100>,
  "detected_emotions": ["emotion1", "emotion2"]
}

Message: "${text}"

Return only the JSON object, no other text.`;

            const result = await this.flashModel.generateContent(prompt);
            const response = await result.response;
            const responseText = response.text();

            // Extract JSON from response
            const jsonMatch = responseText.match(/\{[\s\S]*\}/);
            if (jsonMatch) {
                return JSON.parse(jsonMatch[0]);
            }

            throw new Error('Invalid response format');
        } catch (error) {
            console.error('Emotion analysis error:', error);
            // Return default values on error
            return {
                trust: 50,
                dependency: 50,
                vulnerability: 50,
                openness: 50,
                engagement: 50,
                valence: 0,
                detected_emotions: [],
            };
        }
    }

    /**
     * Extract entities (people, goals, situations) from text
     */
    async extractEntities(text) {
        try {
            const prompt = `Extract important entities from this message and return a JSON object:
{
  "people": ["person1", "person2"],
  "goals": ["goal1", "goal2"],
  "situations": ["situation1"]
}

Message: "${text}"

Return only the JSON object, no other text.`;

            const result = await this.flashModel.generateContent(prompt);
            const response = await result.response;
            const responseText = response.text();

            const jsonMatch = responseText.match(/\{[\s\S]*\}/);
            if (jsonMatch) {
                return JSON.parse(jsonMatch[0]);
            }

            return { people: [], goals: [], situations: [] };
        } catch (error) {
            console.error('Entity extraction error:', error);
            return { people: [], goals: [], situations: [] };
        }
    }

    /**
     * Detect if message is a memorable moment
     */
    async detectMemorableMoment(text) {
        try {
            const prompt = `Analyze if this message represents a memorable moment (milestone, achievement, emotional moment, breakthrough, etc.).
Return JSON:
{
  "is_memorable": true/false,
  "type": "milestone|achievement|emotion|breakthrough|funny_moment|conversation",
  "title": "short title",
  "significance": <1-10>
}

Message: "${text}"

Return only the JSON object.`;

            const result = await this.flashModel.generateContent(prompt);
            const response = await result.response;
            const responseText = response.text();

            const jsonMatch = responseText.match(/\{[\s\S]*\}/);
            if (jsonMatch) {
                return JSON.parse(jsonMatch[0]);
            }

            return { is_memorable: false };
        } catch (error) {
            console.error('Memory detection error:', error);
            return { is_memorable: false };
        }
    }

    /**
     * Generate 1536-dim pgvector-compatible embeddings for semantic search using gemini-embedding-001
     */
    async generateEmbedding(text, options = {}) {
        if (!this.genAI || !this.embeddingModel) {
            throw new Error('Gemini API key not configured for embeddings');
        }

        const cleanText = String(text || '').trim();
        if (!cleanText) {
            throw new Error('Cannot generate embedding for empty text');
        }

        const requestedTask = String(options.taskType || 'RETRIEVAL_DOCUMENT').toUpperCase();
        const taskType = TaskType[requestedTask] || TaskType.RETRIEVAL_DOCUMENT;
        const dimensions = Number(options.outputDimensionality) || this.embeddingDimensions || 1536;

        try {
            const result = await this.embeddingModel.embedContent({
                content: { parts: [{ text: cleanText }] },
                taskType,
                outputDimensionality: dimensions,
            });
            const embedding = result?.embedding?.values;
            if (!Array.isArray(embedding) || embedding.length === 0 || !embedding.some((v) => v !== 0)) {
                throw new Error('Gemini returned empty or zero embedding vector');
            }
            if (embedding.length === 768 && dimensions === 1536) {
                return [...embedding, ...Array(768).fill(0)];
            }
            if (embedding.length !== dimensions) {
                throw new Error(`Unexpected embedding dimensionality ${embedding.length}, expected ${dimensions}`);
            }
            return embedding;
        } catch (error) {
            logger.warn(`Embedding failed (${error.status ?? error.code ?? 'unknown'}): ${error.message?.slice(0, 120)}`);
            throw error;
        }
    }
}

export default new GeminiService();

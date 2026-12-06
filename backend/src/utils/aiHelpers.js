/**
 * Shared helpers for bounded async timeouts, AI response validation,
 * and structured JSON extraction across backend services.
 */

export function withTimeout(promise, ms = 15000, label = 'Operation') {
    if (!ms || ms <= 0) return promise;
    let timer;
    return Promise.race([
        promise,
        new Promise((_, reject) => {
            timer = setTimeout(() => {
                const err = new Error(`${label} timed out after ${ms}ms`);
                err.code = 'ETIMEDOUT';
                reject(err);
            }, ms);
        }),
    ]).finally(() => {
        if (timer) clearTimeout(timer);
    });
}

/**
 * Extract clean text from an aiService response, returning null if generation
 * failed (`response.success === false`) or yielded empty output.
 */
export function extractAiText(response) {
    if (!response) return null;
    if (typeof response === 'string') {
        const trimmed = response.trim();
        return trimmed.length > 0 ? trimmed : null;
    }
    if (typeof response === 'object') {
        if (response.success === false) {
            return null;
        }
        const raw =
            response.text ??
            response.message ??
            response.content ??
            response.choices?.[0]?.message?.content ??
            null;
        if (typeof raw === 'string') {
            const trimmed = raw.trim();
            return trimmed.length > 0 ? trimmed : null;
        }
    }
    return null;
}

/**
 * Strip surrounding quotes or markdown code fences from AI text and parse JSON.
 * Returns `fallback` when AI failed or returned invalid JSON.
 */
export function parseAiJson(response, fallback = null, { expectArray = false } = {}) {
    if (response && typeof response === 'object' && response.success === false) {
        return fallback;
    }

    if (response && typeof response === 'object' && response.parsed !== undefined && response.parsed !== null) {
        if (!expectArray || Array.isArray(response.parsed)) {
            return response.parsed;
        }
    }

    const rawText = extractAiText(response);
    if (!rawText) return fallback;

    let cleaned = rawText
        .replace(/```json\s*/gi, '')
        .replace(/```\s*/g, '')
        .trim();

    if (expectArray) {
        const firstArr = cleaned.indexOf('[');
        const lastArr = cleaned.lastIndexOf(']');
        if (firstArr !== -1 && lastArr > firstArr) {
            cleaned = cleaned.substring(firstArr, lastArr + 1);
        }
    } else {
        const firstObj = cleaned.indexOf('{');
        const lastObj = cleaned.lastIndexOf('}');
        const firstArr = cleaned.indexOf('[');
        const lastArr = cleaned.lastIndexOf(']');
        if (firstObj !== -1 && lastObj > firstObj && (firstArr === -1 || firstObj < firstArr)) {
            cleaned = cleaned.substring(firstObj, lastObj + 1);
        } else if (firstArr !== -1 && lastArr > firstArr) {
            cleaned = cleaned.substring(firstArr, lastArr + 1);
        }
    }

    try {
        const parsed = JSON.parse(cleaned);
        if (expectArray && !Array.isArray(parsed)) {
            return fallback;
        }
        return parsed;
    } catch {
        return fallback;
    }
}

export function getWebAppUrl() {
    return (process.env.WEB_APP_URL || 'https://www.twingenie.app').replace(/\/$/, '');
}

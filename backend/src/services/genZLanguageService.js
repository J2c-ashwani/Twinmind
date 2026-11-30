import logger from "../config/logger.js";

/**
 * Gen Z Language Service 2025
 * — Clean, minimal, non-cringe, emotion-aware mirroring.
 * — Supports Twin modes without breaking tone.
 */

// Strong Gen-Z slang terms & phrases matched on whole-word boundaries (never substrings like "fr" in "from")
const GENZ_KEYWORDS = [
    "fr", "ngl", "lowkey", "highkey", "bro", "brooo", "bestie", "slay", "bussin",
    "no cap", "vibes", "cringe", "ick", "let’s gooo", "let's gooo", "deadass",
    "delulu", "rizz", "finna"
];

function escapeRegExp(value) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

const GENZ_KEYWORD_REGEXES = GENZ_KEYWORDS.map((keyword) => ({
    keyword,
    regex: new RegExp(`(?:^|[^\\p{L}\\p{N}_])${escapeRegExp(keyword)}(?:$|[^\\p{L}\\p{N}_])`, "iu"),
}));

// Light slang options (minimal, safe)
const SLANG_REPLACEMENTS = {
    "really": ["lowkey", "fr", "ngl"],
    "honestly": ["ngl"],
    "very": ["mad", "hella"],
    "amazing": ["fire"],
    "great": ["fire", "valid"],
    "cool": ["valid"],
    "understand": ["I feel you"],
};

// Avoid slang in these emotional states unless *user* used it first
const SENSITIVE_EMOTIONS = ["sad", "hurt", "anxious", "angry", "depressed"];

/**
 * Determine whether a user's onboarding profile indicates a reserved/formal style.
 */
export function isFormalCommunicationStyle(communicationStyle) {
    if (!communicationStyle || typeof communicationStyle !== "object") return false;
    const formality = String(communicationStyle.formality || "").toLowerCase();
    const tone = String(communicationStyle.tone || "").toLowerCase();
    const expressiveness = String(communicationStyle.expressiveness || "").toLowerCase();
    return (
        formality.includes("high") ||
        formality.includes("formal") ||
        tone.includes("reserved") ||
        tone.includes("serious") ||
        tone.includes("professional") ||
        expressiveness.includes("reserved")
    );
}

/**
 * Detect Gen Z usage from user message using whole-word boundary matching.
 * Respects formal/reserved communication profiles by requiring clear multi-term usage.
 */
export function detectGenZUsage(message = "", communicationStyle = null) {
    const text = String(message || "");
    const matches = GENZ_KEYWORD_REGEXES
        .filter(({ regex }) => regex.test(text))
        .map(({ keyword }) => keyword);

    const isFormalProfile = isFormalCommunicationStyle(communicationStyle);
    const isGenZ = isFormalProfile ? matches.length >= 2 : matches.length > 0;

    return {
        isGenZ,
        confidence: Math.min(matches.length / 5, 1), // 0–1 scale
        indicators: matches,
    };
}

/**
 * Mirror user's Gen Z style safely (no cringe)
 */
export function mirrorUserStyle(userMessage, aiMessage, options = {}) {
    const { communicationStyle = null } = options;
    const detection = detectGenZUsage(userMessage, communicationStyle);

    if (!detection.isGenZ || isFormalCommunicationStyle(communicationStyle)) {
        return aiMessage;
    }

    let output = aiMessage;

    // Soft replacements, not full slang-speak
    output = output.replace(/\bI understand\b/gi, "I feel you");
    output = output.replace(/\bhonestly\b/gi, "ngl");

    // If user used standalone "fr", mirror only at the end of a non-question sentence
    if (detection.indicators.includes("fr")) {
        const trimmed = output.trim();
        if (!/\bfr\b/i.test(output) && trimmed.length > 0 && !trimmed.endsWith("?")) {
            output += " fr";
        }
    }

    return output;
}

/**
 * Light Gen Z enhancement inside the Twin response AFTER sanitization
 */
export function addGenZFlair(aiResponse, options = {}) {
    const { userMessage = "", emotion = "neutral", communicationStyle = null } = options;

    const detection = detectGenZUsage(userMessage, communicationStyle);
    const isSensitive = SENSITIVE_EMOTIONS.includes(emotion);

    // If user is not Gen Z, formal/reserved, or emotion is sensitive → return unchanged
    if (!detection.isGenZ || isSensitive || isFormalCommunicationStyle(communicationStyle)) {
        return aiResponse;
    }

    let modified = aiResponse;

    // Replace a few safe words with slang versions
    for (const [word, replacements] of Object.entries(SLANG_REPLACEMENTS)) {
        const regex = new RegExp(`\\b${word}\\b`, "gi");
        if (regex.test(modified) && Math.random() > 0.5) {
            const pick = replacements[Math.floor(Math.random() * replacements.length)];
            modified = modified.replace(regex, pick);
        }
    }

    return modified;
}

/**
 * Convert a sentence into Gen Z style (used LESS frequently now)
 */
export function convertToGenZ(text, intensity = "medium") {
    let out = text;

    if (intensity === "high") {
        out = out
            .replace(/\breally\b/gi, "lowkey")
            .replace(/\bhonestly\b/gi, "ngl")
            .replace(/\bamazing\b/gi, "fire")
            .replace(/\bvery\b/gi, "mad");
    }

    if (intensity === "medium") {
        out = out.replace(/\bhonestly\b/gi, "ngl");

        if (Math.random() > 0.6) {
            out = out.replace(/\breally\b/gi, "lowkey");
        }
    }

    return out;
}

/**
 * Generate a short Gen Z emotionally aligned reply (rarely used)
 */
export function generateGenZResponse(emotion = "neutral") {
    const presets = {
        sad: [
            "bestie I feel you fr, that sounds rough.",
            "ngl that's heavy… wanna talk?",
        ],
        excited: [
            "yooo that's fire! tell me more 🔥",
            "let's gooo! big W energy",
        ],
        angry: [
            "ngl I'd be heated too. what exactly set you off?",
            "damn… that really gave ‘ick’ energy fr."
        ],
        happy: [
            "love that for you! main character energy fr",
            "okayyy slay, big W 💅",
        ],
        default: [
            "ngl I feel you on that.",
            "fr fr, say more."
        ]
    };

    const list = presets[emotion] || presets.default;
    return list[Math.floor(Math.random() * list.length)];
}

/**
 * Create system prompt directive (used inside chatEngine)
 */
export function getGenZStyleDirective() {
    return `
## GEN Z STYLE (adaptive)
If user uses Gen Z slang, mirror lightly:
- Use: fr, ngl, lowkey, valid, fire
- Tone: casual, direct, friendly
- Minimal emojis: 🔥💀😭 (ONLY if user uses them)
- Avoid overusing slang. Keep it natural.
- DO NOT force slang during sad/serious emotions unless user uses it.
`;
}

export default {
    detectGenZUsage,
    isFormalCommunicationStyle,
    mirrorUserStyle,
    addGenZFlair,
    convertToGenZ,
    generateGenZResponse,
    getGenZStyleDirective,
};

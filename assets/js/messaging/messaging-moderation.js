// ============================================================
// PauseHour — Strict Messaging Moderation & Disintermediation Engine
// messaging-moderation.js
//
// PURPOSE: Strictly block sharing of personal contact information:
// - Mobile / phone numbers (in any format, spaced, dotted, spelled out)
// - Email addresses (standard, spaced, or obfuscated at/dot)
// - Social media handles and IDs:
//   Instagram (insta, ig), Telegram (tg), LinkedIn, Facebook, WhatsApp, Twitter, Snapchat
// - User handles (@handle) and external links
// - Offline payment diversion & platform bypass attempts
//
// ALL personal contact sharing attempts are HARD-BLOCKED.
// ============================================================

const PH_MODERATION = (function () {

    const DIGIT_MAP = {
        zero: '0', one: '1', two: '2', three: '3', four: '4',
        five: '5', six: '6', seven: '7', eight: '8', nine: '9'
    };

    function normalizeWordsToDigits(str) {
        return str.replace(/\b(zero|one|two|three|four|five|six|seven|eight|nine)\b/gi, m => DIGIT_MAP[m.toLowerCase()] || m);
    }

    function normalizeEmailObfuscation(str) {
        return str
            .replace(/\s*(?:\[at\]|\(at\)|\bat\b)\s*/gi, '@')
            .replace(/\s*(?:\[dot\]|\(dot\)|\bdot\b)\s*/gi, '.');
    }

    // Patterns for hard blocking
    const PATTERNS = {
        PHONE: [
            // Indian 10-digit mobile numbers with optional country code (+91, 0091, 91)
            /(?:(?:\+|00)?91[\s.\-_/]*)?[6-9](?:[\s.\-_/]*\d){9}\b/i,
            // General 10-13 digit sequence with separators
            /\b\d(?:[\s.\-_/]*\d){9,12}\b/,
            // Spelled-out phone sequences (e.g. nine eight seven...)
            /\b(?:zero|one|two|three|four|five|six|seven|eight|nine)(?:[\s,._-]+(?:zero|one|two|three|four|five|six|seven|eight|nine)){5,}\b/i,
        ],

        EMAIL: [
            // Standard RFC emails
            /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/i,
            // Obfuscated patterns like user at domain dot com
            /\b[a-zA-Z0-9._%+-]+\s*(?:@|\bat\b|\[at\]|\(at\))\s*[a-zA-Z0-9.-]+\s*(?:\.|\bdot\b|\[dot\]|\(dot\))\s*[a-zA-Z]{2,}\b/i,
            // Generic spaced emails like user @ domain . com
            /\b[a-zA-Z0-9._%+-]{2,}\s*@\s*[a-zA-Z0-9.-]{2,}\s*\.\s*[a-zA-Z]{2,}\b/i,
        ],

        INSTAGRAM: [
            /\b(instagram|instagr\.am)\b/i,
            /\b(insta)\b(?:\s*[:=@\-_]|\s+(?:is|id|handle|me|account|page|dm|profile|at)\b|[\s:]+@[a-zA-Z0-9_.]{3,})/i,
            /\b(?:my|follow|check|dm|message|msg|ping|add|reach|find)\b.*?\b(insta|ig)\b/i,
            /\b(ig)\b(?:\s*[:=@\-_]|\s+(?:is|id|handle|me|account|page|dm|profile|at)\b|[\s:]+@[a-zA-Z0-9_.]{3,})/i,
            /\b(ig\.me|instagram\.com)\/[a-zA-Z0-9_.]+/i,
            /\binsta\s*:\s*[a-zA-Z0-9_.]+/i,
        ],

        TELEGRAM: [
            /\b(telegram|tele\s*gram)\b/i,
            /\b(tg)\b(?:\s*[:=@\-_]|\s+(?:is|id|handle|me|channel|account|group|dm|at)\b|[\s:]+@[a-zA-Z0-9_.]{3,})/i,
            /\b(?:my|ping|msg|message|dm|contact|reach|on|find)\b.*?\b(tg)\b/i,
            /\b(t\.me|telegram\.me)\/[a-zA-Z0-9_.]+/i,
            /\btg\s*:\s*[a-zA-Z0-9_.]+/i,
        ],

        LINKEDIN: [
            /\b(linkedin|linked\s*in|lnkd\.in)\b/i,
            /\b(linkedin\.com)\b/i,
            /\blinkedin\s*:\s*[a-zA-Z0-9_.-]+/i,
        ],

        FACEBOOK: [
            /\b(facebook|fb\.me|m\.me|messenger)\b/i,
            /\b(fb)\b(?:\s*[:=@\-_]|\s+(?:is|id|handle|me|messenger|account|profile|page|dm|chat)\b)/i,
            /\b(?:my|check|add|find|on)\b.*?\b(fb)\b/i,
            /\bfb\s*:\s*[a-zA-Z0-9_.]+/i,
        ],

        WHATSAPP: [
            /\b(whatsapp|whats\s*app|watsapp|wa\.me)\b/i,
            /\b(wa)\b(?:\s*[:=@\-_]|\s+(?:me|number|msg|chat|on|call)\b)/i,
            /\bwa\s*:\s*[0-9+]+/i,
        ],

        HANDLES: [
            // Direct username handles like @priyasharma
            /(?:^|\s)@([a-zA-Z0-9_]{3,30})\b/i,
        ],

        EXTERNAL_URL: [
            /https?:\/\/[^\s<]+/i,
            /\b(bit\.ly|tinyurl\.com|goo\.gl|ow\.ly|t\.co|buff\.ly)[\/\s][^\s]*/i,
            /\bwww\.[a-zA-Z0-9\-]+\.[a-zA-Z]{2,}/i,
        ],

        PAYMENT_DIVERSION: [
            /\b[a-zA-Z0-9.\-_]{3,}@(okhdfcbank|okaxis|oksbi|okicici|paytm|upi|ybl|ibl|axl)\b/i,
            /\b(upi|gpay|google\s*pay|phonepe|paytm|bhim)\b/i,
            /\b(pay\s*(?:me|us|directly|outside|offline))\b/i,
            /\b(bank\s*(?:transfer|account|details))\b/i,
            /\b(neft|rtgs|imps|ifsc|account\s*number)\b/i,
            /\b(cash\s*(?:offline|on\s*arrival|directly))\b/i,
            /\b(bypass|avoid|skip)\b.*\b(platform|site|pausehour)\b/i,
            /\b(discount\s*(?:if\s*we\s*talk|outside|directly))\b/i,
        ],
    };

    // Safe tokens to scrub before running digit checks so genuine questions aren't blocked:
    function scrubSafeTokens(text) {
        return text
            // ISO & common date formats
            .replace(/\b\d{4}[-/.]\d{1,2}[-/.]\d{1,2}\b/g, ' ')
            .replace(/\b\d{1,2}[-/.]\d{1,2}[-/.]\d{2,4}\b/g, ' ')
            // Booking reference codes
            .replace(/#?PH-[\w-]+/gi, ' ')
            // Prices and currency values
            .replace(/(?:₹|rs\.?|inr)\s*[\d,]+/gi, ' ')
            // Common listing quantities
            .replace(/\b\d+\s*(?:guests?|people|adults?|children|kids|nights?|days?|bedrooms?|bathrooms?|rooms?|hrs?|hours?|mins?|minutes?|bhk)\b/gi, ' ')
            // Time expressions
            .replace(/\b\d{1,2}:\d{2}\s*(?:am|pm)?\b/gi, ' ')
            .replace(/\b\d{1,2}\s*(?:am|pm)\b/gi, ' ');
    }

    /**
     * Primary moderation analysis function.
     * Returns: { level: 0|2, blocked: boolean, primaryType?: string, message?: string }
     */
    function analyze(text) {
        if (!text || typeof text !== 'string' || text.trim().length === 0) {
            return { level: 0, blocked: false, violations: [] };
        }

        const raw = text.trim();
        const scrubbed = scrubSafeTokens(raw);
        const wordsToDigits = normalizeWordsToDigits(scrubbed);
        const normalizedEmail = normalizeEmailObfuscation(raw);

        // 1. Phone number check
        for (const pattern of PATTERNS.PHONE) {
            if (pattern.test(scrubbed) || pattern.test(wordsToDigits)) {
                return {
                    level: 2,
                    blocked: true,
                    primaryType: 'phone',
                    message: getBlockMessage('phone'),
                };
            }
        }

        // 2. Email check
        for (const pattern of PATTERNS.EMAIL) {
            if (pattern.test(raw) || pattern.test(normalizedEmail)) {
                return {
                    level: 2,
                    blocked: true,
                    primaryType: 'email',
                    message: getBlockMessage('email'),
                };
            }
        }

        // 3. Instagram check
        for (const pattern of PATTERNS.INSTAGRAM) {
            if (pattern.test(raw)) {
                return {
                    level: 2,
                    blocked: true,
                    primaryType: 'instagram',
                    message: getBlockMessage('instagram'),
                };
            }
        }

        // 4. Telegram check
        for (const pattern of PATTERNS.TELEGRAM) {
            if (pattern.test(raw)) {
                return {
                    level: 2,
                    blocked: true,
                    primaryType: 'telegram',
                    message: getBlockMessage('telegram'),
                };
            }
        }

        // 5. LinkedIn check
        for (const pattern of PATTERNS.LINKEDIN) {
            if (pattern.test(raw)) {
                return {
                    level: 2,
                    blocked: true,
                    primaryType: 'linkedin',
                    message: getBlockMessage('linkedin'),
                };
            }
        }

        // 6. Facebook check
        for (const pattern of PATTERNS.FACEBOOK) {
            if (pattern.test(raw)) {
                return {
                    level: 2,
                    blocked: true,
                    primaryType: 'facebook',
                    message: getBlockMessage('facebook'),
                };
            }
        }

        // 7. WhatsApp check
        for (const pattern of PATTERNS.WHATSAPP) {
            if (pattern.test(raw)) {
                return {
                    level: 2,
                    blocked: true,
                    primaryType: 'whatsapp',
                    message: getBlockMessage('whatsapp'),
                };
            }
        }

        // 8. Handles (@username)
        for (const pattern of PATTERNS.HANDLES) {
            if (pattern.test(raw)) {
                return {
                    level: 2,
                    blocked: true,
                    primaryType: 'handle',
                    message: getBlockMessage('handle'),
                };
            }
        }

        // 9. External URLs
        for (const pattern of PATTERNS.EXTERNAL_URL) {
            if (pattern.test(raw)) {
                return {
                    level: 2,
                    blocked: true,
                    primaryType: 'external_url',
                    message: getBlockMessage('external_url'),
                };
            }
        }

        // 10. Payment Diversion & Offline Bypass
        for (const pattern of PATTERNS.PAYMENT_DIVERSION) {
            if (pattern.test(raw)) {
                return {
                    level: 2,
                    blocked: true,
                    primaryType: 'payment_diversion',
                    message: getBlockMessage('payment_diversion'),
                };
            }
        }

        return { level: 0, blocked: false, violations: [] };
    }

    function getBlockMessage(type) {
        const messages = {
            phone: 'Sharing mobile numbers or phone contacts is strictly prohibited on PauseHour for your safety and protection.',
            email: 'Sharing personal email addresses is strictly prohibited. Keep all communication within PauseHour.',
            instagram: 'Sharing Instagram IDs, handles, or links is strictly prohibited. Please communicate exclusively via PauseHour.',
            telegram: 'Sharing Telegram handles or links is strictly prohibited. All communication must stay on PauseHour.',
            linkedin: 'Sharing LinkedIn profiles or external networking IDs is strictly prohibited on PauseHour.',
            facebook: 'Sharing Facebook or Messenger details is not permitted. Keep all communication on PauseHour.',
            whatsapp: 'Sharing WhatsApp contacts or links is strictly prohibited. All messaging must occur on PauseHour.',
            handle: 'Personal handles or usernames (@handle) cannot be shared. All communication must stay on PauseHour.',
            external_url: 'External links and website URLs are not allowed. For your security, stay within PauseHour.',
            payment_diversion: 'Direct offline payments and diversion details are strictly prohibited. All bookings must be completed through PauseHour.',
        };
        return messages[type] || 'Sharing personal contact details or external accounts is strictly prohibited to protect your safety.';
    }

    // ── Track user violations ───────────────────────────────
    const VIOLATION_KEY = 'ph_msg_violations';

    function recordViolation(userId, conversationId, type) {
        try {
            const violations = JSON.parse(localStorage.getItem(VIOLATION_KEY) || '{}');
            const key = `${userId}_${conversationId}`;
            if (!violations[key]) violations[key] = { count: 0, types: [], lastAt: null };
            violations[key].count++;
            violations[key].types.push(type);
            violations[key].lastAt = new Date().toISOString();
            localStorage.setItem(VIOLATION_KEY, JSON.stringify(violations));

            if (violations[key].count >= 3) {
                return { escalate: true, count: violations[key].count };
            }
        } catch (e) {}
        return { escalate: false };
    }

    function getViolationCount(userId, conversationId) {
        try {
            const violations = JSON.parse(localStorage.getItem(VIOLATION_KEY) || '{}');
            const key = `${userId}_${conversationId}`;
            return violations[key]?.count || 0;
        } catch { return 0; }
    }

    return {
        analyze,
        recordViolation,
        getViolationCount,
        getBlockMessage,
    };

})();

// Make available globally
if (typeof window !== 'undefined') {
    window.PH_MODERATION = PH_MODERATION;
}
if (typeof module !== 'undefined' && module.exports) {
    module.exports = PH_MODERATION;
}

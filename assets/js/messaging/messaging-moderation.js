// ============================================================
// PauseHour — Messaging Moderation Engine
// messaging-moderation.js
//
// PURPOSE: Detect contact information, payment diversion
// attempts, and other policy violations in messages.
//
// This is a client-side FIRST LINE OF DEFENSE.
// The real backend runs identical (and stricter) patterns.
// Never rely solely on this client-side moderation.
// ============================================================

const PH_MODERATION = (function () {

    // ── Detection Patterns ─────────────────────────────────
    // Designed to catch obfuscated attempts, not just obvious ones.

    const PATTERNS = {

        // Indian phone numbers in many formats:
        // +91 98765 43210  |  9876543210  |  98765 43210
        // nine eight seven...  |  +919876543210
        PHONE: [
            /(\+91[\s\-]?)?[6-9]\d{4}[\s\-]?\d{5}/g,
            /(\+91[\s\-]?)?\d{10}/g,
            /\b(zero|one|two|three|four|five|six|seven|eight|nine)[\s,\-]{0,3}(zero|one|two|three|four|five|six|seven|eight|nine)[\s,\-]{0,3}(zero|one|two|three|four|five|six|seven|eight|nine)[\s,\-]{0,3}(zero|one|two|three|four|five|six|seven|eight|nine)[\s,\-]{0,3}(zero|one|two|three|four|five|six|seven|eight|nine)/gi,
        ],

        // Email addresses — including obfuscated versions:
        // user@domain.com  |  user at domain dot com  |  user[at]domain
        EMAIL: [
            /[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}/g,
            /\b\w+\s+(at|@)\s+\w+\s+(dot|\.)\s+\w+/gi,
            /\b\w+\[at\]\w+/gi,
        ],

        // External URLs — any http/https link or known shorteners
        URL: [
            /https?:\/\/[^\s<]+/gi,
            /\b(bit\.ly|tinyurl|goo\.gl|ow\.ly|t\.co|wa\.me|l\.instagram|fb\.me|buff\.ly)[\/\s][^\s]*/gi,
            /\bwww\.[a-zA-Z0-9\-]+\.[a-zA-Z]{2,}/gi,
        ],

        // WhatsApp / Telegram / Instagram / Social
        SOCIAL: [
            /\b(whatsapp|whats app|watsapp|wa)\b/gi,
            /\b(telegram|tele gram)\b/gi,
            /\b(instagram|insta|ig)\b.*?\b(handle|id|me|at|dm)\b/gi,
            /\bsend\b.*?\b(dm|message|msg)\b/gi,
            /\b(facebook|fb)\s*(messenger|chat|me)\b/gi,
            /\bsignal\s*(app|me|number)\b/gi,
            /\bline\s*app\b/gi,
        ],

        // UPI / Bank payment diversion attempts
        PAYMENT_DIVERSION: [
            /\b(upi|gpay|google\s*pay|phonepe|paytm|bhim)\b/gi,
            /\b(pay\s*(me|us|directly|outside|offline))\b/gi,
            /\b(bank\s*(transfer|account|details))\b/gi,
            /\b(neft|rtgs|imps)\b/gi,
            /\b(account\s*number|ifsc|bank\s*code)\b/gi,
            /\b(send\s*(money|cash|payment|amount))\b/gi,
            /\b(i.ll\s*give\s*you\s*a\s*discount)\b/gi,
            /\b(bypass|avoid|skip)\b.*\b(platform|site|pausehour)\b/gi,
        ],
    };

    // Safe phrases that might match phone/number patterns but are fine:
    const SAFE_PHRASES = [
        /\b(\d+)\s*(guests?|people|adults?|children|nights?|bedrooms?|bathrooms?|hours?|minutes?|days?|rooms?)\b/gi,
        /\b(checkout|check-out|check-in|check in|check out)\b/gi,
    ];

    // ── Analysis Result Type ────────────────────────────────
    // Returns: { level: 0|1|2, violations: [], safeText: string }
    // Level 0: Clean
    // Level 1: Warned (soft violations — show warning but allow)
    // Level 2: Blocked (hard violations — do not send)

    function analyze(text) {
        if (!text || text.trim().length === 0) {
            return { level: 0, violations: [], blocked: false };
        }

        const violations = [];
        const normalizedText = text.toLowerCase();

        // Check hard-block patterns
        const hardViolations = [
            ...findViolations(text, PATTERNS.PHONE, 'phone'),
            ...findViolations(text, PATTERNS.EMAIL, 'email'),
            ...findViolations(text, PATTERNS.PAYMENT_DIVERSION, 'payment_diversion'),
        ];

        // Check soft-warn patterns
        const softViolations = [
            ...findViolations(text, PATTERNS.SOCIAL, 'social'),
            ...findViolations(text, PATTERNS.URL, 'external_url'),
        ];

        // Filter out safe phrases from hard violations
        const filteredHard = hardViolations.filter(v => {
            return !SAFE_PHRASES.some(safe => safe.test(text));
        });

        // Reset stateful regex
        SAFE_PHRASES.forEach(p => p.lastIndex = 0);

        if (filteredHard.length > 0) {
            return {
                level: 2,
                blocked: true,
                violations: filteredHard,
                primaryType: filteredHard[0].type,
                message: getBlockMessage(filteredHard[0].type),
            };
        }

        if (softViolations.length > 0) {
            return {
                level: 1,
                blocked: false,
                violations: softViolations,
                primaryType: softViolations[0].type,
                message: 'For everyone\'s safety, keep communication within PauseHour.',
            };
        }

        return { level: 0, blocked: false, violations: [] };
    }

    function findViolations(text, patterns, type) {
        const found = [];
        for (const pattern of patterns) {
            // Reset regex state
            pattern.lastIndex = 0;
            let match;
            while ((match = pattern.exec(text)) !== null) {
                found.push({ type, matched: match[0] });
                pattern.lastIndex = match.index + 1; // avoid infinite loop on zero-width
            }
        }
        return found;
    }

    function getBlockMessage(type) {
        const messages = {
            phone: 'Phone numbers are not allowed in messages. For your safety, keep communication on PauseHour.',
            email: 'Email addresses are not allowed in messages. Use PauseHour messaging to stay protected.',
            payment_diversion: 'Payments must go through PauseHour to keep you protected. Do not share payment details outside the platform.',
            social: 'Please use PauseHour messaging rather than external platforms.',
            external_url: 'External links are not allowed. For your safety, keep all communication on PauseHour.',
        };
        return messages[type] || 'This message could not be sent. For everyone\'s safety, keep communication and payments on PauseHour.';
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

            // Level 3 escalation if > 3 violations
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

    // ── Public API ──────────────────────────────────────────
    return {
        analyze,
        recordViolation,
        getViolationCount,
    };

})();

// Make available globally
window.PH_MODERATION = PH_MODERATION;

// ============================================================
// PauseHour — Discount Engine (Single Source of Truth)
// All discounts across the platform read from this module.
// ============================================================
window.DiscountEngine = {

    // Single source of truth — loaded from localStorage
    data: [],

    // ── Initialisation ─────────────────────────────────────
    init() {
        this.load();
    },

    load() {
        try {
            const stored = localStorage.getItem('ph_global_discounts');
            if (stored) {
                this.data = JSON.parse(stored);
                // Migrate older records that are missing new fields
                this.data = this.data.map(d => this._migrate(d));
            } else {
                this.data = this.getDefaults();
                this.save();
            }
        } catch (e) {
            console.error('DiscountEngine: Failed to load discounts', e);
            this.data = this.getDefaults();
        }
    },

    // Backwards-compatible migration for old records
    _migrate(d) {
        return {
            priority: this.getPriorityScore(d.type),
            analytics: { bookings: 0, revenue: 0, avgStay: 2 },
            conditions: {},
            couponCode: d.couponCode || '',
            ...d,
        };
    },

    // ── Defaults ───────────────────────────────────────────
    getDefaults() {
        return [];
    },

    // ── Persistence ────────────────────────────────────────
    save() {
        try {
            localStorage.setItem('ph_global_discounts', JSON.stringify(this.data));
            window.dispatchEvent(new CustomEvent('discountsUpdated', { detail: { source: 'engine' } }));
        } catch (e) {
            console.error('DiscountEngine: Failed to save', e);
        }
    },

    // ── ID Generation ──────────────────────────────────────
    generateId() {
        return 'DISC-' + Math.random().toString(36).substr(2, 6).toUpperCase();
    },

    // ── CRUD ───────────────────────────────────────────────
    addDiscount(config) {
        const discount = {
            id: this.generateId(),
            status: 'inactive',
            priority: this.getPriorityScore(config.type || 'STAY_LENGTH'),
            analytics: { bookings: 0, revenue: 0, avgStay: 2 },
            conditions: {},
            ...config,
        };
        this.data.push(discount);
        this.save();
        return discount;
    },

    updateDiscount(id, updates) {
        const idx = this.data.findIndex(d => d.id === id);
        if (idx !== -1) {
            this.data[idx] = { ...this.data[idx], ...updates };
            this.save();
        }
    },

    updateCondition(id, field, value) {
        const discount = this.data.find(d => d.id === id);
        if (discount) {
            const conditions = { ...discount.conditions, [field]: value };
            this.updateDiscount(id, { conditions });
        }
    },

    removeDiscount(id) {
        this.data = this.data.filter(d => d.id !== id);
        this.save();
    },

    toggleStatus(id) {
        const discount = this.data.find(d => d.id === id);
        if (discount) {
            this.updateDiscount(id, { status: discount.status === 'active' ? 'inactive' : 'active' });
        }
    },

    // ── Priority System ────────────────────────────────────
    // Higher score = wins conflict
    getPriorityScore(type) {
        const scores = {
            'SEASONAL':   5,
            'OCCUPANCY':  4,
            'TIMING':     3,
            'STAY_LENGTH':2,
            'GUEST':      1,
        };
        return scores[type] || 0;
    },

    // ── Conflict Resolution ────────────────────────────────
    // Given a list of applicable discounts, returns { winner, others, reason }
    resolveConflict(discounts) {
        if (!discounts || discounts.length === 0) return null;
        if (discounts.length === 1) return { winner: discounts[0], others: [], reason: null };

        const sorted = [...discounts].sort((a, b) => {
            if (b.priority !== a.priority) return b.priority - a.priority;
            return b.percentage - a.percentage;
        });

        const winner = sorted[0];
        const others = sorted.slice(1);
        const reasonMap = {
            'SEASONAL':   'Seasonal promotions take top priority.',
            'OCCUPANCY':  'Occupancy boost is active for this date.',
            'TIMING':     'Timing discount overrides stay-length rules.',
            'STAY_LENGTH':'Stay length discount applies.',
            'GUEST':      'Guest-specific discount applies.',
        };

        return {
            winner,
            others,
            reason: reasonMap[winner.type] || 'Highest priority discount applied.',
        };
    },

    // ── Context-aware applicability ────────────────────────
    // context = { nights, advanceDays, guestType, dateStr }
    getApplicableDiscounts(context = {}) {
        const { nights, advanceDays, guestType, dateStr } = context;
        return this.data.filter(d => {
            if (d.status !== 'active') return false;
            const c = d.conditions || {};

            switch (d.type) {
                case 'STAY_LENGTH':
                    if (nights === undefined) return false;
                    return nights >= (c.minNights || 1);

                case 'TIMING':
                    if (advanceDays === undefined) return false;
                    if (d.subType === 'EARLY_BIRD') return advanceDays >= (c.advanceDaysMin || 30);
                    if (d.subType === 'LAST_MINUTE') return advanceDays <= (c.advanceDaysMax || 7);
                    // Legacy
                    if (c.advanceDaysMin) return advanceDays >= c.advanceDaysMin;
                    if (c.advanceDaysMax) return advanceDays <= c.advanceDaysMax;
                    return false;

                case 'GUEST':
                    if (!guestType) return false;
                    return c.target === guestType;

                case 'SEASONAL':
                    if (!dateStr || !c.startDate || !c.endDate) return false;
                    return dateStr >= c.startDate && dateStr <= c.endDate;

                case 'OCCUPANCY':
                    if (!dateStr || !c.applicableDays || c.applicableDays.length === 0) return false;
                    const dow = new Date(dateStr).getDay();
                    const daysMap = { 0:'Sun', 1:'Mon', 2:'Tue', 3:'Wed', 4:'Thu', 5:'Fri', 6:'Sat' };
                    return c.applicableDays.includes(daysMap[dow]);

                default:
                    return false;
            }
        });
    },

    // ── Calendar-level: best discount for a single date ────
    // Only SEASONAL and OCCUPANCY can be determined from a date alone
    getNightlyDiscountForDate(dateStr) {
        const d = new Date(dateStr);
        const dayOfWeek = d.getDay();
        const daysMap = { 0:'Sun', 1:'Mon', 2:'Tue', 3:'Wed', 4:'Thu', 5:'Fri', 6:'Sat' };

        const applicable = this.data.filter(discount => {
            if (discount.status !== 'active') return false;
            const c = discount.conditions || {};

            if (discount.type === 'SEASONAL') {
                if (c.startDate && c.endDate) {
                    return dateStr >= c.startDate && dateStr <= c.endDate;
                }
            }
            if (discount.type === 'OCCUPANCY') {
                if (c.applicableDays && c.applicableDays.length > 0) {
                    return c.applicableDays.includes(daysMap[dayOfWeek]);
                }
            }
            return false;
        });

        if (applicable.length === 0) return null;
        const resolved = this.resolveConflict(applicable);
        return resolved ? resolved.winner : null;
    },

    // ── Quick counts ───────────────────────────────────────
    getActiveCount() {
        return this.data.filter(d => d.status === 'active').length;
    },

    getCountByType(type) {
        return this.data.filter(d => d.type === type).length;
    },

    getActiveCountByType(type) {
        return this.data.filter(d => d.type === type && d.status === 'active').length;
    },
};

window.DiscountEngine.init();

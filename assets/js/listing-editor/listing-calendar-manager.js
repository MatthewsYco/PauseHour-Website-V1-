// ============================================================
// PauseHour — Calendar Management System
// Extends the Partner Dashboard Calendar tab.
// All data persisted to localStorage under 'ph_cal_*' keys.
// ============================================================

const CAL = (function () {

    // ── Properties Portfolio Registry ───────────────────────
    // ── HTML Escaping Helper ─────────────────────────────────
    function escapeHtml(str) {
        if (!str) return '';
        return String(str).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
    }

    // ── Properties Portfolio Registry ───────────────────────
    const PROPERTIES = {
        somajiguda: {
            id: 'somajiguda',
            name: 'Somajiguda Executive Suite',
            shortName: 'Somajiguda',
            basePrice: 12500,
            weekendAdj: 15,
            weekendType: 'percent',
            location: 'Somajiguda, Hyderabad',
            coverImage: 'https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&q=80&w=800',
            minNights: 1,
            maxGuests: 3,
            discounts: [
                { id: 'weekly', name: 'Weekly Stay Discount', minNights: 7, percentage: 10, status: 'active', desc: 'Applies to reservations of 7+ nights' },
                { id: 'monthly', name: 'Monthly Stay Discount', minNights: 28, percentage: 20, status: 'active', desc: 'Applies to long stays of 28+ nights' },
                { id: 'earlyBird', name: 'Early Bird Promotion', daysAdvance: 30, percentage: 15, status: 'active', desc: 'Booked 30+ days in advance' },
                { id: 'lastMinute', name: 'Last Minute Deal', hoursBefore: 48, percentage: 10, status: 'active', desc: 'Booked within 48 hours of check-in' }
            ]
        },
        azure: {
            id: 'azure',
            name: 'The Azure Infinity Pool Villa',
            shortName: 'Azure Villa',
            basePrice: 16500,
            weekendAdj: 20,
            weekendType: 'percent',
            location: 'Jubilee Hills, Hyderabad',
            coverImage: 'https://images.unsplash.com/photo-1580587771525-78b9dba3b914?auto=format&fit=crop&q=80&w=800',
            minNights: 2,
            maxGuests: 8,
            discounts: [
                { id: 'weekly', name: 'Weekly Stay Discount', minNights: 7, percentage: 12, status: 'active', desc: 'Applies to reservations of 7+ nights' },
                { id: 'monthly', name: 'Monthly Stay Discount', minNights: 28, percentage: 25, status: 'active', desc: 'Applies to long stays of 28+ nights' },
                { id: 'earlyBird', name: 'Early Bird Promotion', daysAdvance: 30, percentage: 10, status: 'active', desc: 'Booked 30+ days in advance' },
                { id: 'lastMinute', name: 'Last Minute Deal', hoursBefore: 48, percentage: 15, status: 'active', desc: 'Booked within 48 hours of check-in' }
            ]
        },
        falaknuma: {
            id: 'falaknuma',
            name: 'Royal Falaknuma Luxury Estate',
            shortName: 'Falaknuma',
            basePrice: 22000,
            weekendAdj: 15,
            weekendType: 'percent',
            location: 'Banjara Hills, Hyderabad',
            coverImage: 'https://images.unsplash.com/photo-1512918728675-ed5a9ecdebfd?auto=format&fit=crop&q=80&w=800',
            minNights: 2,
            maxGuests: 12,
            discounts: [
                { id: 'weekly', name: 'Weekly Stay Discount', minNights: 7, percentage: 15, status: 'active', desc: 'Applies to reservations of 7+ nights' },
                { id: 'monthly', name: 'Monthly Stay Discount', minNights: 28, percentage: 30, status: 'active', desc: 'Applies to long stays of 28+ nights' },
                { id: 'earlyBird', name: 'Early Bird Promotion', daysAdvance: 30, percentage: 20, status: 'active', desc: 'Booked 30+ days in advance' },
                { id: 'lastMinute', name: 'Last Minute Deal', hoursBefore: 48, percentage: 10, status: 'active', desc: 'Booked within 48 hours of check-in' }
            ]
        },
        goa: {
            id: 'goa',
            name: 'Goa Beachfront Retreat',
            shortName: 'Goa Retreat',
            basePrice: 11000,
            weekendAdj: 25,
            weekendType: 'percent',
            location: 'Candolim, Goa',
            coverImage: 'https://images.unsplash.com/photo-1540555700478-4be289fbecef?auto=format&fit=crop&q=80&w=800',
            minNights: 2,
            maxGuests: 6,
            discounts: [
                { id: 'weekly', name: 'Weekly Stay Discount', minNights: 7, percentage: 10, status: 'active', desc: 'Applies to reservations of 7+ nights' },
                { id: 'monthly', name: 'Monthly Stay Discount', minNights: 28, percentage: 20, status: 'active', desc: 'Applies to long stays of 28+ nights' },
                { id: 'earlyBird', name: 'Early Bird Promotion', daysAdvance: 30, percentage: 15, status: 'active', desc: 'Booked 30+ days in advance' },
                { id: 'lastMinute', name: 'Last Minute Deal', hoursBefore: 48, percentage: 12, status: 'active', desc: 'Booked within 48 hours of check-in' }
            ]
        },
    };

    // ── Real Platform Bookings (Synchronized with Bookings & Overview) ────
    const RESERVATIONS = [
        {
            id: 'BK-2026-SOM01',
            propertyId: 'somajiguda',
            propertyName: 'Somajiguda Executive Suite',
            guestName: 'Vikramaditya Rao',
            guestInitials: 'VR',
            status: 'Confirmed',
            checkIn: '2026-09-14',
            checkOut: '2026-09-17',
            nights: 3,
            adults: 2, children: 0, infants: 0, pets: 0,
            baseAmount: 37500,
            cleaningFee: 1500,
            platformFee: 2250,
            totalPaid: 41250,
            paymentStatus: 'Paid',
            phone: '+91 98450 12345',
            email: 'vikram.rao@example.com',
            source: 'PauseHour Direct',
            createdOn: '2026-09-05',
            notes: 'Corporate suite stay with workspace requirements.',
        },
        {
            id: 'BK-2026-PAST02',
            propertyId: 'falaknuma',
            propertyName: 'Royal Falaknuma Luxury Estate',
            guestName: 'Siddharth Jain',
            guestInitials: 'SJ',
            status: 'Completed',
            checkIn: '2026-09-10',
            checkOut: '2026-09-12',
            nights: 2,
            adults: 2, children: 0, infants: 0, pets: 0,
            baseAmount: 45000,
            cleaningFee: 0,
            platformFee: 4000,
            totalPaid: 49000,
            paymentStatus: 'Paid',
            phone: '+91 98234 56789',
            email: 'siddharth.j@example.com',
            source: 'PauseHour Direct',
            createdOn: '2026-09-02',
            notes: 'VIP heritage estate booking.',
        },
        {
            id: 'BK-2026-PAST01',
            propertyId: 'azure',
            propertyName: 'The Azure Infinity Pool Villa',
            guestName: 'Kavita Rao',
            guestInitials: 'KR',
            status: 'Completed',
            checkIn: '2026-09-22',
            checkOut: '2026-09-25',
            nights: 3,
            adults: 4, children: 0, infants: 0, pets: 0,
            baseAmount: 50000,
            cleaningFee: 0,
            platformFee: 4000,
            totalPaid: 54000,
            paymentStatus: 'Paid',
            phone: '+91 97123 45678',
            email: 'kavita.rao@example.com',
            source: 'PauseHour Direct',
            createdOn: '2026-09-10',
            notes: 'Family stay with infinity pool access.',
        },
        {
            id: 'BK-2026-CANC01',
            propertyId: 'goa',
            propertyName: 'Goa Beachfront Retreat',
            guestName: 'Rohan Mehra',
            guestInitials: 'RM',
            status: 'Cancelled',
            checkIn: '2026-09-28',
            checkOut: '2026-09-30',
            nights: 2,
            adults: 2, children: 0, infants: 0, pets: 0,
            baseAmount: 22000,
            cleaningFee: 0,
            platformFee: 2000,
            totalPaid: 24000,
            paymentStatus: 'Refunded',
            phone: '+91 98987 65432',
            email: 'rohan.m@example.com',
            source: 'PauseHour Direct',
            createdOn: '2026-09-12',
            notes: 'Rescheduled trip.',
        },
        {
            id: 'BK-2026-0J76M4ZC',
            propertyId: 'somajiguda',
            propertyName: 'Somajiguda Executive Suite',
            guestName: 'Ganesh Die',
            guestInitials: 'GD',
            status: 'Confirmed',
            checkIn: '2026-10-05',
            checkOut: '2026-10-09',
            nights: 4,
            adults: 2, children: 0, infants: 0, pets: 0,
            baseAmount: 52000,
            cleaningFee: 2000,
            platformFee: 3490,
            totalPaid: 57490,
            paymentStatus: 'Paid',
            phone: '+91 91234 56780',
            email: 'ganesh.die@example.com',
            source: 'PauseHour Direct',
            createdOn: '2026-09-18',
            notes: 'Executive corporate stay.',
        },
        {
            id: 'BK-2026-00QVFW9C',
            propertyId: 'somajiguda',
            propertyName: 'Somajiguda Executive Suite',
            guestName: 'PauseHour Ltd',
            guestInitials: 'PH',
            status: 'Confirmed',
            checkIn: '2026-10-13',
            checkOut: '2026-10-15',
            nights: 2,
            adults: 1, children: 0, infants: 0, pets: 0,
            baseAmount: 26000,
            cleaningFee: 1000,
            platformFee: 1745,
            totalPaid: 28745,
            paymentStatus: 'Paid',
            phone: '+91 90000 11223',
            email: 'corporate@pausehour.com',
            source: 'PauseHour Direct',
            createdOn: '2026-09-19',
            notes: 'Team retreat stay.',
        },
        {
            id: 'BK-2026-0HWGZBNH',
            propertyId: 'azure',
            propertyName: 'The Azure Infinity Pool Villa',
            guestName: 'Alex Morgan',
            guestInitials: 'AM',
            status: 'Confirmed',
            checkIn: '2026-10-15',
            checkOut: '2026-10-18',
            nights: 3,
            adults: 2, children: 0, infants: 0, pets: 0,
            baseAmount: 34000,
            cleaningFee: 0,
            platformFee: 3166,
            totalPaid: 37166,
            paymentStatus: 'Paid',
            phone: '+91 98888 77665',
            email: 'alex.m@example.com',
            source: 'PauseHour Direct',
            createdOn: '2026-09-20',
            notes: 'Weekend pool getaway.',
        },
        {
            id: 'BK-2026-NOV01',
            propertyId: 'somajiguda',
            propertyName: 'Somajiguda Executive Suite',
            guestName: 'Meera Nambiar',
            guestInitials: 'MN',
            status: 'Confirmed',
            checkIn: '2026-11-06',
            checkOut: '2026-11-09',
            nights: 3,
            adults: 2, children: 0, infants: 0, pets: 0,
            baseAmount: 37500,
            cleaningFee: 1500,
            platformFee: 2250,
            totalPaid: 41250,
            paymentStatus: 'Paid',
            phone: '+91 98111 22334',
            email: 'meera.n@example.com',
            source: 'PauseHour Direct',
            createdOn: '2026-09-25',
            notes: 'Business conference stay.',
        },
        {
            id: 'BK-2026-NOV02',
            propertyId: 'azure',
            propertyName: 'The Azure Infinity Pool Villa',
            guestName: 'Priya Sengupta',
            guestInitials: 'PS',
            status: 'Confirmed',
            checkIn: '2026-11-12',
            checkOut: '2026-11-16',
            nights: 4,
            adults: 4, children: 0, infants: 0, pets: 0,
            baseAmount: 66000,
            cleaningFee: 2000,
            platformFee: 4500,
            totalPaid: 72500,
            paymentStatus: 'Paid',
            phone: '+91 98222 33445',
            email: 'priya.s@example.com',
            source: 'PauseHour Direct',
            createdOn: '2026-09-28',
            notes: 'Family poolside villa getaway.',
        },
    ];

    // ── Storage keys ───────────────────────────────────────
    const KEYS = {
        settings:    'ph_cal_settings',
        pricing:     'ph_cal_pricing',
        fees:        'ph_cal_fees',
        discounts:   'ph_cal_discounts',
        availability:'ph_cal_availability',
        cancellation:'ph_cal_cancellation',
        blockedDates:'ph_cal_blocked_dates',
        specialDates:'ph_cal_special_dates',
        seasonalPricing:'ph_cal_seasonal_pricing',
    };

    // ── Defaults ────────────────────────────────────────────
    const DEFAULTS = {
        pricing: {
            basePrice: 12500,
            weekendType: 'percent',   // 'percent' | 'fixed'
            weekendAdj: 15,           // +15% or +₹N
            smartPricing: false,
        },
        fees: {
            extraGuestFee: 1000,
            extraGuestAfter: 2,
        },
        availability: {
            minNights: 1,
            maxNights: 365,
            checkinDays: [0,1,2,3,4,5,6],   // all
            checkoutDays: [0,1,2,3,4,5,6],
        },
        cancellation: {
            policy: 'flexible',
        },
    };

    // ── Date Normalizer Helper ──────────────────────────────
    function normalizeDateStr(dStr, fallbackYear) {
        if (!dStr) return null;
        if (/^\d{4}-\d{2}-\d{2}/.test(dStr)) return dStr.slice(0, 10);
        const months = { jan:1, feb:2, mar:3, apr:4, may:5, jun:6, jul:7, aug:8, sep:9, oct:10, nov:11, dec:12 };
        const parts = String(dStr).trim().split(/\s+/);
        if (parts.length >= 2) {
            let day = parseInt(parts[0]);
            let mon = months[parts[1].slice(0, 3).toLowerCase()];
            let yr = parts[2] ? parseInt(parts[2]) : (fallbackYear || new Date().getFullYear());
            if (day && mon) {
                return `${yr}-${String(mon).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
            }
        }
        return null;
    }

    // ── Unified Reservations Provider ───────────────────────
    function getAllReservations() {
        const all = [...RESERVATIONS];

        // 1. Merge live bookings from Bookings Engine
        if (window.PH_BOOKINGS && typeof window.PH_BOOKINGS.getBookings === 'function') {
            try {
                const liveBookings = window.PH_BOOKINGS.getBookings();
                liveBookings.forEach(lb => {
                    if (!lb || !lb.id) return;
                    if (all.some(b => b.id === lb.id)) return;

                    let cin = normalizeDateStr(lb.checkIn, state.year);
                    let cout = normalizeDateStr(lb.checkOut, state.year);
                    if (!cin || !cout) return;

                    let propId = lb.propertyId || '';
                    if (!propId) {
                        const title = (lb.listingName || lb.title || '').toLowerCase();
                        if (title.includes('somajiguda')) propId = 'somajiguda';
                        else if (title.includes('azure')) propId = 'azure';
                        else if (title.includes('falaknuma')) propId = 'falaknuma';
                        else if (title.includes('goa')) propId = 'goa';
                        else propId = state.selectedProperty;
                    }

                    all.push({
                        id: lb.id,
                        propertyId: propId,
                        propertyName: lb.listingName || (PROPERTIES[propId] ? PROPERTIES[propId].name : 'Curated Space'),
                        guestName: lb.guestName || 'Guest',
                        guestInitials: (lb.guestName || 'G').split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase(),
                        status: lb.status || 'Confirmed',
                        checkIn: cin,
                        checkOut: cout,
                        nights: parseInt(lb.nights) || 2,
                        adults: parseInt(lb.guests) || 2,
                        children: 0, infants: 0, pets: 0,
                        baseAmount: parseInt(String(lb.amount || '').replace(/[^0-9]/g, '')) || 25000,
                        cleaningFee: 1500,
                        platformFee: 2000,
                        totalPaid: parseInt(String(lb.amount || '').replace(/[^0-9]/g, '')) || 28500,
                        paymentStatus: 'Paid',
                        phone: '+91 98765 43210',
                        email: 'guest@example.com',
                        source: 'PauseHour Direct',
                        createdOn: lb.createdAt || '2026-09-20',
                        notes: 'Platform reservation'
                    });
                });
            } catch (e) {}
        }

        // 2. Merge local storage bookings (guest checkout)
        try {
            const guestBookings = JSON.parse(localStorage.getItem('pausehour_bookings') || '[]');
            guestBookings.forEach(gb => {
                if (!gb || !gb.id) return;
                if (all.some(b => b.id === gb.id)) return;

                let cin = normalizeDateStr(gb.checkIn, state.year);
                let cout = normalizeDateStr(gb.checkOut, state.year);
                if (!cin || !cout) return;

                let propId = gb.propertyId || '';
                if (!propId) {
                    const title = (gb.title || gb.spaceName || gb.listingName || '').toLowerCase();
                    if (title.includes('somajiguda')) propId = 'somajiguda';
                    else if (title.includes('azure')) propId = 'azure';
                    else if (title.includes('falaknuma')) propId = 'falaknuma';
                    else if (title.includes('goa')) propId = 'goa';
                    else propId = state.selectedProperty;
                }

                all.push({
                    id: gb.id,
                    propertyId: propId,
                    propertyName: gb.title || gb.spaceName || gb.listingName || (PROPERTIES[propId] ? PROPERTIES[propId].name : 'Curated Space'),
                    guestName: gb.guestName || gb.userName || 'Guest',
                    guestInitials: (gb.guestName || 'G').split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase(),
                    status: gb.status === 'upcoming' || !gb.status ? 'Confirmed' : (gb.status.charAt(0).toUpperCase() + gb.status.slice(1)),
                    checkIn: cin,
                    checkOut: cout,
                    nights: gb.nights ? parseInt(gb.nights) : 2,
                    adults: gb.guestCount || 2,
                    children: 0, infants: 0, pets: 0,
                    baseAmount: gb.baseAmount || gb.totalAmount || 25000,
                    cleaningFee: 0,
                    platformFee: 0,
                    totalPaid: gb.totalAmount || gb.price || 25000,
                    paymentStatus: 'Paid',
                    phone: gb.guestPhone || '+91 90000 00000',
                    email: gb.guestEmail || 'guest@example.com',
                    source: 'PauseHour Direct',
                    createdOn: gb.bookedAt ? gb.bookedAt.split('T')[0] : '2026-10-01',
                    notes: gb.specialRequests || 'Direct reservation'
                });
            });
        } catch (e) {}

        return all;
    }

    // ── Dynamic Date Initialization (Always defaults to current date) ──
    const _now = new Date();
    let _initYear = _now.getFullYear();
    let _initMonth = _now.getMonth();
    try {
        const _saved = JSON.parse(sessionStorage.getItem('ph_cal_active_month') || '{}');
        if (typeof _saved.year === 'number' && typeof _saved.month === 'number') {
            _initYear = _saved.year;
            _initMonth = _saved.month;
        }
    } catch (e) {}

    let state = {
        selectedProperty: 'somajiguda',
        year: _initYear,
        month: _initMonth,
        blockedDates: new Set(),
        specialDates: {},   // 'YYYY-MM-DD': { price, note, minNights, maxNights }
        seasonalPricing: [],// [{ name, start, end, price }]
        selectedDateKey: null,
    };

    function getBookingsForDate(key) {
        return getAllReservations().filter(b => {
            if (b.propertyId !== state.selectedProperty) {
                return false;
            }
            return key >= b.checkIn && key < b.checkOut;
        });
    }

    // ── Load from storage ────────────────────────────────────
    function load(key, def) {
        try { const v = localStorage.getItem(KEYS[key]); return v ? JSON.parse(v) : JSON.parse(JSON.stringify(def)); }
        catch { return JSON.parse(JSON.stringify(def)); }
    }
    function save(key, data) {
        try { localStorage.setItem(KEYS[key], JSON.stringify(data)); } catch(e){}
    }

    let cfg = {
        pricing:      load('pricing',     DEFAULTS.pricing),
        fees:         load('fees',        DEFAULTS.fees),
        availability: load('availability',DEFAULTS.availability),
        cancellation: load('cancellation',DEFAULTS.cancellation),
    };

    // Also load blocked / special dates
    try {
        const bd = localStorage.getItem(KEYS.blockedDates);
        if (bd) state.blockedDates = new Set(JSON.parse(bd));
    } catch {}
    try {
        const sd = localStorage.getItem(KEYS.specialDates);
        if (sd) state.specialDates = JSON.parse(sd);
    } catch {}
    try {
        const sp = localStorage.getItem(KEYS.seasonalPricing);
        if (sp) state.seasonalPricing = JSON.parse(sp);
    } catch {}

    function saveBlockedDates() { save('blockedDates', [...state.blockedDates]); }
    function saveSpecialDates()  { save('specialDates', state.specialDates); }
    function saveSeasonalPricing(){ save('seasonalPricing', state.seasonalPricing); }

    // ── Helpers ──────────────────────────────────────────────
    function dateKey(y, m, d) { return `${y}-${String(m+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`; }
    
    function priceForDay(y, m, d) {
        const key = dateKey(y, m, d);
        let price = cfg.pricing.basePrice;
        let isSpecial = false;

        if (state.specialDates[key]) {
            price = state.specialDates[key].price;
            isSpecial = true;
        } else {
            // seasonal
            const ds = new Date(y, m, d);
            for (const s of state.seasonalPricing) {
                const st = new Date(s.start), en = new Date(s.end);
                if (ds >= st && ds <= en) {
                    price = s.price;
                    isSpecial = true;
                    break;
                }
            }
        }
        
        if (!isSpecial) {
            // weekend
            const dow = new Date(y, m, d).getDay();
            const { basePrice, weekendType, weekendAdj } = cfg.pricing;
            if (dow === 0 || dow === 6) {
                price = weekendType === 'percent'
                    ? Math.round(basePrice * (1 + weekendAdj / 100))
                    : basePrice + weekendAdj;
            }
        }
        
        return price;
    }

    const MONTH_NAMES = ['January','February','March','April','May','June','July','August','September','October','November','December'];

    // ────────────────────────────────────────────────────────
    // PROPERTY SELECTOR
    // ────────────────────────────────────────────────────────
    function selectProperty(propId) {
        if (!PROPERTIES[propId]) return;
        state.selectedProperty = propId;
        const prop = PROPERTIES[propId];

        // Sync dropdown element if needed
        const selectEl = document.getElementById('cal-property-select');
        if (selectEl && selectEl.value !== propId) {
            selectEl.value = propId;
        }

        // Live Rate Badges on the Property Selector Bar
        const baseEl = document.getElementById('cal-bar-base-price');
        if (baseEl) {
            baseEl.innerHTML = `₹${prop.basePrice.toLocaleString('en-IN')}<span class="text-xs font-normal text-gray-500">/nt</span>`;
        }

        const wkndEl = document.getElementById('cal-bar-weekend-price');
        if (wkndEl) {
            const wkndPrice = prop.weekendType === 'percent'
                ? Math.round(prop.basePrice * (1 + prop.weekendAdj / 100))
                : prop.basePrice + prop.weekendAdj;
            const adjText = prop.weekendType === 'percent' ? `(+${prop.weekendAdj}%)` : `(+₹${prop.weekendAdj.toLocaleString('en-IN')})`;
            wkndEl.innerHTML = `₹${wkndPrice.toLocaleString('en-IN')}<span class="text-xs font-normal text-gray-500"> ${adjText}</span>`;
        }

        const maxGuestsEl = document.getElementById('cal-bar-max-guests');
        if (maxGuestsEl) {
            maxGuestsEl.textContent = `${prop.maxGuests || 2} Guests`;
        }

        const discLink = document.getElementById('cal-disc-edit-link');
        if (discLink) {
            discLink.href = `listing-editor.html?property=${propId}#section-discounts`;
        }

        // Update sidebar main panel property indicator
        const sidebarPill = document.getElementById('panel-main-prop-pill');
        if (sidebarPill) {
            sidebarPill.textContent = prop.shortName;
        }

        // Set live configuration pricing to match the selected property
        cfg.pricing.basePrice = prop.basePrice;
        cfg.pricing.weekendAdj = prop.weekendAdj;
        cfg.pricing.weekendType = prop.weekendType;

        render();
        refreshMainPanelSummaries();
        showToast(`Showing calendar for ${prop.name}`);
    }

    // ────────────────────────────────────────────────────────
    // CALENDAR RENDER
    // ────────────────────────────────────────────────────────
    function render() {
        const grid  = document.getElementById('cal-grid');
        const label = document.getElementById('cal-month-label');
        if (!grid) return;
        if (label) label.textContent = `${MONTH_NAMES[state.month]} ${state.year}`;

        const firstDow  = new Date(state.year, state.month, 1).getDay();
        const daysInMon = new Date(state.year, state.month + 1, 0).getDate();
        const today     = new Date();
        const todayKey  = dateKey(today.getFullYear(), today.getMonth(), today.getDate());

        let html = '';
        for (let i = 0; i < firstDow; i++) html += '<div class="cal-cell empty"></div>';

        for (let d = 1; d <= daysInMon; d++) {
            const key   = dateKey(state.year, state.month, d);
            const dow   = new Date(state.year, state.month, d).getDay();
            const isToday   = key === todayKey;
            const isBlocked = state.blockedDates.has(key);
            const bookings  = getBookingsForDate(key);
            const isBooked  = bookings.length > 0;
            const firstBk   = isBooked ? bookings[0] : null;
            const isSpecial = !!state.specialDates[key];
            const isSeasonal= isDateSeasonal(state.year, state.month, d);
            const isWeekend = dow === 0 || dow === 6;
            const isPast    = new Date(state.year, state.month, d) < new Date(today.getFullYear(), today.getMonth(), today.getDate());

            const isDatePromo = isDateInPromo(state.year, state.month, d);
            const price = priceForDay(state.year, state.month, d);
            const priceStr = `₹${price.toLocaleString('en-IN')}`;

            let cls = ['cal-cell'];
            if (isPast) cls.push('past');
            if (isBlocked) {
                cls.push('blocked');
            } else if (isBooked) {
                cls.push('booked');
                if (firstBk.status === 'Cancelled') cls.push('cancelled-booking');
            } else {
                if (isSpecial)   cls.push('special');
                if (isSeasonal)  cls.push('seasonal');
                if (isDatePromo) cls.push('special');
                if (isWeekend)   cls.push('weekend');
            }
            if (isToday) cls.push('today');

            let statusMarkup = '';
            if (isBooked) {
                const isCancelled = firstBk.status === 'Cancelled';
                statusMarkup = isCancelled
                    ? `<div class="cal-day-status text-gray-400 font-medium text-[10px]">Cancelled</div>`
                    : `<div class="cal-day-status text-emerald-600 font-semibold text-[10px]">Booked</div>`;
            } else if (isBlocked) {
                statusMarkup = `<div class="cal-day-status text-gray-400 font-medium text-[10px]">Blocked</div>`;
            } else if (isSpecial) {
                statusMarkup = `<div class="cal-day-status text-[#ea580c] font-semibold text-[10px]">Special</div>`;
            } else if (isSeasonal) {
                statusMarkup = `<div class="cal-day-status text-[#ea580c] font-medium text-[10px]">Seasonal</div>`;
            } else if (isDatePromo) {
                let promoText = 'Discount';
                if (window.DiscountEngine && typeof window.DiscountEngine.getNightlyDiscountForDate === 'function') {
                    const rule = window.DiscountEngine.getNightlyDiscountForDate(key);
                    if (rule && rule.percentage) promoText = `${rule.percentage}% off`;
                }
                statusMarkup = `<div class="cal-day-status text-[#ea580c] font-semibold text-[10px]">${promoText}</div>`;
            }

            html += `<div class="${cls.join(' ')}" data-key="${key}" data-day="${d}" onclick="CAL.onDayClick('${key}', ${d})">
                <span class="cal-day-num">${d}</span>
                <div class="mt-auto">
                    <span class="cal-day-price">${isBlocked ? '—' : priceStr}</span>
                    ${statusMarkup}
                </div>
            </div>`;
        }
        grid.innerHTML = html;
    }

    function isDateSeasonal(y, m, d) {
        const ds = new Date(y, m, d);
        return state.seasonalPricing.some(s => {
            const st = new Date(s.start), en = new Date(s.end);
            return ds >= st && ds <= en;
        });
    }

    function isDateInPromo(y, m, d) {
        if (!window.DiscountEngine) return false;
        const key = dateKey(y, m, d);
        return window.DiscountEngine.getNightlyDiscountForDate(key) !== null;
    }

    // ── Day click ────────────────────────────────────────────
    function onDayClick(key, day) {
        state.selectedDateKey = key;
        document.querySelectorAll('.cal-cell').forEach(c => c.classList.remove('selected'));
        const el = document.querySelector(`.cal-cell[data-key="${key}"]`);
        if (el) el.classList.add('selected');

        const bookings = getBookingsForDate(key);
        if (bookings.length > 0) {
            openBookingDetails(bookings[0]);
        } else {
            openDiscounts();
        }
    }

    // ── Navigation ──────────────────────────────────────────
    function shiftMonth(delta) {
        state.month += delta;
        if (state.month > 11) { state.month = 0; state.year++; }
        if (state.month < 0)  { state.month = 11; state.year--; }
        try { sessionStorage.setItem('ph_cal_active_month', JSON.stringify({ year: state.year, month: state.month })); } catch (e) {}
        render();
    }

    function goToday() {
        const t = new Date();
        state.year = t.getFullYear();
        state.month = t.getMonth();
        try { sessionStorage.setItem('ph_cal_active_month', JSON.stringify({ year: state.year, month: state.month })); } catch (e) {}
        render();
    }

    // ────────────────────────────────────────────────────────
    // SIDEBAR PANEL SYSTEM
    // ────────────────────────────────────────────────────────
    let panelStack = ['panel-main']; // stack of panel IDs for back navigation

    function openPanel(id) {
        if (id === 'panel-main') {
            openMainPanel();
            return;
        }

        // Avoid duplicate consecutive entries in stack
        if (panelStack[panelStack.length - 1] === id) {
            document.querySelectorAll('.cal-panel').forEach(p => p.classList.add('hidden'));
            document.getElementById(id)?.classList.remove('hidden');
            return;
        }

        // Clean previous occurrences of id so stack is always linear and deduplicated
        panelStack = panelStack.filter(p => p !== id && p !== 'panel-main');
        panelStack.unshift('panel-main');
        panelStack.push(id);

        document.querySelectorAll('.cal-panel').forEach(p => p.classList.add('hidden'));
        const panel = document.getElementById(id);
        if (panel) {
            panel.classList.remove('hidden');
        }
    }

    function backPanel() {
        if (panelStack.length > 1) {
            panelStack.pop();
        }
        let prev = panelStack[panelStack.length - 1] || 'panel-main';
        let target = document.getElementById(prev);
        if (!target) {
            prev = 'panel-main';
            target = document.getElementById('panel-main');
        }

        document.querySelectorAll('.cal-panel').forEach(p => p.classList.add('hidden'));
        if (target) {
            target.classList.remove('hidden');
        }

        if (prev === 'panel-main') {
            panelStack = ['panel-main'];
            refreshMainPanelSummaries();
            document.querySelectorAll('.cal-cell.selected').forEach(c => c.classList.remove('selected'));
        }
    }

    function openMainPanel() {
        panelStack = ['panel-main'];
        document.querySelectorAll('.cal-panel').forEach(p => p.classList.add('hidden'));
        document.getElementById('panel-main')?.classList.remove('hidden');
        refreshMainPanelSummaries();
        document.querySelectorAll('.cal-cell.selected').forEach(c => c.classList.remove('selected'));
    }

    function refreshMainPanelSummaries() {
        const bp = cfg.pricing.basePrice;
        const wkndPrice = cfg.pricing.weekendType === 'percent'
            ? Math.round(bp * (1 + cfg.pricing.weekendAdj / 100))
            : bp + cfg.pricing.weekendAdj;

        const pricingSum = document.getElementById('panel-pricing-summary');
        if (pricingSum) pricingSum.textContent = `₹${bp.toLocaleString('en-IN')} – ₹${wkndPrice.toLocaleString('en-IN')} per night`;

        const discountSum = document.getElementById('panel-discounts-summary');
        if (discountSum) discountSum.textContent = 'Weekly, Monthly, Early Bird & Last Minute';

        const availSum = document.getElementById('panel-availability-summary');
        if (availSum) availSum.textContent = `${cfg.availability.minNights}–${cfg.availability.maxNights} nights · Check-in daily`;

        const canxSum = document.getElementById('panel-cancellation-summary');
        if (canxSum) {
            const labels = { flexible:'Flexible', moderate:'Moderate', firm:'Firm', strict:'Strict', 'long-term':'Long-term' };
            canxSum.textContent = labels[cfg.cancellation.policy] || 'Flexible';
        }
    }

    // ────────────────────────────────────────────────────────
    // PRICING PANEL
    // ────────────────────────────────────────────────────────
    function openPricing() { openPanel('panel-pricing'); populatePricingForm(); }

    function populatePricingForm() {
        setVal('price-base', cfg.pricing.basePrice);
        setVal('price-weekend-type', cfg.pricing.weekendType);
        setVal('price-weekend-adj', cfg.pricing.weekendAdj);
        updateWeekendPreview();
    }

    function updateWeekendPreview() {
        const base = parseFloat(document.getElementById('price-base')?.value) || cfg.pricing.basePrice;
        const type = document.getElementById('price-weekend-type')?.value || 'percent';
        const adj  = parseFloat(document.getElementById('price-weekend-adj')?.value) || 0;
        const wknd = type === 'percent' ? Math.round(base * (1 + adj/100)) : base + adj;
        const el = document.getElementById('price-weekend-preview');
        if (el) el.textContent = `₹${wknd.toLocaleString('en-IN')} for Fri and Sat`;
    }

    function savePricing() {
        const base = parseFloat(document.getElementById('price-base')?.value);
        if (isNaN(base) || base < 0) { showToast('Enter a valid base price', 'error'); return; }
        const adj = parseFloat(document.getElementById('price-weekend-adj')?.value);
        if (isNaN(adj)) { showToast('Enter a valid weekend adjustment', 'error'); return; }
        cfg.pricing.basePrice = base;
        cfg.pricing.weekendType = document.getElementById('price-weekend-type')?.value || 'percent';
        cfg.pricing.weekendAdj = adj;
        save('pricing', cfg.pricing);
        render();
        refreshMainPanelSummaries();
        showToast('Pricing saved');
    }

    // ── Fees ────────────────────────────────────────────────
    function openFees() { openPanel('panel-fees'); populateFeesForm(); }

    function populateFeesForm() {
        setVal('fee-extra-guest', cfg.fees.extraGuestFee);
        setVal('fee-extra-guest-after', cfg.fees.extraGuestAfter);
    }

    function saveFees() {
        cfg.fees.extraGuestFee   = parseFloat(document.getElementById('fee-extra-guest')?.value) || 0;
        cfg.fees.extraGuestAfter = parseInt(document.getElementById('fee-extra-guest-after')?.value) || 2;
        save('fees', cfg.fees);
        showToast('Fees saved');
    }

    // ────────────────────────────────────────────────────────
    // ────────────────────────────────────────────────────────
    // DISCOUNTS PANEL (Read-Only Information & Promo Codes)
    // Synchronized with Property Listing Editor
    // ────────────────────────────────────────────────────────
    function getActivePropertyDiscounts() {
        const prop = PROPERTIES[state.selectedProperty] || PROPERTIES['somajiguda'];
        const baseRules = [
            {
                id: 'weekly',
                shortTitle: 'Weekly Stay',
                name: 'Weekly Stay Discount',
                percentage: 10,
                code: 'WEEKLY10',
                condition: 'Min 7 nights',
                status: 'active'
            },
            {
                id: 'monthly',
                shortTitle: 'Monthly Stay',
                name: 'Monthly Stay Discount',
                percentage: 20,
                code: 'MONTHLY20',
                condition: 'Min 28 nights',
                status: 'active'
            },
            {
                id: 'earlyBird',
                shortTitle: 'Early Bird',
                name: 'Early Bird Promotion',
                percentage: 15,
                code: 'EARLY15',
                condition: '30+ days prior',
                status: 'active'
            },
            {
                id: 'lastMinute',
                shortTitle: 'Last Minute',
                name: 'Last Minute Deal',
                percentage: 10,
                code: 'LASTMIN10',
                condition: 'Within 48 hours',
                status: 'active'
            }
        ];

        // Update percentages from property definition if present
        if (Array.isArray(prop.discounts)) {
            prop.discounts.forEach(pd => {
                const match = baseRules.find(r => r.id === pd.id || r.name.toLowerCase().includes(pd.id.toLowerCase()));
                if (match) {
                    if (pd.percentage !== undefined) match.percentage = pd.percentage;
                    if (pd.status !== undefined) match.status = pd.status;
                }
            });
        }

        // Check localStorage editor promos
        try {
            const editorPromos = JSON.parse(localStorage.getItem('ph_cal_discounts'));
            if (editorPromos) {
                if (editorPromos.weekly?.pct !== undefined) baseRules[0].percentage = editorPromos.weekly.pct;
                if (editorPromos.weekly?.enabled !== undefined) baseRules[0].status = editorPromos.weekly.enabled ? 'active' : 'inactive';
                if (editorPromos.monthly?.pct !== undefined) baseRules[1].percentage = editorPromos.monthly.pct;
                if (editorPromos.monthly?.enabled !== undefined) baseRules[1].status = editorPromos.monthly.enabled ? 'active' : 'inactive';
                if (editorPromos.earlyBird?.pct !== undefined) baseRules[2].percentage = editorPromos.earlyBird.pct;
                if (editorPromos.earlyBird?.enabled !== undefined) baseRules[2].status = editorPromos.earlyBird.enabled ? 'active' : 'inactive';
                if (editorPromos.lastMinute?.pct !== undefined) baseRules[3].percentage = editorPromos.lastMinute.pct;
                if (editorPromos.lastMinute?.enabled !== undefined) baseRules[3].status = editorPromos.lastMinute.enabled ? 'active' : 'inactive';
            }
        } catch (e) {}

        // Regenerate standard promo codes to match percentage
        baseRules[0].code = `WEEKLY${baseRules[0].percentage}`;
        baseRules[1].code = `MONTHLY${baseRules[1].percentage}`;
        baseRules[2].code = `EARLY${baseRules[2].percentage}`;
        baseRules[3].code = `LASTMIN${baseRules[3].percentage}`;

        const rules = [...baseRules];

        // Merge any custom coupon codes from DiscountEngine (excluding standard duplicates)
        if (window.DiscountEngine && Array.isArray(window.DiscountEngine.data)) {
            window.DiscountEngine.data.forEach(engineRule => {
                const nameLow = (engineRule.name || '').toLowerCase();
                const isStandard = nameLow.includes('weekly') || nameLow.includes('monthly') || 
                                   nameLow.includes('early bird') || nameLow.includes('last minute');
                if (isStandard) {
                    if (nameLow.includes('weekly')) {
                        rules[0].percentage = engineRule.percentage || rules[0].percentage;
                        rules[0].code = engineRule.couponCode || `WEEKLY${rules[0].percentage}`;
                        if (engineRule.status) rules[0].status = engineRule.status;
                    } else if (nameLow.includes('monthly')) {
                        rules[1].percentage = engineRule.percentage || rules[1].percentage;
                        rules[1].code = engineRule.couponCode || `MONTHLY${rules[1].percentage}`;
                        if (engineRule.status) rules[1].status = engineRule.status;
                    } else if (nameLow.includes('early')) {
                        rules[2].percentage = engineRule.percentage || rules[2].percentage;
                        rules[2].code = engineRule.couponCode || `EARLY${rules[2].percentage}`;
                        if (engineRule.status) rules[2].status = engineRule.status;
                    } else if (nameLow.includes('last')) {
                        rules[3].percentage = engineRule.percentage || rules[3].percentage;
                        rules[3].code = engineRule.couponCode || `LASTMIN${rules[3].percentage}`;
                        if (engineRule.status) rules[3].status = engineRule.status;
                    }
                } else if (engineRule.percentage > 0) {
                    const code = engineRule.couponCode || ('SAVE' + engineRule.percentage);
                    rules.push({
                        id: engineRule.id,
                        shortTitle: engineRule.name.slice(0, 16),
                        name: engineRule.name,
                        percentage: engineRule.percentage,
                        code: code,
                        condition: engineRule.description || `Special promotion`,
                        status: engineRule.status || 'active'
                    });
                }
            });
        }

        return rules;
    }

    function openDiscounts() { 
        openPanel('panel-discounts'); 
        populatePricingSummary(); 
        renderDiscountsPanel();
    }

    function populatePricingSummary() {
        const key = state.selectedDateKey || dateKey(state.year, state.month, 1);
        const parts = key.split('-').map(Number);
        const y = parts[0], m = parts[1] - 1, d = parts[2];

        const dateObj = new Date(y, m, d);
        const dayHeader = document.getElementById('disc-cal-panel-day');
        const dayNames  = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
        const monthNames= ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
        if (dayHeader) {
            dayHeader.textContent = `${monthNames[m]} ${d}, ${y} (${dayNames[dateObj.getDay()]})`;
        }

        const dayPrice = priceForDay(y, m, d);

        const baseEl = document.getElementById('cal-summary-base');
        if (baseEl) baseEl.textContent = `₹${dayPrice.toLocaleString('en-IN')}`;

        const rateTypeEl = document.getElementById('cal-summary-rate-type');
        if (rateTypeEl) {
            const isWeekend = dateObj.getDay() === 0 || dateObj.getDay() === 6;
            const isSeasonal = isDateSeasonal(y, m, d);
            const isSpecial = !!state.specialDates[key];
            if (isSpecial) {
                rateTypeEl.textContent = 'Special Rate';
                rateTypeEl.className = 'text-[10px] font-bold uppercase tracking-wider text-[#ea580c] bg-orange-50 border border-orange-200 px-2 py-0.5 rounded-md';
            } else if (isSeasonal) {
                rateTypeEl.textContent = 'Seasonal Peak';
                rateTypeEl.className = 'text-[10px] font-bold uppercase tracking-wider text-[#ea580c] bg-orange-50 border border-orange-200 px-2 py-0.5 rounded-md';
            } else if (isWeekend) {
                rateTypeEl.textContent = 'Weekend Rate';
                rateTypeEl.className = 'text-[10px] font-bold uppercase tracking-wider text-[#F57C28] bg-orange-50 border border-orange-200 px-2 py-0.5 rounded-md';
            } else {
                rateTypeEl.textContent = 'Standard Rate';
                rateTypeEl.className = 'text-[10px] font-bold uppercase tracking-wider text-gray-600 bg-gray-100 border border-gray-200 px-2 py-0.5 rounded-md';
            }
        }
    }

    function renderDiscountsPanel() {
        const listEl = document.getElementById('cal-discounts-rules-list');
        const editLink = document.getElementById('cal-disc-edit-link');
        
        if (editLink) {
            editLink.href = `listing-editor.html?property=${state.selectedProperty}#section-discounts`;
        }

        if (!listEl) return;

        const rules = getActivePropertyDiscounts();
        if (rules.length === 0) {
            listEl.innerHTML = `<div class="p-3 text-center text-xs text-gray-400 bg-gray-50 rounded-xl border border-gray-100">No discounts configured for this property.</div>`;
            return;
        }

        listEl.innerHTML = rules.map(r => {
            const isActive = r.status === 'active' && r.percentage > 0;
            const pct = r.percentage || 0;
            const code = r.code || `SAVE${pct}`;

            return `
                <div class="p-3 bg-white border border-gray-200/90 rounded-xl hover:border-[#F57C28] hover:shadow-xs transition-all">
                    <div class="flex items-center justify-between gap-2 mb-1.5">
                        <div class="flex items-center gap-2 min-w-0">
                            <span class="text-xs font-bold text-gray-900 whitespace-nowrap">${escapeHtml(r.shortTitle || r.name)}</span>
                            <span class="text-[10.5px] font-black text-[#F57C28] bg-orange-50 border border-orange-200/90 px-1.5 py-0.5 rounded-md shrink-0">${pct}% OFF</span>
                        </div>
                        <button type="button" onclick="navigator.clipboard && navigator.clipboard.writeText('${code}'); CAL.showToast('Copied code: ${code}')" 
                                class="font-mono text-[11px] font-bold text-gray-700 hover:text-[#F57C28] bg-gray-50 hover:bg-orange-50 border border-gray-200 hover:border-orange-300 px-2.5 py-1 rounded-md transition-colors cursor-pointer shrink-0 flex items-center gap-1.5"
                                title="Click to copy coupon code">
                            <span>${code}</span>
                            <span class="material-symbols-outlined text-[13px] text-gray-400">content_copy</span>
                        </button>
                    </div>
                    <div class="flex items-center justify-between text-[11px] pt-1.5 border-t border-gray-100">
                        <span class="font-medium text-gray-600">${escapeHtml(r.condition)}</span>
                        <span class="text-[10.5px] text-gray-400 font-medium shrink-0">Applied at checkout</span>
                    </div>
                </div>`;
        }).join('');
    }

    function saveDirectDiscounts() {
        // Maintained for backwards compatibility: discounts are read-only in calendar
        renderDiscountsPanel();
    }

    function saveDiscounts() {
        renderDiscountsPanel();
    }

    // ────────────────────────────────────────────────────────
    // AVAILABILITY PANEL
    // ────────────────────────────────────────────────────────
    function openAvailability() { openPanel('panel-availability'); populateAvailabilityForm(); }

    function populateAvailabilityForm() {
        const a = cfg.availability;
        setVal('avail-min', a.minNights);
        setVal('avail-max', a.maxNights);
        [0,1,2,3,4,5,6].forEach(d => {
            const elIn = document.getElementById(`avail-checkin-${d}`);
            if (elIn) elIn.checked = a.checkinDays ? a.checkinDays.includes(d) : true;
            const elOut = document.getElementById(`avail-checkout-${d}`);
            if (elOut) elOut.checked = a.checkoutDays ? a.checkoutDays.includes(d) : true;
        });
    }

    function saveAvailability() {
        const min = parseInt(document.getElementById('avail-min')?.value);
        const max = parseInt(document.getElementById('avail-max')?.value);
        if (isNaN(min) || min < 1) { showToast('Minimum nights must be ≥ 1', 'error'); return; }
        if (isNaN(max) || max < min) { showToast('Maximum nights must be ≥ minimum', 'error'); return; }
        cfg.availability.minNights    = min;
        cfg.availability.maxNights    = max;
        cfg.availability.checkinDays  = [0,1,2,3,4,5,6].filter(d => document.getElementById(`avail-checkin-${d}`)?.checked);
        cfg.availability.checkoutDays = [0,1,2,3,4,5,6].filter(d => document.getElementById(`avail-checkout-${d}`)?.checked);
        save('availability', cfg.availability);
        refreshMainPanelSummaries();
        showToast('Availability saved');
    }

    // ────────────────────────────────────────────────────────
    // CANCELLATION PANEL
    // ────────────────────────────────────────────────────────
    function openCancellation() { openPanel('panel-cancellation'); populateCancellationForm(); }

    const CANX_POLICIES = {
        flexible:    { label: 'Flexible',   desc: 'Full refund 1 day prior to arrival. 50% refund anytime after.' },
        moderate:    { label: 'Moderate',   desc: 'Full refund 5 days prior. 50% refund anytime after.' },
        firm:        { label: 'Firm',       desc: 'Full refund for cancellations made within 48 hours of booking, if check-in is at least 14 days away.' },
        strict:      { label: 'Strict',     desc: '50% refund for cancellations made at least 1 week before check-in.' },
        'long-term': { label: 'Long-term',  desc: 'Full refund if cancelled within 48 hours of booking. 50% refund if cancelled 28+ days before.' },
    };

    function populateCancellationForm() {
        document.querySelectorAll('.canx-option').forEach(el => {
            const val = el.dataset.policy;
            el.classList.toggle('selected', val === cfg.cancellation.policy);
        });
        updateCanxDesc();
    }

    function selectCancellationPolicy(policy) {
        cfg.cancellation.policy = policy;
        document.querySelectorAll('.canx-option').forEach(el => el.classList.toggle('selected', el.dataset.policy === policy));
        updateCanxDesc();
    }

    function updateCanxDesc() {
        const el = document.getElementById('canx-policy-desc');
        if (el) el.textContent = CANX_POLICIES[cfg.cancellation.policy]?.desc || '';
    }

    function saveCancellation() {
        save('cancellation', cfg.cancellation);
        refreshMainPanelSummaries();
        showToast('Cancellation policy saved');
    }

    // ────────────────────────────────────────────────────────
    // DAY EDITOR
    // ────────────────────────────────────────────────────────
    function openDayEditor(key, day) {
        const panel = document.getElementById('day-editor');
        if (!panel) return;

        const parts = key.split('-');
        const dow = new Date(parseInt(parts[0]), parseInt(parts[1])-1, parseInt(parts[2])).getDay();
        const dayNames = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
        const monthAbbr = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
        const label = `${dayNames[dow]}, ${monthAbbr[parseInt(parts[1])-1]} ${day}`;

        const labelEl = document.getElementById('day-editor-label');
        if (labelEl) labelEl.textContent = label;

        const special = state.specialDates[key] || {};
        setVal('day-price', special.price || priceForDay(parseInt(parts[0]), parseInt(parts[1])-1, day));
        setVal('day-min-nights', special.minNights || cfg.availability.minNights);
        setVal('day-max-nights', special.maxNights || cfg.availability.maxNights);
        setVal('day-notes', special.notes || '');
        setChecked('day-blocked', state.blockedDates.has(key));

        panel.dataset.key = key;
        panel.dataset.day = day;

        panel.classList.remove('hidden');
        openPanel('day-editor');
    }

    function saveDayEditor() {
        const panel = document.getElementById('day-editor');
        if (!panel) return;
        const key   = panel.dataset.key;
        const price = parseFloat(document.getElementById('day-price')?.value);
        const isBlocked = document.getElementById('day-blocked')?.checked;

        if (isBlocked) {
            state.blockedDates.add(key);
            delete state.specialDates[key];
        } else {
            state.blockedDates.delete(key);
            if (!isNaN(price)) {
                state.specialDates[key] = {
                    price,
                    minNights: parseInt(document.getElementById('day-min-nights')?.value) || cfg.availability.minNights,
                    maxNights: parseInt(document.getElementById('day-max-nights')?.value) || cfg.availability.maxNights,
                    notes: document.getElementById('day-notes')?.value || '',
                };
            }
        }
        saveBlockedDates();
        saveSpecialDates();
        render();
        backPanel();
        showToast('Date updated');
    }

    // ────────────────────────────────────────────────────────
    // BOOKING DETAILS DRAWER
    // ────────────────────────────────────────────────────────
    function openBookingDetails(booking) {
        populateBookingDrawer(booking);
        openPanel('panel-booking-details');
    }

    function populateBookingDrawer(b) {
        const prop = PROPERTIES[b.propertyId] || {};

        // Property Cover Image Banner
        const imgEl = document.getElementById('bk-modal-image');
        if (imgEl) {
            imgEl.src = b.coverImage || prop.coverImage || 'https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&q=80&w=800';
            imgEl.alt = b.propertyName || prop.name || 'Property Cover';
        }

        const spaceEl = document.getElementById('bk-space-pill');
        if (spaceEl) spaceEl.textContent = b.propertyName || prop.name;

        const locEl = document.getElementById('bk-space-location');
        if (locEl) locEl.textContent = prop.location || 'Hyderabad, India';

        const statusEl = document.getElementById('bk-status-badge');
        if (statusEl) {
            statusEl.textContent = b.status;
            if (b.status === 'Completed') {
                statusEl.className = 'px-2.5 py-0.5 rounded-full text-[10.5px] font-black bg-white text-[#F57C28] border border-orange-200 shadow-sm';
            } else if (b.status === 'Cancelled') {
                statusEl.className = 'px-2.5 py-0.5 rounded-full text-[10.5px] font-black bg-white text-gray-700 border border-gray-300 shadow-sm';
            } else {
                statusEl.className = 'px-2.5 py-0.5 rounded-full text-[10.5px] font-black bg-white text-emerald-700 border border-emerald-300 shadow-sm';
            }
        }

        const avatarEl = document.getElementById('bk-guest-avatar');
        if (avatarEl) {
            avatarEl.textContent = b.guestInitials || (b.guestName ? b.guestName.split(' ').map(n => n[0]).join('').slice(0, 2) : 'G');
        }

        const nameEl = document.getElementById('bk-guest-name');
        if (nameEl) nameEl.textContent = b.guestName;

        const idEl = document.getElementById('bk-id');
        if (idEl) idEl.textContent = `#${b.id}`;

        const checkinEl = document.getElementById('bk-checkin');
        if (checkinEl) checkinEl.textContent = new Date(b.checkIn).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

        const checkoutEl = document.getElementById('bk-checkout');
        if (checkoutEl) checkoutEl.textContent = new Date(b.checkOut).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

        const nightsEl = document.getElementById('bk-nights');
        if (nightsEl) nightsEl.textContent = `${b.nights} night${b.nights !== 1 ? 's' : ''}`;

        const guestsTotalEl = document.getElementById('bk-guests-total');
        if (guestsTotalEl) {
            const total = (b.adults || 0) + (b.children || 0) || 2;
            guestsTotalEl.textContent = `${total} guest${total !== 1 ? 's' : ''}`;
        }

        const calcBaseEl = document.getElementById('bk-calc-base');
        if (calcBaseEl) calcBaseEl.textContent = `₹${(b.baseAmount || Math.round(b.totalPaid * 0.9)).toLocaleString('en-IN')}`;

        const calcCleaningEl = document.getElementById('bk-calc-cleaning');
        if (calcCleaningEl) calcCleaningEl.textContent = `₹${(b.cleaningFee || 0).toLocaleString('en-IN')}`;

        const calcPlatformEl = document.getElementById('bk-calc-platform');
        if (calcPlatformEl) calcPlatformEl.textContent = `₹${(b.platformFee || Math.round(b.totalPaid * 0.05)).toLocaleString('en-IN')}`;

        const totalPaidEl = document.getElementById('bk-total-paid');
        if (totalPaidEl) totalPaidEl.textContent = `₹${b.totalPaid.toLocaleString('en-IN')}`;
    }

    function viewInBookings() {
        if (typeof switchTab === 'function') {
            switchTab('bookings');
        }
    }

    // ────────────────────────────────────────────────────────
    // SEASONAL PRICING
    // ────────────────────────────────────────────────────────
    function openSeasonalPricing() { openPanel('panel-seasonal'); populateSeasonalList(); }

    function formatSeasonDate(dateStr) {
        if (!dateStr) return '';
        const parts = dateStr.split('-');
        if (parts.length !== 3) return dateStr;
        const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
        const day = parseInt(parts[2], 10);
        const month = months[parseInt(parts[1], 10) - 1] || parts[1];
        const year = parts[0];
        return `${day} ${month} ${year}`;
    }

    function populateSeasonalList() {
        const list = document.getElementById('seasonal-list');
        if (!list) return;
        if (state.seasonalPricing.length === 0) {
            list.innerHTML = '<p class="text-xs text-gray-400 py-3 text-center">No seasonal pricing set yet.</p>';
            return;
        }
        list.innerHTML = state.seasonalPricing.map((s, i) => `
            <div class="p-3 bg-orange-50/40 border border-orange-200/80 rounded-xl space-y-2">
                <div class="flex items-center justify-between gap-2">
                    <div class="flex items-center gap-1.5 min-w-0">
                        <span class="w-2 h-2 rounded-full bg-[#F57C28] shrink-0"></span>
                        <p class="text-xs font-bold text-gray-900 truncate">${escapeHtml(s.name)}</p>
                    </div>
                    <button type="button" onclick="CAL.removeSeasonalPricing(${i})" class="text-[11px] font-bold text-red-500 hover:text-red-700 hover:underline shrink-0 cursor-pointer transition-colors">
                        Remove
                    </button>
                </div>
                <div class="flex items-center justify-between text-xs pt-1.5 border-t border-orange-100">
                    <span class="text-[11px] font-medium text-gray-500 flex items-center gap-1">
                        <span class="material-symbols-outlined text-[13px] text-gray-400">calendar_month</span>
                        ${formatSeasonDate(s.start)} – ${formatSeasonDate(s.end)}
                    </span>
                    <span class="font-bold text-[#F57C28] text-xs">₹${parseFloat(s.price).toLocaleString('en-IN')}<span class="text-[10px] font-normal text-gray-500">/nt</span></span>
                </div>
            </div>`).join('');
    }

    function addSeasonalPricing() {
        const name  = document.getElementById('season-name')?.value.trim();
        const start = document.getElementById('season-start')?.value;
        const end   = document.getElementById('season-end')?.value;
        const price = parseFloat(document.getElementById('season-price')?.value);

        if (!name) { showToast('Enter a season name', 'error'); return; }
        if (!start || !end) { showToast('Select start and end dates', 'error'); return; }
        if (start > end) { showToast('Start date must be before end date', 'error'); return; }
        if (isNaN(price) || price < 0) { showToast('Enter a valid price', 'error'); return; }

        state.seasonalPricing.push({ name, start, end, price });
        saveSeasonalPricing();
        populateSeasonalList();
        render();

        if (document.getElementById('season-name')) document.getElementById('season-name').value = '';
        if (document.getElementById('season-start')) document.getElementById('season-start').value = '';
        if (document.getElementById('season-end')) document.getElementById('season-end').value = '';
        if (document.getElementById('season-price')) document.getElementById('season-price').value = '';
        showToast('Seasonal pricing added');
    }

    function removeSeasonalPricing(idx) {
        state.seasonalPricing.splice(idx, 1);
        saveSeasonalPricing();
        populateSeasonalList();
        render();
    }

    function openExternalSync() { openPanel('panel-ext-sync'); }

    // ────────────────────────────────────────────────────────
    // UTILS
    // ────────────────────────────────────────────────────────
    function setVal(id, val) { const el = document.getElementById(id); if (el) el.value = val; }
    function setChecked(id, val) { const el = document.getElementById(id); if (el) el.checked = !!val; }

    function showToast(msg, type = 'success') {
        let toast = document.getElementById('cal-toast');
        if (!toast) {
            toast = document.createElement('div');
            toast.id = 'cal-toast';
            toast.style.cssText = 'position:fixed;bottom:28px;left:50%;transform:translateX(-50%);z-index:9999;padding:10px 20px;border-radius:10px;font-size:13px;font-weight:600;box-shadow:0 4px 20px rgba(0,0,0,.15);transition:opacity .3s;white-space:nowrap;';
            document.body.appendChild(toast);
        }
        toast.textContent = msg;
        toast.style.background = type === 'error' ? '#dc2626' : '#111';
        toast.style.color = '#fff';
        toast.style.opacity = '1';
        clearTimeout(toast._timer);
        toast._timer = setTimeout(() => { toast.style.opacity = '0'; }, 2800);
    }

    function updateDiscountsSummaryBadge() {
        const el = document.getElementById('panel-discounts-summary');
        if (!el) return;
        el.textContent = 'Weekly, Monthly, Early Bird & Last Minute';
    }

    function populateDiscountsForm() {}
    function showTooltip() {}
    function hideTooltip() {}
    function saveBookingNotes() { showToast('Notes saved privately'); }

    // ── Public API ───────────────────────────────────────────
    let _calListenersAttached = false;

    function syncPublishedListings() {
        try {
            const pub = JSON.parse(localStorage.getItem('pausehour_published_listings') || '[]');
            pub.forEach(item => {
                if (!item) return;
                const pid = item.id || (item.title ? item.title.toLowerCase().replace(/\s+/g, '-') : '');
                if (pid && !PROPERTIES[pid]) {
                    PROPERTIES[pid] = {
                        id: pid,
                        name: item.title || 'Curated Space',
                        shortName: item.title || 'Space',
                        basePrice: parseFloat(item.basePrice) || 12000,
                        weekendAdj: 15,
                        weekendType: 'percent',
                        location: item.location || 'Hyderabad',
                        coverImage: (item.uploadedPhotos && item.uploadedPhotos[0]) || 'https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&q=80&w=800',
                        minNights: 1,
                        maxGuests: item.guests || 4,
                        discounts: []
                    };
                    const sel = document.getElementById('cal-property-select');
                    if (sel && !sel.querySelector(`option[value="${pid}"]`)) {
                        const opt = document.createElement('option');
                        opt.value = pid;
                        opt.textContent = `${item.title} · ${item.location || 'Hyderabad'}`;
                        sel.appendChild(opt);
                    }
                }
            });
        } catch (e) {}
    }

    // ── Public API ───────────────────────────────────────────
    const publicApi = {
        init() {
            // Restore navigated month or guarantee dynamic current date
            const curDate = new Date();
            let savedY = null, savedM = null;
            try {
                const s = JSON.parse(sessionStorage.getItem('ph_cal_active_month') || '{}');
                if (typeof s.year === 'number' && typeof s.month === 'number') {
                    savedY = s.year;
                    savedM = s.month;
                }
            } catch (e) {}

            if (savedY !== null && savedM !== null) {
                state.year = savedY;
                state.month = savedM;
            } else if (typeof state.year !== 'number' || typeof state.month !== 'number') {
                state.year = curDate.getFullYear();
                state.month = curDate.getMonth();
            }

            syncPublishedListings();
            selectProperty(state.selectedProperty || 'somajiguda');
            openMainPanel();
            updateDiscountsSummaryBadge();

            if (!_calListenersAttached) {
                _calListenersAttached = true;
                window.addEventListener('discountsUpdated', () => {
                    render();
                    updateDiscountsSummaryBadge();
                    if (document.getElementById('panel-discounts') && !document.getElementById('panel-discounts').classList.contains('hidden')) {
                        renderDiscountsPanel();
                    }
                });
                window.addEventListener('storage', (e) => {
                    if (e.key === 'ph_cal_discounts' || e.key === 'ph_global_discounts' || e.key === 'pausehour_bookings') {
                        render();
                        updateDiscountsSummaryBadge();
                        if (document.getElementById('panel-discounts') && !document.getElementById('panel-discounts').classList.contains('hidden')) {
                            renderDiscountsPanel();
                        }
                    }
                });
            }
        },
        render,
        shiftMonth,
        goToday,
        onDayClick,
        openPanel,
        backPanel,
        openMainPanel,
        openPricing,
        openFees,
        openDiscounts,
        renderDiscountsPanel,
        getActivePropertyDiscounts,
        openAvailability,
        openCancellation,
        openSeasonalPricing,
        openExternalSync,
        savePricing,
        saveFees,
        saveDiscounts,
        saveDirectDiscounts,
        saveAvailability,
        saveCancellation,
        saveDayEditor,
        addSeasonalPricing,
        removeSeasonalPricing,
        updateWeekendPreview,
        updateSliderFill: () => {},
        selectCancellationPolicy,
        selectProperty,
        viewInBookings,
        showToast,
        populateDiscountsForm,
        showTooltip,
        hideTooltip,
        saveBookingNotes,
        get state() { return state; },
        get cfg() { return cfg; },
    };

    return publicApi;
})();

// Auto-boot if calendar grid element is present in DOM
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        if (document.getElementById('cal-grid')) CAL.init();
    });
} else {
    if (document.getElementById('cal-grid')) CAL.init();
}

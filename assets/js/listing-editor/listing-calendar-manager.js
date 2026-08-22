// ============================================================
// PauseHour — Calendar Management System
// Extends the Partner Dashboard Calendar tab.
// All data persisted to localStorage under 'ph_cal_*' keys.
// ============================================================

const CAL = (function () {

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
            basePrice: 3000,
            weekendType: 'percent',   // 'percent' | 'fixed'
            weekendAdj: 10,           // +10% or +₹N
            smartPricing: false,
        },
        fees: {
            cleaningFee: 0,
            cleaningFeeShortStay: 0,
            petFee: 0,
            petFeeEnabled: false,
            extraGuestFee: 0,
            extraGuestAfter: 2,
            securityDeposit: 0,
        },
        availability: {
            minNights: 1,
            maxNights: 365,
            advanceNotice: 'same-day',
            sameDayCutoff: '12:00',
            prepTime: 0,
            window: '12months',
            checkinDays: [0,1,2,3,4,5,6],   // all
            checkoutDays: [0,1,2,3,4,5,6],
        },
        cancellation: {
            policy: 'flexible',
            nonRefundable: false,
            nonRefundableDiscount: 10,
        },
    };

    // ── State ───────────────────────────────────────────────
    let state = {
        year: new Date().getFullYear(),
        month: new Date().getMonth(),
        blockedDates: new Set(),
        specialDates: {},   // 'YYYY-MM-DD': { price, note, minNights, maxNights }
        seasonalPricing: [],// [{ name, start, end, price }]
    };

    // ── Mock Bookings ───────────────────────────────────────
    const MOCK_BOOKINGS = [
        {
            id: '#PH-483920',
            guestName: 'John Smith',
            guestPhoto: 'https://i.pravatar.cc/150?u=john',
            verified: true,
            status: 'checkin', // checkin, occupied, checkout, pending, cancelled
            checkIn: '2026-08-12',
            checkOut: '2026-08-15',
            adults: 2, children: 1, infants: 0, pets: 0,
            totalPaid: 18600,
            remaining: 0,
            paymentStatus: 'Paid',
            specialRequests: 'Late Check-in\nExtra Pillow',
            phone: '+91 98765 43210',
            email: 'john.smith@example.com',
            source: 'PauseHour',
            createdOn: '2026-07-25',
            notes: 'VIP Guest. Repeat Customer.',
            history: { stays: 3, spend: 45000, rating: '4.9' }
        },
        {
            id: '#PH-483921',
            guestName: 'Priya Sharma',
            guestPhoto: 'https://i.pravatar.cc/150?u=priya',
            verified: true,
            status: 'occupied',
            checkIn: '2026-08-28',
            checkOut: '2026-08-30',
            adults: 2, children: 0, infants: 0, pets: 0,
            totalPaid: 12000,
            remaining: 0,
            paymentStatus: 'Paid',
            specialRequests: 'Anniversary Decoration',
            phone: '+91 87654 32109',
            email: 'priya.s@example.com',
            source: 'PauseHour',
            createdOn: '2026-08-01',
            notes: '',
            history: { stays: 1, spend: 12000, rating: 'New' }
        }
    ];

    function getBookingForDate(key) {
        return MOCK_BOOKINGS.find(b => key >= b.checkIn && key < b.checkOut);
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
    const DAY_NAMES   = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];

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
            const booking   = getBookingForDate(key);
            const isBooked  = !!booking;
            const isSpecial = !!state.specialDates[key];
            const isSeasonal= isDateSeasonal(state.year, state.month, d);
            const isWeekend = dow === 0 || dow === 6;
            const isPast    = new Date(state.year, state.month, d) < new Date(today.getFullYear(), today.getMonth(), today.getDate());

            const isDatePromo = isDateInPromo(state.year, state.month, d);
            const price = priceForDay(state.year, state.month, d);
            const priceStr = `₹${price.toLocaleString('en-IN')}`;

            let cls = ['cal-cell'];
            if (isPast)     cls.push('past');
            if (isBlocked)  cls.push('blocked');
            if (isBooked)   {
                cls.push('booked');
                cls.push(`status-${booking.status}`); // e.g. status-checkin
            }
            if (isSpecial)  cls.push('special');
            if (isSeasonal) cls.push('seasonal');
            if (isWeekend && !isBlocked && !isBooked) cls.push('weekend');
            if (isToday)    cls.push('today');
            if (isDatePromo) cls.push('promo-active');

            let indicators = '';
            if (isSpecial)  indicators += '<span class="dot dot-special"></span>';
            if (isSeasonal) indicators += '<span class="dot dot-seasonal"></span>';
            if (isDatePromo && !isBooked && !isBlocked) {
                const discountInfo = window.DiscountEngine ? window.DiscountEngine.getNightlyDiscountForDate(key) : null;
                const badgeLabel = discountInfo ? `${discountInfo.percentage}% OFF` : 'DISC';
                const badgeType = discountInfo ? (discountInfo.type === 'SEASONAL' ? 'seasonal' : 'occupancy') : '';
                indicators += `<span class="disc-cal-badge ${badgeType}">${badgeLabel}</span>`;
            }

            const hoverEvt = ''; // Removed tooltip hover as per new elegant interaction
            
            let statusMarkup = '';
            if (isBooked) statusMarkup = `<div class="cal-day-status">Booked</div>`;
            else if (isBlocked) statusMarkup = `<div class="cal-day-status">Blocked</div>`;

            html += `<div class="${cls.join(' ')}" data-key="${key}" data-day="${d}" onclick="CAL.onDayClick('${key}', ${d})" ${hoverEvt}>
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

        const booking = getBookingForDate(key);
        if (booking) {
            openBookingDetails(booking);
        } else {
            openDiscounts();
        }
    }

    let tooltipTimer;
    function showTooltip(el, bookingId, key) {
        clearTimeout(tooltipTimer);
        const tooltip = document.getElementById('cal-tooltip');
        if (!tooltip) return;
        const b = MOCK_BOOKINGS.find(x => x.id === bookingId);
        if (!b) return;

        const totalGuests = b.adults + b.children + b.infants + b.pets;
        const statusMap = { checkin: 'Check-in Today', occupied: 'Occupied', checkout: 'Checkout', pending: 'Pending', cancelled: 'Cancelled' };

        document.getElementById('tt-guest').textContent = b.guestName;
        document.getElementById('tt-guests-count').textContent = `${totalGuests} Guest${totalGuests !== 1 ? 's' : ''}`;
        document.getElementById('tt-status').textContent = statusMap[b.status] || 'Confirmed';
        document.getElementById('tt-price').textContent = `₹${b.totalPaid.toLocaleString('en-IN')}`;

        const rect = el.getBoundingClientRect();
        tooltip.style.left = `${rect.left + window.scrollX + rect.width / 2}px`;
        tooltip.style.top = `${rect.top + window.scrollY - 10}px`;
        tooltip.classList.remove('hidden', 'opacity-0');
        tooltip.classList.add('opacity-100');
    }

    function hideTooltip() {
        tooltipTimer = setTimeout(() => {
            const tooltip = document.getElementById('cal-tooltip');
            if (tooltip) {
                tooltip.classList.remove('opacity-100');
                tooltip.classList.add('opacity-0');
                setTimeout(() => tooltip.classList.add('hidden'), 150);
            }
        }, 100);
    }

    // ── Navigation ──────────────────────────────────────────
    function shiftMonth(delta) {
        state.month += delta;
        if (state.month > 11) { state.month = 0; state.year++; }
        if (state.month < 0)  { state.month = 11; state.year--; }
        render();
    }

    function goToday() {
        const t = new Date();
        state.year = t.getFullYear();
        state.month = t.getMonth();
        render();
    }

    // ────────────────────────────────────────────────────────
    // SIDEBAR PANEL SYSTEM
    // ────────────────────────────────────────────────────────
    let panelStack = []; // stack of panel IDs for back navigation

    function openPanel(id) {
        // Hide all panels
        document.querySelectorAll('.cal-panel').forEach(p => p.classList.add('hidden'));
        const panel = document.getElementById(id);
        if (panel) {
            panel.classList.remove('hidden');
            panelStack.push(id);
        }
    }

    function backPanel() {
        panelStack.pop();
        document.querySelectorAll('.cal-panel').forEach(p => p.classList.add('hidden'));
        const prev = panelStack[panelStack.length - 1] || 'panel-main';
        document.getElementById(prev)?.classList.remove('hidden');
    }

    function openMainPanel() {
        panelStack = ['panel-main'];
        document.querySelectorAll('.cal-panel').forEach(p => p.classList.add('hidden'));
        document.getElementById('panel-main')?.classList.remove('hidden');
        refreshMainPanelSummaries();
    }

    function refreshMainPanelSummaries() {
        const bp = cfg.pricing.basePrice;
        const wAdj = cfg.pricing.weekendType === 'percent'
            ? `+${cfg.pricing.weekendAdj}%`
            : `+₹${cfg.pricing.weekendAdj}`;
        const wkndPrice = cfg.pricing.weekendType === 'percent'
            ? Math.round(bp * (1 + cfg.pricing.weekendAdj / 100))
            : bp + cfg.pricing.weekendAdj;

        const pricingSum = document.getElementById('panel-pricing-summary');
        if (pricingSum) pricingSum.textContent = `₹${bp.toLocaleString('en-IN')} – ₹${wkndPrice.toLocaleString('en-IN')} per night`;

        const discountLines = [];
        if (window.DiscountEngine) {
            const active = window.DiscountEngine.data.filter(d => d.status === 'active');
            active.forEach(d => discountLines.push(`${d.percentage}% ${d.name.toLowerCase()}`));
        }
        
        const discountSum = document.getElementById('panel-discounts-summary');
        if (discountSum) discountSum.textContent = discountLines.length ? discountLines.join(' · ') : 'No discounts set';

        const availSum = document.getElementById('panel-availability-summary');
        if (availSum) availSum.textContent = `${cfg.availability.minNights}–${cfg.availability.maxNights} nights · ${cfg.availability.advanceNotice} advance notice`;

        const canxSum = document.getElementById('panel-cancellation-summary');
        if (canxSum) {
            const labels = { flexible:'Flexible', moderate:'Moderate', firm:'Firm', strict:'Strict', 'long-term':'Long-term', custom:'Custom' };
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
        setChecked('price-smart', cfg.pricing.smartPricing);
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
        cfg.pricing.smartPricing = document.getElementById('price-smart')?.checked || false;
        save('pricing', cfg.pricing);
        render();
        refreshMainPanelSummaries();
        showToast('Pricing saved');
    }

    // ── Fees ────────────────────────────────────────────────
    function openFees() { openPanel('panel-fees'); populateFeesForm(); }

    function populateFeesForm() {
        setVal('fee-cleaning', cfg.fees.cleaningFee);
        setVal('fee-cleaning-short', cfg.fees.cleaningFeeShortStay);
        setVal('fee-pet', cfg.fees.petFee);
        setChecked('fee-pet-enabled', cfg.fees.petFeeEnabled);
        setVal('fee-extra-guest', cfg.fees.extraGuestFee);
        setVal('fee-extra-guest-after', cfg.fees.extraGuestAfter);
        setVal('fee-security', cfg.fees.securityDeposit);
    }

    function saveFees() {
        cfg.fees.cleaningFee         = parseFloat(document.getElementById('fee-cleaning')?.value) || 0;
        cfg.fees.cleaningFeeShortStay= parseFloat(document.getElementById('fee-cleaning-short')?.value) || 0;
        cfg.fees.petFeeEnabled       = document.getElementById('fee-pet-enabled')?.checked || false;
        cfg.fees.petFee              = parseFloat(document.getElementById('fee-pet')?.value) || 0;
        cfg.fees.extraGuestFee       = parseFloat(document.getElementById('fee-extra-guest')?.value) || 0;
        cfg.fees.extraGuestAfter     = parseInt(document.getElementById('fee-extra-guest-after')?.value) || 2;
        cfg.fees.securityDeposit     = parseFloat(document.getElementById('fee-security')?.value) || 0;
        save('fees', cfg.fees);
        showToast('Fees saved');
    }

    // ────────────────────────────────────────────────────────
    // DISCOUNTS PANEL
    // ────────────────────────────────────────────────────────
    function openDiscounts() { 
        openPanel('panel-discounts'); 
        populatePricingSummary(); 
    }

    function populatePricingSummary() {
        const key = state.selectedDateKey || dateKey(new Date().getFullYear(), new Date().getMonth(), new Date().getDate());

        // Format date for header
        const d = new Date(key + 'T00:00:00');
        const dateHeader   = document.getElementById('disc-cal-panel-date');
        const dayHeader    = document.getElementById('disc-cal-panel-day');
        const dayNames     = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
        const monthNames   = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
        if (dateHeader) dateHeader.textContent = `${monthNames[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
        if (dayHeader)  dayHeader.textContent  = dayNames[d.getDay()];

        const basePrice = cfg.pricing.basePrice || 5000;
        let finalPrice  = basePrice;
        let appliedDisc = null;

        if (window.DiscountEngine) {
            appliedDisc = window.DiscountEngine.getNightlyDiscountForDate(key);
        }

        const baseEl = document.getElementById('cal-summary-base');
        if (baseEl) baseEl.textContent = `₹${basePrice.toLocaleString('en-IN')}`;

        const discStatus = document.getElementById('cal-discount-status');
        if (discStatus) {
            if (appliedDisc) {
                const savings = Math.round(basePrice * (appliedDisc.percentage / 100));
                finalPrice = basePrice - savings;
                discStatus.className = 'disc-cal-active-discount';
                discStatus.innerHTML = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M20 6L9 17l-5-5"/></svg> ${appliedDisc.name} — ${appliedDisc.percentage}% OFF`;
            } else {
                discStatus.className = 'disc-cal-no-discount';
                discStatus.innerHTML = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M12 8v4m0 4h.01"/></svg> No discount applied`;
            }
        }

        const hostFinal  = Math.round(finalPrice * 0.97);
        const guestPaysEl = document.getElementById('cal-summary-guest-pays');
        if (guestPaysEl) guestPaysEl.textContent = `₹${finalPrice.toLocaleString('en-IN')}`;
        const hostRecvEl  = document.getElementById('cal-summary-host-receives');
        if (hostRecvEl) hostRecvEl.textContent = `₹${hostFinal.toLocaleString('en-IN')}`;

        if (window.lucide) window.lucide.createIcons();
    }

    function saveDiscounts() {
        // Discontinued since discounts are centrally managed in listing editor
    }

    // ────────────────────────────────────────────────────────
    // AVAILABILITY PANEL
    // ────────────────────────────────────────────────────────
    function openAvailability() { openPanel('panel-availability'); populateAvailabilityForm(); }

    function populateAvailabilityForm() {
        const a = cfg.availability;
        setVal('avail-min', a.minNights);
        setVal('avail-max', a.maxNights);
        setVal('avail-advance', a.advanceNotice);
        setVal('avail-cutoff', a.sameDayCutoff);
        setVal('avail-prep', a.prepTime);
        setVal('avail-window', a.window);
        // Check-in days
        [0,1,2,3,4,5,6].forEach(d => {
            const el = document.getElementById(`avail-checkin-${d}`);
            if (el) el.checked = a.checkinDays.includes(d);
        });
        [0,1,2,3,4,5,6].forEach(d => {
            const el = document.getElementById(`avail-checkout-${d}`);
            if (el) el.checked = a.checkoutDays.includes(d);
        });
    }

    function saveAvailability() {
        const min = parseInt(document.getElementById('avail-min')?.value);
        const max = parseInt(document.getElementById('avail-max')?.value);
        if (isNaN(min) || min < 1) { showToast('Minimum nights must be ≥ 1', 'error'); return; }
        if (isNaN(max) || max < min) { showToast('Maximum nights must be ≥ minimum', 'error'); return; }
        cfg.availability.minNights    = min;
        cfg.availability.maxNights    = max;
        cfg.availability.advanceNotice = document.getElementById('avail-advance')?.value || 'same-day';
        cfg.availability.sameDayCutoff = document.getElementById('avail-cutoff')?.value || '12:00';
        cfg.availability.prepTime     = parseInt(document.getElementById('avail-prep')?.value) || 0;
        cfg.availability.window       = document.getElementById('avail-window')?.value || '12months';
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
        firm:        { label: 'Firm',       desc: 'Full refund for cancellations made within 48 hours of booking, if the check-in date is at least 14 days away.' },
        strict:      { label: 'Strict',     desc: '50% refund for cancellations made at least 1 week before check-in. No refund after that.' },
        'long-term': { label: 'Long-term',  desc: 'Full refund if cancelled within 48 hours of booking. 50% refund if cancelled 28+ days before check-in.' },
        custom:      { label: 'Custom',     desc: 'You define your own terms. PauseHour support required.' },
    };

    function populateCancellationForm() {
        document.querySelectorAll('.canx-option').forEach(el => {
            const val = el.dataset.policy;
            el.classList.toggle('selected', val === cfg.cancellation.policy);
        });
        setChecked('canx-non-refundable', cfg.cancellation.nonRefundable);
        setVal('canx-nr-discount', cfg.cancellation.nonRefundableDiscount);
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
        cfg.cancellation.nonRefundable         = document.getElementById('canx-non-refundable')?.checked || false;
        cfg.cancellation.nonRefundableDiscount = parseFloat(document.getElementById('canx-nr-discount')?.value) || 10;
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

        document.getElementById('day-editor-label').textContent = label;

        const special = state.specialDates[key] || {};
        setVal('day-price', special.price || priceForDay(parseInt(parts[0]), parseInt(parts[1])-1, day));
        setVal('day-min-nights', special.minNights || cfg.availability.minNights);
        setVal('day-max-nights', special.maxNights || cfg.availability.maxNights);
        setVal('day-notes', special.notes || '');
        setChecked('day-blocked', state.blockedDates.has(key));

        // Store current key on form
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
    const bookingCache = {};
    
    function openBookingDetails(booking) {
        openPanel('panel-booking-loading');
        
        // Cache simulation
        const delay = bookingCache[booking.id] ? 100 : 600;
        
        setTimeout(() => {
            bookingCache[booking.id] = true;
            populateBookingDrawer(booking);
            // Replace loading panel in stack with details panel
            if (panelStack[panelStack.length - 1] === 'panel-booking-loading') {
                panelStack.pop(); 
            }
            openPanel('panel-booking-details');
        }, delay);
    }

    function populateBookingDrawer(b) {
        document.getElementById('bk-guest-photo').src = b.guestPhoto;
        document.getElementById('bk-guest-name').textContent = b.guestName;
        document.getElementById('bk-guest-verified').style.display = b.verified ? 'inline-flex' : 'none';
        
        const statusEl = document.getElementById('bk-status-badge');
        const statusMap = { checkin: 'Check-in Today', occupied: 'Occupied', checkout: 'Checkout', pending: 'Pending', cancelled: 'Cancelled' };
        statusEl.textContent = statusMap[b.status] || 'Confirmed';
        statusEl.className = `badge badge-${b.status === 'checkin' ? 'orange' : b.status === 'occupied' ? 'blue' : b.status === 'checkout' ? 'green' : b.status === 'cancelled' ? 'red' : 'yellow'} text-[10px]`;

        document.getElementById('bk-id').textContent = b.id;
        document.getElementById('bk-checkin').textContent = new Date(b.checkIn).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
        document.getElementById('bk-checkout').textContent = new Date(b.checkOut).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
        
        const nights = Math.round((new Date(b.checkOut) - new Date(b.checkIn)) / (1000 * 60 * 60 * 24));
        document.getElementById('bk-nights').textContent = `${nights} Night${nights !== 1 ? 's' : ''}`;
        
        const totalGuests = b.adults + b.children + b.infants + b.pets;
        document.getElementById('bk-guests-total').textContent = `${totalGuests} Guest${totalGuests !== 1 ? 's' : ''}`;
        document.getElementById('bk-guests-breakdown').textContent = `${b.adults} Adults${b.children ? `, ${b.children} Children` : ''}${b.infants ? `, ${b.infants} Infants` : ''}${b.pets ? `, ${b.pets} Pets` : ''}`;
        
        document.getElementById('bk-total-paid').textContent = `₹${b.totalPaid.toLocaleString('en-IN')}`;
        document.getElementById('bk-payment-status').textContent = b.paymentStatus;
        
        document.getElementById('bk-requests').textContent = b.specialRequests || 'None';
        document.getElementById('bk-phone').textContent = b.phone;
        document.getElementById('bk-email').textContent = b.email;
        document.getElementById('bk-source').textContent = b.source;
        document.getElementById('bk-created').textContent = new Date(b.createdOn).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
        
        document.getElementById('bk-notes-input').value = b.notes || '';
        
        const h = b.history;
        if (h && h.stays > 0) {
            document.getElementById('bk-history-section').classList.remove('hidden');
            document.getElementById('bk-history-stays').textContent = `${h.stays} Stays`;
            document.getElementById('bk-history-spend').textContent = `₹${h.spend.toLocaleString('en-IN')}`;
            document.getElementById('bk-history-rating').textContent = `⭐ ${h.rating}`;
        } else {
            document.getElementById('bk-history-section').classList.add('hidden');
        }

        // Timeline highlighting (mock basic logic)
        const timelineSteps = document.querySelectorAll('.timeline-step');
        timelineSteps.forEach(s => s.classList.remove('active'));
        if (timelineSteps.length > 0) timelineSteps[0].classList.add('active'); // Created
        if (b.paymentStatus === 'Paid' && timelineSteps.length > 1) timelineSteps[1].classList.add('active');
        if (b.status === 'checkin' && timelineSteps.length > 2) timelineSteps[2].classList.add('active');
        if (b.status === 'occupied' && timelineSteps.length > 2) timelineSteps[2].classList.add('active');
        if (b.status === 'checkout' && timelineSteps.length > 3) timelineSteps[3].classList.add('active');
    }

    function saveBookingNotes() {
        showToast('Notes saved privately');
    }

    // ────────────────────────────────────────────────────────
    // SEASONAL PRICING
    // ────────────────────────────────────────────────────────
    function openSeasonalPricing() { openPanel('panel-seasonal'); populateSeasonalList(); }

    function populateSeasonalList() {
        const list = document.getElementById('seasonal-list');
        if (!list) return;
        if (state.seasonalPricing.length === 0) {
            list.innerHTML = '<p class="text-xs text-gray-400 py-4 text-center">No seasonal pricing set yet.</p>';
            return;
        }
        list.innerHTML = state.seasonalPricing.map((s, i) => `
            <div class="flex items-center justify-between p-3 border border-gray-100 rounded-xl">
                <div>
                    <p class="text-sm font-semibold text-gray-900">${s.name}</p>
                    <p class="text-xs text-gray-400">${s.start} → ${s.end} · ₹${parseFloat(s.price).toLocaleString('en-IN')}/night</p>
                </div>
                <button onclick="CAL.removeSeasonalPricing(${i})" class="text-xs text-red-500 hover:underline">Remove</button>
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
        // Clear form
        if(document.getElementById('season-name')) document.getElementById('season-name').value = '';
        if(document.getElementById('season-start')) document.getElementById('season-start').value = '';
        if(document.getElementById('season-end')) document.getElementById('season-end').value = '';
        if(document.getElementById('season-price')) document.getElementById('season-price').value = '';
        showToast('Seasonal pricing added');
    }

    function removeSeasonalPricing(idx) {
        state.seasonalPricing.splice(idx, 1);
        saveSeasonalPricing();
        populateSeasonalList();
        render();
    }

    // ────────────────────────────────────────────────────────
    // EXTERNAL SYNC (coming soon UI)
    // ────────────────────────────────────────────────────────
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

    // ── Discount summary badge in main panel ─────────────────
    function updateDiscountsSummaryBadge() {
        const el = document.getElementById('panel-discounts-summary');
        if (!el || !window.DiscountEngine) return;
        const active = window.DiscountEngine.getActiveCount();
        const total  = window.DiscountEngine.data.length;
        el.textContent = active > 0
            ? `${active} active discount${active > 1 ? 's' : ''}`
            : total > 0 ? `${total} configured, none active` : 'No discounts configured';
    }

    // Stub – discounts are now managed in Listing Editor
    function populateDiscountsForm() {}

    // ── Public API ───────────────────────────────────────────
    return {
        init() {
            render();
            openMainPanel();
            updateDiscountsSummaryBadge();
            // Re-render calendar and update summary when discounts change
            window.addEventListener('discountsUpdated', () => {
                render();
                updateDiscountsSummaryBadge();
            });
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
        openAvailability,
        openCancellation,
        openSeasonalPricing,
        openExternalSync,
        savePricing,
        saveFees,
        saveDiscounts,
        saveAvailability,
        saveCancellation,
        saveDayEditor,
        addSeasonalPricing,
        removeSeasonalPricing,
        updateWeekendPreview,
        selectCancellationPolicy,
        showToast,
        populateDiscountsForm,
        showTooltip,
        hideTooltip,
        saveBookingNotes,
        get cfg() { return cfg; },
    };
})();

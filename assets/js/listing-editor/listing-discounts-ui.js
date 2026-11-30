// ============================================================
// PauseHour — Discount UI Engine (Listing Editor)
// Renders all discount sections. Reads from DiscountEngine only.
// ============================================================
window.DISCOUNT_UI = {

    // ── Init ─────────────────────────────────────────────────
    init() {
        this.renderAll();
        window.addEventListener('discountsUpdated', () => {
            this.renderAll();
        });
    },

    // ── Section Toggle ───────────────────────────────────────
    toggleSection(sectionId, btn) {
        const body = document.getElementById(`disc-body-${sectionId}`);
        if (!body) return;
        const isOpen = body.style.display === 'block';
        
        body.style.display = isOpen ? 'none' : 'block';
        
        if (btn) {
            btn.classList.toggle('open', !isOpen);
            btn.innerHTML = !isOpen ? 'Close <span class="disc-chevron">›</span>' : 'Manage <span class="disc-chevron">›</span>';
        }
    },

    openSection(sectionId) {
        const body = document.getElementById(`disc-body-${sectionId}`);
        if (body && body.style.display !== 'block') {
            body.style.display = 'block';
            // Find the associated button to update its state
            const btn = document.querySelector(`button[onclick*="toggleSection('${sectionId}'"]`);
            if (btn) {
                btn.classList.add('open');
                btn.innerHTML = 'Close <span class="disc-chevron">›</span>';
            }
        }
    },

    // ── Render All ───────────────────────────────────────────
    renderAll() {
        this._renderSection('STAY_LENGTH',  'disc-list-stay-length',    r => this.renderStayLengthCard(r));
        this._renderSection('TIMING',       'disc-list-timing',         r => this.renderTimingCard(r));
        this._renderSection('GUEST',        'disc-list-guest',          r => this.renderGuestCard(r));
        this._renderSection('SEASONAL',     'disc-list-seasonal',       r => this.renderSeasonalCard(r));
        this._renderSection('OCCUPANCY',    'disc-list-occupancy',      r => this.renderOccupancyCard(r));
        this._updateBadges();
        if (window.lucide) window.lucide.createIcons();
    },

    _renderSection(type, containerId, renderer) {
        const el = document.getElementById(containerId);
        if (!el) return;
        const rules = window.DiscountEngine.data.filter(d => d.type === type);
        if (rules.length === 0) {
            el.innerHTML = `<div class="disc-empty"><div class="disc-empty-icon">✦</div>No rules configured yet.</div>`;
        } else {
            el.innerHTML = rules.map(r => renderer(r)).join('');
        }
    },

    _updateBadges() {
        const types = {
            'stay-length': 'STAY_LENGTH',
            'timing':      'TIMING',
            'guest':       'GUEST',
            'seasonal':    'SEASONAL',
            'occupancy':   'OCCUPANCY',
        };
        for (const [key, type] of Object.entries(types)) {
            const badge = document.getElementById(`disc-status-${key}`);
            if (!badge) continue;
            const active = window.DiscountEngine.getActiveCountByType(type);
            badge.textContent = `${active} Active`;
            badge.className = `disc-card-status ${active > 0 ? '' : 'inactive'}`;
        }
    },

    // ── Base Price Helper ────────────────────────────────────
    _getBasePrice() {
        try {
            const cal = JSON.parse(localStorage.getItem('ph_cal_pricing')) || {};
            return cal.basePrice || 5999;
        } catch(e) {
            return 5999;
        }
    },

    // ── Card Helpers ─────────────────────────────────────────
    _cardHeader(r) {
        const isActive = r.status === 'active';
        return `
            <div class="disc-item-header">
                <div class="disc-item-title-group">
                    <div style="display: flex; align-items: center; gap: 12px; margin-bottom: 2px;">
                        <input type="text" class="disc-item-name" value="${this._esc(r.name)}"
                            placeholder="Discount name"
                            onchange="DISCOUNT_UI.update('${r.id}','name',this.value)"
                            style="margin-bottom: 0;">
                        <label class="ph-toggle" title="${isActive ? 'Disable' : 'Enable'}">
                            <input type="checkbox" ${isActive ? 'checked' : ''}
                                onchange="DISCOUNT_UI.update('${r.id}','status',this.checked?'active':'inactive')">
                            <span class="ph-toggle-track"></span>
                        </label>
                    </div>
                    <input type="text" class="disc-item-desc" value="${this._esc(r.description||'')}"
                        placeholder="Short description..."
                        onchange="DISCOUNT_UI.update('${r.id}','description',this.value)">
                </div>
            </div>`;
    },

    _percentInputControl(r) {
        return `
            <div class="disc-condition-group">
                <label class="disc-label">Discount %</label>
                <div class="disc-percent-wrapper">
                    <input type="number" class="disc-input disc-percent-input" id="pct-${r.id}" value="${r.percentage}" min="1" max="60"
                        oninput="DISCOUNT_UI._onPercentInput('${r.id}', this.value)"
                        onchange="DISCOUNT_UI._onPercentChange('${r.id}', this.value)">
                    <span class="disc-percent-symbol">%</span>
                </div>
            </div>`;
    },

    _couponControl(r) {
        return `
            <div class="disc-condition-group">
                <label class="disc-label">Coupon Code</label>
                <div style="display: flex; gap: 8px;">
                    <input type="text" class="disc-input" id="coupon-${r.id}" value="${this._esc(r.couponCode || '')}"
                        placeholder="Optional"
                        onchange="DISCOUNT_UI.update('${r.id}', 'couponCode', this.value.toUpperCase())"
                        style="text-transform: uppercase;">
                    <button class="disc-coupon-gen-btn" onclick="DISCOUNT_UI.generateCoupon('${r.id}')">Generate</button>
                </div>
            </div>`;
    },

    _pricingPreviewRow(r) {
        const basePrice = this._getBasePrice();
        const pct = r.percentage || 0;
        const discountAmt = basePrice * (pct / 100);
        const guestPays = basePrice - discountAmt;
        const phFee = guestPays * 0.03;
        const hostReceives = guestPays - phFee;

        // Formatted with commas and zero decimals
        const fmt = val => '₹' + Math.round(val).toLocaleString('en-IN');

        return `
            <div class="disc-pricing-preview" id="preview-${r.id}">
                <div class="disc-preview-col">
                    <span class="disc-preview-lbl">Nightly Price</span>
                    <span class="disc-preview-val strike">${fmt(basePrice)}</span>
                </div>
                <div class="disc-preview-divider"></div>
                <div class="disc-preview-col">
                    <span class="disc-preview-lbl">Guest Pays</span>
                    <span class="disc-preview-val">${fmt(guestPays)}</span>
                </div>
                <div class="disc-preview-divider"></div>
                <div class="disc-preview-col">
                    <span class="disc-preview-lbl">Fee (3%)</span>
                    <span class="disc-preview-val fee">-${fmt(phFee)}</span>
                </div>
                <div class="disc-preview-divider"></div>
                <div class="disc-preview-col highlight">
                    <span class="disc-preview-lbl">Partner Receives</span>
                    <span class="disc-preview-val highlight">${fmt(hostReceives)}</span>
                </div>
            </div>`;
    },

    _cardFooter(r) {
        return `
            <div class="disc-item-footer">
                <button class="disc-delete-text-btn" onclick="DISCOUNT_UI.promptDelete('${r.id}')">Delete Discount</button>
            </div>
        `;
    },

    // ── Input Handlers ───────────────────────────────────────
    _onPercentInput(id, value) {
        // Enforce max length / boundaries visually while typing if needed, 
        // but mostly we want to update the live preview.
        let pct = parseInt(value) || 0;
        if (pct < 0) pct = 0;
        if (pct > 100) pct = 100;
        
        const previewEl = document.getElementById(`preview-${id}`);
        if (!previewEl) return;
        
        const basePrice = this._getBasePrice();
        const discountAmt = basePrice * (pct / 100);
        const guestPays = basePrice - discountAmt;
        const phFee = guestPays * 0.03;
        const hostReceives = guestPays - phFee;
        
        const fmt = val => '₹' + Math.round(val).toLocaleString('en-IN');
        
        // Update DOM elements in preview box
        const vals = previewEl.querySelectorAll('.disc-preview-val');
        if (vals.length === 4) {
            vals[1].textContent = fmt(guestPays);
            vals[2].textContent = `-${fmt(phFee)}`;
            vals[3].textContent = fmt(hostReceives);
        }
    },

    _onPercentChange(id, value) {
        let pct = parseInt(value) || 0;
        if (pct < 1) pct = 1;
        if (pct > 60) pct = 60;
        document.getElementById(`pct-${id}`).value = pct;
        window.DiscountEngine.updateDiscount(id, { percentage: pct });
        this._onPercentInput(id, pct); // final visual update
    },

    generateCoupon(id) {
        const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
        let code = 'PH';
        for (let i = 0; i < 6; i++) {
            code += chars.charAt(Math.floor(Math.random() * chars.length));
        }
        const input = document.getElementById(`coupon-${id}`);
        if (input) {
            input.value = code;
            window.DiscountEngine.updateDiscount(id, { couponCode: code });
        }
    },

    promptDelete(id) {
        // Create generic ph-delete-modal if it doesn't exist, matching the pausehour style
        let modal = document.getElementById('ph-delete-discount-modal');
        if (!modal) {
            const html = `
                <div id="ph-delete-discount-modal" class="fixed inset-0 z-[100] bg-gray-900/40 backdrop-blur-sm flex items-center justify-center p-4 transition-opacity duration-200" onclick="DISCOUNT_UI.cancelDelete(event)">
                    <div class="bg-white rounded-2xl w-full max-w-sm overflow-hidden shadow-2xl transform scale-95 opacity-0 transition-all duration-200" onclick="event.stopPropagation()">
                        <div class="p-6">
                            <h3 class="text-xl font-bold text-gray-900 mb-2">Delete Discount?</h3>
                            <p class="text-sm text-gray-500 mb-6">Are you sure you want to delete this discount rule? This action cannot be undone.</p>
                            <div class="flex gap-3">
                                <button onclick="DISCOUNT_UI.cancelDelete()" class="flex-1 px-4 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl font-bold text-sm transition-colors">Cancel</button>
                                <button id="ph-confirm-delete-discount-btn" class="flex-1 px-4 py-2.5 bg-red-500 hover:bg-red-600 text-white rounded-xl font-bold text-sm transition-colors">Delete</button>
                            </div>
                        </div>
                    </div>
                </div>
            `;
            document.body.insertAdjacentHTML('beforeend', html);
            modal = document.getElementById('ph-delete-discount-modal');
        }
        
        // Show modal
        modal.classList.remove('hidden');
        // Animate in
        setTimeout(() => {
            modal.classList.remove('opacity-0');
            modal.children[0].classList.remove('scale-95', 'opacity-0');
        }, 10);
        
        // Bind action
        const confirmBtn = document.getElementById('ph-confirm-delete-discount-btn');
        confirmBtn.onclick = () => {
            window.DiscountEngine.removeDiscount(id);
            this.cancelDelete();
        };
    },

    cancelDelete(e) {
        if (e && e.target.id !== 'ph-delete-discount-modal') return;
        const modal = document.getElementById('ph-delete-discount-modal');
        if (modal) {
            modal.classList.add('opacity-0');
            modal.children[0].classList.add('scale-95', 'opacity-0');
            setTimeout(() => {
                modal.classList.add('hidden');
            }, 200);
        }
    },

    _esc(s) {
        if (!s) return '';
        return String(s).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
    },

    // ── Section Renderers ────────────────────────────────────

    // 1. Stay Length
    renderStayLengthCard(r) {
        const minN = r.conditions?.minNights || 1;
        return `
            <div class="disc-item-card ${r.status==='active'?'is-active':''}" id="card-${r.id}">
                ${this._cardHeader(r)}
                <div class="disc-conditions">
                    <div class="disc-condition-group">
                        <label class="disc-label">Minimum Nights</label>
                        <div class="disc-stepper">
                            <button class="disc-stepper-btn" onclick="DISCOUNT_UI._stepNights('${r.id}',-1)">−</button>
                            <input type="number" class="disc-stepper-input" id="nights-${r.id}" value="${minN}" min="1"
                                onchange="DISCOUNT_UI.updateCond('${r.id}','minNights',parseInt(this.value)||1)">
                            <span class="disc-stepper-suffix">nights</span>
                            <button class="disc-stepper-btn" onclick="DISCOUNT_UI._stepNights('${r.id}',1)">+</button>
                        </div>
                    </div>
                    ${this._percentInputControl(r)}
                    ${this._couponControl(r)}
                </div>
                ${this._pricingPreviewRow(r)}
                ${this._cardFooter(r)}
            </div>`;
    },

    _stepNights(id, delta) {
        const inp = document.getElementById(`nights-${id}`);
        if (!inp) return;
        const val = Math.max(1, (parseInt(inp.value) || 1) + delta);
        inp.value = val;
        window.DiscountEngine.updateCondition(id, 'minNights', val);
    },

    // 2. Timing (Early Bird / Last Minute)
    renderTimingCard(r) {
        const isBird   = r.subType === 'EARLY_BIRD' || r.conditions?.advanceDaysMin;
        const isLast   = r.subType === 'LAST_MINUTE' || r.conditions?.advanceDaysMax;
        const daysVal  = isBird ? (r.conditions?.advanceDaysMin||30) : (r.conditions?.advanceDaysMax||7);
        const dayLabel = isBird ? 'Minimum advance days' : 'Within days of arrival';
        return `
            <div class="disc-item-card ${r.status==='active'?'is-active':''}" id="card-${r.id}">
                ${this._cardHeader(r)}
                <div class="disc-conditions">
                    <div class="disc-condition-group">
                        <label class="disc-label">Type</label>
                        <select class="disc-select" onchange="DISCOUNT_UI._changeTimingSubType('${r.id}',this.value)">
                            <option value="EARLY_BIRD" ${isBird?'selected':''}>🕐 Early Bird</option>
                            <option value="LAST_MINUTE" ${isLast?'selected':''}>⚡ Last Minute</option>
                        </select>
                    </div>
                    <div class="disc-condition-group">
                        <label class="disc-label">${dayLabel}</label>
                        <div class="disc-stepper">
                            <button class="disc-stepper-btn" onclick="DISCOUNT_UI._stepDays('${r.id}','${isBird?'advanceDaysMin':'advanceDaysMax'}',-1)">−</button>
                            <input type="number" class="disc-stepper-input" id="days-${r.id}" value="${daysVal}" min="1"
                                onchange="DISCOUNT_UI._saveDays('${r.id}','${isBird?'advanceDaysMin':'advanceDaysMax'}',this.value)">
                            <span class="disc-stepper-suffix">days</span>
                            <button class="disc-stepper-btn" onclick="DISCOUNT_UI._stepDays('${r.id}','${isBird?'advanceDaysMin':'advanceDaysMax'}',1)">+</button>
                        </div>
                    </div>
                    ${this._percentInputControl(r)}
                    ${this._couponControl(r)}
                </div>
                ${this._pricingPreviewRow(r)}
                ${this._cardFooter(r)}
            </div>`;
    },

    _changeTimingSubType(id, subType) {
        const cond = subType === 'EARLY_BIRD'
            ? { advanceDaysMin: 30, advanceDaysMax: undefined }
            : { advanceDaysMax: 7,  advanceDaysMin: undefined };
        window.DiscountEngine.updateDiscount(id, { subType, conditions: cond });
    },

    _stepDays(id, field, delta) {
        const inp = document.getElementById(`days-${id}`);
        if (!inp) return;
        const val = Math.max(1, (parseInt(inp.value)||1) + delta);
        inp.value = val;
        window.DiscountEngine.updateCondition(id, field, val);
    },

    _saveDays(id, field, val) {
        window.DiscountEngine.updateCondition(id, field, parseInt(val)||1);
    },

    // 3. Guest
    renderGuestCard(r) {
        const target = r.conditions?.target || 'new';
        const pills = [
            { val: 'new',        label: '✨ First Booking' },
            { val: 'returning',  label: '🔁 Returning'    },
            { val: 'top_rated',  label: '⭐ Top Rated'    },
        ];
        const pillsHtml = pills.map(p => `
            <button class="disc-guest-pill ${target===p.val?'selected':''}"
                onclick="DISCOUNT_UI._selectGuestTarget('${r.id}','${p.val}',this)">${p.label}</button>
        `).join('');
        return `
            <div class="disc-item-card ${r.status==='active'?'is-active':''}" id="card-${r.id}">
                ${this._cardHeader(r)}
                <div class="disc-conditions">
                    <div class="disc-condition-group" style="flex: 2; min-width: 200px;">
                        <label class="disc-label">Target audience</label>
                        <div class="disc-guest-pills">${pillsHtml}</div>
                    </div>
                    ${this._percentInputControl(r)}
                    ${this._couponControl(r)}
                </div>
                ${this._pricingPreviewRow(r)}
                ${this._cardFooter(r)}
            </div>`;
    },

    _selectGuestTarget(id, target, btn) {
        const card = btn.closest('.disc-item-card');
        card.querySelectorAll('.disc-guest-pill').forEach(p => p.classList.remove('selected'));
        btn.classList.add('selected');
        window.DiscountEngine.updateCondition(id, 'target', target);
    },

    // 4. Seasonal
    renderSeasonalCard(r) {
        const c = r.conditions || {};
        return `
            <div class="disc-item-card ${r.status==='active'?'is-active':''}" id="card-${r.id}">
                ${this._cardHeader(r)}
                <div class="disc-conditions">
                    <div class="disc-condition-group">
                        <label class="disc-label">Start Date</label>
                        <input type="date" class="disc-input" value="${c.startDate||''}"
                            onchange="DISCOUNT_UI.updateCond('${r.id}','startDate',this.value)">
                    </div>
                    <div class="disc-condition-group">
                        <label class="disc-label">End Date</label>
                        <input type="date" class="disc-input" value="${c.endDate||''}"
                            onchange="DISCOUNT_UI.updateCond('${r.id}','endDate',this.value)">
                    </div>
                    ${this._percentInputControl(r)}
                    ${this._couponControl(r)}
                </div>
                ${this._pricingPreviewRow(r)}
                ${this._cardFooter(r)}
            </div>`;
    },

    // 5. Occupancy
    renderOccupancyCard(r) {
        const days = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
        const activeDays = r.conditions?.applicableDays || [];
        const daysHtml = days.map(d => `
            <button class="disc-day-btn ${activeDays.includes(d)?'selected':''}"
                onclick="DISCOUNT_UI.toggleDay('${r.id}','${d}',this)">${d}</button>
        `).join('');
        return `
            <div class="disc-item-card ${r.status==='active'?'is-active':''}" id="card-${r.id}">
                ${this._cardHeader(r)}
                <div class="disc-conditions">
                    <div class="disc-condition-group" style="flex: 2; min-width: 200px;">
                        <label class="disc-label">Applicable Days</label>
                        <div class="disc-days-grid">${daysHtml}</div>
                    </div>
                    ${this._percentInputControl(r)}
                    ${this._couponControl(r)}
                </div>
                ${this._pricingPreviewRow(r)}
                ${this._cardFooter(r)}
            </div>`;
    },

    // ── CRUD Actions ─────────────────────────────────────────
    update(id, field, value) {
        window.DiscountEngine.updateDiscount(id, { [field]: value });
    },

    updateCond(id, field, value) {
        window.DiscountEngine.updateCondition(id, field, value);
    },

    toggleDay(id, day, btn) {
        const discount = window.DiscountEngine.data.find(d => d.id === id);
        if (!discount) return;
        let days = [...(discount.conditions?.applicableDays || [])];
        if (days.includes(day)) {
            days = days.filter(d => d !== day);
            btn.classList.remove('selected');
        } else {
            days.push(day);
            btn.classList.add('selected');
        }
        window.DiscountEngine.updateCondition(id, 'applicableDays', days);
    },

    remove(id) {
        // Now handled by modal
        window.DiscountEngine.removeDiscount(id);
    },

    addRule(type) {
        const defaults = {
            STAY_LENGTH:  { name: '', description: '', conditions: { minNights: 1 }, percentage: '', couponCode: '' },
            TIMING:       { name: '', description: '', conditions: { advanceDaysMin: 7 }, subType: 'EARLY_BIRD', percentage: '', couponCode: '' },
            GUEST:        { name: '', description: '', conditions: { target: 'new' }, percentage: '', couponCode: '' },
            SEASONAL:     { name: '', description: '', conditions: { startDate:'', endDate:'' }, percentage: '', couponCode: '' },
            OCCUPANCY:    { name: '', description: '', conditions: { applicableDays: [] }, percentage: '', couponCode: '' },
        };
        window.DiscountEngine.addDiscount({ type, ...(defaults[type] || {}) });
    }
};

document.addEventListener('DOMContentLoaded', () => {
    setTimeout(() => {
        if (window.DISCOUNT_UI) window.DISCOUNT_UI.init();
    }, 150);
});

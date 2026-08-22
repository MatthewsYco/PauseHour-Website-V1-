// ============================================================
// PauseHour — Finance Engine (Phase 1)
// Module: window.PH_FINANCE
// All Finance data, calculations, rendering and interactions.
// ============================================================

window.PH_FINANCE = (function () {
    'use strict';

    // ── State ────────────────────────────────────────────────
    const state = {
        activeView: 'overview',
        activeProperty: 'all',
        searchQuery: '',
        txnFilters: { type: 'all', status: 'all', dateFrom: '', dateTo: '' },
        payoutStatus: 'upcoming',
        chartPeriod: '6m',
        isInitialized: false,
    };

    // ── Helpers ──────────────────────────────────────────────
    const $id = id => document.getElementById(id);
    function fmt(n) {
        return '₹' + Math.abs(n).toLocaleString('en-IN');
    }
    function fmtDate(iso) {
        if (!iso) return '—';
        const d = new Date(iso + 'T00:00:00');
        return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
    }
    function fmtShort(iso) {
        if (!iso) return '—';
        const d = new Date(iso + 'T00:00:00');
        return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
    }
    function esc(s) {
        if (s == null) return '';
        return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
    }

    // ── Mock Data ─────────────────────────────────────────────
    const PROPERTIES = [
        { id: 'prop-1', name: 'Azure Infinity Pool Villa',   location: 'Jubilee Hills, Hyderabad' },
        { id: 'prop-2', name: 'Goa Beachfront Retreat',      location: 'Candolim, Goa' },
    ];

    let PAYOUT_ACCOUNTS = [
        {
            id: 'pa_1',
            bankName: 'HDFC Bank',
            holderName: 'Rahul Varma',
            masked: '••••4219',
            ifsc: 'HDFC0001234',
            status: 'verified',
            isDefault: true
        }
    ];

    // grossAmount is the raw guest-facing amount
    // hostDiscount is host-funded reduction (negative)
    // platformFee is PauseHour fee (negative)
    // taxes: applicable tax/withholding (negative or 0)
    // netAmount = grossAmount + hostDiscount + platformFee + taxes
    const TRANSACTIONS = [
        {
            id: 'TXN-001', bookingId: 'PH-483921',
            propertyId: 'prop-1', propertyName: 'Azure Infinity Pool Villa',
            guestName: 'Rahul Varma', type: 'earning',
            grossAmount: 24000, hostDiscount: -2000, platformFee: -2200, taxes: 0, netAmount: 19800,
            status: 'paid', date: '2026-08-05',
            checkIn: '2026-07-28', checkOut: '2026-07-30',
            payoutId: 'PAY-001', description: '2-night stay · 2 guests',
            nights: 2,
        },
        {
            id: 'TXN-002', bookingId: 'PH-483920',
            propertyId: 'prop-1', propertyName: 'Azure Infinity Pool Villa',
            guestName: 'Priya Sharma', type: 'earning',
            grossAmount: 18000, hostDiscount: 0, platformFee: -1650, taxes: 0, netAmount: 16350,
            status: 'paid', date: '2026-07-29',
            checkIn: '2026-07-24', checkOut: '2026-07-27',
            payoutId: 'PAY-001', description: '3-night stay · 4 guests',
            nights: 3,
        },
        {
            id: 'TXN-003', bookingId: 'PH-483918',
            propertyId: 'prop-2', propertyName: 'Goa Beachfront Retreat',
            guestName: 'Arjun Mehta', type: 'earning',
            grossAmount: 32000, hostDiscount: -3000, platformFee: -2665, taxes: 0, netAmount: 26335,
            status: 'paid', date: '2026-07-22',
            checkIn: '2026-07-17', checkOut: '2026-07-22',
            payoutId: 'PAY-001', description: '5-night stay · 6 guests',
            nights: 5,
        },
        {
            id: 'TXN-004', bookingId: 'PH-483919',
            propertyId: 'prop-1', propertyName: 'Azure Infinity Pool Villa',
            guestName: 'Vikram Singh', type: 'refund',
            grossAmount: -5000, hostDiscount: 0, platformFee: 458, taxes: 0, netAmount: -4542,
            status: 'paid', date: '2026-07-25',
            checkIn: '2026-07-20', checkOut: '2026-07-22',
            payoutId: 'PAY-001', description: 'Partial refund · guest cancellation',
            nights: 0,
        },
        {
            id: 'TXN-005', bookingId: 'PH-483925',
            propertyId: 'prop-1', propertyName: 'Azure Infinity Pool Villa',
            guestName: 'Sanya Kapoor', type: 'earning',
            grossAmount: 12000, hostDiscount: 0, platformFee: -1100, taxes: 0, netAmount: 10900,
            status: 'processing', date: '2026-08-08',
            checkIn: '2026-08-05', checkOut: '2026-08-07',
            payoutId: 'PAY-002', description: '2-night stay · 3 guests',
            nights: 2,
        },
        {
            id: 'TXN-006', bookingId: 'PH-483929',
            propertyId: 'prop-2', propertyName: 'Goa Beachfront Retreat',
            guestName: 'Neha Gupta', type: 'earning',
            grossAmount: 28000, hostDiscount: -2500, platformFee: -2335, taxes: 0, netAmount: 23165,
            status: 'upcoming', date: '2026-08-20',
            checkIn: '2026-08-15', checkOut: '2026-08-19',
            payoutId: 'PAY-003', description: '4-night stay · 2 guests',
            nights: 4,
        },
        {
            id: 'TXN-007', bookingId: 'PH-483930',
            propertyId: 'prop-1', propertyName: 'Azure Infinity Pool Villa',
            guestName: 'Rohit Agarwal', type: 'earning',
            grossAmount: 15000, hostDiscount: 0, platformFee: -1375, taxes: 0, netAmount: 13625,
            status: 'upcoming', date: '2026-08-22',
            checkIn: '2026-08-20', checkOut: '2026-08-25',
            payoutId: 'PAY-003', description: '5-night stay · 4 guests',
            nights: 5,
        },
        {
            id: 'TXN-008', bookingId: 'PH-483915',
            propertyId: 'prop-2', propertyName: 'Goa Beachfront Retreat',
            guestName: 'Kavya Reddy', type: 'earning',
            grossAmount: 22000, hostDiscount: -1500, platformFee: -1881, taxes: 0, netAmount: 18619,
            status: 'paid', date: '2026-07-15',
            checkIn: '2026-07-12', checkOut: '2026-07-15',
            payoutId: 'PAY-000', description: '3-night stay · 2 guests',
            nights: 3,
        },
        {
            id: 'TXN-009', bookingId: 'PH-483935',
            propertyId: 'prop-1', propertyName: 'Azure Infinity Pool Villa',
            guestName: 'Ananya Iyer', type: 'earning',
            grossAmount: 9000, hostDiscount: 0, platformFee: -825, taxes: 0, netAmount: 8175,
            status: 'upcoming', date: '2026-09-05',
            checkIn: '2026-09-03', checkOut: '2026-09-06',
            payoutId: 'PAY-004', description: '3-night stay · 2 guests',
            nights: 3,
        },
        {
            id: 'TXN-010', bookingId: 'PH-483920',
            propertyId: 'prop-1', propertyName: 'Azure Infinity Pool Villa',
            guestName: 'Priya Sharma', type: 'adjustment',
            grossAmount: -1200, hostDiscount: 0, platformFee: 0, taxes: 0, netAmount: -1200,
            status: 'paid', date: '2026-07-30',
            checkIn: '2026-07-24', checkOut: '2026-07-27',
            payoutId: 'PAY-001', description: 'Late checkout adjustment',
            nights: 0,
        },
        {
            id: 'TXN-011', bookingId: 'PH-483932',
            propertyId: 'prop-2', propertyName: 'Goa Beachfront Retreat',
            guestName: 'Dev Sharma', type: 'earning',
            grossAmount: 14000, hostDiscount: -500, platformFee: -1237, taxes: 0, netAmount: 12263,
            status: 'released', date: '2026-08-10',
            checkIn: '2026-08-07', checkOut: '2026-08-10',
            payoutId: null, description: '3-night stay · 5 guests',
            nights: 3,
        },
        {
            id: 'TXN-012', bookingId: 'PH-483940',
            propertyId: 'prop-2', propertyName: 'Goa Beachfront Retreat',
            guestName: 'Meera Pillai', type: 'earning',
            grossAmount: 36000, hostDiscount: -4000, platformFee: -2936, taxes: 0, netAmount: 29064,
            status: 'upcoming', date: '2026-09-02',
            checkIn: '2026-08-28', checkOut: '2026-09-01',
            payoutId: 'PAY-004', description: '4-night stay · 3 guests',
            nights: 4,
        },
    ];

    const PAYOUTS = [
        {
            id: 'PAY-000', totalAmount: 18619, status: 'paid',
            scheduledDate: '2026-07-15', paidDate: '2026-07-15',
            transactionIds: ['TXN-008'],
            payoutAccount: 'HDFC ••••4219', bankName: 'HDFC Bank',
            timeline: [
                { label: 'Booking confirmed',   done: true  },
                { label: 'Guest check-in',      done: true  },
                { label: 'Earnings released',   done: true  },
                { label: 'Payout processing',   done: true  },
                { label: 'Bank credited',       done: true  },
            ],
        },
        {
            id: 'PAY-001', totalAmount: 56743, status: 'paid',
            scheduledDate: '2026-08-05', paidDate: '2026-08-05',
            transactionIds: ['TXN-001', 'TXN-002', 'TXN-003', 'TXN-004', 'TXN-010'],
            payoutAccount: 'HDFC ••••4219', bankName: 'HDFC Bank',
            timeline: [
                { label: 'Booking confirmed',   done: true  },
                { label: 'Guest check-in',      done: true  },
                { label: 'Earnings released',   done: true  },
                { label: 'Payout processing',   done: true  },
                { label: 'Bank credited',       done: true  },
            ],
        },
        {
            id: 'PAY-002', totalAmount: 10900, status: 'processing',
            scheduledDate: '2026-08-12',
            transactionIds: ['TXN-005'],
            payoutAccount: 'HDFC ••••4219', bankName: 'HDFC Bank',
            timeline: [
                { label: 'Booking confirmed',   done: true  },
                { label: 'Guest check-in',      done: true  },
                { label: 'Earnings released',   done: true  },
                { label: 'Payout processing',   done: false, active: true },
                { label: 'Bank credited',       done: false },
            ],
        },
        {
            id: 'PAY-003', totalAmount: 36790, status: 'upcoming',
            scheduledDate: '2026-08-28',
            transactionIds: ['TXN-006', 'TXN-007'],
            payoutAccount: 'HDFC ••••4219', bankName: 'HDFC Bank',
            timeline: [
                { label: 'Booking confirmed',   done: true  },
                { label: 'Guest check-in',      done: false, active: true },
                { label: 'Earnings released',   done: false },
                { label: 'Payout processing',   done: false },
                { label: 'Bank credited',       done: false },
            ],
        },
        {
            id: 'PAY-004', totalAmount: 37239, status: 'upcoming',
            scheduledDate: '2026-09-10',
            transactionIds: ['TXN-009', 'TXN-012'],
            payoutAccount: 'HDFC ••••4219', bankName: 'HDFC Bank',
            timeline: [
                { label: 'Booking confirmed',   done: true  },
                { label: 'Guest check-in',      done: false, active: true },
                { label: 'Earnings released',   done: false },
                { label: 'Payout processing',   done: false },
                { label: 'Bank credited',       done: false },
            ],
        },
    ];

    // Chart data by period
    const CHART_DATA = {
        '7d': {
            labels: ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'],
            values: [0, 6000, 0, 19800, 0, 12263, 10900],
        },
        '30d': {
            labels: ['Jul 1','Jul 8','Jul 15','Jul 22','Jul 29','Aug 5','Aug 10'],
            values: [14000, 18619, 22000, 26335, 31350, 19800, 12263],
        },
        '6m': {
            labels: ['Mar','Apr','May','Jun','Jul','Aug'],
            values: [24500, 18200, 31500, 28000, 57900, 42963],
        },
        '12m': {
            labels: ['Sep','Oct','Nov','Dec','Jan','Feb','Mar','Apr','May','Jun','Jul','Aug'],
            values: [12000, 15000, 22000, 18500, 8000, 14000, 24500, 18200, 31500, 28000, 57900, 42963],
        },
    };

    // ── KPI Computation ──────────────────────────────────────
    function computeKPIs(propFilter) {
        const now = new Date('2026-08-11');
        const thisMonth = '2026-08';

        let thisMonthNet = 0, availableNet = 0, processingNet = 0, upcomingNet = 0, totalPaidOut = 0;

        TRANSACTIONS.forEach(t => {
            if (propFilter !== 'all' && t.propertyId !== propFilter) return;
            const tMonth = t.date.substring(0, 7);
            if (t.status === 'paid' && tMonth === thisMonth) thisMonthNet += t.netAmount;
            if (t.status === 'released') availableNet += t.netAmount;
            if (t.status === 'processing') processingNet += t.netAmount;
            if (t.status === 'upcoming') upcomingNet += t.netAmount;
        });

        PAYOUTS.forEach(p => {
            if (p.status === 'paid') {
                if (propFilter === 'all') {
                    totalPaidOut += p.totalAmount;
                } else {
                    // Sum matching transactions in this payout
                    p.transactionIds.forEach(tid => {
                        const t = TRANSACTIONS.find(x => x.id === tid);
                        if (t && t.propertyId === propFilter && t.netAmount > 0) totalPaidOut += t.netAmount;
                    });
                }
            }
        });

        return { thisMonthNet, availableNet, processingNet, upcomingNet, totalPaidOut };
    }

    // ── Data Access ──────────────────────────────────────────
    function getTransactions(filters) {
        let txns = [...TRANSACTIONS];
        if (filters.propertyId && filters.propertyId !== 'all') {
            txns = txns.filter(t => t.propertyId === filters.propertyId);
        }
        if (filters.type && filters.type !== 'all') {
            txns = txns.filter(t => t.type === filters.type);
        }
        if (filters.status && filters.status !== 'all') {
            txns = txns.filter(t => t.status === filters.status);
        }
        if (filters.dateFrom) {
            txns = txns.filter(t => t.date >= filters.dateFrom);
        }
        if (filters.dateTo) {
            txns = txns.filter(t => t.date <= filters.dateTo);
        }
        if (filters.query) {
            const q = filters.query.toLowerCase();
            txns = txns.filter(t =>
                t.guestName.toLowerCase().includes(q) ||
                t.bookingId.toLowerCase().includes(q) ||
                t.propertyName.toLowerCase().includes(q) ||
                t.id.toLowerCase().includes(q)
            );
        }
        // Sort by date descending
        return txns.sort((a, b) => b.date.localeCompare(a.date));
    }

    function getPayouts(statusFilter) {
        if (!statusFilter || statusFilter === 'all') return [...PAYOUTS];
        return PAYOUTS.filter(p => p.status === statusFilter);
    }

    function getTxnById(id) { return TRANSACTIONS.find(t => t.id === id); }
    function getPayoutById(id) { return PAYOUTS.find(p => p.id === id); }

    function getUpcomingProjections() {
        const augUpcoming = TRANSACTIONS
            .filter(t => t.status === 'upcoming' && t.date.startsWith('2026-08') && t.netAmount > 0)
            .reduce((s, t) => s + t.netAmount, 0);
        const sepUpcoming = TRANSACTIONS
            .filter(t => t.status === 'upcoming' && t.date.startsWith('2026-09') && t.netAmount > 0)
            .reduce((s, t) => s + t.netAmount, 0);
        const augBookings = TRANSACTIONS.filter(t => t.status === 'upcoming' && t.date.startsWith('2026-08') && t.netAmount > 0).length;
        const sepBookings = TRANSACTIONS.filter(t => t.status === 'upcoming' && t.date.startsWith('2026-09') && t.netAmount > 0).length;
        return [
            { month: 'August', amount: augUpcoming, bookings: augBookings },
            { month: 'September', amount: sepUpcoming, bookings: sepBookings },
        ];
    }

    // ── Badge HTML ───────────────────────────────────────────
    function badge(status) {
        const map = {
            paid:        ['fn-badge-paid',        'check_circle',  'Paid'],
            processing:  ['fn-badge-processing',  'pending',       'Processing'],
            upcoming:    ['fn-badge-upcoming',     'schedule',      'Upcoming'],
            released:    ['fn-badge-released',     'lock_open',     'Available'],
            failed:      ['fn-badge-failed',       'cancel',        'Failed'],
            refund:      ['fn-badge-refund',       'undo',          'Refund'],
            adjustment:  ['fn-badge-adjustment',   'tune',          'Adjustment'],
        };
        const [cls, icon, label] = map[status] || ['fn-badge-refund', 'info', status];
        return `<span class="fn-badge ${cls}"><span class="material-symbols-outlined" style="font-size:12px">${icon}</span>${label}</span>`;
    }

    function typeBadge(type) {
        const map = {
            earning:    ['fn-badge-paid',       'trending_up',   'Earning'],
            payout:     ['fn-badge-upcoming',   'payments',      'Payout'],
            refund:     ['fn-badge-refund',     'undo',          'Refund'],
            adjustment: ['fn-badge-adjustment', 'tune',          'Adjustment'],
            fee:        ['fn-badge-processing', 'percent',       'Fee'],
        };
        const [cls, icon, label] = map[type] || ['fn-badge-refund', 'info', type];
        return `<span class="fn-badge ${cls}"><span class="material-symbols-outlined" style="font-size:12px">${icon}</span>${label}</span>`;
    }

    // ── SVG Chart Renderer ───────────────────────────────────
    function renderChart(period) {
        state.chartPeriod = period;
        const data = CHART_DATA[period] || CHART_DATA['6m'];
        const container = $id('fn-chart-svg-container');
        const labelsEl = $id('fn-chart-labels');
        if (!container) return;

        const W = 600, H = 190, PT = 20, PR = 8, PB = 16, PL = 8;
        const iW = W - PL - PR, iH = H - PT - PB;
        const vals = data.values;
        const max = Math.max(...vals, 1000);
        const n = vals.length;

        const pts = vals.map((v, i) => ({
            x: PL + (n <= 1 ? iW / 2 : (i / (n - 1)) * iW),
            y: PT + iH - (v / max) * iH,
            v,
        }));

        const polyline = pts.map(p => `${p.x},${p.y}`).join(' ');
        const fillPath = `${pts.map(p => `${p.x},${p.y}`).join(' ')} ${pts[pts.length-1].x},${H-PB} ${pts[0].x},${H-PB}`;

        // Grid lines
        const gridLines = [0.25, 0.5, 0.75, 1].map(frac => {
            const y = PT + iH - frac * iH;
            return `<line x1="${PL}" y1="${y}" x2="${W - PR}" y2="${y}" stroke="#f3f4f6" stroke-width="1"/>`;
        }).join('');

        const dots = pts.map((p, i) =>
            `<circle class="fn-chart-dot" cx="${p.x}" cy="${p.y}" r="4.5"
                fill="#fff" stroke="#F57C28" stroke-width="2"
                data-value="${p.v}" data-label="${esc(data.labels[i])}"
                onmouseover="PH_FINANCE.showChartTooltip(event, '${esc(data.labels[i])}', ${p.v})"
                onmouseout="PH_FINANCE.hideChartTooltip()"/>`
        ).join('');

        container.innerHTML = `
            <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet"
                 xmlns="http://www.w3.org/2000/svg" style="width:100%;height:100%;">
                <defs>
                    <linearGradient id="fnChartGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%"   stop-color="#F57C28" stop-opacity="0.16"/>
                        <stop offset="100%" stop-color="#F57C28" stop-opacity="0"/>
                    </linearGradient>
                </defs>
                ${gridLines}
                <polygon points="${fillPath}" fill="url(#fnChartGrad)"/>
                <polyline points="${polyline}" fill="none" stroke="#F57C28"
                    stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
                ${dots}
            </svg>`;

        // Period-btn active state
        document.querySelectorAll('.fn-period-btn').forEach(b => {
            b.classList.toggle('active', b.dataset.period === period);
        });

        // Labels
        if (labelsEl) {
            labelsEl.innerHTML = data.labels.map(l =>
                `<span class="fn-chart-label">${esc(l)}</span>`
            ).join('');
        }
    }

    function showChartTooltip(event, label, value) {
        const tooltip = $id('fn-chart-tooltip');
        if (!tooltip) return;
        tooltip.textContent = `${label}: ${fmt(value)}`;
        const rect = event.target.getBoundingClientRect();
        const container = event.target.closest('.fn-chart-area').getBoundingClientRect();
        tooltip.style.left = (rect.left - container.left + rect.width / 2) + 'px';
        tooltip.style.top = (rect.top - container.top) + 'px';
        tooltip.style.display = 'block';
    }
    function hideChartTooltip() {
        const t = $id('fn-chart-tooltip');
        if (t) t.style.display = 'none';
    }

    // ── Toast ────────────────────────────────────────────────
    function showToast(title, msg, type) {
        type = type || 'success';
        const container = $id('fn-toast-container');
        if (!container) return;
        const iconMap = { success: 'check_circle', info: 'info', error: 'error' };
        const toast = document.createElement('div');
        toast.className = `fn-toast ${type}`;
        toast.innerHTML = `
            <span class="material-symbols-outlined fn-toast-icon">${iconMap[type] || 'info'}</span>
            <div class="fn-toast-body">
                <p class="fn-toast-title">${esc(title)}</p>
                ${msg ? `<p class="fn-toast-msg">${esc(msg)}</p>` : ''}
            </div>`;
        container.appendChild(toast);
        setTimeout(() => {
            toast.classList.add('closing');
            setTimeout(() => toast.remove(), 220);
        }, 4200);
    }

    // ── Drawer ────────────────────────────────────────────────
    function openDrawer(html, title, sub) {
        const overlay = $id('fn-drawer-overlay');
        const drawer = $id('fn-drawer');
        const content = $id('fn-drawer-content');
        if (!overlay || !drawer || !content) return;
        content.innerHTML = `
            <div class="fn-drawer-header">
                <div>
                    <div class="fn-drawer-title">${esc(title)}</div>
                    ${sub ? `<div class="fn-drawer-sub">${esc(sub)}</div>` : ''}
                </div>
                <button class="fn-drawer-close" onclick="PH_FINANCE.closeDrawer()"
                    aria-label="Close panel">
                    <span class="material-symbols-outlined" style="font-size:18px">close</span>
                </button>
            </div>
            <div class="fn-drawer-body">${html}</div>`;
        overlay.classList.add('open');
        drawer.classList.add('open');
        document.body.classList.add('fn-drawer-open');

        // Close on Escape
        document.addEventListener('keydown', _escHandler);
    }

    function closeDrawer() {
        const overlay = $id('fn-drawer-overlay');
        const drawer = $id('fn-drawer');
        if (overlay) overlay.classList.remove('open');
        if (drawer) drawer.classList.remove('open');
        document.body.classList.remove('fn-drawer-open');
        document.removeEventListener('keydown', _escHandler);
    }

    function _escHandler(e) {
        if (e.key === 'Escape') closeDrawer();
    }

    function renderForecast() {
        const el = $id('fn-view-forecast');
        if (!el) return;

        el.innerHTML = `
            <div class="fn-card" style="margin-bottom:24px;">
                <div class="fn-empty">
                    <span class="material-symbols-outlined fn-empty-icon" style="font-size:48px; color:#F57C28;">insights</span>
                    <p class="fn-empty-title" style="font-size:18px; margin-top:16px;">Demand Intelligence & Forecasting</p>
                    <p class="fn-empty-sub" style="max-width:600px; margin:12px auto 24px;">
                        The full Forecast Engine is currently in development. Soon, you will be able to see exactly how local events, travel velocity, and historical trends are driving your property's projected earnings.
                    </p>
                    <button class="btn-primary" onclick="PH_FINANCE.switchView('reports')">Back to Reports</button>
                </div>
            </div>
        `;
    }

    // ── Transaction Drawer ───────────────────────────────────
    function openTransactionDrawer(id) {
        const t = getTxnById(id);
        if (!t) return;

        const isNeg = amt => amt < 0;
        const row = (label, value, cls) =>
            `<div class="fn-breakdown-row">
                <span class="fn-breakdown-label">${esc(label)}</span>
                <span class="fn-breakdown-value ${cls || ''}">${value}</span>
            </div>`;

        const discountRow = t.hostDiscount !== 0
            ? row('Host discount', `−${fmt(Math.abs(t.hostDiscount))}`, 'negative') : '';
        const feeRow = t.platformFee !== 0
            ? row('PauseHour platform fee', `−${fmt(Math.abs(t.platformFee))}`, 'negative') : '';
        const taxRow = t.taxes !== 0
            ? row('Applicable taxes', `−${fmt(Math.abs(t.taxes))}`, 'negative') : '';
        const refundNote = t.type === 'refund'
            ? `<p style="font-size:12px;color:#6b7280;margin-top:8px;line-height:1.5;">Refund initiated per PauseHour cancellation policy. A partial platform fee reversal is included.</p>` : '';
        const adjNote = t.type === 'adjustment'
            ? `<p style="font-size:12px;color:#6b7280;margin-top:8px;line-height:1.5;">${esc(t.description)}</p>` : '';

        const payoutInfo = t.payoutId
            ? (() => {
                const p = getPayoutById(t.payoutId);
                if (!p) return '';
                return `<div class="fn-breakdown-section" style="margin-top:20px;">
                    <div class="fn-breakdown-section-title">Payout</div>
                    ${row('Payout ID', esc(t.payoutId))}
                    ${row('Status', badge(p.status))}
                    ${p.status === 'paid' ? row('Paid on', fmtDate(p.paidDate || p.scheduledDate)) : row('Expected', fmtDate(p.scheduledDate))}
                    ${row('Payout account', `${esc(p.bankName)} ${esc(p.payoutAccount)}`)}
                </div>`;
            })()
            : t.status === 'released'
                ? `<div class="fn-breakdown-section" style="margin-top:20px;">
                    <div class="fn-breakdown-section-title">Payout</div>
                    <p style="font-size:13px;color:#7c3aed;font-weight:600;">Available for payout · Not yet batched</p>
                    <p style="font-size:12px;color:#6b7280;margin-top:4px;">This earning will be included in your next payout batch.</p>
                  </div>` : '';

        const html = `
            <div class="fn-booking-info">
                <div class="fn-booking-info-item">
                    <div class="fn-booking-info-label">Booking ID</div>
                    <div class="fn-booking-info-value">${esc(t.bookingId)}</div>
                </div>
                <div class="fn-booking-info-item">
                    <div class="fn-booking-info-label">Guest</div>
                    <div class="fn-booking-info-value">${esc(t.guestName)}</div>
                </div>
                <div class="fn-booking-info-item">
                    <div class="fn-booking-info-label">Property</div>
                    <div class="fn-booking-info-value">${esc(t.propertyName)}</div>
                </div>
                <div class="fn-booking-info-item">
                    <div class="fn-booking-info-label">Stay</div>
                    <div class="fn-booking-info-value">${fmtShort(t.checkIn)} – ${fmtShort(t.checkOut)}</div>
                </div>
            </div>

            <div class="fn-breakdown-section">
                <div class="fn-breakdown-section-title">Guest payment</div>
                ${row('Accommodation', fmt(Math.abs(t.grossAmount)))}
            </div>

            ${(t.hostDiscount !== 0 || t.platformFee !== 0 || t.taxes !== 0) ? `
            <div class="fn-breakdown-section">
                <div class="fn-breakdown-section-title">Deductions</div>
                ${discountRow}${feeRow}${taxRow}
                ${(t.taxes === 0) ? `<div class="fn-breakdown-row" style="opacity:0.5">
                    <span class="fn-breakdown-label">Taxes / withholding</span>
                    <span class="fn-breakdown-value">Not applicable</span>
                </div>` : ''}
            </div>` : ''}

            ${refundNote}${adjNote}

            <hr class="fn-breakdown-divider">
            <div class="fn-breakdown-total">
                <span class="fn-breakdown-total-label">Your earnings</span>
                <span class="fn-breakdown-total-value" style="${t.netAmount < 0 ? 'color:#dc2626' : ''}">
                    ${t.netAmount < 0 ? '−' : ''}${fmt(t.netAmount)}
                </span>
            </div>

            <button class="fn-explain-toggle" onclick="PH_FINANCE.toggleExplain(this)">
                <span class="material-symbols-outlined" style="font-size:16px">help_outline</span>
                How is this calculated?
            </button>
            <div class="fn-explain-box">
                <strong>Your net earning = </strong><br>
                Guest payment (${fmt(Math.abs(t.grossAmount))})
                ${t.hostDiscount !== 0 ? ` − Host discount (${fmt(Math.abs(t.hostDiscount))})` : ''}
                ${t.platformFee !== 0 ? ` − PauseHour fee (${fmt(Math.abs(t.platformFee))})` : ''}
                ${t.taxes !== 0 ? ` − Taxes (${fmt(Math.abs(t.taxes))})` : ''}
                = <strong>${fmt(Math.abs(t.netAmount))}</strong>
                <br><br>
                PauseHour deducts a platform fee from every booking to support trust &amp; safety, customer support and platform operations.
            </div>

            ${payoutInfo}`;

        openDrawer(html, t.type === 'refund' ? 'Refund Details' : t.type === 'adjustment' ? 'Adjustment Details' : 'Booking Earnings', `${esc(t.bookingId)} · ${esc(t.propertyName)}`);
    }

    function toggleExplain(btn) {
        const box = btn.nextElementSibling;
        if (!box) return;
        box.classList.toggle('open');
        btn.querySelector('.material-symbols-outlined').textContent = box.classList.contains('open') ? 'expand_less' : 'help_outline';
    }

    // ── Payout Drawer ────────────────────────────────────────
    function openPayoutDrawer(id) {
        const p = getPayoutById(id);
        if (!p) return;

        const txns = p.transactionIds.map(tid => TRANSACTIONS.find(t => t.id === tid)).filter(Boolean);

        const timelineHtml = p.timeline.map(step => {
            let stepClass = step.done ? 'done' : (step.active ? 'active' : 'pending');
            const icon = step.done ? 'check' : (step.active ? 'radio_button_checked' : 'radio_button_unchecked');
            return `<div class="fn-timeline-step ${stepClass}">
                <div class="fn-timeline-dot">
                    <span class="material-symbols-outlined" style="font-size:14px">${icon}</span>
                </div>
                <span class="fn-timeline-label">${esc(step.label)}</span>
            </div>`;
        }).join('');

        const txnsHtml = txns.map(t =>
            `<div class="fn-payout-item-row" onclick="PH_FINANCE.closeDrawer(); setTimeout(() => PH_FINANCE.openTransactionDrawer('${esc(t.id)}'), 300)">
                <div>
                    <div class="fn-payout-item-id">${esc(t.bookingId)}</div>
                    <div class="fn-payout-item-guest">${esc(t.guestName)} · ${esc(t.propertyName)}</div>
                </div>
                <span class="fn-payout-item-amount" style="${t.netAmount < 0 ? 'color:#dc2626' : ''}">
                    ${t.netAmount < 0 ? '−' : '+'}${fmt(t.netAmount)}
                </span>
            </div>`
        ).join('');

        const html = `
            <div style="margin-bottom:20px;">
                <div style="font-size:28px;font-weight:700;color:#111;letter-spacing:-0.5px;">${fmt(p.totalAmount)}</div>
                <div style="font-size:13px;color:#6b7280;margin-top:4px;">
                    ${badge(p.status)}&nbsp;
                    ${p.status === 'paid' ? `Paid on ${fmtDate(p.paidDate || p.scheduledDate)}` :
                      p.status === 'processing' ? `Expected by ${fmtDate(p.scheduledDate)}` :
                      `Scheduled for ${fmtDate(p.scheduledDate)}`}
                </div>
                <div style="font-size:13px;color:#6b7280;margin-top:6px;">
                    <span class="material-symbols-outlined" style="font-size:14px;vertical-align:middle;margin-right:3px">account_balance</span>
                    ${esc(p.bankName)} ${esc(p.payoutAccount)}
                </div>
            </div>

            <div class="fn-breakdown-section">
                <div class="fn-breakdown-section-title">Included bookings</div>
                <div class="fn-payout-items">${txnsHtml}</div>
                <div style="font-size:11px;color:#9ca3af;padding-top:6px;">Click a booking to view its full breakdown.</div>
            </div>

            <div class="fn-breakdown-section" style="margin-top:20px;">
                <div class="fn-breakdown-section-title">Payout timeline</div>
                <div class="fn-timeline">${timelineHtml}</div>
                ${p.status !== 'paid' ? `<div style="margin-top:12px;font-size:12px;color:#9ca3af;">
                    Expected arrival: <strong style="color:#111">${fmtDate(p.scheduledDate)}</strong>
                </div>` : ''}
            </div>
            <div style="margin-top:24px; border-top:1px solid #f3f4f6; padding-top:20px;">
                <button class="fn-report-btn" style="width:100%;" onclick="PH_FINANCE.exportPayoutReconciliation('${esc(p.id)}')">
                    <span class="material-symbols-outlined" style="font-size:16px; vertical-align:middle; margin-right:4px;">download</span>
                    Download Reconciliation Statement
                </button>
            </div>`;

        openDrawer(html, `Payout ${esc(p.id)}`, `${txns.length} booking${txns.length !== 1 ? 's' : ''} · ${esc(p.bankName)} ${esc(p.payoutAccount)}`);
    }

    // ── Overview Renderer ────────────────────────────────────
    function renderOverview() {
        const el = $id('fn-view-overview');
        if (!el) return;

        const kpi = computeKPIs(state.activeProperty);
        const recentTxns = getTransactions({
            propertyId: state.activeProperty,
            query: '',
        }).slice(0, 5);

        const projections = getUpcomingProjections();

        el.innerHTML = `
            <!-- KPI Summary Row -->
            <div class="fn-summary-cards">
                <div class="fn-summary-item primary">
                    <div class="fn-summary-label">Earnings</div>
                    <div class="fn-summary-value">${fmt(kpi.thisMonthNet)}</div>
                    <div class="fn-summary-sub">This month</div>
                </div>
                <div class="fn-summary-item">
                    <div class="fn-summary-label">Available for payout</div>
                    <div class="fn-summary-value">${fmt(kpi.availableNet)}</div>
                </div>
                <div class="fn-summary-item">
                    <div class="fn-summary-label">Processing</div>
                    <div class="fn-summary-value">${fmt(kpi.processingNet)}</div>
                </div>
                <div class="fn-summary-item">
                    <div class="fn-summary-label">Upcoming payouts</div>
                    <div class="fn-summary-value">${fmt(kpi.upcomingNet)}</div>
                </div>
                <div class="fn-summary-item">
                    <div class="fn-summary-label">Total paid out</div>
                    <div class="fn-summary-value">${fmt(kpi.totalPaidOut)}</div>
                </div>
            </div>
            
            <!-- Earnings Chart -->
            <div class="fn-card" style="margin-bottom:24px;">
                <div class="fn-card-header">
                    <div>
                        <div class="fn-card-title">Earnings Trend</div>
                        <div class="fn-card-sub">Net host earnings over time</div>
                    </div>
                    <div class="fn-period-btns">
                        ${['7d','30d','6m','12m'].map(p =>
                            `<button class="fn-period-btn ${state.chartPeriod === p ? 'active' : ''}"
                                data-period="${p}"
                                onclick="PH_FINANCE.renderChart('${p}')">${p}</button>`
                        ).join('')}
                    </div>
                </div>
                <div class="fn-chart-area" id="fn-chart-svg-container" style="position:relative">
                    <div id="fn-chart-tooltip" class="fn-chart-tooltip"></div>
                </div>
                <div class="fn-chart-labels" id="fn-chart-labels"></div>
            </div>
            <div class="fn-card" style="margin-bottom:24px;">
                <div class="fn-card-header">
                    <div>
                        <div class="fn-card-title">Projected Earnings</div>
                        <div class="fn-card-sub">Confirmed upcoming bookings only</div>
                    </div>
                </div>
                <div class="fn-projected-grid">
                    ${projections.map(p => `
                    <div class="fn-projected-item">
                        <div class="fn-projected-month">${esc(p.month)} 2026</div>
                        <div class="fn-projected-amount">${p.amount > 0 ? fmt(p.amount) : '₹0'}</div>
                        <div class="fn-projected-bookings">${p.bookings} confirmed booking${p.bookings !== 1 ? 's' : ''}</div>
                    </div>`).join('')}
                    <div class="fn-projected-item" style="opacity:0.5">
                        <div class="fn-projected-month">October 2026</div>
                        <div class="fn-projected-amount" style="color:#9ca3af">No bookings</div>
                        <div class="fn-projected-bookings">—</div>
                    </div>
                </div>
                <div class="fn-projected-notice">
                    <span class="material-symbols-outlined" style="font-size:15px;flex-shrink:0">info</span>
                    Based on confirmed upcoming bookings only. Pending inquiries and unconfirmed reservations are never included in projections.
                </div>
            </div>

            <!-- Recent Transactions -->
            <div class="fn-card" style="margin-bottom: 24px;">
                <div class="fn-section-header">
                    <div class="fn-card-title">Recent Transactions</div>
                    <button class="fn-view-all-link" onclick="PH_FINANCE.switchView('transactions')">
                        View all transactions
                        <span class="material-symbols-outlined" style="font-size:14px">chevron_right</span>
                    </button>
                </div>
                ${recentTxns.length === 0 ? `
                    <div class="fn-empty">
                        <span class="material-symbols-outlined fn-empty-icon">receipt_long</span>
                        <p class="fn-empty-title">No transactions yet</p>
                        <p class="fn-empty-sub">Your transaction history will appear here once you receive your first booking.</p>
                    </div>` :
                    renderTransactionTable(recentTxns, true)
                }
            </div>
            
            <!-- Payout Accounts Section -->
            ${getPayoutAccountsHTML()}
            `;

        // Render chart after DOM update
        setTimeout(() => renderChart(state.chartPeriod), 0);
    }

    // ── Transactions Renderer ────────────────────────────────
    function renderTransactionTable(txns, compact) {
        if (txns.length === 0) {
            return `<div class="fn-empty">
                <span class="material-symbols-outlined fn-empty-icon">search_off</span>
                <p class="fn-empty-title">No transactions found</p>
                <p class="fn-empty-sub">Try adjusting your filters or search query.</p>
            </div>`;
        }
        const rows = txns.map(t => `
            <tr onclick="PH_FINANCE.openTransactionDrawer('${esc(t.id)}')" title="Click to view details">
                <td data-label="Date">${fmtShort(t.date)}</td>
                ${!compact ? `<td data-label="Type">${typeBadge(t.type)}</td>` : ''}
                <td data-label="Guest Name">
                    <div class="fn-table-guest">${esc(t.guestName)}</div>
                </td>
                <td data-label="Booking ID">
                    <div class="fn-table-booking-id" style="font-size:11.5px;color:#6b7280">${esc(t.bookingId)}</div>
                </td>
                <td data-label="Property">
                    <div style="font-size:12px;color:#374151">${esc(t.propertyName)}</div>
                </td>
                ${!compact ? `<td data-label="Description" style="font-size:12px;color:#6b7280;max-width:180px;">${esc(t.description)}</td>` : ''}
                <td data-label="Amount">
                    <span class="${t.netAmount >= 0 ? 'fn-table-amount-pos' : 'fn-table-amount-neg'}">
                        ${t.netAmount >= 0 ? '+' : '−'}${fmt(t.netAmount)}
                    </span>
                </td>
                <td data-label="Status">${badge(t.status)}</td>
            </tr>`).join('');

        return `
            <div class="fn-table-wrap">
                <table class="fn-table">
                    <thead>
                        <tr>
                            <th>Date</th>
                            ${!compact ? '<th>Type</th>' : ''}
                            <th>Guest Name</th>
                            <th>Booking ID</th>
                            <th>Property</th>
                            ${!compact ? '<th>Description</th>' : ''}
                            <th>Amount</th>
                            <th>Status</th>
                        </tr>
                    </thead>
                    <tbody>${rows}</tbody>
                </table>
            </div>`;
    }

    function renderTransactions() {
        const el = $id('fn-view-transactions');
        if (!el) return;

        const filters = {
            propertyId: state.activeProperty,
            type: state.txnFilters.type,
            status: state.txnFilters.status,
            dateFrom: state.txnFilters.dateFrom,
            dateTo: state.txnFilters.dateTo,
            query: state.searchQuery,
        };
        const txns = getTransactions(filters);

        el.innerHTML = `
            <div class="fn-card">
                <div class="fn-filter-bar">
                    <span class="fn-filter-label">Filter:</span>
                    <select class="fn-filter-select" id="fn-txn-type" onchange="PH_FINANCE.onTxnFilter()">
                        <option value="all">All types</option>
                        <option value="earning"  ${state.txnFilters.type==='earning'?'selected':''}>Earnings</option>
                        <option value="refund"   ${state.txnFilters.type==='refund'?'selected':''}>Refunds</option>
                        <option value="adjustment" ${state.txnFilters.type==='adjustment'?'selected':''}>Adjustments</option>
                        <option value="fee"      ${state.txnFilters.type==='fee'?'selected':''}>Fees</option>
                    </select>
                    <select class="fn-filter-select" id="fn-txn-status" onchange="PH_FINANCE.onTxnFilter()">
                        <option value="all">All statuses</option>
                        <option value="paid"        ${state.txnFilters.status==='paid'?'selected':''}>Paid</option>
                        <option value="processing"  ${state.txnFilters.status==='processing'?'selected':''}>Processing</option>
                        <option value="upcoming"    ${state.txnFilters.status==='upcoming'?'selected':''}>Upcoming</option>
                        <option value="released"    ${state.txnFilters.status==='released'?'selected':''}>Available</option>
                    </select>
                    <input type="date" class="fn-filter-date" id="fn-txn-from" value="${state.txnFilters.dateFrom}"
                        onchange="PH_FINANCE.onTxnFilter()" title="From date">
                    <input type="date" class="fn-filter-date" id="fn-txn-to" value="${state.txnFilters.dateTo}"
                        onchange="PH_FINANCE.onTxnFilter()" title="To date">
                    <button class="fn-filter-clear" onclick="PH_FINANCE.clearTxnFilters()">Clear filters</button>
                    <span class="fn-results-count">${txns.length} transaction${txns.length !== 1 ? 's' : ''}</span>
                </div>
                ${renderTransactionTable(txns, false)}
            </div>`;
    }

    function onTxnFilter() {
        state.txnFilters.type = ($id('fn-txn-type') || {}).value || 'all';
        state.txnFilters.status = ($id('fn-txn-status') || {}).value || 'all';
        state.txnFilters.dateFrom = ($id('fn-txn-from') || {}).value || '';
        state.txnFilters.dateTo = ($id('fn-txn-to') || {}).value || '';
        renderTransactions();
    }

    function clearTxnFilters() {
        state.txnFilters = { type: 'all', status: 'all', dateFrom: '', dateTo: '' };
        state.searchQuery = '';
        const si = $id('fn-search-input');
        if (si) si.value = '';
        renderTransactions();
    }

    // ── Payouts Renderer ─────────────────────────────────────
    function renderPayouts() {
        const el = $id('fn-view-payouts');
        if (!el) return;

        const tabs = ['upcoming','processing','paid','failed'];
        const tabLabels = { upcoming: 'Upcoming', processing: 'Processing', paid: 'Completed', failed: 'Failed' };
        const payouts = getPayouts(state.payoutStatus);

        const tabsHtml = tabs.map(t =>
            `<button class="fn-payout-tab ${state.payoutStatus === t ? 'active' : ''}"
                onclick="PH_FINANCE.setPayoutFilter('${t}')">${tabLabels[t]}</button>`
        ).join('');

        const cardsHtml = payouts.length === 0
            ? `<div class="fn-empty" style="background:#fff;border:1px solid #e8e8e6;border-radius:16px;">
                <span class="material-symbols-outlined fn-empty-icon">account_balance_wallet</span>
                <p class="fn-empty-title">No ${tabLabels[state.payoutStatus].toLowerCase()} payouts</p>
                <p class="fn-empty-sub">Payouts in this status will appear here.</p>
               </div>`
            : `<div class="fn-payout-grid">
                ${payouts.map(p => {
                    const txns = p.transactionIds.map(tid => TRANSACTIONS.find(t => t.id === tid)).filter(Boolean);
                    return `<div class="fn-payout-card status-${p.status}"
                        onclick="PH_FINANCE.openPayoutDrawer('${esc(p.id)}')">
                        <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:8px;">
                            <div style="font-size:11px;font-weight:700;color:#9ca3af;text-transform:uppercase;letter-spacing:.06em">${esc(p.id)}</div>
                            ${badge(p.status)}
                        </div>
                        <div class="fn-payout-amount">${fmt(p.totalAmount)}</div>
                        <div class="fn-payout-meta">
                            ${p.status === 'paid'
                                ? `Paid on ${fmtDate(p.paidDate || p.scheduledDate)}`
                                : p.status === 'processing'
                                ? `Expected by ${fmtDate(p.scheduledDate)}`
                                : `Scheduled for ${fmtDate(p.scheduledDate)}`}
                        </div>
                        <div class="fn-payout-footer">
                            <span class="fn-payout-bookings">
                                <span class="material-symbols-outlined" style="font-size:13px;vertical-align:middle">bookmark</span>
                                ${txns.length} booking${txns.length !== 1 ? 's' : ''}
                            </span>
                            <span class="fn-payout-account">${esc(p.bankName)} ${esc(p.payoutAccount)}</span>
                        </div>
                    </div>`;
                }).join('')}
               </div>`;

        el.innerHTML = `
            <div class="fn-payout-tabs">${tabsHtml}</div>
            ${cardsHtml}`;
    }

    function setPayoutFilter(status) {
        state.payoutStatus = status;
        renderPayouts();
    }

    // ── Tax & Documents Renderer (Phase 6 - Backend Integrated) ───────────────────
    async function renderDocuments() {
        const el = $id('fn-view-documents');
        if (!el) return;

        el.innerHTML = '<div style="padding:60px 20px; text-align:center; color:#6b7280;">Loading tax and financial records...</div>';

        try {
            const taxRes = await fetch('http://localhost:3000/api/partner/tax-profile');
            const taxProfile = await taxRes.json();
            
            const finRes = await fetch('http://localhost:3000/api/partner/finance/monthly-statements?financialYear=2026-27');
            const finData = await finRes.json();

            const sum = finData.summary;
            const months = finData.months;

            // Render monthly breakdown
            const monthlyHtml = months.length > 0 ? months.map(m => `
                <div style="padding:20px 0; border-bottom:1px solid #f3f4f6;">
                    <div style="font-weight:700; font-size:15px; margin-bottom:12px; color:#111;">${m.month}</div>
                    <div style="display:flex; justify-content:space-between; font-size:14px; margin-bottom:4px;">
                        <span style="color:#6b7280;">Gross earnings</span><span>₹${m.gross.toLocaleString()}</span>
                    </div>
                    <div style="display:flex; justify-content:space-between; font-size:14px; margin-bottom:4px;">
                        <span style="color:#6b7280;">PauseHour fees</span><span>₹${m.fees.toLocaleString()}</span>
                    </div>
                    <div style="display:flex; justify-content:space-between; font-size:14px; margin-bottom:4px;">
                        <span style="color:#6b7280;">Tax/TDS withheld</span><span>₹${m.tax.toLocaleString()}</span>
                    </div>
                    <div style="display:flex; justify-content:space-between; font-size:14px; font-weight:700; margin-top:8px;">
                        <span style="color:#111;">Net payout</span><span>₹${m.net.toLocaleString()}</span>
                    </div>
                </div>
            `).join('') : '<div style="color:#6b7280; font-size:14px; padding:20px 0;">No financial records available yet.</div>';

            el.innerHTML = `
                <div class="fn-tax-header">
                    <div class="fn-tax-header-title">Tax & Documents</div>
                    <div class="fn-tax-header-sub">Manage your tax information and download your PauseHour financial records.</div>
                </div>

                <!-- SECTION 1: Your Tax Information -->
                <div class="fn-tax-section">
                    <div class="fn-tax-section-title">Your Tax Information</div>
                    ${!taxProfile.panMasked ? 
                        `<div style="color:#6b7280; font-size:14px; margin-bottom:16px;">Some information is missing. Complete your tax information to keep your PauseHour records up to date.</div>` : ''}
                    <div class="fn-tax-info-grid">
                        <div class="fn-tax-info-item">
                            <div class="fn-tax-info-label">PAN</div>
                            <div class="fn-tax-info-value">${taxProfile.panMasked || 'Not added'} ${taxProfile.panStatus === 'VERIFIED' ? '<span class="material-symbols-outlined fn-tax-verified" title="Verified">check_circle</span>' : (taxProfile.panStatus === 'PENDING' ? '<span style="color:#f59e0b;font-size:13px;font-weight:600;margin-left:6px;">Pending</span>' : '')}</div>
                        </div>
                        <div class="fn-tax-info-item">
                            <div class="fn-tax-info-label">Legal name</div>
                            <div class="fn-tax-info-value">${taxProfile.legalName || 'Not provided'}</div>
                        </div>
                        <div class="fn-tax-info-item">
                            <div class="fn-tax-info-label">Host type</div>
                            <div class="fn-tax-info-value">${taxProfile.entityType || 'Not provided'}</div>
                        </div>
                        <div class="fn-tax-info-item">
                            <div class="fn-tax-info-label">GSTIN</div>
                            <div class="fn-tax-info-value">${taxProfile.gstin || 'Not provided'}</div>
                        </div>
                    </div>
                    <div style="margin-top:24px;">
                        <button class="btn-ghost" onclick="PH_FINANCE.manageTaxInfo()">Manage information</button>
                    </div>
                </div>

                <!-- SECTION 2: PauseHour Earnings & Tax Summary -->
                <div class="fn-tax-section">
                    <div class="fn-tax-section-title">PauseHour Financial Summary</div>
                    <div class="fn-tax-summary-grid">
                        <div class="fn-tax-summary-header">
                            <div style="font-size:14px; font-weight:600; color:#111;">Financial Year</div>
                            <select class="fn-report-select" style="width:auto; padding:6px 12px; margin:0;" onchange="PH_FINANCE.renderDocuments()">
                                <option value="2026-27">2026–27</option>
                            </select>
                        </div>
                        <div>
                            <div class="fn-tax-summary-row">
                                <span>Gross earnings</span>
                                <span>₹${sum.gross.toLocaleString()}</span>
                            </div>
                            <div class="fn-tax-summary-row">
                                <span>PauseHour fees</span>
                                <span>₹${sum.fees.toLocaleString()}</span>
                            </div>
                            <div class="fn-tax-summary-row">
                                <span>Adjustments</span>
                                <span>₹${sum.adjustments.toLocaleString()}</span>
                            </div>
                            <div class="fn-tax-summary-row">
                                <span>Tax/TDS withheld</span>
                                <span>₹${sum.tax.toLocaleString()}</span>
                            </div>
                            <div class="fn-tax-summary-row">
                                <span>Net payouts</span>
                                <span>₹${sum.net.toLocaleString()}</span>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- SECTION 2.5: Monthly Financial Records -->
                <div class="fn-tax-section">
                    <div class="fn-tax-section-title">Monthly Financial Records</div>
                    <div style="background:#fff; border:1px solid #e5e7eb; border-radius:12px; padding:0 24px;">
                        ${monthlyHtml}
                    </div>
                </div>

                <!-- SECTION 3: Your Documents -->
                <div class="fn-tax-section">
                    <div class="fn-tax-section-title">Your Documents</div>
                    <div style="background:#fff; border:1px solid #e5e7eb; border-radius:12px; padding:0 24px;">
                        
                        <div class="fn-doc-row">
                            <div class="fn-doc-row-left">
                                <div class="fn-doc-row-title">Annual Earnings Summary</div>
                                <div class="fn-doc-row-meta">FY 2026–27</div>
                                <div style="margin-top:6px;">${badge('paid').replace('Paid', 'Available')}</div>
                            </div>
                            <div class="fn-doc-row-actions">
                                <button class="fn-doc-btn-link" onclick="PH_FINANCE.exportDocument('annual_summary_pdf', 'FY26-27')">Download PDF</button>
                                <button class="fn-doc-btn-link" onclick="PH_FINANCE.exportDocument('annual_summary_csv', 'FY26-27')">Download CSV</button>
                            </div>
                        </div>

                        <div class="fn-doc-row">
                            <div class="fn-doc-row-left">
                                <div class="fn-doc-row-title">Tax Withholding Statement</div>
                                <div class="fn-doc-row-meta">Q1 FY 2026–27</div>
                                <div style="margin-top:6px;">${badge('paid').replace('Paid', 'Available')}</div>
                            </div>
                            <div class="fn-doc-row-actions">
                                <button class="fn-doc-btn-link" onclick="PH_FINANCE.exportDocument('withholding_pdf', 'Q1-FY26-27')">Download PDF</button>
                            </div>
                        </div>

                        <div class="fn-doc-row">
                            <div class="fn-doc-row-left">
                                <div class="fn-doc-row-title">Payout Statement</div>
                                <div class="fn-doc-row-meta">August 2026</div>
                                <div style="margin-top:6px;">${badge('paid').replace('Paid', 'Available')}</div>
                            </div>
                            <div class="fn-doc-row-actions">
                                <button class="fn-doc-btn-link" onclick="PH_FINANCE.exportDocument('payout_statement_pdf', 'Aug-2026')">Download PDF</button>
                            </div>
                        </div>

                    </div>
                </div>

                <!-- SECTION 4: Help -->
                <div class="fn-tax-section" style="margin-bottom:20px;">
                    <div class="fn-tax-section-title">Need Help?</div>
                    <div class="fn-tax-help">
                        <p style="margin:0 0 12px 0;">PauseHour provides records of your PauseHour earnings, payouts and applicable tax withholding.</p>
                        <p style="margin:0 0 16px 0;">Your personal tax liability and tax filing remain your responsibility.</p>
                        <a href="#" style="color:#F57C28; font-weight:600; text-decoration:none;">Learn more</a>
                    </div>
                </div>
            `;
        } catch(e) {
            console.error('Error fetching tax data:', e);
            el.innerHTML = '<div style="padding:40px; color:#ef4444; text-align:center;">Failed to load financial records. Please ensure backend server is running.</div>';
        }
    }

    // ── Reports & Forecasting Renderer (Phase 2) ─────────────
    function renderReports() {
        const el = $id('fn-view-reports');
        if (!el) return;

        // Forecast data (Mock)
        const currentMonth = 42500;
        const forecastedNext = Math.round(currentMonth * 1.15); // +15%
        const forecastedAfter = Math.round(currentMonth * 1.25); // +25%

        el.innerHTML = `
            <div class="fn-card" style="margin-bottom:24px;">
                <div class="fn-card-header" style="margin-bottom:0;">
                    <div>
                        <div class="fn-card-title">Earnings Forecast</div>
                        <div class="fn-card-sub">Projected earnings based on your bookings, demand patterns and upcoming travel activity.</div>
                    </div>
                </div>
                <div style="display:flex; gap:20px; align-items:flex-end; margin:20px 0;">
                    <div>
                        <div style="font-size:11px; font-weight:700; color:#9ca3af; text-transform:uppercase;">Next Month (Projected)</div>
                        <div style="font-size:24px; font-weight:700; color:#111;">${fmt(forecastedNext)}</div>
                    </div>
                    <div>
                        <div style="font-size:11px; font-weight:700; color:#9ca3af; text-transform:uppercase;">Following Month</div>
                        <div style="font-size:24px; font-weight:700; color:#6b7280;">${fmt(forecastedAfter)}</div>
                    </div>
                </div>
                
                <div class="fn-forecast-legend">
                    <div class="fn-legend-item">
                        <div class="fn-legend-color fn-bar-actual"></div>
                        <span>Actual</span>
                    </div>
                    <div class="fn-legend-item">
                        <div class="fn-legend-color fn-bar-current"></div>
                        <span>Current</span>
                    </div>
                    <div class="fn-legend-item">
                        <div class="fn-legend-color fn-bar-forecast"></div>
                        <span>Forecast</span>
                    </div>
                </div>

                <div class="fn-bar-chart">
                    <div class="fn-bar-col">
                        <div class="fn-bar-value">₹31,500</div>
                        <div class="fn-bar fn-bar-actual" style="height: 55%;"></div>
                        <div class="fn-bar-label">Jun</div>
                    </div>
                    <div class="fn-bar-col">
                        <div class="fn-bar-value">₹42,300</div>
                        <div class="fn-bar fn-bar-actual" style="height: 70%;"></div>
                        <div class="fn-bar-label">Jul</div>
                    </div>
                    <div class="fn-bar-col">
                        <div class="fn-bar-value">₹48,875</div>
                        <div class="fn-bar fn-bar-current" style="height: 80%;"></div>
                        <div class="fn-bar-label fn-bar-label-active">Aug (Now)</div>
                    </div>
                    <div class="fn-bar-col">
                        <div class="fn-bar-value">₹53,125</div>
                        <div class="fn-bar fn-bar-forecast" style="height: 87%;"></div>
                        <div class="fn-bar-label">Sep (Proj)</div>
                    </div>
                    <div class="fn-bar-col">
                        <div class="fn-bar-value">₹57,400</div>
                        <div class="fn-bar fn-bar-forecast" style="height: 95%;"></div>
                        <div class="fn-bar-label">Oct (Proj)</div>
                    </div>
                </div>
                
                <button class="fn-forecast-cta" onclick="PH_FINANCE.switchView('forecast')">
                    See why this is forecast
                    <span class="material-symbols-outlined" style="font-size:16px;">arrow_forward</span>
                </button>
            </div>

            <div class="fn-report-builder">
                <div class="fn-card-header">
                    <div>
                        <div class="fn-card-title">Custom Report Builder</div>
                        <div class="fn-card-sub">Generate flexible, pivot-style financial reports</div>
                    </div>
                </div>
                
                <div class="fn-report-form">
                    <div class="fn-report-field">
                        <label class="fn-report-label">Date Range</label>
                        <select class="fn-report-select" id="fn-rep-date">
                            <option value="ytd">Year to Date (2026)</option>
                            <option value="last_month">Last Month</option>
                            <option value="this_month">This Month</option>
                            <option value="custom">Custom Range...</option>
                        </select>
                    </div>
                    <div class="fn-report-field">
                        <label class="fn-report-label">Group By</label>
                        <select class="fn-report-select" id="fn-rep-group">
                            <option value="month">Month</option>
                            <option value="property">Property</option>
                            <option value="status">Status</option>
                        </select>
                    </div>
                    <div class="fn-report-field">
                        <label class="fn-report-label">Metric Focus</label>
                        <select class="fn-report-select" id="fn-rep-metric">
                            <option value="net">Net Earnings</option>
                            <option value="gross">Gross Earnings</option>
                            <option value="fees">Platform Fees</option>
                        </select>
                    </div>
                    <button class="fn-report-btn" onclick="PH_FINANCE.generateReport()">
                        <span class="material-symbols-outlined" style="font-size:16px; vertical-align:text-bottom; margin-right:4px;">table_chart</span>
                        Generate Report
                    </button>
                </div>
                
                <div id="fn-report-output">
                    <!-- Table injects here -->
                </div>
            </div>`;
    }

    function generateReport() {
        const group = ($id('fn-rep-group') || {}).value || 'month';
        const metric = ($id('fn-rep-metric') || {}).value || 'net';
        const output = $id('fn-report-output');
        if (!output) return;

        // Simple mock aggregation
        const groups = {};
        TRANSACTIONS.forEach(t => {
            let key;
            if (group === 'month') key = t.date.substring(0, 7);
            else if (group === 'property') key = t.propertyName;
            else key = t.status;

            if (!groups[key]) groups[key] = { count: 0, sum: 0 };
            groups[key].count++;
            
            if (metric === 'net') groups[key].sum += t.netAmount;
            else if (metric === 'gross') groups[key].sum += Math.abs(t.grossAmount);
            else if (metric === 'fees') groups[key].sum += Math.abs(t.platformFee);
        });

        const rows = Object.keys(groups).sort().map(k => {
            return `<tr>
                <td>${esc(k)}</td>
                <td>${groups[k].count}</td>
                <td>${fmt(groups[k].sum)}</td>
            </tr>`;
        }).join('');

        const metricLabels = { net: 'Total Net Earnings', gross: 'Total Gross', fees: 'Total Platform Fees' };
        
        output.innerHTML = `
            <div class="fn-report-table-wrap">
                <table class="fn-report-table">
                    <thead>
                        <tr>
                            <th>${esc(group.toUpperCase())}</th>
                            <th>Transactions</th>
                            <th>${metricLabels[metric]}</th>
                        </tr>
                    </thead>
                    <tbody>${rows}</tbody>
                </table>
            </div>
            <div style="margin-top:16px; text-align:right;">
                <button class="fn-doc-btn" onclick="PH_FINANCE.showToast('Report Generated', 'CSV export initiated.', 'success')">
                    <span class="material-symbols-outlined" style="font-size:14px;">download</span>
                    Download CSV
                </button>
            </div>`;
    }

    // ── Export / Document Retrieval ───────────────────────────
    function exportDocument(docType, documentId) {
        showToast('Document ready', 'Securely downloading your file from the server...', 'info');
        
        let format = 'pdf';
        if (docType.includes('csv')) format = 'csv';
        
        // Triggers the browser's native download flow by navigating to the authenticated URL
        window.location.href = `http://localhost:3000/api/partner/documents/${documentId}/download?format=${format}`;
    }

    // ── Manage Tax Info ──────────────────────────────────────
    function manageTaxInfo() {
        const pan = prompt("Enter your PAN (e.g. ABCDE1234F)");
        const gstin = prompt("Enter your GSTIN (or leave blank if not applicable)");
        if (pan) {
            fetch('http://localhost:3000/api/partner/tax-profile', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ pan, gstin, legalName: 'Rahul Varma', entityType: 'Individual' })
            }).then(res => res.json()).then(data => {
                showToast('Success', data.message, 'success');
                renderDocuments();
            }).catch(e => {
                showToast('Error', 'Unable to save your tax information. Please try again.', 'error');
            });
        }
    }

    function exportPayoutReconciliation(id) {
        const p = getPayoutById(id);
        if (!p) return;
        showToast('Reconciliation Ready', `Reconciliation statement for Payout ${id} has been downloaded.`, 'success');
    }

    // ── View Switching ───────────────────────────────────────
    function switchView(name) {
        state.activeView = name;

        // Update sub-nav buttons
        ['overview','transactions','payouts','reports','forecast','documents'].forEach(v => {
            const btn = $id(`fn-tab-btn-${v}`);
            if (btn) btn.classList.toggle('active', v === name);
        });

        // Toggle view divs
        ['fn-view-overview','fn-view-transactions','fn-view-payouts','fn-view-reports','fn-view-forecast','fn-view-documents'].forEach(id => {
            const el = $id(id);
            if (!el) return;
            const isActive = id === `fn-view-${name}`;
            el.classList.toggle('fn-view-active', isActive);
        });

        // Render the active view
        if (name === 'overview')      renderOverview();
        if (name === 'transactions')  renderTransactions();
        if (name === 'payouts')       renderPayouts();
        if (name === 'reports')       renderReports();
        if (name === 'forecast')      renderForecast();
        if (name === 'documents')     renderDocuments();
    }

    // ── Property / Search ────────────────────────────────────
    function onPropertyChange(val) {
        state.activeProperty = val;
        // Re-render active view
        switchView(state.activeView);
    }

    function onSearch(val) {
        state.searchQuery = val;
        if (state.activeView === 'transactions') {
            renderTransactions();
        } else {
            // Auto-switch to transactions on search
            if (val.trim()) switchView('transactions');
        }
    }

    // ── Payout Accounts Logic ────────────────────────────────
    function getPayoutAccountsHTML() {
        if (!PAYOUT_ACCOUNTS || PAYOUT_ACCOUNTS.length === 0) {
            return `
            <div class="fn-card">
                <div class="fn-section-header">
                    <div class="fn-card-title">Payout Accounts</div>
                </div>
                <div class="fn-empty">
                    <span class="material-symbols-outlined fn-empty-icon">account_balance</span>
                    <p class="fn-empty-title">No payout account added</p>
                    <p class="fn-empty-sub">Add a bank account to receive your PauseHour payouts.</p>
                    <button class="fn-report-btn" style="margin-top: 16px;" onclick="PH_FINANCE.openAddAccountDrawer()">+ Add payout account</button>
                </div>
            </div>`;
        }

        const accountsHtml = PAYOUT_ACCOUNTS.map(acc => `
            <div class="fn-account-item">
                <div class="fn-account-info">
                    <div class="fn-account-bank">${esc(acc.bankName)}</div>
                    <div class="fn-account-masked">${esc(acc.masked)}</div>
                    <div class="fn-account-holder">${esc(acc.holderName)}</div>
                    <div class="fn-account-meta">
                        ${acc.status === 'verified' ? '<span class="fn-account-badge verified">✓ Verified</span>' : '<span class="fn-account-badge">Pending</span>'}
                        ${acc.isDefault ? '<span class="fn-account-badge default">DEFAULT</span>' : ''}
                    </div>
                    ${acc.isDefault ? `
                    <div style="margin-top: 12px; font-size: 12px; color: #374151;">
                        Next payout:<br>
                        <strong style="color:#111">₹12,263</strong> (Expected 10 Sep 2026)
                    </div>` : ''}
                </div>
                <div class="fn-account-actions">
                    ${!acc.isDefault ? `<button onclick="PH_FINANCE.makeDefaultAccount('${acc.id}')">Make default</button>` : ''}
                    <button onclick="PH_FINANCE.deleteAccount('${acc.id}')">${acc.isDefault ? 'Manage' : 'Remove'}</button>
                </div>
            </div>
        `).join('');

        return `
        <div class="fn-card">
            <div class="fn-section-header">
                <div>
                    <div class="fn-card-title">Payout Accounts</div>
                    <div class="fn-card-sub">Your payouts will be sent to the default account.</div>
                </div>
                <button class="fn-report-btn" onclick="PH_FINANCE.openAddAccountDrawer()">+ Add payout account</button>
            </div>
            <div class="fn-accounts-list">
                ${accountsHtml}
            </div>
        </div>`;
    }

    function openAddAccountDrawer() {
        const html = `
            <div class="fn-drawer-header">
                <div>
                    <h3 class="fn-drawer-title">Add Payout Account</h3>
                    <p class="fn-drawer-sub">Enter your bank details to receive payouts.</p>
                </div>
                <button class="fn-drawer-close" onclick="PH_FINANCE.closeDrawer()">
                    <span class="material-symbols-outlined">close</span>
                </button>
            </div>
            <div class="fn-drawer-body">
                <div class="fn-form-group">
                    <label class="fn-form-label">Account holder name</label>
                    <input type="text" id="pa-holder-name" class="fn-form-input" placeholder="e.g. Rahul Varma">
                    <div class="fn-form-error" id="err-holder-name">Please enter the account holder name.</div>
                </div>
                <div class="fn-form-group">
                    <label class="fn-form-label">Account number</label>
                    <input type="password" id="pa-acc-num" class="fn-form-input" placeholder="Enter account number">
                    <div class="fn-form-error" id="err-acc-num">Please enter a valid account number.</div>
                </div>
                <div class="fn-form-group">
                    <label class="fn-form-label">Confirm account number</label>
                    <input type="text" id="pa-acc-num-confirm" class="fn-form-input" placeholder="Re-enter account number">
                    <div class="fn-form-error" id="err-acc-num-confirm">Account numbers do not match.</div>
                </div>
                <div class="fn-form-group">
                    <label class="fn-form-label">IFSC code</label>
                    <input type="text" id="pa-ifsc" class="fn-form-input" placeholder="e.g. HDFC0001234" style="text-transform: uppercase;">
                    <div class="fn-form-error" id="err-ifsc">Please enter a valid 11-character IFSC code.</div>
                </div>
                <div class="fn-form-group">
                    <label class="fn-form-label">Bank name</label>
                    <input type="text" id="pa-bank-name" class="fn-form-input" placeholder="e.g. HDFC Bank">
                    <div class="fn-form-error" id="err-bank-name">Please enter the bank name.</div>
                </div>
                
                <div style="margin-top: 32px; padding-top: 24px; border-top: 1px solid #e5e7eb;">
                    <button class="fn-report-btn" style="width: 100%;" onclick="PH_FINANCE.submitAddAccount()">Save payout account</button>
                    <button class="btn-ghost" style="width: 100%; margin-top: 12px; height: 40px; border-radius: 10px;" onclick="PH_FINANCE.closeDrawer()">Cancel</button>
                </div>
            </div>
        `;
        openDrawer(html);
    }

    function submitAddAccount() {
        const holder = $id('pa-holder-name');
        const acc = $id('pa-acc-num');
        const confirm = $id('pa-acc-num-confirm');
        const ifsc = $id('pa-ifsc');
        const bank = $id('pa-bank-name');
        
        let isValid = true;
        
        // Reset errors
        [holder, acc, confirm, ifsc, bank].forEach(el => el.classList.remove('invalid'));

        if (!holder.value.trim()) { holder.classList.add('invalid'); isValid = false; }
        if (!acc.value.trim() || !/^\d{6,18}$/.test(acc.value.trim())) { acc.classList.add('invalid'); isValid = false; }
        if (acc.value !== confirm.value) { confirm.classList.add('invalid'); isValid = false; }
        if (!ifsc.value.trim() || !/^[A-Za-z]{4}0[A-Za-z0-9]{6}$/.test(ifsc.value.trim())) { ifsc.classList.add('invalid'); isValid = false; }
        if (!bank.value.trim()) { bank.classList.add('invalid'); isValid = false; }

        if (!isValid) return;

        // Mask account number
        const val = acc.value.trim();
        const masked = '••••' + val.slice(-4);

        const newAccount = {
            id: 'pa_' + Date.now(),
            bankName: bank.value.trim(),
            holderName: holder.value.trim(),
            masked: masked,
            ifsc: ifsc.value.trim().toUpperCase(),
            status: 'pending', // Simulated pending verification
            isDefault: PAYOUT_ACCOUNTS.length === 0
        };

        PAYOUT_ACCOUNTS.push(newAccount);
        closeDrawer();
        showToast('Account Added', 'Your payout account is pending verification.', 'success');
        
        // Refresh overview if active
        if (state.activeView === 'overview') {
            renderOverview();
        }
    }

    function makeDefaultAccount(id) {
        PAYOUT_ACCOUNTS.forEach(a => a.isDefault = false);
        const acc = PAYOUT_ACCOUNTS.find(a => a.id === id);
        if (acc) acc.isDefault = true;
        
        showToast('Default Updated', 'Future payouts will be sent to this account.', 'success');
        if (state.activeView === 'overview') {
            renderOverview();
        }
    }

    function deleteAccount(id) {
        const acc = PAYOUT_ACCOUNTS.find(a => a.id === id);
        if (acc && acc.isDefault && PAYOUT_ACCOUNTS.length === 1) {
            showToast('Action Blocked', 'You need at least one active payout account to receive payouts.', 'error');
            return;
        }
        
        // Actually we should have a custom confirmation dialog here but for brevity:
        // We simulate a confirmation using a toast-like drawer
        const html = `
            <div class="fn-drawer-header">
                <div>
                    <h3 class="fn-drawer-title">Remove Account</h3>
                </div>
                <button class="fn-drawer-close" onclick="PH_FINANCE.closeDrawer()">
                    <span class="material-symbols-outlined">close</span>
                </button>
            </div>
            <div class="fn-drawer-body">
                <p style="font-size: 14px; color: #374151; margin-bottom: 24px;">Are you sure you want to remove <strong>${esc(acc.bankName)} (${esc(acc.masked)})</strong>?</p>
                <button class="btn-danger" style="width: 100%; border:none; background:#dc2626; color:#fff;" onclick="PH_FINANCE.confirmDeleteAccount('${id}')">Yes, remove account</button>
                <button class="btn-ghost" style="width: 100%; margin-top: 12px; height: 40px; border-radius: 10px;" onclick="PH_FINANCE.closeDrawer()">Cancel</button>
            </div>
        `;
        openDrawer(html);
    }
    
    function confirmDeleteAccount(id) {
        PAYOUT_ACCOUNTS = PAYOUT_ACCOUNTS.filter(a => a.id !== id);
        if (PAYOUT_ACCOUNTS.length > 0 && !PAYOUT_ACCOUNTS.some(a => a.isDefault)) {
            PAYOUT_ACCOUNTS[0].isDefault = true;
        }
        closeDrawer();
        showToast('Account Removed', 'The payout account has been deleted.', 'success');
        if (state.activeView === 'overview') {
            renderOverview();
        }
    }

    function populatePropertySelect() {
        const sel = $id('fn-property-select');
        if (!sel) return;
        // Clear existing options except first
        while (sel.options.length > 1) sel.remove(1);
        PROPERTIES.forEach(p => {
            const opt = document.createElement('option');
            opt.value = p.id;
            opt.textContent = p.name;
            sel.appendChild(opt);
        });
    }

    // ── Init ─────────────────────────────────────────────────
    function initFinanceTab() {
        if (state.isInitialized) {
            // Already initialized — just refresh the active view
            switchView(state.activeView);
            return;
        }
        state.isInitialized = true;
        populatePropertySelect();
        switchView('overview');
    }

    // ── Public API ───────────────────────────────────────────
    return {
        initFinanceTab,
        switchView,
        renderChart,
        showChartTooltip,
        hideChartTooltip,
        toggleExplain,
        openTransactionDrawer,
        openPayoutDrawer,
        closeDrawer,
        onTxnFilter,
        clearTxnFilters,
        setPayoutFilter,
        onPropertyChange,
        onSearch,
        exportDocument,
        exportPayoutReconciliation,
        generateReport,
        showToast,
        manageTaxInfo,
        renderDocuments,
        openAddAccountDrawer,
        submitAddAccount,
        makeDefaultAccount,
        deleteAccount,
        confirmDeleteAccount
    };

})();

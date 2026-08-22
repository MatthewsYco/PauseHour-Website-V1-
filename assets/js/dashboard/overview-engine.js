/* ──────────────────────────────────────────────────────────────────────────
   PauseHour Partner Dashboard — Overview Engine v2
   Renders all sections of the Overview tab using data from /api/partner/overview
   ──────────────────────────────────────────────────────────────────────────── */

const PH_OVERVIEW = (() => {
    'use strict';

    let _data = null;
    let _chartData = null;

    // ── Helpers ──────────────────────────────────────────────────────────────
    const fmtINR = (n) => {
        if (!n && n !== 0) return '—';
        if (n >= 100000) return `₹${(n / 100000).toFixed(1).replace(/\.0$/, '')}L`;
        if (n >= 1000)   return `₹${(n / 1000).toFixed(1).replace(/\.0$/, '')}K`;
        return `₹${n.toLocaleString('en-IN')}`;
    };
    const fmtINRFull = (n) => n != null ? `₹${Number(n).toLocaleString('en-IN')}` : '—';
    const esc        = (s) => String(s || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
    const qs         = (id) => document.getElementById(id);

    const API_BASE   = 'http://localhost:3000/api';
    const token      = () => localStorage.getItem('auth_token') || 'mock-session-token-12345';

    // ── Main load ────────────────────────────────────────────────────────────
    async function loadOverview() {
        try {
            const res = await fetch(`${API_BASE}/partner/overview`, {
                headers: { 'Authorization': `Bearer ${token()}`, 'Content-Type': 'application/json' }
            });
            if (res.status === 401) { window.location.href = 'login.html'; return; }
            if (!res.ok) throw new Error('API error ' + res.status);
            _data = await res.json();
            _chartData = _data.performanceChart || [];

            const wrapper = qs('overview-content-wrapper');
            if (wrapper) wrapper.classList.remove('hidden');

            renderEliteBar(_data.eliteProgress);
            renderKPIBar(_data.businessMetrics);
            renderRevenueChart(_data.performanceChart);
            renderBookingsTable(_data.upcomingReservations);
            renderListings(_data.listings);
            renderActionItems(_data.actionItems);
            renderTodayActivity(_data.todayActivity);
            renderMessagesPreview(_data.messagesPreview);
            renderInsights(_data.businessMetrics, _data.performanceChart);
        } catch (err) {
            console.error('[Overview] Failed to load:', err);
            const wrapper = qs('overview-content-wrapper');
            if (wrapper) {
                wrapper.classList.remove('hidden');
                wrapper.insertAdjacentHTML('afterbegin', `
                    <div class="bg-red-50 border border-red-200 rounded-xl px-5 py-4 mb-6 text-sm text-red-700">
                        Could not load dashboard data.
                        <button onclick="PH_OVERVIEW.loadOverview()" class="font-bold underline ml-1">Retry</button>
                    </div>`);
            }
        }
    }

    // ── B. Elite Bar (compact) ───────────────────────────────────────────────
    function renderEliteBar(ep) {
        const el = qs('ov-elite-bar');
        if (!el || !ep) return;

        const pct      = ep.progressPercentage || 0;
        const eligible = ep.eligible;
        const achieved = Object.values(ep.metrics || {}).filter(m => m.achieved).length;
        const total    = Object.keys(ep.metrics || {}).length || 4;

        if (eligible) {
            el.innerHTML = `
                <div class="flex items-center gap-3">
                    <span class="text-[13px] font-bold text-gray-900">🏅 PauseHour Elite</span>
                    <span class="px-2.5 py-0.5 rounded-full text-xs font-bold bg-orange-100 text-[#F57C28]">Active</span>
                </div>
                <p class="text-[12px] text-gray-500">You've met all Elite criteria. Thank you for your exceptional hosting.</p>`;
        } else {
            el.innerHTML = `
                <div class="flex-1 min-w-0">
                    <div class="flex items-center gap-3 mb-2">
                        <p class="text-[13px] font-semibold text-gray-900">PauseHour Elite — ${achieved}/${total} criteria met</p>
                    </div>
                    <div class="w-full bg-gray-100 rounded-full h-1.5">
                        <div class="bg-[#F57C28] h-1.5 rounded-full transition-all duration-500" style="width:${pct}%"></div>
                    </div>
                    <p class="text-[11px] text-gray-400 mt-1.5">Achieve all 4 criteria to earn Elite status.</p>
                </div>
                <button onclick="PH_OVERVIEW.openEliteModal()" class="shrink-0 text-[12px] font-semibold text-[#F57C28] hover:underline whitespace-nowrap">
                    View requirements →
                </button>`;
        }

        // Populate modal tip
        const metrics = ep.metrics || {};
        const unmet   = Object.entries(metrics).filter(([, m]) => !m.achieved);
        const labelMap = { rating: 'rating', responseRate: 'response rate', cancellationRate: 'cancellation rate', completedBookings: 'completed bookings' };
        const tip = unmet.length === 0
            ? 'You\'ve met all criteria!'
            : unmet.length === 1
                ? (() => {
                    const [k, m] = unmet[0];
                    if (k === 'completedBookings') return `Complete ${m.target - m.current} more booking${m.target - m.current !== 1 ? 's' : ''} to reach ${m.target} total.`;
                    if (k === 'cancellationRate')  return `Keep cancellations below ${m.target}%. Currently: ${m.current}%.`;
                    return `Improve your ${labelMap[k] || k} to ${m.target}+. Currently: ${m.current}.`;
                  })()
                : `Improve ${unmet.map(([k]) => labelMap[k] || k).join(' and ')} to reach Elite.`;

        const tipEl = qs('ov-elite-modal-tip');
        if (tipEl) tipEl.textContent = tip;
    }

    function openEliteModal()  { const el = qs('ov-elite-modal'); if (el) el.classList.remove('hidden'); }
    function closeEliteModal() { const el = qs('ov-elite-modal'); if (el) el.classList.add('hidden'); }

    // ── C. KPI Bar ───────────────────────────────────────────────────────────
    function renderKPIBar(m) {
        if (!m) return;

        const setKPI = (id, label, value, sub) => {
            const el = qs(id);
            if (!el) return;
            el.innerHTML = `
                <p class="text-[10.5px] font-bold uppercase tracking-wider text-gray-400 mb-1.5">${label}</p>
                <p class="text-[22px] font-bold text-gray-900 leading-none mb-1.5">${esc(String(value))}</p>
                <p class="text-[11px] text-gray-500 leading-tight">${esc(String(sub))}</p>`;
        };

        // Revenue with delta inline
        const earningsEl = qs('ov-kpi-revenue');
        if (earningsEl) {
            const delta    = m.earningsDelta || '';
            const deltaCol = delta.startsWith('+') ? '#059669' : delta.startsWith('-') ? '#dc2626' : '#6b7280';
            earningsEl.innerHTML = `
                <p class="text-[10.5px] font-bold uppercase tracking-wider text-gray-400 mb-1.5">Revenue</p>
                <p class="text-[22px] font-bold text-gray-900 leading-none mb-1.5">${fmtINRFull(m.earningsThisMonth) || '—'}</p>
                <p class="text-[11px] text-gray-500 leading-tight">This month${delta ? ` · <span style="color:${deltaCol};font-weight:600">${esc(delta)}</span>` : ''}</p>`;
        }

        setKPI('ov-kpi-occupancy', 'Occupancy',
            m.occupancyRate != null ? `${m.occupancyRate}%` : '—',
            m.occupancyContext || 'This month');

        setKPI('ov-kpi-bookings', 'Bookings',
            m.upcomingCheckins != null ? String(m.upcomingCheckins) : '—',
            m.nextCheckinDetails || 'No upcoming check-ins');

        setKPI('ov-kpi-rate', 'Avg. rate',
            m.avgNightlyRate ? fmtINRFull(m.avgNightlyRate) : '—',
            'Per night this month');

        setKPI('ov-kpi-rating', 'Rating',
            m.averageRating != null ? `${m.averageRating}★` : '—',
            m.ratingContext || 'No reviews yet');
    }

    // ── D. Revenue Chart (SVG line chart) ────────────────────────────────────
    function renderRevenueChart(data) {
        if (!data || data.length === 0) {
            const el = qs('ov-revenue-chart');
            if (el) el.innerHTML = `<div class="h-44 flex items-center justify-center text-[13px] text-gray-400">No revenue data yet</div>`;
            return;
        }
        _chartData = data;
        updateChart();
    }

    function updateChart() {
        const data = _chartData;
        if (!data || data.length === 0) return;
        const metric = (qs('ov-chart-metric') || {}).value || 'revenue';
        const el     = qs('ov-revenue-chart');
        if (!el) return;

        const vals   = data.map(d => d[metric] || 0);
        const maxVal = Math.max(...vals, 1);
        const W = 800, H = 176, PL = 52, PR = 20, PT = 16, PB = 36;
        const plotW  = W - PL - PR;
        const plotH  = H - PT - PB;
        const n      = data.length;
        const xStep  = n > 1 ? plotW / (n - 1) : plotW;

        const pts    = data.map((d, i) => ({
            x: PL + i * xStep,
            y: PT + plotH - (vals[i] / maxVal) * plotH,
            label: d.label, revenue: d.revenue, bookings: d.bookings
        }));

        const pathD  = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x},${p.y}`).join(' ');
        const areaD  = pathD + ` L${pts[pts.length-1].x},${PT+plotH} L${PL},${PT+plotH} Z`;

        const yTicks = [0, 0.25, 0.5, 0.75, 1].map(t => ({
            y: PT + plotH - t * plotH,
            label: metric === 'revenue' ? fmtINR(t * maxVal) : Math.round(t * maxVal)
        }));

        const yGrid  = yTicks.map(t => `<line x1="${PL}" y1="${t.y}" x2="${W-PR}" y2="${t.y}" stroke="#f3f4f6" stroke-width="1"/>`).join('');
        const yLbls  = yTicks.map(t => `<text x="${PL-6}" y="${t.y+4}" text-anchor="end" class="ov-cl">${esc(String(t.label))}</text>`).join('');
        const xLbls  = pts.map(p => `<text x="${p.x}" y="${PT+plotH+20}" text-anchor="middle" class="ov-cl">${esc(p.label)}</text>`).join('');
        const dots   = pts.map((p, i) => `<circle cx="${p.x}" cy="${p.y}" r="4" fill="#F57C28" stroke="white" stroke-width="2" class="ov-dot" data-i="${i}" onmouseenter="PH_OVERVIEW.showTooltip(event,${i})" onmouseleave="PH_OVERVIEW.hideTooltip()"/>`).join('');

        el.innerHTML = `
            <style>.ov-cl{font:10px 'Inter',sans-serif;fill:#9ca3af}.ov-dot{cursor:pointer;transition:r .1s}.ov-dot:hover{r:6}</style>
            <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" class="w-full" style="height:176px">
                <defs><linearGradient id="ov-ag" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stop-color="#F57C28" stop-opacity=".12"/>
                    <stop offset="100%" stop-color="#F57C28" stop-opacity="0"/>
                </linearGradient></defs>
                ${yGrid}
                <path d="${areaD}" fill="url(#ov-ag)"/>
                <path d="${pathD}" fill="none" stroke="#F57C28" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>
                ${yLbls}${xLbls}${dots}
            </svg>`;

        // Summary strip
        const total   = vals.reduce((a, b) => a + b, 0);
        const avg     = vals.length ? Math.round(total / vals.length) : 0;
        const peakIdx = vals.indexOf(Math.max(...vals));
        const sumEl   = qs('ov-chart-summary');
        if (sumEl) {
            sumEl.classList.remove('hidden');
            qs('ov-cs-total').textContent = metric === 'revenue' ? fmtINRFull(total)     : `${total} bookings`;
            qs('ov-cs-avg').textContent   = metric === 'revenue' ? fmtINRFull(avg) + '/mo' : `${avg}/month`;
            qs('ov-cs-peak').textContent  = data[peakIdx] ? data[peakIdx].label : '—';
        }
    }

    function showTooltip(event, idx) {
        const d  = _chartData && _chartData[idx];
        const tt = qs('ov-chart-tooltip');
        if (!d || !tt) return;
        qs('ov-tt-label').textContent    = d.label;
        qs('ov-tt-revenue').textContent  = `Revenue: ${fmtINRFull(d.revenue)}`;
        qs('ov-tt-bookings').textContent = `Bookings: ${d.bookings}`;
        tt.classList.remove('hidden');
        const card = qs('ov-chart-card');
        if (card) { card.style.position = 'relative'; }
        const cardRect = (card || event.target.closest('svg')).getBoundingClientRect();
        tt.style.position = 'absolute';
        tt.style.left = `${event.clientX - cardRect.left + 12}px`;
        tt.style.top  = `${event.clientY - cardRect.top  - 10}px`;
    }
    function hideTooltip() { const tt = qs('ov-chart-tooltip'); if (tt) tt.classList.add('hidden'); }

    // ── E. Upcoming Bookings Table ───────────────────────────────────────────
    function renderBookingsTable(reservations) {
        const el = qs('ov-bookings-table');
        if (!el) return;

        if (!reservations || reservations.length === 0) {
            el.innerHTML = `
                <div class="px-6 py-10 text-center">
                    <p class="text-[13px] font-semibold text-gray-900 mb-1">No upcoming bookings</p>
                    <p class="text-[12px] text-gray-500">Confirmed bookings will appear here.</p>
                </div>`;
            return;
        }

        const statusCls = s => ({ confirmed:'badge-green', pending:'badge-amber', cancelled:'badge-gray' }[(s||'').toLowerCase()] || 'badge-gray');

        el.innerHTML = reservations.map(r => `
            <div class="flex items-center gap-4 px-6 py-4 border-b border-gray-50 hover:bg-gray-50/50 transition-colors last:border-0">
                <img src="${esc(r.guestAvatar)}" alt="${esc(r.guestName)}"
                    class="w-9 h-9 rounded-full object-cover shrink-0 bg-gray-100"
                    onerror="this.src='https://ui-avatars.com/api/?name=${encodeURIComponent(r.guestName)}&background=F57C28&color=fff'">
                <div class="flex-1 min-w-0">
                    <p class="text-[13px] font-semibold text-gray-900 truncate">${esc(r.guestName)}</p>
                    <p class="text-[11px] text-gray-500 truncate">${esc(r.listingName)}</p>
                </div>
                <div class="shrink-0 text-center hidden sm:block">
                    <p class="text-[12px] font-semibold text-gray-900">${esc(r.checkIn)} – ${esc(r.checkOut)}</p>
                    <p class="text-[11px] text-gray-500">${esc(r.guests)}</p>
                </div>
                <div class="shrink-0 text-right">
                    <p class="text-[13px] font-bold text-gray-900">${esc(r.amount)}</p>
                    <span class="badge ${statusCls(r.status)} text-[10px] mt-0.5">${esc(r.status)}</span>
                </div>
            </div>`).join('') + `
            <div class="px-6 py-3">
                <button onclick="switchTab('calendar')" class="text-[12px] font-semibold text-gray-400 hover:text-gray-700">View all in calendar →</button>
            </div>`;
    }

    // ── F. Listings ──────────────────────────────────────────────────────────
    function renderListings(listings) {
        const el = qs('ov-listings-container');
        if (!el) return;

        if (!listings || listings.length === 0) {
            el.innerHTML = `
                <div class="text-center py-8">
                    <p class="text-[13px] font-semibold text-gray-900 mb-1">No listings yet</p>
                    <p class="text-[12px] text-gray-500 mb-4">Add your first property to get started.</p>
                    <a href="partner.html?action=new_listing" class="btn-primary text-[13px] py-2 px-5">Add your first listing</a>
                </div>`;
            return;
        }

        const statusCol = s => ({ Published:'#166534', Draft:'#92400e', Paused:'#374151' }[s] || '#374151');

        el.innerHTML = listings.map((l, i) => `
            ${i > 0 ? '<div class="border-t border-gray-100 my-3"></div>' : ''}
            <div class="flex gap-4 items-start py-1">
                ${l.coverImage
                    ? `<img src="${esc(l.coverImage)}" alt="${esc(l.propertyName)}" class="w-20 h-16 rounded-xl object-cover shrink-0 bg-gray-100" onerror="this.style.display='none'">`
                    : `<div class="w-20 h-16 rounded-xl bg-gray-100 shrink-0 flex items-center justify-center"><span class="material-symbols-outlined text-gray-400 text-2xl">home</span></div>`
                }
                <div class="flex-1 min-w-0">
                    <div class="flex items-start justify-between gap-2">
                        <div class="min-w-0">
                            <p class="text-[13px] font-bold text-gray-900 truncate leading-tight">${esc(l.propertyName)}</p>
                            <p class="text-[11px] text-gray-500 truncate mt-0.5">${esc(l.location)}</p>
                        </div>
                        <span class="text-[10px] font-bold shrink-0 mt-0.5" style="color:${statusCol(l.status)}">${esc(l.status)}</span>
                    </div>
                    <div class="flex flex-wrap items-center gap-3 mt-2.5 text-[11px] text-gray-600">
                        ${l.rating != null ? `<span>★ ${l.rating} <span class="text-gray-400">(${l.reviews})</span></span><span class="text-gray-300">·</span>` : `<span class="text-gray-400">No rating yet</span><span class="text-gray-300">·</span>`}
                        <span>${l.occupancy}% occ.</span>
                        <span class="text-gray-300">·</span>
                        <span>${l.upcomingBookings} upcoming</span>
                    </div>
                    <div class="flex gap-3 mt-2">
                        <button onclick="switchTab('listings')" class="text-[12px] font-semibold text-[#F57C28] hover:underline">Manage</button>
                        <button onclick="switchTab('calendar')" class="text-[12px] font-semibold text-gray-500 hover:text-gray-700 hover:underline">Calendar</button>
                    </div>
                </div>
            </div>`).join('');
    }

    // ── G. Action Items ──────────────────────────────────────────────────────
    function renderActionItems(items) {
        const el  = qs('ov-actions-container');
        const dot = qs('ov-actions-dot');
        if (!el) return;

        if (!items || items.length === 0) {
            if (dot) dot.classList.add('hidden');
            el.innerHTML = `<p class="text-[12px] text-gray-400 py-3">Nothing requires your attention right now. Good work!</p>`;
            return;
        }

        if (dot) dot.classList.toggle('hidden', !items.some(i => i.type === 'high'));

        const dotCol = t => t === 'high' ? 'bg-red-500' : 'bg-amber-400';

        el.innerHTML = items.map(item => `
            <div class="flex items-start gap-3 py-3 border-b border-gray-50 last:border-0">
                <span class="w-1.5 h-1.5 rounded-full mt-1.5 shrink-0 ${dotCol(item.type)}"></span>
                <div class="flex-1 min-w-0">
                    <p class="text-[12px] text-gray-800 leading-tight">${esc(item.title)}</p>
                    ${item.actionText ? `<button onclick="switchTab('${esc(item.tab||'messages')}')" class="text-[11px] font-bold text-[#F57C28] hover:underline mt-1">${esc(item.actionText)} →</button>` : ''}
                </div>
            </div>`).join('');
    }

    // ── Today's Activity ─────────────────────────────────────────────────────
    function renderTodayActivity(activity) {
        const el = qs('ov-activity-container');
        if (!el) return;

        if (!activity || activity.length === 0) {
            el.innerHTML = `<p class="text-[12px] text-gray-400 py-3">No check-ins or check-outs today.</p>`;
            return;
        }

        const icon = type => type === 'check_in'
            ? '<span class="material-symbols-outlined text-[15px] text-emerald-500">login</span>'
            : '<span class="material-symbols-outlined text-[15px] text-gray-400">logout</span>';

        el.innerHTML = activity.map(a => `
            <div class="flex items-start gap-3 py-3 border-b border-gray-50 last:border-0">
                <div class="w-7 h-7 rounded-full bg-gray-50 flex items-center justify-center shrink-0 mt-0.5">${icon(a.type)}</div>
                <div class="flex-1 min-w-0">
                    <p class="text-[12px] font-semibold text-gray-900 leading-tight">${esc(a.guestName)} <span class="font-normal text-gray-500">— ${esc(a.status)}</span></p>
                    ${a.details ? `<p class="text-[11px] text-gray-500 truncate mt-0.5">${esc(a.details)}</p>` : ''}
                    <p class="text-[11px] text-gray-400 mt-0.5">${esc(a.time)}</p>
                </div>
            </div>`).join('');
    }

    // ── Messages Preview ─────────────────────────────────────────────────────
    function renderMessagesPreview(msgs) {
        const el = qs('ov-messages-container');
        if (!el) return;

        if (!msgs || msgs.length === 0) {
            el.innerHTML = `<p class="text-[12px] text-gray-400 py-3">No recent messages.</p>`;
            return;
        }

        el.innerHTML = msgs.map(m => `
            <div class="flex items-start gap-3 py-3 border-b border-gray-50 last:border-0 cursor-pointer hover:bg-gray-50/50 -mx-5 px-5 transition-colors" onclick="switchTab('messages')">
                <div class="w-8 h-8 rounded-full bg-[#F57C28] text-white font-bold text-xs flex items-center justify-center shrink-0">${esc((m.guestName||'G')[0].toUpperCase())}</div>
                <div class="flex-1 min-w-0">
                    <div class="flex items-center justify-between gap-2">
                        <p class="text-[12px] font-${m.unread ? 'bold' : 'medium'} text-gray-900">${esc(m.guestName)}</p>
                        <span class="text-[10px] text-gray-400 shrink-0">${esc(m.timeAgo)}</span>
                    </div>
                    <p class="text-[11px] text-gray-500 truncate mt-0.5">${esc(m.snippet || '—')}</p>
                </div>
                ${m.unread ? '<span class="w-2 h-2 rounded-full bg-[#F57C28] mt-2 shrink-0"></span>' : ''}
            </div>`).join('');
    }

    // ── H. Insights ──────────────────────────────────────────────────────────
    function renderInsights(m, chart) {
        if (!m) return;
        const el   = qs('ov-insights');
        const list = qs('ov-insights-list');
        if (!el || !list) return;

        const insights = [];

        if (m.earningsDelta && m.earningsThisMonth > 0) {
            const up = m.earningsDelta.startsWith('+');
            insights.push({ text: `Revenue is ${up ? 'up' : 'down'} ${m.earningsDelta.split(' ')[0].replace(/[+-]/g, '')} compared with last month.`, good: up });
        }
        if (m.occupancyRate != null) {
            if (m.occupancyRate >= 75) insights.push({ text: `Your occupancy rate of ${m.occupancyRate}% is strong this month.`, good: true });
            else if (m.occupancyRate < 40) insights.push({ text: `Occupancy is ${m.occupancyRate}% — consider adjusting pricing or availability.`, good: false });
        }
        if (m.averageRating != null && m.averageRating >= 4.5)
            insights.push({ text: `Excellent rating of ${m.averageRating}★. Guests consistently love your space.`, good: true });
        if (chart && chart.length >= 2) {
            const last2 = chart.slice(-2);
            if (last2[1].revenue > last2[0].revenue)
                insights.push({ text: `Revenue grew from ${fmtINR(last2[0].revenue)} to ${fmtINR(last2[1].revenue)} between ${last2[0].label} and ${last2[1].label}.`, good: true });
        }

        if (insights.length === 0) return;
        el.classList.remove('hidden');
        list.innerHTML = insights.map(ins => `
            <div class="flex items-start gap-3">
                <span class="mt-0.5 text-sm font-bold shrink-0" style="color:${ins.good ? '#059669' : '#dc2626'}">${ins.good ? '↑' : '↓'}</span>
                <p class="text-[13px] text-gray-700 leading-relaxed">${esc(ins.text)}</p>
            </div>`).join('');
    }

    // ── Period change ────────────────────────────────────────────────────────
    function onPeriodChange(val) {
        // Future: refetch with period param. For now, no-op.
    }

    window.PH_OVERVIEW = { loadOverview, openEliteModal, closeEliteModal, showTooltip, hideTooltip, updateChart, onPeriodChange };
    return window.PH_OVERVIEW;
})();


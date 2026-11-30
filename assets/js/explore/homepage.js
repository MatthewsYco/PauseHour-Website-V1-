// ============================================
// PauseHour — Database-Backed Destination Search Engine
// ============================================

const searchState = {
    destination: '',
    dateTab: 'dates',
    checkInDate: null,
    checkOutDate: null,
    hoverDate: null,
    flexibility: 0,
    flexibleDuration: null,
    flexibleMonth: null,
    calendarYear: new Date().getFullYear(),
    calendarMonth: new Date().getMonth(),
    guests: { adults: 1, children: 0, infants: 0, pets: 0 },
    activeSegment: null,
    keyboardIndex: -1
};

// Default 4 reference cities for initial users
const defaultReferenceCities = [
    { name: 'Goa', region: 'North & South Goa', lat: 15.2993, lng: 74.1240, zoom: 11 },
    { name: 'Manali', region: 'Himachal Pradesh', lat: 32.2432, lng: 77.1892, zoom: 12 },
    { name: 'Hyderabad', region: 'Telangana', lat: 17.3850, lng: 78.4867, zoom: 12 },
    { name: 'Mumbai', region: 'Maharashtra', lat: 19.0760, lng: 72.8777, zoom: 12 }
];

// ---- Location Search Cache & Debounce ----
const locationSearchCache = new Map();
const locationSearchAbort = { controller: null };
let destSearchTimer = null;

// ---- Recent Searches (localStorage) ----
const RECENT_KEY = 'pausehour_recent_searches';
function getRecentSearches() {
    try {
        return JSON.parse(localStorage.getItem(RECENT_KEY)) || [];
    } catch { return []; }
}
function addRecentSearch(name, region) {
    let recents = getRecentSearches();
    recents = recents.filter(r => r.name !== name);
    recents.unshift({ name, region });
    if (recents.length > 5) recents = recents.slice(0, 5);
    localStorage.setItem(RECENT_KEY, JSON.stringify(recents));
}

// ---- Flexible Months (12 months from next month) ----
function generateFlexibleMonths() {
    const mn = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    const now = new Date();
    let y = now.getFullYear(), m = now.getMonth() + 1;
    const r = [];
    for (let i = 0; i < 12; i++) {
        if (m > 11) { m = 0; y++; }
        r.push({ label: mn[m], year: String(y) });
        m++;
    }
    return r;
}
const flexibleMonths = generateFlexibleMonths();

// ---- Utilities ----
function scrollCarousel(id, dir) {
    const c = document.getElementById(id);
    if (c) c.scrollBy({ left: dir === 'left' ? -340 : 340, behavior: 'smooth' });
}
function formatDateShort(d) {
    if (!d) return '';
    return ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getMonth()] + ' ' + d.getDate();
}
function formatDateISO(d) {
    if (!d) return '';
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function dateToTime(d) { return d ? d.getTime() : null; }

function highlightMatch(text, query) {
    if (!query) return text;
    const idx = text.toLowerCase().indexOf(query.toLowerCase());
    if (idx === -1) return text;
    return text.substring(0, idx) + '<strong class="text-gray-900">' + text.substring(idx, idx + query.length) + '</strong>' + text.substring(idx + query.length);
}

// ---- Segment / Panel Management ----
function setActiveSegment(name) {
    searchState.activeSegment = name;
    searchState.keyboardIndex = -1;
    const container = document.getElementById('search-bar-container');
    ['where', 'when', 'who'].forEach(s => {
        const el = document.getElementById(`segment-${s}`);
        if (!el) return;
        el.classList.toggle('is-active', s === name);
        el.classList.toggle('is-inactive', name && s !== name);
    });
    if (container) container.classList.toggle('is-open', !!name);

    ['destination-panel', 'when-panel', 'who-panel'].forEach(id => {
        const p = document.getElementById(id);
        if (p) { p.classList.add('hidden'); p.classList.remove('is-visible'); }
    });

    const panelMap = { where: 'destination-panel', when: 'when-panel', who: 'who-panel' };
    if (name && panelMap[name]) {
        const p = document.getElementById(panelMap[name]);
        if (p) {
            p.classList.remove('hidden');
            requestAnimationFrame(() => p.classList.add('is-visible'));
        }
    }
    if (name === 'where') {
        renderDestinationPanel();
        const inp = document.getElementById('search-destination');
        if (inp) inp.focus();
    }
    if (name === 'when') renderWhenPanel();
    if (name === 'who') renderGuestsPanel();
}
function closeAllPanels() { setActiveSegment(null); }

// ============================================
// DESTINATION SEARCH — REAL GEOCODING ENGINE
// ============================================

function renderDestinationPanel(filter = '') {
    const header = document.getElementById('destination-panel-header');
    const list = document.getElementById('destination-suggestions');
    if (!list) return;

    const q = filter.trim();
    searchState.keyboardIndex = -1;

    // 1. EMPTY INPUT: Show Recent Searches OR 4 Reference Cities
    if (!q) {
        const recents = getRecentSearches();
        if (recents.length > 0) {
            if (header) header.innerHTML = '<h4 class="font-bold text-xs uppercase tracking-wider text-gray-400 mb-2">Recent searches</h4>';
            list.innerHTML = recents.map(r => `
                <div data-dest="${r.name}" data-region="${r.region || ''}" class="dest-row flex items-center gap-3.5 px-3 py-2.5 cursor-pointer rounded-xl transition-colors duration-150 hover:bg-gray-50">
                    <div class="w-9 h-9 rounded-xl bg-gray-100 border border-gray-200 flex items-center justify-center shrink-0">
                        <span class="material-symbols-outlined text-base text-gray-500">history</span>
                    </div>
                    <div class="min-w-0">
                        <p class="text-sm font-semibold text-gray-900 truncate">${r.name}</p>
                        ${r.region ? `<p class="text-xs text-gray-500 truncate">${r.region}</p>` : ''}
                    </div>
                </div>
            `).join('');
        } else {
            if (header) header.innerHTML = '<h4 class="font-bold text-xs uppercase tracking-wider text-gray-400 mb-2">Suggested destinations</h4>';
            list.innerHTML = defaultReferenceCities.map(r => `
                <div data-dest="${r.name}" data-region="${r.region}" data-type="city" data-lat="${r.lat}" data-lng="${r.lng}" data-zoom="${r.zoom}" class="dest-row flex items-center gap-3.5 px-3 py-2.5 cursor-pointer rounded-xl transition-colors duration-150 hover:bg-gray-50">
                    <div class="w-9 h-9 rounded-xl bg-gray-100 border border-gray-200 flex items-center justify-center shrink-0">
                        <span class="material-symbols-outlined text-base text-gray-500">location_on</span>
                    </div>
                    <div class="min-w-0">
                        <p class="text-sm font-semibold text-gray-900 truncate">${r.name}</p>
                        <p class="text-xs text-gray-500 truncate">${r.region}</p>
                    </div>
                </div>
            `).join('');
        }
        return;
    }

    // Show loading spinner while fetching
    if (header) header.innerHTML = '';
    list.innerHTML = `
        <div class="py-6 flex items-center justify-center gap-2.5">
            <div class="w-4 h-4 border-2 border-gray-300 border-t-gray-600 rounded-full animate-spin"></div>
            <span class="text-xs text-gray-400 font-medium">Searching PauseHour locations...</span>
        </div>
    `;

    // Check Cache
    const cacheKey = q.toLowerCase();
    if (locationSearchCache.has(cacheKey)) {
        renderGeoResults(locationSearchCache.get(cacheKey), q);
        return;
    }

    // Debounced backend lookup
    if (destSearchTimer) clearTimeout(destSearchTimer);
    if (locationSearchAbort.controller) locationSearchAbort.controller.abort();

    destSearchTimer = setTimeout(async () => {
        locationSearchAbort.controller = new AbortController();
        try {
            const res = await fetch(`/api/locations/search?q=${encodeURIComponent(q)}`, {
                signal: locationSearchAbort.controller.signal,
                headers: { 'Accept': 'application/json' }
            });
            if (!res.ok) throw new Error('API error');
            const payload = await res.json();
            let results = (payload.results || []).map(item => ({
                name: item.name,
                region: [item.city, item.state].filter(Boolean).join(', '),
                type: item.type,
                latitude: item.latitude,
                longitude: item.longitude,
                defaultZoom: item.defaultZoom,
                parentSlug: item.parentSlug
            }));

            // If internal DB returned nothing, try LocationIQ proxy as fallback
            if (results.length === 0 && q.length >= 3) {
                try {
                    const fallback = await fetch(`/api/locations/autocomplete?q=${encodeURIComponent(q)}`, {
                        headers: { 'Accept': 'application/json' }
                    });
                    if (fallback.ok) {
                        const fbData = await fallback.json();
                        results = (fbData.results || []).map(item => ({
                            name: item.name || q,
                            region: [item.city, item.state].filter(Boolean).join(', '),
                            type: item.type || 'locality',
                            latitude: item.latitude,
                            longitude: item.longitude,
                            defaultZoom: item.defaultZoom || 13,
                            source: 'locationiq'
                        }));
                    }
                } catch (_e) { /* LocationIQ fallback failed silently */ }
            }

            locationSearchCache.set(cacheKey, results);
            renderGeoResults(results, q);
        } catch (err) {
            if (err.name === 'AbortError') return;
            list.innerHTML = `
                <div class="py-6 text-center">
                    <span class="material-symbols-outlined text-3xl text-gray-200 mb-1">wifi_off</span>
                    <p class="text-xs text-gray-400 font-medium">Could not load location results. Please try again.</p>
                </div>
            `;
        }
    }, 300);
}

function renderGeoResults(results, query) {
    const list = document.getElementById('destination-suggestions');
    const header = document.getElementById('destination-panel-header');
    if (!list) return;

    if (header) header.innerHTML = '';

    if (!results || results.length === 0) {
        list.innerHTML = `
            <div class="py-8 text-center">
                <span class="material-symbols-outlined text-4xl text-gray-200 mb-2">location_off</span>
                <p class="text-sm font-semibold text-gray-500 mb-0.5">No results for "${query}"</p>
                <p class="text-xs text-gray-400">Try checking the spelling or search for a nearby city</p>
            </div>
        `;
        return;
    }

    list.innerHTML = results.slice(0, 6).map((r, i) => `
        <div data-dest="${r.name}" data-region="${r.region}" data-lat="${r.latitude || ''}" data-lng="${r.longitude || ''}" data-zoom="${r.defaultZoom || ''}" data-idx="${i}" class="dest-row flex items-center gap-3.5 px-3 py-2.5 cursor-pointer rounded-xl transition-colors duration-150 hover:bg-gray-50 ${i === searchState.keyboardIndex ? 'bg-gray-50' : ''}">
            <div class="w-9 h-9 rounded-xl bg-gray-100 border border-gray-200 flex items-center justify-center shrink-0">
                <span class="material-symbols-outlined text-base text-gray-500">location_on</span>
            </div>
            <div class="min-w-0">
                <p class="text-sm font-semibold text-gray-800 truncate">${highlightMatch(r.name, query)}</p>
                ${r.region ? `<p class="text-xs text-gray-500 truncate">${highlightMatch(r.region, query)}</p>` : ''}
            </div>
        </div>
    `).join('');
}

function selectDestination(name, region, meta = {}) {
    searchState.destination = name;
    addRecentSearch(name, region || '');
    const inp = document.getElementById('search-destination');
    if (inp) inp.value = name;
    setActiveSegment('when');

    window.dispatchEvent(new CustomEvent('pausehour:location-selected', {
        detail: {
            name,
            region,
            type: meta.type || 'city',
            latitude: meta.latitude ? Number(meta.latitude) : null,
            longitude: meta.longitude ? Number(meta.longitude) : null,
            zoom: meta.zoom ? Number(meta.zoom) : null
        }
    }));
}

// ---- When Panel ----
function setWhenTab(t) { searchState.dateTab = t; renderWhenPanel(); }

function renderWhenPanel() {
    const p = document.getElementById('when-panel-content');
    if (!p) return;

    if (searchState.dateTab === 'dates') {
        p.innerHTML = `
            <div class="flex justify-center mb-6">
                <div class="when-toggle-switch">
                    <div data-action="tab-dates" class="when-toggle-tab is-active">Dates</div>
                    <div data-action="tab-flexible" class="when-toggle-tab">Flexible</div>
                </div>
            </div>
            <div class="flex justify-between items-center mb-4 px-2">
                <p class="text-xs text-gray-500 font-medium">Prices change depending on stay length and season</p>
                <div class="flex items-center gap-2">
                    <button data-action="clear-dates" class="text-xs font-bold text-gray-500 hover:text-gray-900 underline mr-2 transition-colors">Clear dates</button>
                    <button data-action="prev-month" class="w-8 h-8 rounded-full border border-gray-200 flex items-center justify-center hover:bg-gray-100 transition-colors">
                        <span class="material-symbols-outlined text-base">chevron_left</span>
                    </button>
                    <button data-action="next-month" class="w-8 h-8 rounded-full border border-gray-200 flex items-center justify-center hover:bg-gray-100 transition-colors">
                        <span class="material-symbols-outlined text-base">chevron_right</span>
                    </button>
                </div>
            </div>
            <div id="calendar-dual-view" class="mb-6 overflow-x-auto no-scrollbar"></div>
            <div class="pt-4 border-t border-gray-100 flex flex-wrap items-center justify-center gap-2">
                ${[0, 1, 2, 3, 7, 14].map(d => `<button data-action="flex-pill" data-days="${d}" class="flexibility-pill ${searchState.flexibility === d ? 'is-selected' : ''}">${d === 0 ? 'Exact dates' : '± ' + d + (d === 1 ? ' day' : ' days')}</button>`).join('')}
            </div>`;
        renderDualCalendar();
    } else {
        p.innerHTML = `
            <div class="flex justify-center mb-8">
                <div class="when-toggle-switch">
                    <div data-action="tab-dates" class="when-toggle-tab">Dates</div>
                    <div data-action="tab-flexible" class="when-toggle-tab is-active">Flexible</div>
                </div>
            </div>
            <div class="text-center mb-8">
                <h4 class="font-bold text-base text-gray-900 mb-4">How long would you like to stay?</h4>
                <div class="inline-flex gap-3">
                    ${['weekend', 'week', 'month'].map(d => `<button data-action="flex-dur" data-dur="${d}" class="flexibility-pill ${searchState.flexibleDuration === d ? 'is-selected' : ''} px-6 py-2.5">${d.charAt(0).toUpperCase() + d.slice(1)}</button>`).join('')}
                </div>
            </div>
            <div class="text-center">
                <h4 class="font-bold text-base text-gray-900 mb-5">When do you want to go?</h4>
                <div class="flex gap-3 overflow-x-auto no-scrollbar pb-2 justify-start md:justify-center px-2">
                    ${flexibleMonths.map(m => {
            const key = `${m.label} ${m.year}`;
            return `<div data-action="flex-month" data-month="${key}" class="flexible-month-card ${searchState.flexibleMonth === key ? 'is-selected' : ''}">
                            <span class="material-symbols-outlined text-2xl text-gray-700 block mb-2">calendar_month</span>
                            <p class="font-bold text-xs text-gray-900">${m.label}</p>
                            <p class="text-[10px] text-gray-400 font-medium">${m.year}</p>
                        </div>`;
        }).join('')}
                </div>
            </div>`;
    }
}

// ---- Calendar Rendering ----
function renderDualCalendar() {
    const c = document.getElementById('calendar-dual-view');
    if (!c) return;
    const y1 = searchState.calendarYear, m1 = searchState.calendarMonth;
    let y2 = y1, m2 = m1 + 1;
    if (m2 > 11) { m2 = 0; y2++; }
    const mn = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    c.innerHTML = `<div class="flex flex-col md:flex-row gap-8 justify-center">${buildMonth(y1, m1, mn[m1])}${buildMonth(y2, m2, mn[m2])}</div>`;
}

function buildMonth(year, month, name) {
    const fd = new Date(year, month, 1).getDay();
    const dim = new Date(year, month + 1, 0).getDate();
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const ci = dateToTime(searchState.checkInDate);
    const co = dateToTime(searchState.checkOutDate);

    let h = `<div class="w-full md:w-[300px]">
        <h4 class="font-bold text-sm text-gray-900 mb-4">${name} ${year}</h4>
        <div class="calendar-month-grid mb-2">${'SMTWTFS'.split('').map(d => `<div class="calendar-day-head">${d}</div>`).join('')}</div>
        <div class="calendar-month-grid">`;

    for (let i = 0; i < fd; i++) h += '<div class="aspect-square"></div>';
    for (let d = 1; d <= dim; d++) {
        const dt = new Date(year, month, d); dt.setHours(0, 0, 0, 0);
        const t = dt.getTime();
        const past = t < today.getTime();
        const isCI = ci !== null && t === ci;
        const isCO = co !== null && t === co;
        let inRange = ci !== null && co !== null && t > ci && t < co;
        let cls = 'calendar-day-cell';
        if (past) cls += ' disabled';
        if (t === today.getTime()) cls += ' is-today';
        if (isCI || isCO) cls += ' is-selected';
        if (inRange) cls += ' in-range';
        if (isCI && co !== null) cls += ' is-range-start';
        if (isCO) cls += ' is-range-end';
        h += `<div class="${cls}" data-cal data-t="${t}" data-y="${year}" data-m="${month}" data-d="${d}">${d}</div>`;
    }
    h += '</div></div>';
    return h;
}

function updateHoverClasses(hoverTime) {
    const ci = dateToTime(searchState.checkInDate);
    if (ci === null || searchState.checkOutDate !== null) return;
    document.querySelectorAll('[data-cal]').forEach(el => {
        const t = parseInt(el.dataset.t);
        if (el.classList.contains('disabled')) return;
        el.classList.toggle('in-range', hoverTime !== null && hoverTime > ci && t > ci && t <= hoverTime);
    });
}

function handleDateClick(year, month, day) {
    const clicked = new Date(year, month, day); clicked.setHours(0, 0, 0, 0);
    const ct = clicked.getTime();
    const ci = dateToTime(searchState.checkInDate);
    const co = dateToTime(searchState.checkOutDate);

    if (ci === null) {
        searchState.checkInDate = clicked; searchState.checkOutDate = null; searchState.hoverDate = null;
    } else if (co === null) {
        if (ct > ci) {
            searchState.checkOutDate = clicked; searchState.hoverDate = null;
            updateWhenDisplay(); renderDualCalendar();
            setTimeout(() => setActiveSegment('who'), 400);
            return;
        } else if (ct < ci) {
            searchState.checkInDate = clicked; searchState.checkOutDate = null; searchState.hoverDate = null;
        }
    } else {
        searchState.checkInDate = clicked; searchState.checkOutDate = null; searchState.hoverDate = null;
    }
    updateWhenDisplay(); renderDualCalendar();
}

function prevCalendarMonth() {
    searchState.calendarMonth--;
    if (searchState.calendarMonth < 0) { searchState.calendarMonth = 11; searchState.calendarYear--; }
    renderDualCalendar();
}
function nextCalendarMonth() {
    searchState.calendarMonth++;
    if (searchState.calendarMonth > 11) { searchState.calendarMonth = 0; searchState.calendarYear++; }
    renderDualCalendar();
}

// ---- Display Updates ----
function updateWhenDisplay() {
    const btn = document.getElementById('display-when');
    if (!btn) return;
    if (searchState.dateTab === 'dates') {
        if (searchState.checkInDate && searchState.checkOutDate) {
            let l = `${formatDateShort(searchState.checkInDate)} – ${formatDateShort(searchState.checkOutDate)}`;
            if (searchState.flexibility > 0) l += ` (±${searchState.flexibility}d)`;
            btn.textContent = l;
        } else if (searchState.checkInDate) {
            btn.textContent = `${formatDateShort(searchState.checkInDate)} – Select checkout`;
        } else {
            btn.textContent = 'Add dates';
        }
    } else {
        if (searchState.flexibleDuration || searchState.flexibleMonth) {
            const map = { weekend: 'Weekend', week: 'Week', month: 'Month' };
            const d = searchState.flexibleDuration ? map[searchState.flexibleDuration] : 'Anytime';
            btn.textContent = searchState.flexibleMonth ? `${d} in ${searchState.flexibleMonth}` : d;
        } else btn.textContent = 'Anytime';
    }
    btn.classList.toggle('text-gray-900', !!searchState.checkInDate || searchState.dateTab === 'flexible');
    btn.classList.toggle('text-gray-400', !searchState.checkInDate && searchState.dateTab === 'dates');
}

function updateWhoDisplay() {
    const btn = document.getElementById('display-who');
    if (!btn) return;
    const g = searchState.guests, tot = g.adults + g.children;
    let parts = [];
    if (tot > 0) parts.push(`${tot} guest${tot > 1 ? 's' : ''}`);
    if (g.infants > 0) parts.push(`${g.infants} infant${g.infants > 1 ? 's' : ''}`);
    if (g.pets > 0) parts.push(`${g.pets} pet${g.pets > 1 ? 's' : ''}`);
    btn.textContent = parts.length ? parts.join(', ') : 'Add guests';
    btn.classList.toggle('text-gray-900', tot > 0);
    btn.classList.toggle('text-gray-400', tot === 0);
}

function clearDates() {
    searchState.checkInDate = null; searchState.checkOutDate = null;
    searchState.hoverDate = null; searchState.flexibility = 0;
    searchState.flexibleDuration = null; searchState.flexibleMonth = null;
    updateWhenDisplay(); renderWhenPanel();
}

// ---- Guests Panel ----
function updateGuestCounter(type, delta) {
    const g = searchState.guests;
    g[type] = Math.max(0, g[type] + delta);
    if ((g.children > 0 || g.infants > 0) && g.adults === 0) g.adults = 1;
    renderGuestsPanel(); updateWhoDisplay();
}

function renderGuestsPanel() {
    const p = document.getElementById('who-panel-content');
    if (!p) return;
    const g = searchState.guests;
    const rows = [
        { label: 'Adults', sub: 'Ages 13 or above', type: 'adults', val: g.adults, min: g.adults <= 1 },
        { label: 'Children', sub: 'Ages 2–12', type: 'children', val: g.children, min: g.children <= 0 },
        { label: 'Infants', sub: 'Under 2', type: 'infants', val: g.infants, min: g.infants <= 0 },
        { label: 'Pets', sub: 'Bringing a service animal or pet', type: 'pets', val: g.pets, min: g.pets <= 0 },
    ];
    p.innerHTML = `<div class="space-y-5">${rows.map((r, i) => `
        <div class="flex justify-between items-center ${i > 0 ? 'pt-3 border-t border-gray-100' : ''}">
            <div><h4 class="font-bold text-sm text-gray-900">${r.label}</h4><p class="text-xs text-gray-500">${r.sub}</p></div>
            <div class="flex items-center gap-3">
                <button data-action="guest" data-type="${r.type}" data-delta="-1" ${r.min ? 'disabled' : ''} class="counter-btn"><span class="material-symbols-outlined text-sm">remove</span></button>
                <span class="w-5 text-center font-bold text-sm text-gray-900">${r.val}</span>
                <button data-action="guest" data-type="${r.type}" data-delta="1" class="counter-btn"><span class="material-symbols-outlined text-sm">add</span></button>
            </div>
        </div>
    `).join('')}</div>`;
}

// ---- Search ----
function executeSearch() {
    const dest = document.getElementById('search-destination')?.value || searchState.destination;
    const params = new URLSearchParams();
    params.set('tab', 'spaces');
    if (dest) params.set('q', dest);
    if (searchState.checkInDate) params.set('checkin', formatDateISO(searchState.checkInDate));
    if (searchState.checkOutDate) params.set('checkout', formatDateISO(searchState.checkOutDate));
    const tot = searchState.guests.adults + searchState.guests.children;
    if (tot) params.set('guests', tot);

    if (window.location.pathname.includes('explore.html')) {
        const newUrl = `${window.location.pathname}?${params.toString()}`;
        window.history.pushState({}, '', newUrl);
        if (typeof window.triggerSearch === 'function') {
            window.triggerSearch();
        }
        if (typeof closeDropdowns === 'function') closeDropdowns();
        return;
    }

    const basePath = window.location.pathname.includes('/pages/guest/') ? 'explore.html' : (window.location.pathname.includes('/pages/') ? '../guest/explore.html' : 'pages/guest/explore.html');
    window.location.href = `${basePath}?${params.toString()}`;
}

// ============================================
// EVENT DELEGATION + KEYBOARD NAVIGATION
// ============================================
document.addEventListener('DOMContentLoaded', () => {
    const container = document.getElementById('search-bar-container');
    if (!container) return;

    // ---- CLICK ----
    container.addEventListener('click', (e) => {
        const day = e.target.closest('[data-cal]');
        if (day && !day.classList.contains('disabled')) {
            e.stopPropagation();
            handleDateClick(+day.dataset.y, +day.dataset.m, +day.dataset.d);
            return;
        }
        const dest = e.target.closest('[data-dest]');
        if (dest) {
            e.stopPropagation();
            selectDestination(dest.dataset.dest, dest.dataset.region || '', {
                type: dest.dataset.type,
                latitude: dest.dataset.lat,
                longitude: dest.dataset.lng,
                zoom: dest.dataset.zoom
            });
            return;
        }
        const act = e.target.closest('[data-action]');
        if (act) {
            e.stopPropagation();
            switch (act.dataset.action) {
                case 'tab-dates': setWhenTab('dates'); break;
                case 'tab-flexible': setWhenTab('flexible'); break;
                case 'clear-dates': clearDates(); break;
                case 'prev-month': prevCalendarMonth(); break;
                case 'next-month': nextCalendarMonth(); break;
                case 'flex-pill':
                    searchState.flexibility = +act.dataset.days;
                    updateWhenDisplay(); renderWhenPanel(); break;
                case 'flex-dur':
                    searchState.flexibleDuration = searchState.flexibleDuration === act.dataset.dur ? null : act.dataset.dur;
                    updateWhenDisplay(); renderWhenPanel(); break;
                case 'flex-month':
                    searchState.flexibleMonth = searchState.flexibleMonth === act.dataset.month ? null : act.dataset.month;
                    updateWhenDisplay(); renderWhenPanel(); break;
                case 'guest':
                    updateGuestCounter(act.dataset.type, +act.dataset.delta); break;
                case 'close-panels': closeAllPanels(); break;
                case 'search': executeSearch(); break;
            }
        }
    });

    // ---- HOVER (Calendar only) ----
    container.addEventListener('mouseover', (e) => {
        const day = e.target.closest('[data-cal]');
        if (day && !day.classList.contains('disabled')) {
            if (searchState.checkInDate && !searchState.checkOutDate) {
                updateHoverClasses(parseInt(day.dataset.t));
            }
        }
    });

    // ---- OUTSIDE CLICK ----
    document.addEventListener('click', (e) => {
        if (!container.contains(e.target)) closeAllPanels();
    });

    // ---- KEYBOARD ----
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') { closeAllPanels(); return; }

        if (searchState.activeSegment === 'where') {
            const rows = document.querySelectorAll('#destination-suggestions .dest-row');
            if (rows.length === 0) return;

            if (e.key === 'ArrowDown') {
                e.preventDefault();
                searchState.keyboardIndex = Math.min(searchState.keyboardIndex + 1, rows.length - 1);
                rows.forEach((r, i) => r.classList.toggle('bg-gray-50', i === searchState.keyboardIndex));
            } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                searchState.keyboardIndex = Math.max(searchState.keyboardIndex - 1, 0);
                rows.forEach((r, i) => r.classList.toggle('bg-gray-50', i === searchState.keyboardIndex));
            } else if (e.key === 'Enter' && searchState.keyboardIndex >= 0 && searchState.keyboardIndex < rows.length) {
                e.preventDefault();
                const row = rows[searchState.keyboardIndex];
                selectDestination(row.dataset.dest, row.dataset.region || '', {
                    type: row.dataset.type,
                    latitude: row.dataset.lat,
                    longitude: row.dataset.lng,
                    zoom: row.dataset.zoom
                });
            }
            return;
        }

        if (e.key === 'Enter' && searchState.activeSegment) executeSearch();
    });

    // ---- DESTINATION INPUT ----
    const di = document.getElementById('search-destination');
    if (di) {
        di.addEventListener('input', (e) => renderDestinationPanel(e.target.value));
    }

    updateWhenDisplay();
    updateWhoDisplay();
});

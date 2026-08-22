// ============================================
// PauseHour — Backend-Driven Spaces Explorer
// ============================================

const exploreState = {
    query: '',
    selectedLocation: null,
    results: [],
    filters: {
        minPrice: 3000,
        maxPrice: 50000
    },
    searchAsMapMoves: true,
    viewportDirty: false,
    lastViewport: null,
    loading: false,
    error: null,
    highlightedId: null,
    requestSeq: 0,
    cache: new Map(),
    locationCache: new Map()
};

let map = null;
let markerLayer = null;
let viewportTimer = null;

const defaultCenter = { lat: 17.385, lng: 78.4867, zoom: 12 };
const launchPresets = {
    kolkata: { lat: 22.5726, lng: 88.3639, zoom: 12 },
    hyderabad: { lat: 17.385, lng: 78.4867, zoom: 12 }
};

function normalizeText(value) {
    return String(value || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
}

function getQueryParams() {
    return new URLSearchParams(window.location.search);
}

function getCurrentBounds() {
    if (!map) return null;
    const bounds = map.getBounds();
    const north = bounds.getNorth();
    const south = bounds.getSouth();
    const east = bounds.getEast();
    const west = bounds.getWest();
    if (![north, south, east, west].every(Number.isFinite)) return null;
    return { north, south, east, west };
}

function makeCacheKey(type, payload) {
    return `${type}:${JSON.stringify(payload)}`;
}

function getSearchControls() {
    const input = document.getElementById('search-destination');
    const grid = document.getElementById('listings-grid');
    const searchButton = document.querySelector('[data-action="search"]');
    return { input, grid, searchButton };
}

function ensureMapControls() {
    const existing = document.getElementById('map-search-area-btn');
    if (existing) existing.remove();
}

function showMapSearchButton() {}

function hideMapSearchButton() {}

function setLoadingState(loading) {
    exploreState.loading = loading;
    const grid = document.getElementById('listings-grid');
    if (!grid) return;
    const statusId = 'explore-loading-state';
    let status = document.getElementById(statusId);
    if (loading) {
        if (!status) {
            status = document.createElement('div');
            status.id = statusId;
            status.className = 'col-span-full py-8 px-6 rounded-2xl bg-white border border-gray-200 shadow-sm';
            status.innerHTML = `
                <div class="flex items-center gap-3 text-sm text-gray-600 font-semibold">
                    <span class="inline-block w-4 h-4 rounded-full border-2 border-gray-300 border-t-[#F57C28] animate-spin"></span>
                    <span>Updating spaces...</span>
                </div>
            `;
            grid.prepend(status);
        }
        status.classList.remove('hidden');
    } else if (status) {
        status.remove();
    }
}

function setErrorState(message, retryHandler) {
    const grid = document.getElementById('listings-grid');
    if (!grid) return;
    grid.innerHTML = `
        <div class="col-span-full py-16 px-6 text-center">
            <div class="w-16 h-16 rounded-full bg-orange-50 text-[#F57C28] flex items-center justify-center mx-auto mb-4">
                <span class="material-symbols-outlined text-3xl">error_outline</span>
            </div>
            <h3 class="font-sans text-xl font-bold text-gray-900 mb-2">Unable to update this area</h3>
            <p class="text-xs text-gray-500 max-w-xs mx-auto mb-6">${message || 'Please try again.'}</p>
            <button type="button" class="bg-[#F57C28] text-white text-xs font-bold px-6 py-3 rounded-full hover:bg-[#e06918] transition-all shadow-md" id="retry-area-search">Retry</button>
        </div>
    `;
    document.getElementById('retry-area-search')?.addEventListener('click', retryHandler);
}

function setEmptyState() {
    const grid = document.getElementById('listings-grid');
    if (!grid) return;
    grid.innerHTML = `
        <div class="col-span-full py-16 px-6 text-center">
            <div class="w-16 h-16 rounded-full bg-orange-50 text-[#F57C28] flex items-center justify-center mx-auto mb-4">
                <span class="material-symbols-outlined text-3xl">search_off</span>
            </div>
            <h3 class="font-sans text-xl font-bold text-gray-900 mb-2">No spaces found in this area</h3>
            <p class="text-xs text-gray-500 max-w-xs mx-auto">Try moving the map or searching another location.</p>
        </div>
    `;
    if (markerLayer) markerLayer.clearLayers();
}

function createMarkerIcon(property) {
    return L.divIcon({
        className: 'custom-price-pin',
        html: `
            <button type="button" id="pin-${property.id}" class="bg-white text-gray-900 font-extrabold text-xs px-3 py-1.5 rounded-full shadow-lg border border-gray-200 transition-all transform hover:scale-110 hover:bg-[#F57C28] hover:text-white flex items-center gap-1 cursor-pointer">
                ₹${Math.round(property.nightlyPrice).toLocaleString('en-IN')}
            </button>
        `,
        iconSize: [80, 32],
        iconAnchor: [40, 16]
    });
}

function applyHighlight(id) {
    exploreState.highlightedId = id;
    document.querySelectorAll('.explore-card').forEach(card => card.classList.remove('active-highlight'));
    const activeCard = document.getElementById(`card-${id}`);
    if (activeCard) {
        activeCard.classList.add('active-highlight');
        activeCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
    document.querySelectorAll('[id^="pin-"]').forEach(pin => {
        pin.classList.remove('bg-[#F57C28]', 'text-white', 'scale-110', 'z-50');
    });
    const activePin = document.getElementById(`pin-${id}`);
    if (activePin) activePin.classList.add('bg-[#F57C28]', 'text-white', 'scale-110', 'z-50');
}

function renderListingsGrid(results) {
    const grid = document.getElementById('listings-grid');
    if (!grid) return;

    if (!results || results.length === 0) {
        setEmptyState();
        return;
    }

    grid.innerHTML = results.map(property => {
        return `
            <article id="card-${property.id}" class="explore-card group cursor-pointer transition-all duration-300 rounded-[20px] bg-white border border-gray-100 p-2.5 shadow-sm hover:shadow-xl" data-property-id="${property.id}" onclick="window.location.href='/spaces/${property.id}' + window.location.search">
                <div class="aspect-[4/3] relative overflow-hidden rounded-[16px] mb-3">
                    <img src="${property.image}" alt="${property.title}" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700">
                    <button type="button" data-fav-id="${property.id}" data-fav-name="${property.title}" data-fav-location="${property.locality}, ${property.city}" data-fav-price="₹${Math.round(property.nightlyPrice).toLocaleString('en-IN')}/night" data-fav-rating="${property.rating}" data-fav-reviews="${property.reviewsCount}" data-fav-image="${property.image}" class="absolute top-3 right-3 w-8 h-8 rounded-full bg-white/90 backdrop-blur-sm flex items-center justify-center text-gray-800 hover:bg-white hover:scale-110 transition-all shadow-md z-10" onclick="handleHeartClick(event, this);">
                        <span class="material-symbols-outlined text-lg">favorite</span>
                    </button>
                    <div class="absolute bottom-3 left-0 right-0 flex justify-center items-center gap-1.5 z-10">
                        <span class="w-1.5 h-1.5 rounded-full bg-white shadow-sm"></span>
                        <span class="w-1.5 h-1.5 rounded-full bg-white/60"></span>
                        <span class="w-1.5 h-1.5 rounded-full bg-white/60"></span>
                        <span class="w-1.5 h-1.5 rounded-full bg-white/60"></span>
                        <span class="w-1.5 h-1.5 rounded-full bg-white/60"></span>
                    </div>
                </div>
                <div class="px-1.5 pb-2">
                    <div class="flex justify-between items-start mb-0.5">
                        <h3 class="font-bold text-sm text-gray-900 truncate pr-2">${property.locality}, ${property.city}</h3>
                        <div class="flex items-center gap-1 text-xs font-bold text-gray-900 shrink-0">
                            <span class="material-symbols-outlined text-amber-500 text-sm" style="font-variation-settings: 'FILL' 1;">star</span>
                            <span>${Number(property.rating).toFixed(2)}</span>
                            <span class="text-gray-500 font-normal">(${property.reviewsCount})</span>
                        </div>
                    </div>
                    <p class="text-xs text-gray-500 truncate mb-0.5">${property.title}</p>
                    <p class="text-xs text-gray-500 truncate mb-0.5">${property.details || ''}</p>
                    <p class="text-xs text-gray-500 mb-2">${property.dates || ''}</p>
                    <div class="flex items-baseline gap-1 mb-1.5">
                        <span class="font-bold text-sm text-gray-900 border-b border-gray-900">₹${Math.round(property.nightlyPrice).toLocaleString('en-IN')}</span>
                        <span class="text-xs text-gray-600 font-normal">night</span>
                        <span class="text-xs text-gray-400 font-normal ml-1">· ₹${Math.round(property.totalPrice).toLocaleString('en-IN')} total</span>
                    </div>
                    ${property.cancellation ? `<span class="inline-block bg-gray-100 text-gray-700 text-[11px] font-semibold px-2 py-0.5 rounded-md">${property.cancellation}</span>` : ''}
                </div>
            </article>
        `;
    }).join('');

    if (typeof initFavouriteButtons === 'function') {
        setTimeout(initFavouriteButtons, 50);
    }
}

function renderMarkers(results) {
    if (!map || !markerLayer) return;
    markerLayer.clearLayers();

    results.forEach(property => {
        const marker = L.marker([property.latitude, property.longitude], { icon: createMarkerIcon(property) }).addTo(markerLayer);
        marker.on('click', () => applyHighlight(property.id));
        marker.on('mouseover', () => applyHighlight(property.id));
        marker.on('mouseout', () => {
            const activeCard = document.getElementById(`card-${property.id}`);
            if (activeCard) activeCard.classList.remove('active-highlight');
        });
    });
}

function syncMapAndList(results, options = {}) {
    exploreState.results = results || [];
    renderListingsGrid(exploreState.results);
    renderMarkers(exploreState.results);
    if (options.highlightId) applyHighlight(options.highlightId);
}

async function fetchLocations(query) {
    const normalized = normalizeText(query);
    const cacheKey = normalized || '__default__';
    if (exploreState.locationCache.has(cacheKey)) return exploreState.locationCache.get(cacheKey);

    const response = await fetch(`/api/locations/search?q=${encodeURIComponent(query || '')}`, { headers: { Accept: 'application/json' } });
    if (!response.ok) throw new Error('Failed to load location suggestions');
    const payload = await response.json();
    exploreState.locationCache.set(cacheKey, payload.results || []);
    return payload.results || [];
}

async function fetchListingsForBounds(bounds, params = {}) {
    const query = new URLSearchParams();
    query.set('north', bounds.north);
    query.set('south', bounds.south);
    query.set('east', bounds.east);
    query.set('west', bounds.west);
    if (params.city) query.set('city', params.city);
    if (params.locality) query.set('locality', params.locality);
    if (params.q) query.set('q', params.q);
    if (params.minPrice) query.set('minPrice', params.minPrice);
    if (params.maxPrice) query.set('maxPrice', params.maxPrice);
    if (params.guests) query.set('guests', params.guests);

    const response = await fetch(`/api/listings/map-area?${query.toString()}`, { headers: { Accept: 'application/json' } });
    if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(error.error || 'Failed to load listings');
    }
    return response.json();
}

async function fetchAndRenderViewportResults({ force = false } = {}) {
    if (!map) return;
    const bounds = getCurrentBounds();
    if (!bounds) return;

    const params = {
        city: exploreState.selectedLocation?.city || exploreState.selectedLocation?.name,
        locality: exploreState.selectedLocation?.type === 'locality' ? exploreState.selectedLocation?.name : null,
        q: exploreState.query,
        minPrice: exploreState.filters.minPrice,
        maxPrice: exploreState.filters.maxPrice,
        guests: parseInt(document.getElementById('guest-count-label')?.textContent || '2', 10)
    };

    const cacheKey = makeCacheKey('viewport', { bounds, params });
    if (!force && exploreState.cache.has(cacheKey)) {
        const cached = exploreState.cache.get(cacheKey);
        syncMapAndList(cached.results || []);
        exploreState.lastViewport = bounds;
        return;
    }

    const requestId = ++exploreState.requestSeq;
    setLoadingState(true);

    try {
        const payload = await fetchListingsForBounds(bounds, params);
        if (requestId !== exploreState.requestSeq) return;
        exploreState.cache.set(cacheKey, payload);
        exploreState.lastViewport = bounds;
        exploreState.viewportDirty = false;
        hideMapSearchButton();
        syncMapAndList(payload.results || []);
    } catch (error) {
        if (requestId !== exploreState.requestSeq) return;
        console.error('Viewport search failed:', error);
        setErrorState(error.message, () => fetchAndRenderViewportResults({ force: true }));
    } finally {
        if (requestId === exploreState.requestSeq) setLoadingState(false);
    }
}

function scheduleViewportSearch() {
    if (exploreState.searchAsMapMoves) {
        if (viewportTimer) clearTimeout(viewportTimer);
        viewportTimer = setTimeout(() => fetchAndRenderViewportResults({ force: true }), 300);
        return;
    }

    exploreState.viewportDirty = true;
    showMapSearchButton();
}

function initMap() {
    const mapContainer = document.getElementById('map');
    if (!mapContainer || map) return;

    map = L.map('map', {
        zoomControl: false,
        attributionControl: false
    }).setView([defaultCenter.lat, defaultCenter.lng], defaultCenter.zoom);

    L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
        maxZoom: 19,
        subdomains: 'abcd'
    }).addTo(map);

    L.control.zoom({ position: 'topright' }).addTo(map);
    markerLayer = L.layerGroup().addTo(map);
    ensureMapControls();

    map.on('moveend', scheduleViewportSearch);
    map.on('zoomend', scheduleViewportSearch);
}

function applyLocationSelection(location) {
    exploreState.selectedLocation = location;
    exploreState.query = location.name;
    const { input } = getSearchControls();
    if (input) input.value = location.name;

    const preset = launchPresets[normalizeText(location.name)] || {
        lat: Number(location.latitude) || defaultCenter.lat,
        lng: Number(location.longitude) || defaultCenter.lng,
        zoom: Number(location.defaultZoom) || 13
    };

    if (map) {
        map.setView([preset.lat, preset.lng], preset.zoom, { animate: true });
        setTimeout(() => fetchAndRenderViewportResults({ force: true }), 150);
    }
}

function renderLocationFromQuery(query) {
    const normalized = normalizeText(query);
    if (!normalized) return;
    return fetchLocations(query).then(results => {
        const exact = results.find(item => normalizeText(item.name) === normalized) || results[0];
        if (exact) applyLocationSelection(exact);
    }).catch(error => {
        console.error('Location initialization failed:', error);
    });
}

function getSelectedPriceFilters() {
    return {
        minPrice: Number(document.getElementById('filter-price-min')?.value || exploreState.filters.minPrice),
        maxPrice: Number(document.getElementById('filter-price-max')?.value || exploreState.filters.maxPrice)
    };
}

function updateFiltersFromModal() {
    exploreState.filters = getSelectedPriceFilters();
}

function selectCity(cityName) {
    const lookup = normalizeText(cityName);
    if (lookup === 'kolkata') {
        applyLocationSelection({ name: 'Kolkata', city: 'Kolkata', type: 'city', latitude: 22.5726, longitude: 88.3639, defaultZoom: 12 });
        return;
    }
    if (lookup === 'hyderabad') {
        applyLocationSelection({ name: 'Hyderabad', city: 'Hyderabad', type: 'city', latitude: 17.385, longitude: 78.4867, defaultZoom: 12 });
        return;
    }
    renderLocationFromQuery(cityName);
}

function triggerSearch() {
    const { input } = getSearchControls();
    const query = input ? input.value.trim() : '';
    exploreState.query = query;
    renderLocationFromQuery(query).then(() => {
        if (!exploreState.selectedLocation && query) {
            fetchAndRenderViewportResults({ force: true });
        }
    });
}

function applySort(type) {
    const sorted = [...exploreState.results];
    if (type === 'price-asc') {
        sorted.sort((a, b) => a.nightlyPrice - b.nightlyPrice);
        document.getElementById('sort-price-asc-check')?.classList.remove('hidden');
        document.getElementById('sort-price-desc-check')?.classList.add('hidden');
        document.getElementById('sort-rating-check')?.classList.add('hidden');
    } else if (type === 'price-desc') {
        sorted.sort((a, b) => b.nightlyPrice - a.nightlyPrice);
        document.getElementById('sort-price-desc-check')?.classList.remove('hidden');
        document.getElementById('sort-price-asc-check')?.classList.add('hidden');
        document.getElementById('sort-rating-check')?.classList.add('hidden');
    } else {
        sorted.sort((a, b) => b.rating - a.rating);
        document.getElementById('sort-rating-check')?.classList.remove('hidden');
        document.getElementById('sort-price-asc-check')?.classList.add('hidden');
        document.getElementById('sort-price-desc-check')?.classList.add('hidden');
    }
    syncMapAndList(sorted);
    closeDropdowns();
}

function clearAllFilters() {
    document.querySelectorAll('#filter-modal .filter-chip').forEach(chip => chip.classList.remove('active'));
    const min = document.getElementById('filter-price-min');
    const max = document.getElementById('filter-price-max');
    if (min) min.value = '3000';
    if (max) max.value = '50000';
    exploreState.filters = { minPrice: 3000, maxPrice: 50000 };
    closeFilterModal();
    fetchAndRenderViewportResults({ force: true });
}

function applyFilters() {
    updateFiltersFromModal();
    closeFilterModal();
    fetchAndRenderViewportResults({ force: true });
}

function updatePriceLabel() {
    const min = document.getElementById('filter-price-min')?.value || 3000;
    const max = document.getElementById('filter-price-max')?.value || 50000;
    const label = document.getElementById('modal-price-label');
    if (label) label.textContent = `₹${parseInt(min, 10).toLocaleString('en-IN')} - ₹${parseInt(max, 10).toLocaleString('en-IN')}+`;
}

function toggleFilterTag(btn) {
    btn.classList.toggle('active');
}

function openFilterModal() {
    document.getElementById('filter-modal')?.classList.remove('hidden');
}

function closeFilterModal() {
    document.getElementById('filter-modal')?.classList.add('hidden');
}

function toggleSortDropdown() {
    document.getElementById('sort-dropdown')?.classList.toggle('hidden');
}

function closeDropdowns() {
    ['where-dropdown', 'when-dropdown', 'guests-dropdown', 'sort-dropdown'].forEach(id => document.getElementById(id)?.classList.add('hidden'));
}

function highlightPin(id) {
    const pin = document.getElementById(`pin-${id}`);
    if (pin) pin.classList.add('bg-[#F57C28]', 'text-white', 'scale-110', 'z-50');
    const card = document.getElementById(`card-${id}`);
    if (card) card.classList.add('active-highlight');
}

function unhighlightPin(id) {
    const pin = document.getElementById(`pin-${id}`);
    if (pin) pin.classList.remove('bg-[#F57C28]', 'text-white', 'scale-110', 'z-50');
    const card = document.getElementById(`card-${id}`);
    if (card) card.classList.remove('active-highlight');
}

function highlightCard(id) {
    applyHighlight(id);
}

function selectDestination(name, region, meta = {}) {
    const { input } = getSearchControls();
    if (input) input.value = name;
    exploreState.query = name;
    closeDropdowns();
    applyLocationSelection({
        name,
        city: region?.split(',')[0] || name,
        state: region?.split(',')[1] || '',
        latitude: meta.latitude,
        longitude: meta.longitude,
        defaultZoom: meta.zoom || 13
    });
}

function executeSearch() {
    triggerSearch();
}

window.executeSearch = executeSearch;
window.selectDestination = selectDestination;
window.selectCity = selectCity;
window.openFilterModal = openFilterModal;
window.closeFilterModal = closeFilterModal;
window.toggleFilterTag = toggleFilterTag;
window.updatePriceLabel = updatePriceLabel;
window.clearAllFilters = clearAllFilters;
window.applyFilters = applyFilters;
window.toggleSortDropdown = toggleSortDropdown;
window.applySort = applySort;
window.triggerSearch = triggerSearch;
window.highlightPin = highlightPin;
window.unhighlightPin = unhighlightPin;
window.highlightCard = highlightCard;
window.closeDropdowns = closeDropdowns;
window.updateGuestCount = window.updateGuestCount || function () {};

window.addEventListener('pausehour:location-selected', event => {
    const detail = event.detail || {};
    const location = {
        name: detail.name,
        city: detail.region?.split(',')[0] || detail.name,
        state: detail.region?.split(',')[1] || '',
        type: detail.type || 'city',
        latitude: detail.latitude,
        longitude: detail.longitude,
        defaultZoom: detail.zoom || 13
    };
    applyLocationSelection(location);
});

document.addEventListener('DOMContentLoaded', () => {
    const params = getQueryParams();
    const q = params.get('q') || 'Hyderabad';
    const input = document.getElementById('search-destination');
    if (input && q) input.value = q;

    initMap();

    renderLocationFromQuery(q).then(() => {
        if (!exploreState.selectedLocation) {
            applyLocationSelection({ name: 'Hyderabad', city: 'Hyderabad', type: 'city', latitude: 17.385, longitude: 78.4867, defaultZoom: 12 });
        }
    }).finally(() => {
        if (!exploreState.selectedLocation) {
            fetchAndRenderViewportResults({ force: true });
        }
    });

    document.addEventListener('click', event => {
        const isSortBtn = event.target.closest('[onclick="toggleSortDropdown()"]');
        const isSortDd = event.target.closest('#sort-dropdown');
        if (!isSortBtn && !isSortDd) document.getElementById('sort-dropdown')?.classList.add('hidden');
    });
});
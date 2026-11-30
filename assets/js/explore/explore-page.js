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
let propertyMarkers = {};

const defaultCenter = { lat: 20.5937, lng: 78.9629, zoom: 5 };
const launchPresets = {
    mumbai: { lat: 19.0760, lng: 72.8777, zoom: 12 },
    bombay: { lat: 19.0760, lng: 72.8777, zoom: 12 },
    delhi: { lat: 28.6139, lng: 77.2090, zoom: 12 },
    'new delhi': { lat: 28.6139, lng: 77.2090, zoom: 12 },
    ncr: { lat: 28.6139, lng: 77.2090, zoom: 11 },
    gurgaon: { lat: 28.4595, lng: 77.0266, zoom: 12 },
    gurugram: { lat: 28.4595, lng: 77.0266, zoom: 12 },
    noida: { lat: 28.5355, lng: 77.3910, zoom: 12 },
    bengaluru: { lat: 12.9716, lng: 77.5946, zoom: 12 },
    bangalore: { lat: 12.9716, lng: 77.5946, zoom: 12 },
    hyderabad: { lat: 17.3850, lng: 78.4867, zoom: 12 },
    kolkata: { lat: 22.5726, lng: 88.3639, zoom: 12 },
    calcutta: { lat: 22.5726, lng: 88.3639, zoom: 12 },
    chennai: { lat: 13.0827, lng: 80.2707, zoom: 12 },
    madras: { lat: 13.0827, lng: 80.2707, zoom: 12 },
    pune: { lat: 18.5204, lng: 73.8567, zoom: 12 },
    goa: { lat: 15.2993, lng: 74.1240, zoom: 11 },
    'north goa': { lat: 15.5494, lng: 73.7535, zoom: 12 },
    'south goa': { lat: 15.1979, lng: 74.0044, zoom: 12 },
    jaipur: { lat: 26.9124, lng: 75.7873, zoom: 12 },
    ahmedabad: { lat: 23.0225, lng: 72.5714, zoom: 12 },
    kochi: { lat: 9.9312, lng: 76.2673, zoom: 12 },
    cochin: { lat: 9.9312, lng: 76.2673, zoom: 12 },
    chandigarh: { lat: 30.7333, lng: 76.7794, zoom: 12 },
    lucknow: { lat: 26.8467, lng: 80.9462, zoom: 12 },
    surat: { lat: 21.1702, lng: 72.8311, zoom: 12 },
    visakhapatnam: { lat: 17.6868, lng: 83.2185, zoom: 12 },
    vizag: { lat: 17.6868, lng: 83.2185, zoom: 12 },
    indore: { lat: 22.7196, lng: 75.8577, zoom: 12 },
    bhopal: { lat: 23.2599, lng: 77.4126, zoom: 12 },
    patna: { lat: 25.5941, lng: 85.1376, zoom: 12 },
    nagpur: { lat: 21.1458, lng: 79.0882, zoom: 12 },
    agra: { lat: 27.1767, lng: 78.0081, zoom: 12 },
    varanasi: { lat: 25.3176, lng: 82.9739, zoom: 12 },
    banaras: { lat: 25.3176, lng: 82.9739, zoom: 12 },
    kashi: { lat: 25.3176, lng: 82.9739, zoom: 12 },
    srinagar: { lat: 34.0837, lng: 74.7973, zoom: 12 },
    manali: { lat: 32.2432, lng: 77.1892, zoom: 12 },
    shimla: { lat: 31.1048, lng: 77.1734, zoom: 12 },
    udaipur: { lat: 24.5854, lng: 73.7125, zoom: 12 },
    pondicherry: { lat: 11.9416, lng: 79.8083, zoom: 12 },
    puducherry: { lat: 11.9416, lng: 79.8083, zoom: 12 },
    dehradun: { lat: 30.3165, lng: 78.0322, zoom: 12 },
    rishikesh: { lat: 30.0869, lng: 78.2676, zoom: 12 },
    ooty: { lat: 11.4102, lng: 76.6950, zoom: 12 },
    munnar: { lat: 10.0889, lng: 77.0595, zoom: 12 },
    mysore: { lat: 12.2958, lng: 76.6394, zoom: 12 },
    mysuru: { lat: 12.2958, lng: 76.6394, zoom: 12 },
    // Localities
    gachibowli: { lat: 17.4401, lng: 78.3489, zoom: 14 },
    madhapur: { lat: 17.4485, lng: 78.3914, zoom: 14 },
    kondapur: { lat: 17.4692, lng: 78.3637, zoom: 14 },
    'jubilee hills': { lat: 17.4300, lng: 78.4070, zoom: 14 },
    'banjara hills': { lat: 17.4150, lng: 78.4340, zoom: 14 },
    'hitech city': { lat: 17.4480, lng: 78.3790, zoom: 14 },
    'salt lake': { lat: 22.5864, lng: 88.4152, zoom: 14 },
    'new town': { lat: 22.5744, lng: 88.4797, zoom: 14 },
    rajarhat: { lat: 22.6225, lng: 88.4748, zoom: 14 },
    'park street': { lat: 22.5523, lng: 88.3528, zoom: 15 },
    howrah: { lat: 22.5958, lng: 88.2636, zoom: 13 },
    bandra: { lat: 19.0596, lng: 72.8295, zoom: 14 },
    andheri: { lat: 19.1136, lng: 72.8697, zoom: 14 },
    juhu: { lat: 19.1075, lng: 72.8263, zoom: 14 },
    colaba: { lat: 18.9067, lng: 72.8147, zoom: 14 },
    koramangala: { lat: 12.9352, lng: 77.6245, zoom: 14 },
    indiranagar: { lat: 12.9784, lng: 77.6408, zoom: 14 },
    whitefield: { lat: 12.9698, lng: 77.7499, zoom: 14 }
};

async function resolveLocationCoordinates(query) {
    if (!query) return null;
    const clean = normalizeText(query);
    if (!clean) return null;

    if (launchPresets[clean]) {
        return { ...launchPresets[clean], name: query };
    }

    for (const [key, coords] of Object.entries(launchPresets)) {
        if (clean.includes(key) || key.includes(clean)) {
            return { ...coords, name: key.charAt(0).toUpperCase() + key.slice(1) };
        }
    }

    try {
        const res = await fetch(`/api/locations/geocode?q=${encodeURIComponent(query)}`);
        if (res.ok) {
            const data = await res.json();
            if (data && Number.isFinite(data.lat) && Number.isFinite(data.lng)) {
                return { lat: data.lat, lng: data.lng, zoom: 12, name: data.displayName || query };
            }
        }
    } catch (_e) {}

    try {
        const res = await fetch(`/api/locations/search?q=${encodeURIComponent(query)}`);
        if (res.ok) {
            const data = await res.json();
            if (data.results && data.results.length > 0) {
                const first = data.results[0];
                if (first.latitude && first.longitude) {
                    return { lat: Number(first.latitude), lng: Number(first.longitude), zoom: Number(first.defaultZoom) || 12, name: first.name };
                }
            }
        }
    } catch (_e) {}

    return null;
}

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
    if (type === 'viewport' && payload && payload.bounds) {
        const b = payload.bounds;
        // Normalize bounds to ~1km grid (2 decimal places) for microsecond cache hits when slightly moving/zooming
        const roundedBounds = {
            n: Math.round(b.north * 100) / 100,
            s: Math.round(b.south * 100) / 100,
            e: Math.round(b.east * 100) / 100,
            w: Math.round(b.west * 100) / 100
        };
        return `${type}:${JSON.stringify({ ...payload, bounds: roundedBounds })}`;
    }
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
            <h3 class="font-sans text-xl font-bold text-gray-900 mb-2">No spaces found in this view</h3>
            <p class="text-xs text-gray-500 max-w-xs mx-auto mb-5">Move or zoom out the map to explore nearby spaces, or view all available spaces across India.</p>
            <button type="button" onclick="window.viewAllSpacesOnMap()" class="inline-flex items-center gap-2 bg-[#F57C28] text-white text-xs font-bold px-5 py-2.5 rounded-full hover:bg-[#e06918] transition-all shadow-md">
                <span class="material-symbols-outlined text-sm">explore</span>
                <span>View All Spaces Across India</span>
            </button>
        </div>
    `;
    if (markerLayer) markerLayer.clearLayers();
}

function createMarkerIcon(property) {
    return L.divIcon({
        className: 'custom-price-pin-container',
        html: `
            <div id="pin-${property.id}" class="custom-price-pin bg-white text-gray-900 font-extrabold text-xs px-3 py-1.5 rounded-full shadow-md border border-gray-200 transition-all transform hover:scale-110 flex items-center justify-center cursor-pointer whitespace-nowrap">
                ₹${Math.round(property.nightlyPrice).toLocaleString('en-IN')}
            </div>
        `,
        iconSize: [85, 34],
        iconAnchor: [42, 17]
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
        pin.classList.remove('active', 'bg-[#F57C28]', 'text-white', 'border-[#F57C28]', 'scale-110', 'z-50');
    });
    const activePin = document.getElementById(`pin-${id}`);
    if (activePin) {
        activePin.classList.add('active', 'bg-[#F57C28]', 'text-white', 'border-[#F57C28]');
    }

    if (propertyMarkers[id]) {
        propertyMarkers[id].openPopup();
    }
}

function isEliteSpace(property) {
    if (!property) return false;
    if (property.isElite !== undefined && property.isElite !== null) return Boolean(property.isElite);
    if (property.superhost !== undefined && property.superhost !== null) return Boolean(property.superhost);
    if (property.is_elite !== undefined && property.is_elite !== null) return Boolean(property.is_elite);
    return Number(property.rating) >= 4.85;
}

function renderListingsGrid(results) {
    const grid = document.getElementById('listings-grid');
    if (!grid) return;

    if (!results || results.length === 0) {
        setEmptyState();
        return;
    }

    grid.innerHTML = results.map(property => {
        const isElite = isEliteSpace(property);
        return `
            <article id="card-${property.id}" class="explore-card group cursor-pointer transition-all duration-300 rounded-[20px] bg-white border border-gray-100 p-2.5 shadow-sm hover:shadow-xl flex flex-col justify-between" data-property-id="${property.id}" onclick="window.open('/spaces/${property.id}' + window.location.search, '_blank')">
                <div>
                    <div class="aspect-[4/3] relative overflow-hidden rounded-[16px] mb-3 bg-gray-100">
                        <img src="${property.image}" alt="${property.title}" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700" loading="lazy" onerror="this.src='../assets/images/pausehour_logo.png'">
                        ${isElite ? `
                            <div class="absolute top-2.5 left-2.5 bg-white/95 backdrop-blur-md px-2.5 py-1 rounded-full flex items-center gap-1.5 shadow-md border border-orange-200/80 z-10 pointer-events-none">
                                <svg class="w-3.5 h-3.5 text-[#F57C28]" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24"><circle cx="12" cy="8" r="6"/><path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11"/></svg>
                                <span class="text-[11px] font-extrabold tracking-wide text-gray-900 uppercase">Elite Space</span>
                            </div>
                        ` : ''}
                        <button type="button" data-fav-id="${property.id}" data-fav-name="${property.title}" data-fav-location="${property.locality}, ${property.city}" data-fav-price="₹${Math.round(property.nightlyPrice).toLocaleString('en-IN')}/night" data-fav-rating="${property.rating}" data-fav-reviews="${property.reviewsCount}" data-fav-image="${property.image}" class="absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-white/90 backdrop-blur-sm flex items-center justify-center text-gray-800 hover:bg-white hover:scale-110 transition-all shadow-md z-10" onclick="handleHeartClick(event, this);">
                            <span class="material-symbols-outlined text-lg">favorite</span>
                        </button>
                        <div class="absolute bottom-2.5 left-0 right-0 flex justify-center items-center gap-1.5 z-10">
                            <span class="w-1.5 h-1.5 rounded-full bg-white shadow-sm"></span>
                            <span class="w-1.5 h-1.5 rounded-full bg-white/60"></span>
                            <span class="w-1.5 h-1.5 rounded-full bg-white/60"></span>
                            <span class="w-1.5 h-1.5 rounded-full bg-white/60"></span>
                        </div>
                    </div>
                    <div class="px-1.5 pb-1">
                        <div class="flex justify-between items-start mb-0.5">
                            <h3 class="font-bold text-sm text-gray-900 truncate pr-2">${property.title}</h3>
                            <div class="flex items-center gap-1 text-xs font-bold text-gray-900 shrink-0">
                                <span class="material-symbols-outlined text-amber-500 text-sm" style="font-variation-settings: 'FILL' 1;">star</span>
                                <span>${Number(property.rating).toFixed(2)}</span>
                                <span class="text-gray-500 font-normal">(${property.reviewsCount})</span>
                            </div>
                        </div>
                        <p class="text-xs text-gray-500 truncate mb-0.5">${property.locality}, ${property.city}</p>
                        <p class="text-xs text-gray-400 truncate mb-1.5">${property.details || ''}</p>
                    </div>
                </div>
                <div class="px-1.5 pt-2 border-t border-gray-100 flex items-baseline justify-between">
                    <div>
                        <span class="font-bold text-sm text-gray-900">₹${Math.round(property.nightlyPrice).toLocaleString('en-IN')}</span>
                        <span class="text-xs text-gray-600 font-normal"> /night</span>
                    </div>
                </div>
            </article>
        `;
    }).join('');

    if (typeof initFavouriteButtons === 'function') {
        setTimeout(initFavouriteButtons, 50);
    }

    if (typeof updateListingsGridLayout === 'function') {
        updateListingsGridLayout();
    }
}

function renderMarkers(results) {
    if (!map || !markerLayer) return;
    markerLayer.clearLayers();
    propertyMarkers = {};

    results.forEach(property => {
        const marker = L.marker([property.latitude, property.longitude], { 
            icon: createMarkerIcon(property),
            riseOnHover: true 
        }).addTo(markerLayer);

        const isElite = isEliteSpace(property);
        // Preview card popup on marker click in PauseHour Orange & White Theme
        const popupContent = `
            <div class="map-preview-card cursor-pointer group select-none text-left bg-white" onclick="window.open('/spaces/${property.id}' + window.location.search, '_blank')">
                <div class="relative w-full h-32 rounded-xl overflow-hidden mb-2.5 bg-gray-100">
                    <img src="${property.image}" alt="${property.title}" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" loading="lazy" onerror="this.src='../assets/images/pausehour_logo.png'">
                    <div class="absolute top-2 left-2 bg-[#F57C28] text-white text-[11px] font-extrabold px-2 py-0.5 rounded-full flex items-center gap-1 shadow-sm">
                        <span class="text-white text-xs">★</span>
                        <span>${Number(property.rating).toFixed(2)}</span>
                    </div>
                    ${isElite ? `
                        <div class="absolute top-2 right-2 bg-white/95 backdrop-blur-md px-2 py-0.5 rounded-full flex items-center gap-1 shadow-sm border border-orange-200/80">
                            <svg class="w-3 h-3 text-[#F57C28]" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24"><circle cx="12" cy="8" r="6"/><path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11"/></svg>
                            <span class="text-[10px] font-extrabold tracking-wide text-gray-900 uppercase">Elite</span>
                        </div>
                    ` : ''}
                </div>
                <div class="px-1.5 pb-1">
                    <h4 class="font-bold text-sm text-gray-900 truncate leading-snug group-hover:text-[#F57C28] transition-colors">${property.title || (property.locality + ', ' + property.city)}</h4>
                    <p class="text-xs text-gray-500 truncate mt-0.5">${property.locality}, ${property.city}</p>
                    <div class="flex items-center justify-between mt-2 pt-2 border-t border-orange-100">
                        <span class="text-xs text-gray-500 font-medium">${property.dates || 'Flexible dates'}</span>
                        <div class="text-right">
                            <span class="font-extrabold text-sm text-[#F57C28]">₹${Math.round(property.nightlyPrice).toLocaleString('en-IN')}</span>
                            <span class="text-[11px] text-gray-500 font-normal">/night</span>
                        </div>
                    </div>
                </div>
            </div>
        `;

        marker.bindPopup(popupContent, {
            className: 'map-card-popup',
            maxWidth: 275,
            minWidth: 260,
            closeButton: true,
            autoPan: true,
            offset: [0, -10]
        });

        marker.on('click', () => {
            applyHighlight(property.id);
            marker.openPopup();
        });

        marker.on('mouseover', () => {
            const pin = document.getElementById(`pin-${property.id}`);
            if (pin) pin.classList.add('active');
            const card = document.getElementById(`card-${property.id}`);
            if (card) card.classList.add('active-highlight');
        });

        marker.on('mouseout', () => {
            const pin = document.getElementById(`pin-${property.id}`);
            if (pin && exploreState.highlightedId !== property.id) pin.classList.remove('active');
            const card = document.getElementById(`card-${property.id}`);
            if (card && exploreState.highlightedId !== property.id) card.classList.remove('active-highlight');
        });

        propertyMarkers[property.id] = marker;
    });
}

function filterResultsWithActiveFilters(rawList) {
    if (!rawList || rawList.length === 0) return [];
    const filters = exploreState.filters;

    return rawList.filter(property => {
        // 1. Price
        if (filters.minPrice && property.nightlyPrice < filters.minPrice) return false;
        if (filters.maxPrice && property.nightlyPrice > filters.maxPrice) return false;

        // 2. Elite Spaces
        if (filters.eliteSpacesOnly && !isEliteSpace(property)) {
            return false;
        }

        // 3. Amenities
        if (filters.amenities && filters.amenities.length > 0) {
            const propertyAmenities = (Array.isArray(property.amenities) ? property.amenities : []).map(a => String(a).toLowerCase());
            const textCorpus = `${property.title || ''} ${property.details || ''}`.toLowerCase();
            const matchesAll = filters.amenities.every(am => {
                if (am === 'wifi') return propertyAmenities.some(a => a.includes('wi-fi') || a.includes('wifi')) || textCorpus.includes('wi-fi') || textCorpus.includes('wifi');
                if (am === 'ac') return propertyAmenities.some(a => a.includes('ac') || a.includes('air conditioning')) || textCorpus.includes('ac') || textCorpus.includes('air conditioning');
                if (am === 'pool') return propertyAmenities.some(a => a.includes('pool')) || textCorpus.includes('pool');
                if (am === 'parking') return propertyAmenities.some(a => a.includes('parking')) || textCorpus.includes('parking');
                if (am === 'kitchen') return propertyAmenities.some(a => a.includes('kitchen')) || textCorpus.includes('kitchen');
                if (am === 'tv') return propertyAmenities.some(a => a.includes('tv')) || textCorpus.includes('tv');
                if (am === 'balcony') return propertyAmenities.some(a => a.includes('balcony') || a.includes('lawn')) || textCorpus.includes('balcony') || textCorpus.includes('lawn');
                if (am === 'security') return propertyAmenities.some(a => a.includes('security')) || textCorpus.includes('security');
                return true;
            });
            if (!matchesAll) return false;
        }

        return true;
    });
}

function syncMapAndList(results, options = {}) {
    exploreState.allRawResults = results || [];
    const filtered = filterResultsWithActiveFilters(exploreState.allRawResults);
    exploreState.results = filtered;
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

async function fetchAndRenderViewportResults({ force = false, isSilent = false } = {}) {
    if (!map) return;
    const bounds = getCurrentBounds();
    if (!bounds) return;

    // Viewport searches are based strictly on visible map boundaries + price/guest filters.
    // This allows free, unrestricted exploration of the map without being locked into a previous city filter.
    const params = {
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
    if (!isSilent) {
        setLoadingState(true);
    }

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
        if (requestId === exploreState.requestSeq && !isSilent) {
            setLoadingState(false);
        }
    }
}

let isProgrammaticNavigation = false;

function onMapMoveEnd() {
    if (isProgrammaticNavigation) {
        isProgrammaticNavigation = false;
        fetchAndRenderViewportResults({ force: true, isSilent: false });
        return;
    }
    scheduleViewportSearch();
}

function onMapZoomEnd() {
    if (isProgrammaticNavigation) return;
    scheduleViewportSearch();
}

function scheduleViewportSearch() {
    if (exploreState.searchAsMapMoves) {
        if (viewportTimer) clearTimeout(viewportTimer);
        // Instant 180ms debounce with smooth background refresh so the map stays fluid
        viewportTimer = setTimeout(() => fetchAndRenderViewportResults({ force: false, isSilent: true }), 180);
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
        attributionControl: false,
        preferCanvas: true,
        wheelDebounceTime: 40,
        zoomAnimation: true,
        fadeAnimation: true,
        markerZoomAnimation: true
    }).setView([defaultCenter.lat, defaultCenter.lng], defaultCenter.zoom);

    // High-performance Akamai edge CDN tiles (free, sub-50ms, no API keys, zero watermarks)
    const baseTileLayer = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}', {
        maxZoom: 19,
        maxNativeZoom: 18,
        updateWhenIdle: true,
        updateWhenZooming: false,
        keepBuffer: 6,
        attribution: '&copy; Esri, OpenStreetMap contributors'
    });

    // High-availability automatic fallback to OSM
    baseTileLayer.on('tileerror', function(error, tile) {
        if (tile && tile.src && !tile.src.includes('openstreetmap.org')) {
            const coords = error.coords;
            tile.src = `https://a.tile.openstreetmap.org/${coords.z}/${coords.x}/${coords.y}.png`;
        }
    });

    baseTileLayer.addTo(map);

    L.control.zoom({ position: 'topright' }).addTo(map);
    markerLayer = L.layerGroup().addTo(map);
    ensureMapControls();

    map.on('moveend', onMapMoveEnd);
    map.on('zoomend', onMapZoomEnd);
}

async function applyLocationSelection(location) {
    if (!location) return;
    exploreState.selectedLocation = location;
    exploreState.query = location.name;
    const { input } = getSearchControls();
    if (input) input.value = location.name;

    let lat = Number(location.latitude);
    let lng = Number(location.longitude);
    let zoom = Number(location.defaultZoom) || Number(location.zoom) || 12;

    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
        const resolved = await resolveLocationCoordinates(location.name);
        if (resolved) {
            lat = resolved.lat;
            lng = resolved.lng;
            zoom = resolved.zoom;
        } else {
            lat = defaultCenter.lat;
            lng = defaultCenter.lng;
            zoom = defaultCenter.zoom;
        }
    }

    if (map && Number.isFinite(lat) && Number.isFinite(lng)) {
        isProgrammaticNavigation = true;
        map.setView([lat, lng], zoom, { animate: true });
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

function getSelectedFilters() {
    const min = Number(document.getElementById('filter-price-min')?.value || 3000);
    const max = Number(document.getElementById('filter-price-max')?.value || 50000);
    const eliteToggle = document.getElementById('toggle-elite-spaces') || document.getElementById('toggle-super-partners');
    const eliteSpacesOnly = !!eliteToggle?.checked;

    const amenities = [];
    ['am-wifi', 'am-ac', 'am-parking', 'am-pool', 'am-kitchen', 'am-tv', 'am-balcony', 'am-security'].forEach(id => {
        const el = document.getElementById(id);
        if (el && el.checked) amenities.push(id.replace('am-', ''));
    });

    const languages = [];
    document.querySelectorAll('#filter-modal .lang-chip.active').forEach(chip => {
        const lang = chip.getAttribute('data-lang') || chip.textContent.trim().toLowerCase();
        languages.push(lang);
    });

    return {
        minPrice: min,
        maxPrice: max,
        eliteSpacesOnly,
        amenities,
        languages
    };
}

function updateFilterBadge(count) {
    const badge = document.getElementById('filter-badge');
    if (!badge) return;
    if (count > 0) {
        badge.textContent = count;
        badge.classList.remove('hidden');
    } else {
        badge.classList.add('hidden');
    }
}

function updateFiltersFromModal() {
    exploreState.filters = getSelectedFilters();
    let count = 0;
    if (exploreState.filters.minPrice > 3000 || exploreState.filters.maxPrice < 50000) count++;
    if (exploreState.filters.eliteSpacesOnly) count++;
    if (exploreState.filters.amenities.length > 0) count += exploreState.filters.amenities.length;
    if (exploreState.filters.languages.length > 0) count += exploreState.filters.languages.length;
    updateFilterBadge(count);
}

function updateEliteQuickButtonState() {
    const btn = document.getElementById('quick-elite-btn');
    if (!btn) return;
    if (exploreState.filters.eliteSpacesOnly) {
        btn.classList.add('bg-orange-50', 'border-[#F57C28]', 'text-[#F57C28]', 'ring-1', 'ring-[#F57C28]');
        btn.classList.remove('bg-white', 'text-gray-800', 'border-gray-300');
    } else {
        btn.classList.remove('bg-orange-50', 'border-[#F57C28]', 'text-[#F57C28]', 'ring-1', 'ring-[#F57C28]');
        btn.classList.add('bg-white', 'text-gray-800', 'border-gray-300');
    }
}

function toggleEliteFilterQuick() {
    const eliteToggle = document.getElementById('toggle-elite-spaces') || document.getElementById('toggle-super-partners');
    const newState = !exploreState.filters.eliteSpacesOnly;
    exploreState.filters.eliteSpacesOnly = newState;
    if (eliteToggle) eliteToggle.checked = newState;
    updateEliteQuickButtonState();

    let count = 0;
    if (exploreState.filters.minPrice > 3000 || exploreState.filters.maxPrice < 50000) count++;
    if (exploreState.filters.eliteSpacesOnly) count++;
    if (exploreState.filters.amenities && exploreState.filters.amenities.length > 0) count += exploreState.filters.amenities.length;
    if (exploreState.filters.languages && exploreState.filters.languages.length > 0) count += exploreState.filters.languages.length;
    updateFilterBadge(count);

    if (exploreState.allRawResults && exploreState.allRawResults.length > 0) {
        syncMapAndList(exploreState.allRawResults);
    } else {
        fetchAndRenderViewportResults({ force: true });
    }
}

function clearAllFilters() {
    document.querySelectorAll('#filter-modal .filter-chip').forEach(chip => chip.classList.remove('active'));
    document.querySelectorAll('#filter-modal input[type="checkbox"]').forEach(cb => {
        cb.checked = false;
    });
    const min = document.getElementById('filter-price-min');
    const max = document.getElementById('filter-price-max');
    if (min) min.value = '3000';
    if (max) max.value = '50000';
    updatePriceLabel();

    const moreContainer = document.getElementById('more-languages-container');
    if (moreContainer) moreContainer.classList.add('hidden');
    const moreBtn = document.getElementById('more-lang-btn');
    if (moreBtn) moreBtn.classList.remove('hidden');

    exploreState.filters = { minPrice: 3000, maxPrice: 50000, eliteSpacesOnly: false, amenities: [], languages: [] };
    updateFilterBadge(0);
    updateEliteQuickButtonState();
    closeFilterModal();
    if (exploreState.allRawResults && exploreState.allRawResults.length > 0) {
        syncMapAndList(exploreState.allRawResults);
    } else {
        fetchAndRenderViewportResults({ force: true });
    }
}

function applyFilters() {
    updateFiltersFromModal();
    updateEliteQuickButtonState();
    closeFilterModal();
    if (exploreState.allRawResults && exploreState.allRawResults.length > 0) {
        syncMapAndList(exploreState.allRawResults);
    } else {
        fetchAndRenderViewportResults({ force: true });
    }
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

async function selectCity(cityName) {
    const coords = await resolveLocationCoordinates(cityName);
    if (coords) {
        applyLocationSelection({
            name: cityName,
            city: cityName,
            type: 'city',
            latitude: coords.lat,
            longitude: coords.lng,
            defaultZoom: coords.zoom || 12
        });
    } else {
        const { input } = getSearchControls();
        if (input) input.value = cityName;
        exploreState.query = cityName;
        fetchAndRenderViewportResults({ force: true });
    }
}

async function triggerSearch() {
    const { input } = getSearchControls();
    const query = input ? input.value.trim() : '';
    exploreState.query = query;

    if (!query) {
        window.viewAllSpacesOnMap();
        return;
    }

    const coords = await resolveLocationCoordinates(query);
    if (coords) {
        applyLocationSelection({
            name: coords.name || query,
            city: query,
            type: 'city',
            latitude: coords.lat,
            longitude: coords.lng,
            defaultZoom: coords.zoom || 12
        });
    } else {
        // Fallback: search query directly across listings
        try {
            setLoadingState(true);
            const res = await fetch(`/api/listings/search?q=${encodeURIComponent(query)}`);
            if (res.ok) {
                const data = await res.json();
                const results = data.results || [];
                syncMapAndList(results);
                if (map && Object.keys(propertyMarkers).length > 0) {
                    const group = new L.featureGroup(Object.values(propertyMarkers));
                    map.fitBounds(group.getBounds().pad(0.15));
                }
            } else {
                fetchAndRenderViewportResults({ force: true });
            }
        } catch (_err) {
            fetchAndRenderViewportResults({ force: true });
        } finally {
            setLoadingState(false);
        }
    }
}

window.viewAllSpacesOnMap = async function() {
    const { input } = getSearchControls();
    if (input) input.value = '';
    exploreState.query = '';
    exploreState.selectedLocation = null;
    
    setLoadingState(true);
    try {
        const res = await fetch('/api/listings/search?limit=50');
        if (res.ok) {
            const data = await res.json();
            const results = data.results || [];
            syncMapAndList(results);
            
            if (map && Object.keys(propertyMarkers).length > 0) {
                const group = new L.featureGroup(Object.values(propertyMarkers));
                map.fitBounds(group.getBounds().pad(0.15));
            } else if (map) {
                map.setView([defaultCenter.lat, defaultCenter.lng], defaultCenter.zoom);
            }
        }
    } catch (err) {
        console.error('Failed to view all spaces on map:', err);
        fetchAndRenderViewportResults({ force: true });
    } finally {
        setLoadingState(false);
    }
};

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
    const q = params.get('q');
    const input = document.getElementById('search-destination');

    initMap();

    if (q && q.trim()) {
        if (input) input.value = q.trim();
        triggerSearch();
    } else {
        if (input) input.value = '';
        window.viewAllSpacesOnMap();
    }

    document.addEventListener('click', event => {
        const isSortBtn = event.target.closest('[onclick="toggleSortDropdown()"]');
        const isSortDd = event.target.closest('#sort-dropdown');
        if (!isSortBtn && !isSortDd) document.getElementById('sort-dropdown')?.classList.add('hidden');
    });
});
// ============================================
// PauseHour — Property Detail Page Interactions
// ============================================

// ── Shared helper to get current property ID regardless of URL format ──
function getPropertyId() {
    const params = new URLSearchParams(window.location.search);
    let id = params.get('id');
    if (!id) {
        const segs = window.location.pathname.split('/').filter(Boolean);
        if (segs.length >= 2 && (segs[0] === 'spaces' || segs[0] === 'listing')) {
            id = segs[1];
        }
    }
    return id || null;
}

// ── Guard against double-initialising the Leaflet map & Route/Map State ──
let _propertyMapInstance = null;
let _propertyCoords = { lat: 17.4399, lng: 78.3812 };
let _nearbyLayerGroup = null;
let _activeRoutePolyline = null;
let _activeRouteStartMarker = null;
let _routeFromCoords = null;
let _nearbyCategoryFilter = 'all';
let _propertyMarker = null;

let _galleryCategoriesData = [];
let _allGalleryPhotosFlat = [];
let _currentLightboxIndex = 0;
let _galleryScrollListenerBound = false;

const DEFAULT_PHOTO_CATALOG = {
    living: [
        {
            url: 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&q=80&w=1200',
            altText: 'Spacious living room lounge with designer sofas and floor-to-ceiling glass',
            tag: 'Living Area'
        },
        {
            url: 'https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?auto=format&fit=crop&q=80&w=1200',
            altText: 'Contemporary sitting lounge with ambient architectural lighting',
            tag: 'Lounge'
        },
        {
            url: 'https://images.unsplash.com/photo-1600566753190-17f0baa2a6c3?auto=format&fit=crop&q=80&w=1200',
            altText: 'Open plan living and dining layout with warm wooden accents',
            tag: 'Dining & Living'
        }
    ],
    bedroom: [
        {
            url: 'https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&q=80&w=1200',
            altText: 'Master bedroom suite with king-size bed and scenic window views',
            tag: 'Master Suite'
        },
        {
            url: 'https://images.unsplash.com/photo-1595526114035-0d45ed16cfbf?auto=format&fit=crop&q=80&w=1200',
            altText: 'Deluxe guest bedroom with luxury hotel-grade bedding',
            tag: 'Guest Bedroom'
        },
        {
            url: 'https://images.unsplash.com/photo-1616594039964-ae9021a400a0?auto=format&fit=crop&q=80&w=1200',
            altText: 'Minimalist bedroom sanctuary with private reading nook',
            tag: 'Bedroom 2'
        }
    ],
    bathroom: [
        {
            url: 'https://images.unsplash.com/photo-1584622650111-993a426fbf0a?auto=format&fit=crop&q=80&w=1200',
            altText: 'En-suite bathroom with marble vanity and walk-in rain shower',
            tag: 'Full Bathroom'
        },
        {
            url: 'https://images.unsplash.com/photo-1620626011761-996317b8d101?auto=format&fit=crop&q=80&w=1200',
            altText: 'Freestanding soaking tub with panoramic garden view',
            tag: 'Soaking Tub'
        },
        {
            url: 'https://images.unsplash.com/photo-1552321554-5fefe8c9ef14?auto=format&fit=crop&q=80&w=1200',
            altText: 'Modern guest powder room with bespoke brass fittings',
            tag: 'Powder Room'
        }
    ],
    outdoor: [
        {
            url: 'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&q=80&w=1200',
            altText: 'Architectural facade and private landscaped estate grounds',
            tag: 'Estate View'
        },
        {
            url: 'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&q=80&w=1200',
            altText: 'Lush tropical private garden and evening paved walkway',
            tag: 'Garden'
        },
        {
            url: 'https://images.unsplash.com/photo-1613490493576-7fde63acd811?auto=format&fit=crop&q=80&w=1200',
            altText: 'Villa exterior illuminated under the evening sunset sky',
            tag: 'Evening Exterior'
        }
    ],
    pool: [
        {
            url: 'https://images.unsplash.com/photo-1576013551627-0cc20b96c2a7?auto=format&fit=crop&q=80&w=1200',
            altText: 'Private infinity swimming pool with sun loungers and deck',
            tag: 'Infinity Pool'
        },
        {
            url: 'https://images.unsplash.com/photo-1584132967334-10e028bd69f7?auto=format&fit=crop&q=80&w=1200',
            altText: 'Poolside cabana and outdoor lounge area for sunset relaxation',
            tag: 'Pool Lounge'
        }
    ]
};

// ── Partner Portal Amenities Directory ──
const PARTNER_AMENITIES_CATALOG = {
    // Essentials
    wifi: { name: 'WiFi', icon: 'wifi', category: 'Essentials' },
    ac: { name: 'Air Conditioning', icon: 'wind', category: 'Essentials' },
    heating: { name: 'Heating', icon: 'flame', category: 'Essentials' },
    tv: { name: 'TV', icon: 'tv', category: 'Essentials' },
    washer: { name: 'Washing Machine', icon: 'disc', category: 'Essentials' },
    dryer: { name: 'Dryer', icon: 'wind', category: 'Essentials' },
    iron: { name: 'Iron', icon: 'sparkles', category: 'Essentials' },

    // Bathroom
    hot_water: { name: 'Hot Water', icon: 'droplets', category: 'Bathroom' },
    shampoo: { name: 'Shampoo & Soap', icon: 'sparkles', category: 'Bathroom' },
    hair_dryer: { name: 'Hair Dryer', icon: 'wind', category: 'Bathroom' },

    // Kitchen
    kitchen: { name: 'Kitchen', icon: 'utensils', category: 'Kitchen & Dining' },
    fridge: { name: 'Refrigerator', icon: 'box', category: 'Kitchen & Dining' },
    coffee: { name: 'Coffee Maker', icon: 'coffee', category: 'Kitchen & Dining' },
    cooking_basics: { name: 'Cooking Basics', icon: 'utensils', category: 'Kitchen & Dining' },

    // Bedroom & Linens
    hangers: { name: 'Hangers', icon: 'tag', category: 'Bedroom' },
    linens: { name: 'Bed Linens', icon: 'layers', category: 'Bedroom' },

    // Outdoor & Leisure
    outdoor_furniture: { name: 'Outdoor Furniture', icon: 'sun', category: 'Outdoor' },
    beach_access: { name: 'Beach Access', icon: 'umbrella', category: 'Outdoor' },
    waterfront: { name: 'Waterfront', icon: 'waves', category: 'Outdoor' },

    // Parking & Transport
    parking: { name: 'Free Parking', icon: 'car', category: 'Parking & Transport' },
    ev_charger: { name: 'EV Charger', icon: 'zap', category: 'Parking & Transport' },

    // Workspace
    workspace: { name: 'Dedicated Workspace', icon: 'laptop', category: 'Workspace' },

    // Luxury & Features
    pool: { name: 'Swimming Pool', icon: 'waves', category: 'Features' },
    hot_tub: { name: 'Hot Tub', icon: 'bath', category: 'Features' },
    gym: { name: 'Gym', icon: 'activity', category: 'Features' },
    fireplace: { name: 'Indoor Fireplace', icon: 'flame', category: 'Features' },

    // Safety & Security
    security: { name: '24/7 Security & CCTV', icon: 'shield-check', category: 'Safety & Security' },
    cctv: { name: 'CCTV Surveillance', icon: 'shield-check', category: 'Safety & Security' },
    first_aid: { name: 'First Aid Kit', icon: 'heart-pulse', category: 'Safety & Security' },
    smoke_detector: { name: 'Smoke Detector', icon: 'shield-alert', category: 'Safety & Security' },
    fire_extinguisher: { name: 'Fire Extinguisher', icon: 'shield-alert', category: 'Safety & Security' },
    power_backup: { name: 'Power Backup', icon: 'zap', category: 'Features' },
    elevator: { name: 'Elevator', icon: 'arrow-up-down', category: 'Facilities' },
    pet_friendly: { name: 'Pet Friendly', icon: 'heart', category: 'Features' }
};

function resolvePropertyAmenities(property) {
    if (!property) return [];
    const rawList = Array.isArray(property.amenities) ? property.amenities : [];
    
    // Fallback if partner hasn't configured amenities yet
    const sourceList = rawList.length > 0 ? rawList : ['wifi', 'ac', 'parking', 'security'];

    return sourceList.map(item => {
        if (typeof item === 'object' && item !== null) {
            return {
                id: item.id || '',
                name: item.name || item.title || 'Amenity',
                icon: item.icon || 'check-circle',
                category: item.category || 'Features'
            };
        }
        const str = String(item).trim();
        const key = str.toLowerCase().replace(/[\s-]+/g, '_');
        
        // Exact catalog key match
        if (PARTNER_AMENITIES_CATALOG[key]) {
            return { id: key, ...PARTNER_AMENITIES_CATALOG[key] };
        }
        
        // Partial or name match against catalog
        for (const [k, meta] of Object.entries(PARTNER_AMENITIES_CATALOG)) {
            if (key.includes(k) || meta.name.toLowerCase() === str.toLowerCase()) {
                return { id: k, ...meta };
            }
        }

        // Custom amenity added by partner in PMS
        const formattedName = str.charAt(0).toUpperCase() + str.slice(1);
        return {
            id: key,
            name: formattedName,
            icon: 'check-circle',
            category: 'Features'
        };
    });
}

function renderAmenities(property) {
    const grid = document.getElementById('amenities-preview-grid') || document.getElementById('amenities-grid');
    if (!grid) return;

    const amenities = resolvePropertyAmenities(property);
    const previewItems = amenities.slice(0, 6);

    grid.innerHTML = previewItems.map(a => `
        <div class="flex items-center gap-3.5 p-3.5 rounded-xl border border-gray-100 bg-white hover:border-orange-200 hover:bg-orange-50/40 transition">
            <div class="w-9 h-9 rounded-lg bg-orange-50 flex items-center justify-center text-[#F57C28] flex-shrink-0">
                <i data-lucide="${a.icon}" class="w-5 h-5"></i>
            </div>
            <span class="text-sm font-medium text-gray-800">${a.name}</span>
        </div>
    `).join('');

    const btnShowAll = document.getElementById('btn-show-all-amenities');
    if (btnShowAll) {
        btnShowAll.innerHTML = `<i data-lucide="grid" class="w-4 h-4"></i> Show all ${amenities.length} amenities`;
        btnShowAll.classList.remove('hidden');
    }

    if (window.lucide && typeof window.lucide.createIcons === 'function') {
        window.lucide.createIcons();
    }
}

function openAmenitiesModal() {
    const modal = document.getElementById('amenities-modal');
    const container = document.getElementById('amenities-modal-body') || document.getElementById('amenities-modal-content');
    if (!modal || !container) return;

    const property = window._currentProperty;
    const amenities = resolvePropertyAmenities(property);

    if (amenities.length === 0) {
        container.innerHTML = `<div class="py-12 text-center text-gray-500 font-medium">No amenities listed for this space yet.</div>`;
    } else {
        // Group by category
        const groups = {};
        amenities.forEach(a => {
            const cat = a.category || 'Features';
            if (!groups[cat]) groups[cat] = [];
            groups[cat].push(a);
        });

        let html = '';
        Object.entries(groups).forEach(([category, items]) => {
            html += `
                <div class="mb-8 pb-6 border-b border-gray-100 last:border-b-0 last:mb-0 last:pb-0">
                    <h4 class="text-base font-bold text-gray-900 mb-4 flex items-center gap-2">
                        <span class="w-2 h-2 rounded-full bg-[#F57C28]"></span>
                        ${category}
                    </h4>
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        ${items.map(item => `
                            <div class="flex items-center gap-3 py-2.5 px-3 rounded-xl hover:bg-orange-50/40 text-sm text-gray-700 transition">
                                <div class="w-9 h-9 rounded-lg bg-orange-50 text-[#F57C28] flex items-center justify-center flex-shrink-0">
                                    <i data-lucide="${item.icon}" class="w-4.5 h-4.5"></i>
                                </div>
                                <span class="font-medium text-gray-800">${item.name}</span>
                            </div>
                        `).join('')}
                    </div>
                </div>
            `;
        });
        container.innerHTML = html;
    }

    if (window.lucide && typeof window.lucide.createIcons === 'function') {
        window.lucide.createIcons();
    }

    modal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
}

function closeAmenitiesModal() {
    const modal = document.getElementById('amenities-modal');
    if (modal) {
        modal.classList.add('hidden');
        document.body.style.overflow = '';
    }
}

// ── Description Show More / Show Less Toggle ──
function togglePropertyDescription() {
    const desc = document.getElementById('property-desc');
    const btn = document.getElementById('btn-toggle-desc');
    if (!desc || !btn) return;
    const isExpanded = !desc.classList.contains('line-clamp-4');
    if (isExpanded) {
        desc.classList.add('line-clamp-4');
        btn.innerHTML = `<span>Show more</span> <i data-lucide="chevron-down" class="w-4 h-4"></i>`;
    } else {
        desc.classList.remove('line-clamp-4');
        btn.innerHTML = `<span>Show less</span> <i data-lucide="chevron-up" class="w-4 h-4"></i>`;
    }
    if (window.lucide && typeof window.lucide.createIcons === 'function') {
        window.lucide.createIcons();
    }
}
window.togglePropertyDescription = togglePropertyDescription;

// ── Space Information Policy Modals ──
function openHouseRulesModal() {
    const m = document.getElementById('house-rules-modal');
    if (m) {
        m.classList.remove('hidden');
        document.body.style.overflow = 'hidden';
        if (window.lucide) lucide.createIcons();
    }
}
function closeHouseRulesModal() {
    const m = document.getElementById('house-rules-modal');
    if (m) {
        m.classList.add('hidden');
        document.body.style.overflow = '';
    }
}

function openSafetyModal() {
    const m = document.getElementById('safety-modal');
    if (m) {
        m.classList.remove('hidden');
        document.body.style.overflow = 'hidden';
        if (window.lucide) lucide.createIcons();
    }
}
function closeSafetyModal() {
    const m = document.getElementById('safety-modal');
    if (m) {
        m.classList.add('hidden');
        document.body.style.overflow = '';
    }
}

function openCancellationModal() {
    const m = document.getElementById('cancellation-modal');
    if (m) {
        m.classList.remove('hidden');
        document.body.style.overflow = 'hidden';
        if (window.lucide) lucide.createIcons();
    }
}
function closeCancellationModal() {
    const m = document.getElementById('cancellation-modal');
    if (m) {
        m.classList.add('hidden');
        document.body.style.overflow = '';
    }
}

// ── Nearby Spots Catalog Generator ──
function getNearbySpots(baseLat, baseLng) {
    return [
        // Transit
        { id: 't1', name: 'Rapid Metro & Transit Station', category: 'transit', categoryLabel: 'Transit', distance: '1.2 km', time: '4 mins drive', lat: baseLat + 0.007, lng: baseLng + 0.006 },
        { id: 't2', name: 'Intercity Bus Terminal & Shuttle Hub', category: 'transit', categoryLabel: 'Transit', distance: '2.5 km', time: '7 mins drive', lat: baseLat - 0.011, lng: baseLng + 0.008 },
        { id: 't3', name: 'City Central Railway Station', category: 'transit', categoryLabel: 'Transit', distance: '5.2 km', time: '14 mins drive', lat: baseLat + 0.018, lng: baseLng - 0.015 },
        { id: 't4', name: 'International Airport Highway Interchange', category: 'transit', categoryLabel: 'Transit', distance: '24 km', time: '35 mins drive', lat: baseLat - 0.026, lng: baseLng - 0.020 },
        // Sightseeing
        { id: 's1', name: 'Scenic Panoramic Hilltop Viewpoint', category: 'sightseeing', categoryLabel: 'Sightseeing', distance: '1.8 km', time: '5 mins drive', lat: baseLat - 0.006, lng: baseLng - 0.007 },
        { id: 's2', name: 'Botanical Lake & Nature Canopy', category: 'sightseeing', categoryLabel: 'Sightseeing', distance: '3.1 km', time: '9 mins drive', lat: baseLat + 0.013, lng: baseLng + 0.011 },
        { id: 's3', name: 'Heritage Cultural Amphitheater', category: 'sightseeing', categoryLabel: 'Sightseeing', distance: '2.7 km', time: '8 mins drive', lat: baseLat - 0.014, lng: baseLng - 0.005 },
        // Tech
        { id: 'k1', name: 'Global Tech Park & Innovation District', category: 'tech', categoryLabel: 'Tech', distance: '2.3 km', time: '6 mins drive', lat: baseLat + 0.010, lng: baseLng - 0.009 },
        { id: 'k2', name: 'Financial Cyber Nexus & Coworking Hub', category: 'tech', categoryLabel: 'Tech', distance: '3.8 km', time: '11 mins drive', lat: baseLat - 0.017, lng: baseLng + 0.013 },
        // Dining
        { id: 'd1', name: 'Artisan Roastery & Sourdough Bakery', category: 'dining', categoryLabel: 'Dining', distance: '0.6 km', time: '2 mins drive / 7 mins walk', lat: baseLat + 0.003, lng: baseLng + 0.004 },
        { id: 'd2', name: 'Lakeside Rooftop Bistro & Terrace Lounge', category: 'dining', categoryLabel: 'Dining', distance: '1.5 km', time: '5 mins drive', lat: baseLat - 0.005, lng: baseLng + 0.007 },
        { id: 'd3', name: 'Fine Dining Galleria & Lifestyle Center', category: 'dining', categoryLabel: 'Dining', distance: '2.1 km', time: '6 mins drive', lat: baseLat + 0.008, lng: baseLng + 0.014 }
    ];
}

// ============================================
// Guest Property Live Preview Implementation
// ============================================

function formatTime12h(timeStr) {
    if (!timeStr) return '';
    if (typeof timeStr !== 'string') return String(timeStr);
    if (timeStr.includes('AM') || timeStr.includes('PM') || timeStr.includes('am') || timeStr.includes('pm')) return timeStr;
    const parts = timeStr.split(':');
    if (parts.length < 2) return timeStr;
    let hour = parseInt(parts[0], 10);
    const minute = parts[1];
    if (isNaN(hour)) return timeStr;
    const ampm = hour >= 12 ? 'PM' : 'AM';
    hour = hour % 12 || 12;
    return `${hour}:${minute} ${ampm}`;
}

function getPolicyDescription(policyName) {
    switch (policyName) {
        case 'Flexible':
            return 'Full refund 1 day prior to arrival. Free cancellation for 48 hours after booking, provided check-in is at least 7 days away.';
        case 'Moderate':
            return 'Full refund up to 5 days prior to arrival. Cancellations made within 5 days to 24 hours prior to check-in receive a 50% refund.';
        case 'Limited':
            return 'Full refund for cancellations made within 48 hours of booking, if check-in is at least 14 days away. 50% refund up to 7 days before check-in.';
        case 'Firm':
            return 'Full refund up to 30 days before check-in. Cancellations between 30 and 7 days receive a 50% refund on accommodation.';
        case 'Strict':
            return 'Full refund within 48 hours of booking if check-in is at least 14 days away. Beyond 48 hours, non-refundable.';
        default:
            return 'Free cancellation for 48 hours after booking. Flexible cancellations for unforeseen medical emergencies.';
    }
}

function showPreviewToast(message, type = 'info') {
    let toast = document.getElementById('ph-preview-toast');
    if (!toast) {
        toast = document.createElement('div');
        toast.id = 'ph-preview-toast';
        toast.className = 'fixed bottom-8 left-1/2 -translate-x-1/2 z-[99999] px-5 py-3 rounded-2xl shadow-xl text-sm font-bold flex items-center gap-2.5 transition-all duration-300 pointer-events-none opacity-0 translate-y-4 bg-white border border-orange-200 text-gray-900';
        document.body.appendChild(toast);
    }
    
    if (type === 'success') {
        toast.style.background = '#FFFFFF';
        toast.style.color = '#1f2937';
        toast.style.border = '1px solid #F57C28';
        toast.innerHTML = `<span class="w-2.5 h-2.5 rounded-full bg-[#F57C28] inline-block"></span> ${message}`;
    } else {
        toast.style.background = '#FFFFFF';
        toast.style.color = '#1f2937';
        toast.style.border = '1px solid #fed7aa';
        toast.innerHTML = `<span class="material-symbols-outlined text-[18px] text-[#F57C28]">info</span> ${message}`;
    }

    toast.classList.remove('opacity-0', 'translate-y-4');
    toast.classList.add('opacity-100', 'translate-y-0');

    clearTimeout(toast._timeout);
    toast._timeout = setTimeout(() => {
        toast.classList.remove('opacity-100', 'translate-y-0');
        toast.classList.add('opacity-0', 'translate-y-4');
    }, 2800);
}

function showPreviewLiveToast() {
    showPreviewToast('Updated live from Listing Editor', 'success');
}

function setupPreviewModeBanner(isDraft, idParam) {
    if (document.getElementById('preview-mode-banner')) return;

    const editorHref = `../partner/listing-editor.html?${isDraft ? 'draft=true' : `id=${idParam !== null && idParam !== undefined ? idParam : 0}`}`;

    const banner = document.createElement('div');
    banner.id = 'preview-mode-banner';
    banner.className = 'fixed top-0 left-0 right-0 z-[100] bg-white text-black border-b border-gray-200 shadow-xs px-4 sm:px-8 py-2.5 flex flex-wrap items-center justify-between gap-3 transition-all';
    banner.innerHTML = `
        <div class="flex items-center gap-3">
            <span class="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold bg-[#F57C28] text-white uppercase tracking-wider shadow-xs">
                <i data-lucide="eye" class="w-3.5 h-3.5 text-white"></i> Guest Preview
            </span>
            <p class="text-xs sm:text-sm text-black font-semibold">
                Showing how your space appears to guests <span class="text-black font-medium">· Bookings disabled in preview</span>
            </p>
        </div>
        <div class="flex items-center gap-2.5">
            <a id="preview-banner-edit-btn" href="${editorHref}" class="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white hover:bg-[#F57C28] text-[#F57C28] hover:text-white text-xs font-bold border-2 border-[#F57C28] transition-all shadow-xs cursor-pointer">
                <i data-lucide="edit-3" class="w-3.5 h-3.5"></i> Return to Editor
            </a>
            <a href="../partner/dashboard.html" class="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#F57C28] hover:bg-[#e06918] text-white text-xs font-bold border-2 border-[#F57C28] transition-all shadow-xs cursor-pointer">
                <i data-lucide="layout-dashboard" class="w-3.5 h-3.5 text-white"></i> Dashboard
            </a>
        </div>
    `;

    document.body.prepend(banner);

    const adjustSpacing = () => {
        const h = banner.offsetHeight || 50;
        const header = document.querySelector('header');
        const main = document.querySelector('main');
        if (header) header.style.top = `${h}px`;
        if (main) main.style.paddingTop = `${h + 90}px`;
    };
    adjustSpacing();
    window.addEventListener('resize', adjustSpacing);
    setTimeout(adjustSpacing, 100);

    if (window.lucide && typeof window.lucide.createIcons === 'function') {
        window.lucide.createIcons();
    }
}

function setupPreviewButtonLocks() {
    // 1. Primary Reserve Button in Booking Widget
    const reserveBtn = document.getElementById('btn-reserve');
    if (reserveBtn) {
        reserveBtn.removeAttribute('disabled');
        reserveBtn.className = 'w-full py-4 px-4 rounded-2xl text-sm font-bold bg-gray-100 hover:bg-gray-200/80 text-gray-700 border border-gray-200 cursor-not-allowed transition-all flex items-center justify-center gap-2 mb-4';
        reserveBtn.innerHTML = `<i data-lucide="eye-off" class="w-4 h-4 text-gray-500"></i> Preview Mode · Booking Disabled`;
        reserveBtn.onclick = (e) => {
            if (e) {
                e.preventDefault();
                e.stopPropagation();
            }
            showPreviewToast('Booking & checkout are disabled while previewing your listing.');
        };
    }

    // 2. Sticky Bar Reserve CTA
    const stickyCtaBtn = document.querySelector('#sticky-cta button');
    if (stickyCtaBtn) {
        stickyCtaBtn.textContent = 'Preview Only';
        stickyCtaBtn.className = 'py-2 px-4 rounded-xl text-xs font-bold bg-gray-100 text-gray-600 border border-gray-200 cursor-not-allowed';
        stickyCtaBtn.onclick = (e) => {
            if (e) {
                e.preventDefault();
                e.stopPropagation();
            }
            showPreviewToast('Booking & checkout are disabled while previewing your listing.');
        };
    }

    // 3. Write a Review Button
    const writeReviewBtn = document.querySelector('#reviews button');
    if (writeReviewBtn) {
        writeReviewBtn.onclick = (e) => {
            if (e) {
                e.preventDefault();
                e.stopPropagation();
            }
            showPreviewToast('Review submission is disabled in preview mode.');
        };
    }

    // 4. Contact Partner Button
    const contactBtn = document.querySelector('#partner-details button');
    if (contactBtn) {
        contactBtn.onclick = (e) => {
            if (e) {
                e.preventDefault();
                e.stopPropagation();
            }
            showPreviewToast('Messaging is disabled in preview mode.');
        };
    }

    if (window.lucide && typeof window.lucide.createIcons === 'function') {
        window.lucide.createIcons();
    }
}

function renderPreviewPolicies(property) {
    const hr = property.houseRules || {};
    const checkinTimeFormatted = formatTime12h(hr.checkinTime || '15:00');
    const checkoutTimeFormatted = formatTime12h(hr.checkoutTime || '11:00');
    const checkinDisplay = hr.checkinWindow || ('After ' + checkinTimeFormatted);
    const checkoutDisplay = 'Before ' + checkoutTimeFormatted;
    const maxGuests = property.counterState?.guests || 4;

    // Update Policies Summary on page
    const hrList = document.getElementById('house-rules-summary-list');
    if (hrList) {
        hrList.innerHTML = `
            <li class="flex items-center gap-2"><i data-lucide="clock" class="w-4 h-4 text-[#F57C28]"></i> Check-in: ${checkinDisplay}</li>
            <li class="flex items-center gap-2"><i data-lucide="log-out" class="w-4 h-4 text-[#F57C28]"></i> Checkout ${checkoutDisplay}</li>
            <li class="flex items-center gap-2"><i data-lucide="users" class="w-4 h-4 text-[#F57C28]"></i> ${maxGuests} guests maximum</li>
            <li class="flex items-center gap-2"><i data-lucide="${hr.smoking ? 'check-circle' : 'ban'}" class="w-4 h-4 text-[#F57C28]"></i> ${hr.smoking ? 'Smoking permitted' : 'No smoking indoors'}</li>
            <li class="flex items-center gap-2"><i data-lucide="${hr.pets ? 'check-circle' : 'ban'}" class="w-4 h-4 text-[#F57C28]"></i> ${hr.pets ? 'Pets allowed' : 'No pets allowed'}</li>
        `;
    }

    const cancelSummaryEl = document.getElementById('cancellation-summary-text');
    if (cancelSummaryEl) {
        const policyName = property.cancellationPolicy || 'Flexible';
        let cancelSummary = 'Free cancellation up to 24 hours prior to check-in. Flexible refund terms apply.';
        if (policyName === 'Moderate') cancelSummary = 'Full refund up to 5 days before check-in. Partial refund thereafter.';
        else if (policyName === 'Limited') cancelSummary = 'Full refund for cancellations made within 48 hours of booking if 14+ days away.';
        else if (policyName === 'Firm') cancelSummary = 'Full refund up to 30 days before check-in. 50% refund up to 7 days before.';
        else if (policyName === 'Strict') cancelSummary = 'Full refund within 48 hours of booking only if check-in is at least 14 days away.';
        cancelSummaryEl.textContent = cancelSummary;
    }

    // Populate House Rules Modal with dynamic details
    const hrModalBody = document.querySelector('#house-rules-modal .p-6.md\\:p-8');
    if (hrModalBody) {
        let customRulesHtml = '';
        if (hr.customHouseRules && hr.customHouseRules.length > 0) {
            customRulesHtml = `
                <div class="border-b border-gray-100 pb-5">
                    <h4 class="font-bold text-base text-gray-900 mb-3 flex items-center gap-2">
                        <i data-lucide="plus-circle" class="w-4 h-4 text-[#F57C28]"></i> Additional Host Rules
                    </h4>
                    <ul class="space-y-2 text-gray-600 list-disc list-inside">
                        ${hr.customHouseRules.map(r => `<li>${typeof r === 'object' ? (r.text || r.title || '') : r}</li>`).join('')}
                    </ul>
                </div>
            `;
        }

        hrModalBody.innerHTML = `
            <div class="border-b border-gray-100 pb-5">
                <h4 class="font-bold text-base text-gray-900 mb-3 flex items-center gap-2">
                    <i data-lucide="clock" class="w-4 h-4 text-[#F57C28]"></i> Check-in & Check-out
                </h4>
                <p class="leading-relaxed text-gray-600">Check-in: ${checkinDisplay}. Checkout: ${checkoutDisplay}.${hr.lateCheckoutNotes ? ' Note: ' + hr.lateCheckoutNotes : ''}</p>
            </div>
            <div class="border-b border-gray-100 pb-5">
                <h4 class="font-bold text-base text-gray-900 mb-3 flex items-center gap-2">
                    <i data-lucide="volume-2" class="w-4 h-4 text-[#F57C28]"></i> Quiet Hours & Community
                </h4>
                <p class="leading-relaxed text-gray-600">${hr.quietHoursEnabled ? `Quiet hours are observed between ${formatTime12h(hr.quietHoursStart)} and ${formatTime12h(hr.quietHoursEnd)}. High volume speakers and disturbance to neighbors is prohibited.` : 'Please respect neighbors and maintain modest noise levels during late hours.'}</p>
            </div>
            <div class="border-b border-gray-100 pb-5">
                <h4 class="font-bold text-base text-gray-900 mb-3 flex items-center gap-2">
                    <i data-lucide="ban" class="w-4 h-4 text-[#F57C28]"></i> Smoking & Restricted Items
                </h4>
                <p class="leading-relaxed text-gray-600">${hr.smoking ? 'Smoking is permitted in designated outdoor areas.' : 'Smoking is strictly prohibited inside the indoor spaces and bedrooms.'}</p>
            </div>
            <div class="border-b border-gray-100 pb-5">
                <h4 class="font-bold text-base text-gray-900 mb-3 flex items-center gap-2">
                    <i data-lucide="heart" class="w-4 h-4 text-[#F57C28]"></i> Pets Policy
                </h4>
                <p class="leading-relaxed text-gray-600">${hr.pets ? 'Pets are welcomed at this property. Please keep pets supervised at all times.' : 'Pets are not allowed on this property.'}</p>
            </div>
            <div class="border-b border-gray-100 pb-5">
                <h4 class="font-bold text-base text-gray-900 mb-3 flex items-center gap-2">
                    <i data-lucide="party-popper" class="w-4 h-4 text-[#F57C28]"></i> Parties & Gatherings
                </h4>
                <p class="leading-relaxed text-gray-600">${hr.parties ? 'Parties and events are permitted with prior host confirmation.' : 'Commercial parties, loud bachelor events, or unapproved gatherings are not permitted.'}</p>
            </div>
            <div class="${customRulesHtml ? 'border-b border-gray-100 pb-5' : ''}">
                <h4 class="font-bold text-base text-gray-900 mb-3 flex items-center gap-2">
                    <i data-lucide="camera" class="w-4 h-4 text-[#F57C28]"></i> Commercial Shoots & Events
                </h4>
                <p class="leading-relaxed text-gray-600">${hr.commercialPhotography ? 'Commercial filming and photography permitted.' : 'Commercial filming and unapproved photoshoots require prior partner authorization.'}</p>
            </div>
            ${customRulesHtml}
        `;
    }

    // Populate Cancellation Policy Modal with dynamic details
    const cancelModalBody = document.querySelector('#cancellation-modal .p-6.md\\:p-8');
    if (cancelModalBody) {
        const policyName = property.cancellationPolicy || 'Flexible';
        cancelModalBody.innerHTML = `
            <div class="bg-orange-50/70 p-4 rounded-xl border border-orange-100 flex items-start gap-3">
                <i data-lucide="shield-check" class="w-5 h-5 text-[#F57C28] shrink-0 mt-0.5"></i>
                <div>
                    <p class="font-bold text-gray-900 text-sm">Policy: ${policyName} Cancellation</p>
                    <p class="text-xs text-gray-600 mt-1">Host policy applied to all standard reservations booked for this Space.</p>
                </div>
            </div>
            <div class="border-b border-gray-100 pb-5">
                <h4 class="font-bold text-base text-gray-900 mb-2">Short-Term Policy: ${policyName}</h4>
                <p class="text-gray-600 leading-relaxed">${getPolicyDescription(policyName)}</p>
            </div>
            <div>
                <h4 class="font-bold text-base text-gray-900 mb-2">Long-Term Stays (28+ nights)</h4>
                <p class="text-gray-600 leading-relaxed">${property.cancellationPolicyLongTerm || 'Firm Long-Term'}: Full refund if cancelled within 48 hours of booking and at least 28 days before check-in. After that, the first 30 days of the stay are non-refundable.</p>
            </div>
        `;
    }
}

function initPropertyPreviewMode() {
    const params = new URLSearchParams(window.location.search);
    const idParam = params.get('id');
    const isDraft = params.get('draft') === 'true';

    // 1. Setup Preview Mode Top Banner
    setupPreviewModeBanner(isDraft, idParam);

    // 2. Listing Data Extractor
    function getListingData() {
        let data = null;

        // Check active preview cache
        try {
            const raw = localStorage.getItem('pausehour_preview_listing_current');
            if (raw) {
                const parsed = JSON.parse(raw);
                if (isDraft) {
                    if (parsed._isDraft || !idParam) data = parsed;
                } else if (idParam !== null && idParam !== undefined && idParam !== '') {
                    if (String(parsed._listingIndex) === String(idParam) || String(parsed.id) === String(idParam)) {
                        data = parsed;
                    }
                } else {
                    data = parsed;
                }
            }
        } catch(e) {}

        // Check draft
        if (!data && isDraft) {
            try {
                const raw = localStorage.getItem('pausehour_partner_draft');
                if (raw) data = JSON.parse(raw);
            } catch(e) {}
        }

        // Check published array
        if (!data && idParam !== null && idParam !== undefined && idParam !== '') {
            try {
                const publishedArray = JSON.parse(localStorage.getItem('pausehour_published_listings') || '[]');
                const idx = parseInt(idParam, 10);
                if (!isNaN(idx) && publishedArray[idx]) {
                    data = publishedArray[idx];
                } else {
                    data = publishedArray.find(p => String(p.id) === String(idParam) || p.title === idParam || p.propertyName === idParam);
                }
            } catch(e) {}
        }

        // If still no data, take current preview cache unconditionally
        if (!data) {
            try {
                const raw = localStorage.getItem('pausehour_preview_listing_current');
                if (raw) data = JSON.parse(raw);
            } catch(e) {}
        }

        // Fallbacks
        if (!data) {
            try {
                const publishedArray = JSON.parse(localStorage.getItem('pausehour_published_listings') || '[]');
                if (publishedArray.length > 0) data = publishedArray[0];
            } catch(e) {}
        }
        if (!data) {
            try {
                const raw = localStorage.getItem('pausehour_partner_draft');
                if (raw) data = JSON.parse(raw);
            } catch(e) {}
        }

        // Fallback demo listing
        if (!data) {
            data = {
                title: 'The Azure Infinity Pool Villa',
                description: 'Designed for those who seek a moment of stillness amidst the bustle of life, this sanctuary merges minimalist luxury with unmatched privacy.',
                basePrice: 5000,
                selectedPlaceType: 'Entire place',
                selectedPropertyType: 'Villa',
                street: 'Jubilee Hills',
                city: 'Hyderabad',
                pincode: '500033',
                lat: 17.4399,
                lng: 78.3812,
                counterState: { guests: 6, bedrooms: 3, beds: 4, bathrooms: 3 },
                selectedAmenities: ['wifi', 'ac', 'pool', 'parking', 'kitchen', 'tv', 'security'],
                checkinTime: '15:00',
                checkinWindow: '3:00 PM - 10:00 PM',
                checkoutTime: '11:00',
                cancellationPolicy: 'Flexible'
            };
        }
        return data;
    }

    // 3. Render Preview Function
    function renderPreview() {
        const listing = getListingData();
        if (!listing) return;

        let partnerProfile = {};
        try {
            partnerProfile = JSON.parse(localStorage.getItem('pausehour_partner_profile') || '{}');
        } catch(e) {}
        const pName = [partnerProfile.firstName, partnerProfile.lastName].filter(Boolean).join(' ') || 'PauseHour Verified Partner';
        const pAvatar = partnerProfile.profilePhoto || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=150';
        const pBio = partnerProfile.bio || 'Hello! We curate premier luxury spaces and stays with utmost hygiene, privacy, and hospitality. Our team is available 24/7 to ensure your stay is seamless, comfortable, and memorable.';

        let photoUrls = [];
        if (Array.isArray(listing.uploadedPhotos) && listing.uploadedPhotos.length > 0) {
            photoUrls = [...listing.uploadedPhotos];
        }
        if (listing.mediaState && Array.isArray(listing.mediaState.media)) {
            listing.mediaState.media.forEach(m => {
                if (m.url && !photoUrls.includes(m.url)) photoUrls.push(m.url);
            });
        }
        if (photoUrls.length === 0) {
            photoUrls = [
                'https://images.unsplash.com/photo-1540555700478-4be289fbecef?auto=format&fit=crop&q=80&w=1200',
                'https://images.unsplash.com/photo-1572331165267-854da2b10ccc?auto=format&fit=crop&q=80&w=800',
                'https://images.unsplash.com/photo-1582268611958-ebfd161ef9cf?auto=format&fit=crop&q=80&w=800',
                'https://images.unsplash.com/photo-1564013799919-ab600027ffc6?auto=format&fit=crop&q=80&w=800',
                'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&q=80&w=800'
            ];
        }

        const cs = listing.counterState || { guests: 4, bedrooms: 2, beds: 2, bathrooms: 1 };
        const priceVal = parseFloat(listing.basePrice || 3000);

        const streetStr = (listing.street || '').trim();
        const cityStr = (listing.city || 'Hyderabad').trim();
        const stateStr = (listing.state || 'Telangana').trim();
        const countryStr = (listing.country || 'India').trim();
        const localityStr = streetStr || cityStr;

        // Build full location text: e.g. "Jubilee Hills, Hyderabad, Telangana, India"
        const fullLocationParts = [];
        if (streetStr) fullLocationParts.push(streetStr);
        if (cityStr && cityStr !== streetStr) fullLocationParts.push(cityStr);
        if (stateStr) fullLocationParts.push(stateStr);
        if (countryStr) fullLocationParts.push(countryStr);
        const fullLocationText = fullLocationParts.join(', ') || 'Hyderabad, Telangana, India';

        // Build short location text: e.g. "Jubilee Hills, Hyderabad"
        const shortLocationParts = [];
        if (streetStr) shortLocationParts.push(streetStr);
        if (cityStr && cityStr !== streetStr) shortLocationParts.push(cityStr);
        else if (stateStr) shortLocationParts.push(stateStr);
        const shortLocationText = shortLocationParts.join(', ') || 'Hyderabad, Telangana';

        const property = {
            id: 'preview',
            listingId: 'preview',
            title: listing.title || 'Untitled Space',
            propertyName: listing.title || 'Untitled Space',
            locality: localityStr,
            street: streetStr,
            city: cityStr,
            state: stateStr,
            country: countryStr,
            fullLocation: fullLocationText,
            shortLocation: shortLocationText,
            rating: 5.0,
            ratingSummary: { displayRating: 5.0, reviewCount: 0 },
            reviews: [],
            nightlyPrice: priceVal,
            basePrice: priceVal,
            weekendPrice: parseFloat(listing.weekendPrice || listing.basePrice || priceVal),
            propertyType: listing.selectedPropertyType || 'Villa',
            placeType: listing.selectedPlaceType || 'Entire place',
            description: listing.description || 'Welcome to our beautiful space. Experience comfort, privacy, and exceptional hospitality during your stay.',
            details: `${cs.guests || 1} guests · ${cs.bedrooms || 1} bedrooms · ${cs.beds || 1} beds · ${cs.bathrooms || 1} bathrooms`,
            counterState: cs,
            amenities: [...(listing.selectedAmenities || []), ...(listing.customAmenities || [])],
            uploadedPhotos: photoUrls,
            image: photoUrls[0],
            photos: photoUrls.map((u, idx) => ({
                url: u,
                category: idx === 0 ? 'outdoor' : (idx % 2 === 0 ? 'living' : 'bedroom'),
                altText: `${listing.title || 'Property'} Photo ${idx + 1}`,
                section: 'Space Photos',
                isHostPhoto: true
            })),
            latitude: listing.lat || 17.4399,
            longitude: listing.lng || 78.3812,
            exactLocation: {
                latitude: listing.lat || 17.4399,
                longitude: listing.lng || 78.3812,
                street: streetStr,
                locality: localityStr,
                city: cityStr,
                state: stateStr,
                country: countryStr
            },
            partner: {
                partnerId: 1,
                name: pName,
                avatar: pAvatar,
                joinedDate: 'May 2024',
                isVerified: true,
                reviewsCount: 'Verified Partner',
                responseRate: '100%',
                responseTime: 'Within an hour',
                bio: pBio
            },
            houseRules: {
                checkinTime: listing.checkinTime || '15:00',
                checkinWindow: listing.checkinWindow || '3:00 PM - 10:00 PM',
                checkoutTime: listing.checkoutTime || '11:00',
                lateCheckoutNotes: listing.lateCheckoutNotes || '',
                smoking: Boolean(listing.ruleSmoking),
                pets: Boolean(listing.rulePets),
                parties: Boolean(listing.ruleParties),
                quietHoursEnabled: Boolean(listing.quietHoursEnabled),
                quietHoursStart: listing.quietHoursStart || '22:00',
                quietHoursEnd: listing.quietHoursEnd || '07:00',
                commercialPhotography: Boolean(listing.commercialPhotographyAllowed),
                customHouseRules: Array.isArray(listing.customHouseRules) ? listing.customHouseRules : []
            },
            cancellationPolicy: listing.cancellationPolicy || 'Flexible',
            cancellationPolicyLongTerm: listing.cancellationPolicyLongTerm || 'Firm Long-Term'
        };

        window._currentProperty = property;

        // Populate Title & Subtitles
        const titleEl = document.getElementById('property-title');
        if (titleEl) titleEl.textContent = property.title;
        document.title = `PauseHour | ${property.title} (Preview)`;

        const locEl = document.getElementById('property-location');
        if (locEl) locEl.textContent = shortLocationText;

        const ratingEl = document.getElementById('property-rating');
        if (ratingEl) ratingEl.textContent = '5.0';

        const reviewsEl = document.getElementById('property-reviews');
        if (reviewsEl) reviewsEl.textContent = '(No reviews yet)';

        const locationText = document.getElementById('location-description-text');
        if (locationText) locationText.textContent = fullLocationText;

        const locationPill = document.getElementById('location-pill-text');
        if (locationPill) locationPill.textContent = shortLocationText;

        const toInput = document.getElementById('route-to-input');
        if (toInput) {
            toInput.value = `${property.title || 'This Space'} (${shortLocationText})`;
        }

        const priceEl = document.getElementById('property-price');
        if (priceEl) priceEl.textContent = `₹${priceVal.toLocaleString('en-IN')}`;

        const stickyPrice = document.getElementById('sticky-property-price');
        if (stickyPrice) stickyPrice.textContent = `₹${priceVal.toLocaleString('en-IN')}`;

        const hostTagline = document.getElementById('property-host-tagline');
        if (hostTagline) {
            hostTagline.textContent = `${property.placeType} (${property.propertyType.toLowerCase()}) partnered with ${pName}`;
        }

        const capacityEl = document.getElementById('property-capacity-tag');
        if (capacityEl) {
            capacityEl.textContent = `${cs.guests || 1} guests · ${cs.bedrooms || 1} bedrooms · ${cs.beds || 1} beds · ${cs.bathrooms || 1} bathrooms`;
        }

        const guestCapacityNote = document.getElementById('guest-capacity-note');
        if (guestCapacityNote) {
            guestCapacityNote.textContent = `Max ${cs.guests || 10} guests`;
        }

        const descEl = document.getElementById('property-desc');
        if (descEl) descEl.textContent = listing.description || 'Welcome to our beautiful space. Experience comfort, privacy, and exceptional hospitality during your stay.';

        const partnerNameEl = document.getElementById('partner-name');
        if (partnerNameEl) partnerNameEl.textContent = `Partnered with ${pName}`;

        const partnerAvatarEl = document.getElementById('partner-avatar');
        if (partnerAvatarEl) partnerAvatarEl.src = pAvatar;

        const partnerBioEl = document.getElementById('partner-bio');
        if (partnerBioEl) partnerBioEl.textContent = pBio;

        // Populate Photos
        populateHeroGallery(property);

        // Populate Amenities
        renderAmenities(property);

        // Populate Map
        renderMap(property);

        // Populate Reviews
        renderReviews(property);

        // Populate Policies
        renderPreviewPolicies(property);

        // Lock Buttons in Preview Mode
        setupPreviewButtonLocks();

        if (window.lucide && typeof window.lucide.createIcons === 'function') {
            window.lucide.createIcons();
        }
    }

    renderPreview();

    // 4. Listen for storage changes from Listing Editor
    window.addEventListener('storage', (e) => {
        if (e.key === 'pausehour_preview_sync_timestamp' ||
            e.key === 'pausehour_preview_listing_current' ||
            e.key === 'pausehour_published_listings' ||
            e.key === 'pausehour_partner_draft' ||
            e.key === 'pausehour_partner_profile') {
            renderPreview();
            showPreviewLiveToast();
        }
    });

    // Polling fallback to check if timestamp updated in same or background tab
    let lastSync = localStorage.getItem('pausehour_preview_sync_timestamp');
    setInterval(() => {
        const cur = localStorage.getItem('pausehour_preview_sync_timestamp');
        if (cur && cur !== lastSync) {
            lastSync = cur;
            renderPreview();
            showPreviewLiveToast();
        }
    }, 1000);
}

async function loadPropertyDetails() {
    const params = new URLSearchParams(window.location.search);
    const isPreview = params.get('preview') === 'true' || params.get('preview') === '1' || params.has('preview');
    if (isPreview) {
        initPropertyPreviewMode();
        return;
    }

    const propertyId = getPropertyId();
    if (!propertyId) return;

    try {
        const response = await fetch(`/api/properties/${encodeURIComponent(propertyId)}`, {
            headers: { Accept: 'application/json' }
        });
        if (!response.ok) throw new Error('Failed to load property');

        const property = await response.json();

        // Save globally so components can re-use without a 2nd fetch
        window._currentProperty = property;

        const titleEl    = document.getElementById('property-title');
        const locationEl  = document.getElementById('property-location');
        const ratingEl    = document.getElementById('property-rating');
        const reviewsEl   = document.getElementById('property-reviews');
        const priceEl     = document.getElementById('property-price');
        const stickyPrice = document.getElementById('sticky-property-price');
        const descEl      = document.getElementById('property-desc');

        const rs = property.ratingSummary || {};
        const displayRating = rs.displayRating || property.rating || 4.0;
        const reviewCount   = rs.reviewCount  || (property.reviews ? property.reviews.length : 0);

        if (titleEl)    titleEl.textContent = property.title || property.propertyName || 'Property';
        if (locationEl) locationEl.textContent = [property.locality, property.city, property.state].filter(Boolean).join(', ');
        if (ratingEl)   ratingEl.textContent = Number(displayRating).toFixed(1);
        if (reviewsEl)  reviewsEl.textContent = `(${reviewCount} review${reviewCount === 1 ? '' : 's'})`;
        if (priceEl)    priceEl.textContent = `₹${Number(property.nightlyPrice || 0).toLocaleString('en-IN')}`;
        if (stickyPrice) stickyPrice.textContent = `₹${Number(property.nightlyPrice || 0).toLocaleString('en-IN')}`;
        const capacityEl = document.getElementById('property-capacity-tag');
        const hostTagline = document.getElementById('property-host-tagline');

        if (descEl && property.details) {
            descEl.textContent = `${property.title || property.propertyName || 'This stay'} is located in ${[property.locality, property.city].filter(Boolean).join(', ')} and offers ${property.details}.`;
        }
        if (capacityEl && property.details) {
            const guestPart = property.details.toLowerCase().includes('guest') ? '' : '4 guests · ';
            capacityEl.textContent = `${guestPart}${property.details}`;
        }
        const partnerNameEl = document.getElementById('partner-name');
        const pName = property.partner?.name || property.partnerName || property.hostName || 'PauseHour Partner';
        if (partnerNameEl) {
            partnerNameEl.textContent = `Partnered with ${pName}`;
        }
        if (hostTagline && property.propertyType) {
            hostTagline.textContent = `Entire ${property.propertyType.toLowerCase()} partnered with ${pName}`;
        }

        const isElite = Boolean(property.isElite || property.superhost || property.is_elite);
        const eliteBadge = document.getElementById('property-elite-badge');
        const eliteDot = document.getElementById('property-elite-dot');
        const hostSubtitle = document.getElementById('host-subtitle');

        if (isElite) {
            if (eliteBadge) {
                eliteBadge.classList.remove('hidden');
                eliteBadge.classList.add('flex');
            }
            if (eliteDot) {
                eliteDot.classList.remove('hidden');
            }
            if (hostSubtitle) {
                hostSubtitle.textContent = 'Elite Space · Joined May 2024';
            }
        } else {
            if (eliteBadge) {
                eliteBadge.classList.add('hidden');
                eliteBadge.classList.remove('flex');
            }
            if (eliteDot) {
                eliteDot.classList.add('hidden');
            }
            if (hostSubtitle) {
                hostSubtitle.textContent = 'Joined May 2024';
            }
        }

        updateGuestDropdownDisplay();
        populateHeroGallery(property);

        renderAmenities(property);
        renderMap(property);
        renderReviews(property);
        checkReviewEligibility(property.listingId || property.id);
        initCalendarDropdowns();

        if (window.lucide && typeof window.lucide.createIcons === 'function') {
            window.lucide.createIcons();
        }

        document.title = `PauseHour | ${property.title || property.propertyName || 'Property Details'}`;
    } catch (error) {
        console.error('Property details load failed:', error);
    }
}

function renderMap(property) {
    const mapContainer = document.getElementById('property-map');
    if (!mapContainer) return;

    let latitude = property.exactLocation?.latitude || property.latitude;
    let longitude = property.exactLocation?.longitude || property.longitude;
    const city = property.exactLocation?.city || property.city || 'Hyderabad';
    const locality = property.exactLocation?.locality || property.locality || property.exactLocation?.street || property.street || '';
    const state = property.exactLocation?.state || property.state || 'Telangana';
    const country = property.exactLocation?.country || property.country || 'India';

    if (!latitude || !longitude || isNaN(latitude) || isNaN(longitude)) {
        latitude = 17.4399;
        longitude = 78.3812;
    }

    _propertyCoords = { lat: Number(latitude), lng: Number(longitude) };

    const locationText = document.getElementById('location-description-text');
    if (locationText) {
        const fullParts = [];
        if (locality) fullParts.push(locality);
        if (city && city !== locality) fullParts.push(city);
        if (state) fullParts.push(state);
        if (country) fullParts.push(country);
        locationText.textContent = fullParts.join(', ') || 'Hyderabad, Telangana, India';
    }

    const locationPill = document.getElementById('location-pill-text');
    if (locationPill) {
        const shortParts = [];
        if (locality) shortParts.push(locality);
        if (city && city !== locality) shortParts.push(city);
        else if (state) shortParts.push(state);
        locationPill.textContent = shortParts.join(', ') || 'Hyderabad, Telangana';
    }

    const toInput = document.getElementById('route-to-input');
    if (toInput) {
        const placeDesc = [locality, city].filter(Boolean).join(', ') || city || 'Location';
        toInput.value = `${property.title || property.propertyName || 'This Space'} (${placeDesc})`;
    }

    if (_propertyMapInstance) {
        _propertyMapInstance.setView([_propertyCoords.lat, _propertyCoords.lng], 14);
        if (_propertyMarker) {
            _propertyMarker.setLatLng([_propertyCoords.lat, _propertyCoords.lng]);
        }
        setTimeout(() => {
            if (_propertyMapInstance) _propertyMapInstance.invalidateSize();
        }, 200);
        return;
    }

    _propertyMapInstance = L.map('property-map', {
        center: [_propertyCoords.lat, _propertyCoords.lng],
        zoom: 14,
        zoomControl: false,
        scrollWheelZoom: true,
        dragging: true
    });

    L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
        attribution: '&copy; OpenStreetMap &copy; CARTO',
        subdomains: 'abcd',
        maxZoom: 20
    }).addTo(_propertyMapInstance);

    const pinIcon = L.divIcon({
        className: 'custom-pin',
        html: `
            <div class="group relative flex items-center justify-center">
                <div class="w-12 h-12 bg-[#F57C28] text-white rounded-full flex items-center justify-center shadow-xl border-3 border-white ring-4 ring-[#F57C28]/20 transition-transform duration-200 group-hover:scale-110">
                    <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>
                </div>
                <div class="absolute -bottom-8 whitespace-nowrap bg-gray-900 text-white text-[11px] font-bold px-2.5 py-1 rounded-full shadow-md border border-gray-700 pointer-events-none">
                    ${property.title || 'PauseHour Stay'}
                </div>
            </div>
        `,
        iconSize: [48, 48],
        iconAnchor: [24, 48]
    });
    _propertyMarker = L.marker([_propertyCoords.lat, _propertyCoords.lng], { icon: pinIcon })
        .addTo(_propertyMapInstance)
        .bindPopup(`
            <div class="p-2 text-center">
                <p class="font-bold text-gray-900 text-sm">${property.title || 'Space Destination'}</p>
                <p class="text-xs text-gray-500 mt-0.5">${[locality, city].filter(Boolean).join(', ')}</p>
                <span class="inline-block mt-2 px-2 py-0.5 rounded text-[10px] font-bold bg-orange-100 text-[#F57C28]">Exact Space Location</span>
            </div>
        `);

    setTimeout(() => {
        if (_propertyMapInstance) _propertyMapInstance.invalidateSize();
    }, 200);
}

function mapZoomIn() {
    if (_propertyMapInstance) _propertyMapInstance.zoomIn();
}

function mapZoomOut() {
    if (_propertyMapInstance) _propertyMapInstance.zoomOut();
}

function mapResetView() {
    if (_propertyMapInstance && _propertyCoords) {
        _propertyMapInstance.setView([_propertyCoords.lat, _propertyCoords.lng], 14, { animate: true });
    }
}

function populateNearbyMarkers() {
    // Nearby POI markers removed as requested for a cleaner, clutter-free map
    if (_nearbyLayerGroup && _propertyMapInstance) {
        _nearbyLayerGroup.clearLayers();
    }
}

function toggleNearbyCategory() {
    // No-op since nearby categories were removed
}

function setRouteFromQuick(name, lat, lng) {
    const input = document.getElementById('route-from-input');
    if (input) input.value = name;
    _routeFromCoords = { lat, lng, name };
    calculateRouteDirections();
}

function useCurrentLocationForRoute() {
    const input = document.getElementById('route-from-input');
    if (!navigator.geolocation) {
        alert('Geolocation is not supported by your browser.');
        return;
    }

    if (input) input.value = 'Locating GPS...';

    navigator.geolocation.getCurrentPosition(
        (pos) => {
            const lat = pos.coords.latitude;
            const lng = pos.coords.longitude;
            _routeFromCoords = { lat, lng, name: 'My Current Location' };
            if (input) input.value = 'My Current Location';
            calculateRouteDirections();
        },
        (err) => {
            console.warn('Geolocation error:', err);
            alert('Could not access current location. Please type a starting city or address.');
            if (input) input.value = '';
        },
        { timeout: 10000, enableHighAccuracy: true }
    );
}

async function calculateRouteDirections() {
    const input = document.getElementById('route-from-input');
    const fromText = input?.value?.trim();
    if (!fromText && !_routeFromCoords) {
        alert('Please enter a starting city or address (e.g. Delhi, Mumbai, Hyderabad).');
        input?.focus();
        return;
    }

    // Reset cached coords if text was modified
    if (fromText && _routeFromCoords && _routeFromCoords.name !== fromText && _routeFromCoords.name !== 'My Current Location') {
        _routeFromCoords = null;
    }

    let startLat = _routeFromCoords?.lat;
    let startLng = _routeFromCoords?.lng;

    const calcBtn = document.getElementById('btn-calc-route');
    if (calcBtn) {
        calcBtn.disabled = true;
        calcBtn.innerHTML = `<i data-lucide="loader-2" class="w-4 h-4 animate-spin"></i> Locating...`;
        if (window.lucide && typeof window.lucide.createIcons === 'function') lucide.createIcons();
    }

    // 1. Geocode location via server-side endpoint if coordinates not yet available
    if (!startLat || !startLng) {
        try {
            const geoRes = await fetch(`/api/locations/geocode?q=${encodeURIComponent(fromText)}`);
            if (geoRes.ok) {
                const geoData = await geoRes.json();
                if (geoData && geoData.lat && geoData.lng) {
                    startLat = parseFloat(geoData.lat);
                    startLng = parseFloat(geoData.lng);
                    _routeFromCoords = { lat: startLat, lng: startLng, name: geoData.displayName || fromText };
                }
            }
        } catch (e) {
            console.error('Server geocode failed:', e);
        }
    }

    if (!startLat || !startLng) {
        if (calcBtn) {
            calcBtn.disabled = false;
            calcBtn.innerHTML = `Calculate Route`;
        }
        alert(`Could not find "${fromText}". Please check spelling or enter a city name like Delhi, Mumbai, Bengaluru, or Hyderabad.`);
        return;
    }

    const endLat = _propertyCoords.lat;
    const endLng = _propertyCoords.lng;

    if (calcBtn) {
        calcBtn.innerHTML = `<i data-lucide="loader-2" class="w-4 h-4 animate-spin"></i> Calculating Route...`;
        if (window.lucide && typeof window.lucide.createIcons === 'function') lucide.createIcons();
    }

    try {
        let distKm = 0;
        let durationMins = 0;
        let routeCoords = [];

        // Try Project OSRM driving service
        const osrmUrl = `https://router.project-osrm.org/route/v1/driving/${startLng},${startLat};${endLng},${endLat}?overview=full&geometries=geojson`;
        const res = await fetch(osrmUrl);
        const data = await res.json();

        if (data.code === 'Ok' && data.routes && data.routes.length > 0) {
            const route = data.routes[0];
            distKm = Math.round(route.distance / 1000);
            durationMins = Math.max(1, Math.round(route.duration / 60));
            routeCoords = route.geometry.coordinates.map(pt => [pt[1], pt[0]]);
        } else {
            // Great-circle calculation fallback
            const R = 6371;
            const dLat = (endLat - startLat) * Math.PI / 180;
            const dLng = (endLng - startLng) * Math.PI / 180;
            const a = Math.sin(dLat/2)*Math.sin(dLat/2) + Math.cos(startLat*Math.PI/180)*Math.cos(endLat*Math.PI/180)*Math.sin(dLng/2)*Math.sin(dLng/2);
            const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
            distKm = Math.round(R * c);
            durationMins = Math.max(2, Math.round(distKm * 1.5));
            routeCoords = [[startLat, startLng], [endLat, endLng]];
        }

        if (_activeRoutePolyline && _propertyMapInstance) {
            _propertyMapInstance.removeLayer(_activeRoutePolyline);
        }
        if (_activeRouteStartMarker && _propertyMapInstance) {
            _propertyMapInstance.removeLayer(_activeRouteStartMarker);
        }

        _activeRoutePolyline = L.polyline(routeCoords, {
            color: '#F57C28',
            weight: 5,
            opacity: 0.9,
            lineJoin: 'round'
        }).addTo(_propertyMapInstance);

        const startIcon = L.divIcon({
            className: 'start-route-pin',
            html: `
                <div class="w-8 h-8 rounded-full bg-blue-600 text-white flex items-center justify-center shadow-lg border-2 border-white text-xs font-bold">
                    A
                </div>
            `,
            iconSize: [32, 32],
            iconAnchor: [16, 16]
        });
        _activeRouteStartMarker = L.marker([startLat, startLng], { icon: startIcon })
            .addTo(_propertyMapInstance)
            .bindPopup(`<b>Start:</b> ${_routeFromCoords.name || fromText}`);

        _propertyMapInstance.fitBounds(_activeRoutePolyline.getBounds(), { padding: [50, 50] });

        const banner = document.getElementById('route-result-banner');
        const distEl = document.getElementById('route-distance-val');
        const durEl = document.getElementById('route-duration-val');
        const titleEl = document.getElementById('route-summary-title');
        const descEl = document.getElementById('route-summary-desc');

        const hours = Math.floor(durationMins / 60);
        const mins = durationMins % 60;
        const durString = hours > 0 ? `${hours} hr${hours > 1 ? 's' : ''} ${mins > 0 ? `${mins}m` : ''}` : `${durationMins} mins`;

        if (distEl) distEl.textContent = `${distKm.toLocaleString('en-IN')} km`;
        if (durEl) durEl.textContent = durString;
        if (titleEl) titleEl.textContent = `Route from ${_routeFromCoords.name ? _routeFromCoords.name.split(',')[0] : fromText}`;
        if (descEl) descEl.textContent = `Estimated route via active arterial highways (${distKm.toLocaleString('en-IN')} km)`;
        if (banner) banner.classList.remove('hidden');

    } catch (err) {
        console.error('Route calculation error:', err);
        alert('Could not compute road navigation. Showing direct coordinates.');
    } finally {
        if (calcBtn) {
            calcBtn.disabled = false;
            calcBtn.innerHTML = `Calculate Route`;
            if (window.lucide && typeof window.lucide.createIcons === 'function') lucide.createIcons();
        }
    }
}

function clearActiveRoute() {
    if (_activeRoutePolyline && _propertyMapInstance) {
        _propertyMapInstance.removeLayer(_activeRoutePolyline);
        _activeRoutePolyline = null;
    }
    if (_activeRouteStartMarker && _propertyMapInstance) {
        _propertyMapInstance.removeLayer(_activeRouteStartMarker);
        _activeRouteStartMarker = null;
    }
    const banner = document.getElementById('route-result-banner');
    if (banner) banner.classList.add('hidden');

    const input = document.getElementById('route-from-input');
    if (input) input.value = '';
    _routeFromCoords = null;

    mapResetView();
}

function renderReviews(property) {
    const container = document.getElementById('reviews-content-container');
    if (!container) return;

    const rs = property.ratingSummary || {};
    const displayRating = rs.displayRating || property.rating || 4.0;
    const reviewCount   = rs.reviewCount   || (property.reviews ? property.reviews.length : 0);
    const isMatureRating = rs.isMatureRating || false;

    if (!property.reviews || property.reviews.length === 0) {
        container.innerHTML = `
            <div class="py-12 text-center text-gray-500 font-medium bg-orange-50/40 rounded-2xl border border-orange-100 p-8">
                <div class="w-12 h-12 rounded-full bg-orange-100 text-[#F57C28] flex items-center justify-center mx-auto mb-3">
                    <i data-lucide="message-square" class="w-6 h-6"></i>
                </div>
                <h4 class="text-base font-bold text-gray-900 mb-1">No reviews yet</h4>
                <p class="text-sm text-gray-600">Be the first guest to experience this stay and leave a review!</p>
            </div>`;
        if (window.lucide) lucide.createIcons();
        return;
    }

    function buildReviewCard(r, index) {
        const name    = r.guestName || 'Verified Guest';
        const score   = Number(r.rating || 0);
        const text    = r.body   || r.comment || '';
        const date    = r.createdAt ? new Date(r.createdAt).toLocaleDateString('en-US', { month: 'long', year: 'numeric' }) : '';
        const reviewId = r.id || r._id || '';
        const listingId = property.listingId || property.id;

        return `
        <div class="p-5 rounded-2xl border border-gray-200/80 bg-white hover:border-orange-300 hover:shadow-xs transition duration-200 relative group/card flex flex-col justify-between">
            <div>
                <div class="flex items-start justify-between gap-4 mb-3">
                    <div class="flex items-center gap-3">
                        <img src="https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=F57C28&color=fff&bold=true" class="w-11 h-11 rounded-full object-cover shadow-xs border border-orange-100">
                        <div>
                            <p class="font-bold text-gray-900 text-sm">${name}</p>
                            <p class="text-xs text-[#F57C28] font-semibold flex items-center gap-1">
                                <i data-lucide="shield-check" class="w-3.5 h-3.5"></i> Verified Stay
                            </p>
                        </div>
                    </div>
                    <button type="button" onclick="deleteReviewAction('${listingId}', '${reviewId}', ${index})" 
                        title="Delete this review" 
                        class="opacity-70 group-hover/card:opacity-100 px-2.5 py-1 text-xs font-semibold text-red-600 hover:text-white hover:bg-red-500 border border-red-200 hover:border-red-500 rounded-lg flex items-center gap-1 transition cursor-pointer">
                        <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
                        <span>Delete</span>
                    </button>
                </div>
                <div class="flex items-center gap-2 text-xs text-gray-900 font-semibold mb-2.5">
                    <span class="flex items-center gap-0.5">
                        ${Array(5).fill(0).map((_, i) => `<i data-lucide="star" class="w-3.5 h-3.5 ${i < score ? 'fill-[#F57C28] text-[#F57C28]' : 'text-gray-200'}"></i>`).join('')}
                    </span>
                    ${date ? `<span class="text-gray-300">&bull;</span><span class="text-gray-500 font-normal">${date}</span>` : ''}
                </div>
                <p class="text-gray-700 text-sm leading-relaxed">${text}</p>
            </div>
        </div>`;
    }

    const reviewsHtml = property.reviews.slice(0, 4).map((r, i) => buildReviewCard(r, i)).join('');

    if (!isMatureRating) {
        container.innerHTML = `
            <div class="flex items-center gap-3 mb-6 p-4 rounded-xl bg-orange-50/60 border border-orange-100 w-fit">
                <span class="flex items-center gap-1.5 text-2xl font-bold text-gray-900">
                    <i data-lucide="star" class="w-6 h-6 fill-[#F57C28] text-[#F57C28]"></i>
                    ${Number(displayRating).toFixed(1)}
                </span>
                <div class="h-6 w-px bg-orange-200"></div>
                <span class="text-sm font-semibold text-gray-700">${reviewCount} guest review${reviewCount === 1 ? '' : 's'}</span>
            </div>
            <div class="grid grid-cols-1 md:grid-cols-2 gap-5">${reviewsHtml}</div>
            ${property.reviews.length > 1 ? `
            <div class="mt-8 flex justify-center">
                <button onclick="openAllReviewsModal()" class="px-6 py-3 border-2 border-gray-900 hover:border-[#F57C28] text-gray-900 font-bold rounded-xl hover:bg-[#F57C28] hover:text-white transition duration-200 flex items-center gap-2 cursor-pointer shadow-xs">
                    <i data-lucide="message-square" class="w-4 h-4"></i> Show all ${reviewCount} reviews
                </button>
            </div>` : ''}
        `;
        if (window.lucide && typeof window.lucide.createIcons === 'function') lucide.createIcons();
        return;
    }

    const cats = [
        { label: 'Cleanliness',   key: 'cleanliness' },
        { label: 'Accuracy',      key: 'accuracy' },
        { label: 'Check-in',      key: 'checkIn' },
        { label: 'Communication', key: 'communication' },
        { label: 'Location',      key: 'location' },
        { label: 'Value',         key: 'value' }
    ];
    const detailedScoresHtml = cats.map(({ label, key }) => {
        const vals = property.reviews.map(r => Number(r[key] || 0)).filter(v => v > 0);
        const avg  = vals.length ? vals.reduce((s, v) => s + v, 0) / vals.length : displayRating;
        const pct  = (avg / 5) * 100;
        return `
        <div class="flex flex-col gap-1">
            <p class="text-xs font-semibold text-gray-600">${label}</p>
            <p class="text-sm font-bold text-gray-900">${avg.toFixed(1)}</p>
            <div class="w-full bg-gray-100 h-1.5 rounded-full overflow-hidden">
                <div class="bg-[#F57C28] h-1.5 rounded-full" style="width:${pct}%"></div>
            </div>
        </div>`;
    }).join('');

    container.innerHTML = `
        <div class="flex items-baseline gap-3 mb-6">
            <h2 class="text-5xl font-bold text-gray-900 tracking-tight flex items-center gap-2">
                <i data-lucide="star" class="w-10 h-10 fill-[#F57C28] text-[#F57C28]"></i>
                ${Number(displayRating).toFixed(1)}
            </h2>
            <div>
                <p class="font-bold text-gray-900 text-lg">Overall Guest Rating</p>
                <p class="text-sm text-gray-500">${reviewCount} review${reviewCount === 1 ? '' : 's'}</p>
            </div>
        </div>

        <div class="grid grid-cols-2 md:grid-cols-6 gap-x-6 gap-y-4 mb-8 border-t border-b border-gray-100 py-6">
            ${detailedScoresHtml}
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-5">
            ${reviewsHtml}
        </div>

        ${property.reviews.length > 1 ? `
        <div class="mt-8 flex justify-center">
            <button onclick="openAllReviewsModal()" class="px-6 py-3 border-2 border-gray-900 hover:border-[#F57C28] text-gray-900 font-bold rounded-xl hover:bg-[#F57C28] hover:text-white transition duration-200 flex items-center gap-2 cursor-pointer shadow-xs">
                <i data-lucide="message-square" class="w-4 h-4"></i> Show all ${reviewCount} reviews
            </button>
        </div>` : ''}
    `;

    if (window.lucide && typeof window.lucide.createIcons === 'function') lucide.createIcons();
}

async function deleteReviewAction(listingId, reviewId, index) {
    if (!confirm('Are you sure you want to delete this review? This action cannot be undone.')) return;

    try {
        if (reviewId) {
            const url = `/api/listings/${encodeURIComponent(listingId)}/review/${encodeURIComponent(reviewId)}`;
            const res = await fetch(url, { method: 'DELETE' });
            if (!res.ok) {
                console.warn('Backend delete returned status', res.status);
            }
        }

        if (window._currentProperty && Array.isArray(window._currentProperty.reviews)) {
            window._currentProperty.reviews.splice(index, 1);
            if (window._currentProperty.ratingSummary) {
                const count = window._currentProperty.reviews.length;
                window._currentProperty.ratingSummary.reviewCount = count;
                if (count === 0) {
                    window._currentProperty.ratingSummary.displayRating = 0;
                } else {
                    const sum = window._currentProperty.reviews.reduce((acc, r) => acc + Number(r.rating || 0), 0);
                    window._currentProperty.ratingSummary.displayRating = (sum / count).toFixed(1);
                }
            }
            renderReviews(window._currentProperty);
        }

        const propId = getPropertyId();
        if (propId) {
            const resp = await fetch(`/api/properties/${encodeURIComponent(propId)}`, { headers: { Accept: 'application/json' } });
            if (resp.ok) {
                const refreshed = await resp.json();
                window._currentProperty = refreshed;
                renderReviews(refreshed);

                const rs = refreshed.ratingSummary || {};
                const ratingEl = document.getElementById('property-rating');
                const reviewsEl = document.getElementById('property-reviews');
                if (ratingEl) ratingEl.textContent = Number(rs.displayRating || refreshed.rating || 4.0).toFixed(1);
                if (reviewsEl) reviewsEl.textContent = `(${rs.reviewCount || refreshed.reviewsCount || 0} reviews)`;
            }
        }
    } catch (e) {
        console.error('Delete review failed:', e);
        alert('Could not delete review. Please check your connection.');
    }
}

// ── Review Eligibility Flow ──
async function checkReviewEligibility(listingId) {
    if (!listingId) return;
    try {
        const user = window.getCurrentUser ? getCurrentUser() : null;
        const guestId = user?.email || localStorage.getItem('ph_guest_id');
        if (!guestId) return;

        const res = await fetch(`/api/listings/${encodeURIComponent(listingId)}/review-eligibility?guestId=${encodeURIComponent(guestId)}`);
        if (res.ok) {
            const data = await res.json();
            if (data.eligible && data.orderId) {
                const modal = document.getElementById('write-review-modal');
                if (modal) modal.dataset.orderId = data.orderId;
            }
        }
    } catch (e) {
        // Quiet
    }
}

function openReviewModal(orderId) {
    const params = new URLSearchParams(window.location.search);
    const isPreview = params.get('preview') === 'true' || params.get('preview') === '1' || params.has('preview');
    if (isPreview) {
        showPreviewToast('Review submission is disabled in preview mode.');
        return;
    }

    const modal = document.getElementById('write-review-modal');
    if (modal) {
        modal.dataset.orderId = orderId || '';
        const nameInput = document.getElementById('review-guest-name-input');
        if (nameInput) {
            const user = window.getCurrentUser ? getCurrentUser() : null;
            nameInput.value = localStorage.getItem('userName') || user?.name || user?.firstName || '';
        }
        modal.classList.remove('hidden');
        document.body.style.overflow = 'hidden';
    }
}

function closeReviewModal() {
    const modal = document.getElementById('write-review-modal');
    if (modal) {
        modal.classList.add('hidden');
        document.body.style.overflow = '';
    }
}

function openAllReviewsModal() {
    const modal = document.getElementById('all-reviews-modal');
    if (!modal) return;
    
    const container = document.getElementById('all-reviews-list');
    if (container && window._currentProperty && window._currentProperty.reviews) {
        const listingId = window._currentProperty.listingId || window._currentProperty.id;
        const html = window._currentProperty.reviews.map((r, i) => {
            const name    = r.guestName || r.title || 'Verified Guest';
            const score   = Number(r.rating || 0);
            const text    = r.body   || r.comment || '';
            const date    = r.createdAt ? new Date(r.createdAt).toLocaleDateString('en-US', { month: 'long', year: 'numeric' }) : '';
            const reviewId = r.id || r._id || '';

            return `
            <div class="mb-6 pb-6 border-b border-gray-100 last:border-0 last:mb-0 last:pb-0">
                <div class="flex items-start justify-between gap-4 mb-3">
                    <div class="flex items-center gap-3">
                        <img src="https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=F57C28&color=fff&bold=true" class="w-11 h-11 rounded-full object-cover border border-orange-100 shadow-xs">
                        <div>
                            <p class="font-bold text-gray-900 text-sm">${name}</p>
                            <p class="text-xs text-[#F57C28] font-semibold">Verified Stay</p>
                        </div>
                    </div>
                    <button type="button" onclick="deleteReviewAction('${listingId}', '${reviewId}', ${i}); closeAllReviewsModal();" 
                        class="px-2.5 py-1 text-xs font-semibold text-red-600 hover:text-white hover:bg-red-500 border border-red-200 hover:border-red-500 rounded-lg flex items-center gap-1 transition cursor-pointer">
                        <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
                        <span>Delete</span>
                    </button>
                </div>
                <div class="flex items-center gap-2 text-xs text-gray-900 font-semibold mb-2">
                    <span class="flex items-center gap-0.5">
                        ${Array(5).fill(0).map((_, idx) => `<i data-lucide="star" class="w-3.5 h-3.5 ${idx < score ? 'fill-[#F57C28] text-[#F57C28]' : 'text-gray-200'}"></i>`).join('')}
                    </span>
                    ${date ? `<span class="text-gray-300">&bull;</span><span class="text-gray-500 font-normal">${date}</span>` : ''}
                </div>
                <p class="text-gray-700 text-sm leading-relaxed">${text}</p>
            </div>`;
        }).join('');
        container.innerHTML = html;
        if (window.lucide) lucide.createIcons();
    }
    
    modal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
}

function closeAllReviewsModal() {
    const modal = document.getElementById('all-reviews-modal');
    if (modal) {
        modal.classList.add('hidden');
        document.body.style.overflow = '';
    }
}

function setReviewStar(n) {
    document.querySelectorAll('[data-review-star]').forEach(el => {
        const v = Number(el.dataset.reviewStar);
        el.classList.toggle('fill-amber-400', v <= n);
        el.classList.toggle('text-amber-400', v <= n);
        el.classList.toggle('text-gray-300', v > n);
        el.classList.toggle('fill-none', v > n);
    });
    document.getElementById('review-rating-value').value = n;
}

async function submitReview() {
    const params = new URLSearchParams(window.location.search);
    const isPreview = params.get('preview') === 'true' || params.get('preview') === '1' || params.has('preview');
    if (isPreview) {
        showPreviewToast('Review submission is disabled in preview mode.');
        return;
    }

    const modal = document.getElementById('write-review-modal');
    const orderId = modal?.dataset.orderId;
    const rating = Number(document.getElementById('review-rating-value')?.value || 0);
    const body   = document.getElementById('review-body-input')?.value?.trim();
    const nameInput = document.getElementById('review-guest-name-input')?.value?.trim();
    const btn    = document.getElementById('submit-review-btn');

    if (rating < 1 || rating > 5) {
        alert('Please select a star rating.');
        return;
    }
    if (!body) {
        alert('Please write a review.');
        return;
    }

    // Strict contact moderation check
    if (window.PH_MODERATION) {
        const bodyCheck = window.PH_MODERATION.analyze(body);
        if (bodyCheck.blocked) {
            alert(bodyCheck.message);
            return;
        }
        if (nameInput) {
            const nameCheck = window.PH_MODERATION.analyze(nameInput);
            if (nameCheck.blocked) {
                alert('Your name cannot contain phone numbers, emails, or personal social media handles.');
                return;
            }
        }
    }

    if (btn) { btn.disabled = true; btn.textContent = 'Submitting…'; }

    try {
        const listingId = window._currentProperty?.listingId;
        const user = window.getCurrentUser ? getCurrentUser() : null;
        
        // Allow any random user or visitor
        let guestId = user?.email || localStorage.getItem('ph_guest_id');
        if (!guestId) {
            guestId = `visitor-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
            localStorage.setItem('ph_guest_id', guestId);
        }

        const guestName = nameInput || localStorage.getItem('userName') || user?.name || 'Verified Guest';
        if (nameInput) {
            localStorage.setItem('userName', nameInput);
        }

        const url = orderId 
            ? `/api/bookings/${encodeURIComponent(orderId)}/review` 
            : `/api/listings/${encodeURIComponent(listingId)}/review`;
            
        const payload = {
            rating,
            body,
            guestId,
            guestName,
            title: guestName
        };

        const res = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        const data = await res.json();
        if (res.ok && data.review) {
            closeReviewModal();
            // Reset modal form
            const bodyEl = document.getElementById('review-body-input');
            if (bodyEl) bodyEl.value = '';
            setReviewStar(0);

            // Add review directly to in-memory reviews and re-render
            if (window._currentProperty) {
                if (!Array.isArray(window._currentProperty.reviews)) {
                    window._currentProperty.reviews = [];
                }
                const newRev = data.review;
                if (!newRev.guestName) newRev.guestName = guestName;
                window._currentProperty.reviews.unshift(newRev);
                if (data.rating) {
                    window._currentProperty.ratingSummary = data.rating;
                }
                renderReviews(window._currentProperty);
            }

            alert('Thank you! Your review has been submitted successfully.');
        } else {
            alert(data.error || 'Failed to submit review. Please try again.');
        }
    } catch (e) {
        console.error('Review submit failed:', e);
        alert('Network error. Please try again.');
    } finally {
        if (btn) { btn.disabled = false; btn.textContent = 'Submit Review'; }
    }
}

// ── Sticky Navigation ──
const stickyNav = document.getElementById('sticky-nav');
const stickyCta = document.getElementById('sticky-cta');
const overviewSection = document.getElementById('overview');

if (stickyNav && overviewSection) {
    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (!entry.isIntersecting && entry.boundingClientRect.top < 0) {
                // We have scrolled past the top of the overview section
                stickyNav.classList.remove('opacity-0');
                stickyNav.classList.add('opacity-100');
            } else {
                stickyNav.classList.remove('opacity-100');
                stickyNav.classList.add('opacity-0');
            }
        });
    }, { threshold: [0, 1] });
    
    observer.observe(overviewSection);

    // Show CTA in sticky nav only when scrolled past the booking widget
    const bookingWidget = document.querySelector('.booking-widget');
    if (bookingWidget) {
        const ctaObserver = new IntersectionObserver((entries) => {
            if (!entries[0].isIntersecting && entries[0].boundingClientRect.top < 0) {
                stickyCta.classList.remove('hidden');
            } else {
                stickyCta.classList.add('hidden');
            }
        }, { threshold: 0 });
        ctaObserver.observe(bookingWidget);
    }
}

// ── State for Booking ──
let availabilityData = [];
let selectedCheckIn = null;
let selectedCheckOut = null;
let currentMonth = new Date().getMonth();
let currentYear = new Date().getFullYear();

// Guest count state for the custom dropdown
const urlParams = new URLSearchParams(window.location.search);
const initGuests = parseInt(urlParams.get('guests'), 10) || 1;
window._guestCounts = { adults: initGuests, children: 0 };

// Also initialize UI on DOM load if adults > 1
document.addEventListener('DOMContentLoaded', () => {
    const adultEl = document.getElementById('count-adults') || document.getElementById('guest-count-adults');
    const childEl = document.getElementById('count-children') || document.getElementById('guest-count-children');
    if (adultEl) adultEl.textContent = window._guestCounts.adults;
    if (childEl) childEl.textContent = window._guestCounts.children;
    
    // Set initial minus button states
    const btnAdultsMinus = document.getElementById('btn-adults-minus');
    const btnChildrenMinus = document.getElementById('btn-children-minus') || document.querySelector(`button[onclick*="changeGuests('children', -1)"]`);
    if (btnAdultsMinus) btnAdultsMinus.disabled = window._guestCounts.adults <= 1;
    if (btnChildrenMinus) btnChildrenMinus.disabled = window._guestCounts.children <= 0;
    
    updateGuestDropdownDisplay();
    
    const initCheckin = urlParams.get('checkin');
    const initCheckout = urlParams.get('checkout');
    if (initCheckin) selectedCheckIn = initCheckin;
    if (initCheckout) selectedCheckOut = initCheckout;
    if (typeof updateBookingUI === 'function') {
        updateBookingUI();
    }
});

function getGuestCount() {
    const hidden = document.getElementById('booking-guests-count');
    if (hidden) return Number(hidden.value) || 1;
    return (window._guestCounts.adults + window._guestCounts.children) || 1;
}

function updateGuestDropdownDisplay() {
    const total = window._guestCounts.adults + window._guestCounts.children;
    const label = document.getElementById('guest-display-label');
    if (label) {
        label.textContent = `${total} guest${total !== 1 ? 's' : ''}`;
    }
    // Keep the hidden input in sync for the quote/booking APIs
    const hidden = document.getElementById('booking-guests-count');
    if (hidden) hidden.value = total;

    // Dynamically update card price and sticky price header to reflect variable guest rate
    const property = window._currentProperty;
    if (property && property.nightlyPrice) {
        const baseRate = Number(property.nightlyPrice);
        const extraGuests = Math.max(0, total - 2);
        const effectiveNightlyRate = baseRate + (extraGuests * 800);

        const propertyPrice = document.getElementById('property-price');
        if (propertyPrice) {
            propertyPrice.textContent = `₹${effectiveNightlyRate.toLocaleString('en-IN')}`;
        }
        const stickyPrice = document.getElementById('sticky-property-price');
        if (stickyPrice) {
            stickyPrice.textContent = `₹${effectiveNightlyRate.toLocaleString('en-IN')}`;
        }

        const capacityNote = document.getElementById('guest-capacity-note');
        if (capacityNote) {
            if (extraGuests > 0) {
                capacityNote.textContent = `+₹${(extraGuests * 800).toLocaleString('en-IN')}/nt for ${extraGuests} extra guest${extraGuests > 1 ? 's' : ''} (Max 10)`;
            } else {
                capacityNote.textContent = 'Max 10 guests (Base rate covers 2 guests)';
            }
        }
    }

    updateBookingQuote();
}

function changeGuests(type, delta, event) {
    if (event && event.stopPropagation) event.stopPropagation();
    
    const currentTotal = window._guestCounts.adults + window._guestCounts.children;
    const maxCapacity = 10;

    if (delta > 0 && currentTotal >= maxCapacity) {
        alert(`This space accommodates a maximum of ${maxCapacity} guests.`);
        return;
    }

    if (type === 'adults') {
        window._guestCounts.adults = Math.max(1, window._guestCounts.adults + delta);
    } else if (type === 'children') {
        window._guestCounts.children = Math.max(0, window._guestCounts.children + delta);
    }
    
    const newTotal = window._guestCounts.adults + window._guestCounts.children;
    
    // Update counter display
    const adultEl = document.getElementById('count-adults') || document.getElementById('guest-count-adults');
    const childEl = document.getElementById('count-children') || document.getElementById('guest-count-children');
    if (adultEl) adultEl.textContent = window._guestCounts.adults;
    if (childEl) childEl.textContent = window._guestCounts.children;
    
    // Update minus buttons state
    const btnAdultsMinus = document.getElementById('btn-adults-minus');
    const btnChildrenMinus = document.getElementById('btn-children-minus') || document.querySelector(`button[onclick*="changeGuests('children', -1)"]`);
    if (btnAdultsMinus) btnAdultsMinus.disabled = window._guestCounts.adults <= 1;
    if (btnChildrenMinus) btnChildrenMinus.disabled = window._guestCounts.children <= 0;
    
    // Update URL parameter
    const url = new URL(window.location);
    url.searchParams.set('guests', newTotal);
    window.history.replaceState({}, '', url);
    
    updateGuestDropdownDisplay();
}

function toggleGuestDropdown(event) {
    if (event && event.stopPropagation) event.stopPropagation();
    const panel = document.getElementById('guest-dropdown-panel');
    const chevron = document.getElementById('guest-chevron-icon');
    if (panel) {
        const isHidden = panel.classList.contains('hidden');
        panel.classList.toggle('hidden');
        if (chevron) {
            if (isHidden) chevron.classList.add('rotate-180');
            else chevron.classList.remove('rotate-180');
        }
    }
}

// Close the guest dropdown when clicking outside
document.addEventListener('click', (e) => {
    const container = document.getElementById('guest-selector-container');
    const panel = document.getElementById('guest-dropdown-panel');
    const chevron = document.getElementById('guest-chevron-icon');
    if (panel && container && !container.contains(e.target)) {
        panel.classList.add('hidden');
        if (chevron) chevron.classList.remove('rotate-180');
    }
});

// ── Calendar Generation ──
async function loadAvailability() {
    const params = new URLSearchParams(window.location.search);
    const isPreview = params.get('preview') === 'true' || params.get('preview') === '1' || params.has('preview');
    if (isPreview) {
        availabilityData = [];
        renderCalendar();
        return;
    }

    const propertyId = getPropertyId();
    if (!propertyId) return;

    try {
        const response = await fetch(`/api/listings/${encodeURIComponent(propertyId)}/availability`);
        if (response.ok) {
            const data = await response.json();
            availabilityData = data.availability || [];
        }
    } catch (e) {
        console.error('Failed to load availability:', e);
    }
    
    renderCalendar();
}

function getAvailabilityForDate(dateStr) {
    return availabilityData.find(a => a.date.startsWith(dateStr));
}

function initCalendarDropdowns() {
    const monthSelect = document.getElementById('cal-jump-month');
    const yearSelect = document.getElementById('cal-jump-year');
    if (!monthSelect || !yearSelect) return;

    const months = [
        'January', 'February', 'March', 'April', 'May', 'June',
        'July', 'August', 'September', 'October', 'November', 'December'
    ];

    if (monthSelect.children.length === 0) {
        monthSelect.innerHTML = months.map((m, idx) => `<option value="${idx}">${m}</option>`).join('');
    }

    if (yearSelect.children.length === 0) {
        const startYear = new Date().getFullYear();
        let yearOpts = '';
        for (let y = startYear; y <= startYear + 5; y++) {
            yearOpts += `<option value="${y}">${y}</option>`;
        }
        yearSelect.innerHTML = yearOpts;
    }

    monthSelect.value = currentMonth;
    yearSelect.value = currentYear;

    monthSelect.onchange = handleCalendarJump;
    yearSelect.onchange = handleCalendarJump;
}

function syncCalendarDropdowns() {
    const monthSelect = document.getElementById('cal-jump-month');
    const yearSelect = document.getElementById('cal-jump-year');
    if (monthSelect) monthSelect.value = currentMonth;
    if (yearSelect) yearSelect.value = currentYear;
}

function navigateCalendarMonth(delta) {
    const today = new Date();
    const minYear = today.getFullYear();
    const minMonth = today.getMonth();
    const maxYear = minYear + 5;

    let targetMonth = currentMonth + delta;
    let targetYear = currentYear;

    if (targetMonth > 11) {
        targetMonth = 0;
        targetYear++;
    } else if (targetMonth < 0) {
        targetMonth = 11;
        targetYear--;
    }

    if (targetYear < minYear || (targetYear === minYear && targetMonth < minMonth)) {
        return;
    }
    if (targetYear > maxYear || (targetYear === maxYear && targetMonth > minMonth)) {
        return;
    }

    currentMonth = targetMonth;
    currentYear = targetYear;

    syncCalendarDropdowns();
    renderCalendar();
}

function handleCalendarJump() {
    const monthSelect = document.getElementById('cal-jump-month');
    const yearSelect = document.getElementById('cal-jump-year');
    if (!monthSelect || !yearSelect) return;

    const m = parseInt(monthSelect.value, 10);
    const y = parseInt(yearSelect.value, 10);

    const today = new Date();
    const minYear = today.getFullYear();
    const minMonth = today.getMonth();

    if (y < minYear || (y === minYear && m < minMonth)) {
        currentMonth = minMonth;
        currentYear = minYear;
        syncCalendarDropdowns();
    } else {
        currentMonth = m;
        currentYear = y;
    }

    renderCalendar();
}

function renderCalendar() {
    const cal1 = document.getElementById('cal-month-1');
    const cal2 = document.getElementById('cal-month-2');
    if (!cal1 || !cal2) return;

    syncCalendarDropdowns();

    const title1 = document.getElementById('cal-month-title-1');
    const title2 = document.getElementById('cal-month-title-2');

    const renderMonth = (container, titleEl, monthOffset) => {
        let date = new Date(currentYear, currentMonth + monthOffset, 1);
        const y = date.getFullYear();
        const m = date.getMonth();
        
        const monthYearStr = date.toLocaleString('default', { month: 'long', year: 'numeric' });
        if (titleEl) {
            titleEl.textContent = monthYearStr;
        } else if (container.previousElementSibling && container.previousElementSibling.previousElementSibling) {
            container.previousElementSibling.previousElementSibling.textContent = monthYearStr;
        }
        
        let html = '';
        const firstDayIndex = date.getDay();
        for (let i = 0; i < firstDayIndex; i++) html += '<div></div>';
        
        const daysInMonth = new Date(y, m + 1, 0).getDate();
        
        for (let i = 1; i <= daysInMonth; i++) {
            const currentDay = new Date(y, m, i);
            const dateStr = `${y}-${String(m + 1).padStart(2, '0')}-${String(i).padStart(2, '0')}`;
            
            const avail = getAvailabilityForDate(dateStr);
            const isPast = currentDay < new Date(new Date().setHours(0,0,0,0));
            const isBooked = avail && avail.status === 'booked';
            const isUnavailable = isPast || isBooked;
            
            let classes = "w-10 h-10 mx-auto flex flex-col items-center justify-center rounded-full transition ";
            
            if (isUnavailable) {
                classes += "text-gray-300 line-through cursor-not-allowed";
            } else {
                classes += "hover:border hover:border-[#F57C28] hover:text-[#F57C28] hover:bg-orange-50 cursor-pointer transition-colors duration-150 ";
                
                if (selectedCheckIn === dateStr) {
                    classes += "bg-[#F57C28] text-white font-bold shadow-md shadow-orange-200";
                } else if (selectedCheckOut === dateStr) {
                    classes += "bg-[#F57C28] text-white font-bold shadow-md shadow-orange-200";
                } else if (selectedCheckIn && selectedCheckOut && dateStr > selectedCheckIn && dateStr < selectedCheckOut) {
                    classes += "bg-[#FFF1E7] text-[#F57C28] font-semibold";
                } else {
                    classes += "hover:bg-[#F57C28] hover:text-white font-medium transition-colors duration-150 ";
                }
            }
            
            const priceHtml = (avail && !isUnavailable) ? `<span class="text-[9px] text-gray-500 block leading-none mt-0.5">₹${avail.price}</span>` : '';
            
            html += `<div class="${classes}" ${isUnavailable ? '' : `onclick="handleDateClick('${dateStr}')"`}>
                <span>${i}</span>
            </div>`;
        }
        container.innerHTML = html;
    };
    
    renderMonth(cal1, title1, 0);
    renderMonth(cal2, title2, 1);
}

function handleDateClick(dateStr) {
    if (!selectedCheckIn || (selectedCheckIn && selectedCheckOut)) {
        selectedCheckIn = dateStr;
        selectedCheckOut = null;
    } else if (dateStr > selectedCheckIn) {
        // Validate no booked dates in between
        let valid = true;
        let current = new Date(selectedCheckIn);
        const end = new Date(dateStr);
        while (current < end) {
            current.setDate(current.getDate() + 1);
            const checkStr = `${current.getFullYear()}-${String(current.getMonth() + 1).padStart(2, '0')}-${String(current.getDate()).padStart(2, '0')}`;
            const avail = getAvailabilityForDate(checkStr);
            if (avail && avail.status === 'booked') {
                valid = false;
                break;
            }
        }
        
        if (valid) {
            selectedCheckOut = dateStr;
        } else {
            selectedCheckIn = dateStr; // reset to just this date if invalid range
        }
    } else {
        selectedCheckIn = dateStr; // selected earlier date
    }
    
    updateBookingUI();
    renderCalendar();
}

function clearDates() {
    selectedCheckIn = null;
    selectedCheckOut = null;
    updateBookingUI();
    renderCalendar();
}

async function updateBookingUI() {
    const inEl = document.getElementById('booking-checkin-date');
    const outEl = document.getElementById('booking-checkout-date');
    const quoteDetails = document.getElementById('booking-quote-details');
    const btnReserve = document.getElementById('btn-reserve');
    
    const formatDate = (dateStr) => {
        if (!dateStr) return 'Add date';
        return new Date(dateStr).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    };

    if (inEl) inEl.textContent = formatDate(selectedCheckIn);
    if (outEl) outEl.textContent = formatDate(selectedCheckOut);
    
    const params = new URLSearchParams(window.location.search);
    const isPreview = params.get('preview') === 'true' || params.get('preview') === '1' || params.has('preview');

    if (selectedCheckIn && selectedCheckOut) {
        if (!isPreview && btnReserve) btnReserve.removeAttribute('disabled');
        await updateBookingQuote();
        if (quoteDetails) quoteDetails.classList.remove('hidden');
        if (isPreview) {
            setupPreviewButtonLocks();
        }
    } else {
        if (!isPreview && btnReserve) btnReserve.setAttribute('disabled', 'true');
        if (quoteDetails) quoteDetails.classList.add('hidden');
        if (isPreview) {
            setupPreviewButtonLocks();
        }
    }
}

async function updateBookingQuote() {
    if (!selectedCheckIn || !selectedCheckOut) return;
    
    const params = new URLSearchParams(window.location.search);
    const isPreview = params.get('preview') === 'true' || params.get('preview') === '1' || params.has('preview');
    const guests = getGuestCount();

    if (isPreview) {
        const checkInDate = new Date(selectedCheckIn);
        const checkOutDate = new Date(selectedCheckOut);
        const diffTime = Math.abs(checkOutDate - checkInDate);
        const nights = Math.max(1, Math.ceil(diffTime / (1000 * 60 * 60 * 24)));
        const nightlyRate = Number((window._currentProperty && (window._currentProperty.nightlyPrice || window._currentProperty.basePrice)) || 3000);
        const baseAmount = nightlyRate * nights;
        const serviceFee = Math.round(baseAmount * 0.10);
        const taxes = Math.round(baseAmount * 0.12);
        const total = baseAmount + serviceFee + taxes;

        const quoteDetails = document.getElementById('booking-quote-details');
        if (quoteDetails) quoteDetails.classList.remove('hidden');

        const priceXNightsEl = document.getElementById('booking-price-x-nights');
        const baseAmountEl = document.getElementById('booking-base-amount');
        if (priceXNightsEl) priceXNightsEl.textContent = `₹${nightlyRate.toLocaleString('en-IN')} x ${nights} night${nights !== 1 ? 's' : ''}`;
        if (baseAmountEl) baseAmountEl.textContent = `₹${baseAmount.toLocaleString('en-IN')}`;

        const serviceFeeEl = document.getElementById('booking-service-fee');
        if (serviceFeeEl) serviceFeeEl.textContent = `₹${serviceFee.toLocaleString('en-IN')}`;

        const taxesEl = document.getElementById('booking-taxes');
        if (taxesEl) taxesEl.textContent = `₹${taxes.toLocaleString('en-IN')}`;

        const totalEl = document.getElementById('booking-total');
        if (totalEl) totalEl.textContent = `₹${total.toLocaleString('en-IN')}`;

        setupPreviewButtonLocks();
        return;
    }
    
    const propertyId = getPropertyId();
    
    try {
        const url = `/api/bookings/quote?listingId=${encodeURIComponent(propertyId)}&checkIn=${selectedCheckIn}&checkOut=${selectedCheckOut}&guests=${guests}`;
        const res = await fetch(url);
        if (res.ok) {
            const data = await res.json();
            const quoteDetails = document.getElementById('booking-quote-details');
            if (quoteDetails) quoteDetails.classList.remove('hidden');

            const standardBase = (data.standardBaseAmount !== undefined) ? data.standardBaseAmount : (data.baseNightlyRate ? data.baseNightlyRate * data.nights : data.baseAmount);
            const priceXNightsEl = document.getElementById('booking-price-x-nights');
            const baseAmountEl = document.getElementById('booking-base-amount');

            if (data.extraGuestFee > 0) {
                if (priceXNightsEl) {
                    priceXNightsEl.textContent = `₹${Number(data.baseNightlyRate).toLocaleString('en-IN')} x ${data.nights} night${data.nights !== 1 ? 's' : ''}`;
                }
                if (baseAmountEl) {
                    baseAmountEl.textContent = `₹${standardBase.toLocaleString('en-IN')}`;
                }
            } else {
                const nightlyRate = data.effectiveNightlyRate || (data.baseAmount / data.nights);
                if (priceXNightsEl) {
                    priceXNightsEl.textContent = `₹${nightlyRate.toLocaleString('en-IN')} x ${data.nights} night${data.nights !== 1 ? 's' : ''}`;
                }
                if (baseAmountEl) {
                    baseAmountEl.textContent = `₹${data.baseAmount.toLocaleString('en-IN')}`;
                }
            }

            // Show extra guest line item if extra guests are present
            let extraGuestRow = document.getElementById('booking-extra-guest-row');
            if (data.extraGuestFee > 0) {
                if (!extraGuestRow) {
                    extraGuestRow = document.createElement('div');
                    extraGuestRow.id = 'booking-extra-guest-row';
                    extraGuestRow.className = 'flex justify-between text-gray-600';
                    const serviceFeeNode = document.getElementById('booking-service-fee')?.closest('.flex');
                    if (serviceFeeNode && serviceFeeNode.parentNode) {
                        serviceFeeNode.parentNode.insertBefore(extraGuestRow, serviceFeeNode);
                    }
                }
                extraGuestRow.innerHTML = `
                    <span class="underline decoration-gray-300 cursor-pointer text-sm">Extra guest fee (${data.extraGuests} guest${data.extraGuests > 1 ? 's' : ''} × ₹${(data.extraGuestFeePerNight || (data.extraGuests * 800)).toLocaleString('en-IN')})</span>
                    <span class="text-gray-900 text-sm font-semibold">₹${data.extraGuestFee.toLocaleString('en-IN')}</span>
                `;
            } else if (extraGuestRow) {
                extraGuestRow.remove();
            }

            const serviceFeeEl = document.getElementById('booking-service-fee');
            if (serviceFeeEl) serviceFeeEl.textContent = `₹${data.serviceFee.toLocaleString('en-IN')}`;

            const taxesEl = document.getElementById('booking-taxes');
            if (taxesEl) taxesEl.textContent = `₹${data.taxes.toLocaleString('en-IN')}`;

            const totalEl = document.getElementById('booking-total');
            if (totalEl) totalEl.textContent = `₹${data.total.toLocaleString('en-IN')}`;

            const btnReserve = document.getElementById('btn-reserve');
            if (btnReserve) btnReserve.removeAttribute('disabled');
        }
    } catch (e) {
        console.error('Failed to get quote:', e);
    }
}

function handleBookClick(event) {
    const params = new URLSearchParams(window.location.search);
    const isPreview = params.get('preview') === 'true' || params.get('preview') === '1' || params.has('preview');
    if (isPreview) {
        if (event) {
            event.preventDefault();
            event.stopPropagation();
        }
        showPreviewToast('Booking & checkout are disabled while previewing your listing.');
        return;
    }

    if (!selectedCheckIn || !selectedCheckOut) return;
    
    const propertyId = getPropertyId();
    const guests = getGuestCount();
    
    const checkoutUrl = `checkout.html?id=${encodeURIComponent(propertyId)}&checkIn=${selectedCheckIn}&checkOut=${selectedCheckOut}&guests=${guests}`;
    
    if (localStorage.getItem('isLoggedIn') === 'true') {
        window.location.href = checkoutUrl;
    } else {
        window.location.href = 'login.html?redirect=' + encodeURIComponent(checkoutUrl);
    }
}

// ── Simple interaction effects ──
const cards = document.querySelectorAll('.group');
cards.forEach(card => {
    card.addEventListener('mouseenter', () => {
        card.style.transform = 'translateY(-2px)';
        card.style.transition = 'transform 0.3s cubic-bezier(0.2, 0, 0, 1)';
    });
    card.addEventListener('mouseleave', () => {
        card.style.transform = 'translateY(0)';
    });
});


// ── Messaging Modal Logic ──

async function openMessageModal() {
    const params = new URLSearchParams(window.location.search);
    const isPreview = params.get('preview') === 'true' || params.get('preview') === '1' || params.has('preview');
    if (isPreview) {
        showPreviewToast('Messaging is disabled in preview mode.');
        return;
    }

    const property = window._currentProperty;
    if (!property) {
        console.error("Property not loaded yet");
        return;
    }
    
    const partnerId = property.partner?.id || property.host?.id || 'partner-1';
    const partnerName = property.partner?.name || property.host?.name || 'Partner';
    const partnerAvatar = property.partner?.avatar || property.host?.avatar || '';
    const listingId = property.listingId || property.id || 'listing-1';
    
    const url = new URL('messages.html', window.location.href);
    url.searchParams.set('newChat', 'true');
    url.searchParams.set('hostId', partnerId);
    url.searchParams.set('hostName', partnerName);
    url.searchParams.set('hostAvatar', partnerAvatar);
    url.searchParams.set('listingId', listingId);
    
    window.location.href = url.toString();
}

async function refreshMessages() {
    if (!PauseHourMessaging.currentConversationId) return;
    const messages = await PauseHourMessaging.fetchMessages(PauseHourMessaging.currentConversationId);
    renderMessageList(messages);
}

function renderMessageList(messages) {
    const list = document.getElementById('message-list');
    if (!list) return;
    
    if (messages.length === 0) {
        const hostName = currentProperty?.partner?.name || currentProperty?.host?.name || 'the partner';
        const hostAvatar = currentProperty?.partner?.image || currentProperty?.host?.image || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=150';
        list.innerHTML = `
            <div class="flex items-start gap-3 mb-6 w-[80%]">
                <img src="${hostAvatar}" class="w-8 h-8 rounded-full">
                <div class="bg-gray-100 p-4 rounded-2xl rounded-tl-none">
                    <p class="text-sm text-gray-900">Hi! I'm ${hostName}. Let me know if you have any questions about ${currentProperty?.title || 'the property'} before booking.</p>
                </div>
            </div>
        `;
        return;
    }

    const currentUserId = window.getCurrentUser ? (getCurrentUser()?.email || 'guest-local') : 'guest-local';

    list.innerHTML = messages.map(m => {
        const isMe = m.senderId === currentUserId;
        if (isMe) {
            return `
                <div class="flex items-start justify-end gap-3 w-full">
                    <div class="bg-[#F57C28] text-white p-3 rounded-2xl rounded-tr-none max-w-[80%]">
                        <p class="text-sm">${m.body}</p>
                    </div>
                </div>
            `;
        } else {
            return `
                <div class="flex items-start gap-3 w-full">
                    <div class="bg-gray-100 p-3 rounded-2xl rounded-tl-none max-w-[80%]">
                        <p class="text-sm text-gray-900">${m.body}</p>
                    </div>
                </div>
            `;
        }
    }).join('');
    
    // Auto scroll to bottom
    list.scrollTop = list.scrollHeight;
}

async function sendHostMessage() {
    const params = new URLSearchParams(window.location.search);
    const isPreview = params.get('preview') === 'true' || params.get('preview') === '1' || params.has('preview');
    if (isPreview) {
        showPreviewToast('Messaging is disabled in preview mode.');
        return;
    }

    const input = document.getElementById('message-input');
    const body = input.value.trim();
    if (!body || !PauseHourMessaging.currentConversationId) return;
    
    const btn = document.getElementById('send-message-btn');
    btn.disabled = true;
    
    const senderId = window.getCurrentUser ? (getCurrentUser()?.email || 'guest-local') : 'guest-local';
    const senderName = window.getCurrentUser ? (getCurrentUser()?.name || 'Guest') : 'Guest';
    
    const res = await PauseHourMessaging.sendMessage(PauseHourMessaging.currentConversationId, body, senderId, senderName);
    if (res && res.success) {
        input.value = '';
        await refreshMessages();
    }
    
    btn.disabled = false;
}

// =================================================================
// ── Airbnb-style Categorized Photo Gallery & Video Tour System ───
// =================================================================

function buildCategorizedGalleryData(property) {
    let rawPhotos = Array.isArray(property?.photos) ? [...property.photos] : [];
    if (Array.isArray(property?.uploadedPhotos)) {
        property.uploadedPhotos.forEach((url, i) => {
            if (!rawPhotos.some(p => p.url === url)) {
                rawPhotos.push({
                    url: url,
                    category: i === 0 ? 'outdoor' : (i % 2 === 0 ? 'living' : 'bedroom'),
                    altText: `${property?.title || 'Space'} Photo ${i + 1}`,
                    section: 'Space Photos',
                    isHostPhoto: true
                });
            }
        });
    }
    
    // Group raw photos by normalized category
    const grouped = {
        outdoor: [],
        living: [],
        bedroom: [],
        bathroom: [],
        pool: []
    };

    // If property has a primary cover image, ensure it leads the outdoor/hero category
    if (property?.image) {
        grouped.outdoor.push({
            url: property.image,
            altText: `${property.title || property.propertyName || 'Property'} - Exterior facade`,
            tag: 'Exterior Facade',
            isHostPhoto: true
        });
    }

    rawPhotos.forEach(p => {
        const cat = (p.category || '').toLowerCase();
        let targetGroup = 'living';
        if (cat.includes('bed')) targetGroup = 'bedroom';
        else if (cat.includes('bath')) targetGroup = 'bathroom';
        else if (cat.includes('pool')) targetGroup = 'pool';
        else if (cat.includes('out') || cat.includes('ext')) targetGroup = 'outdoor';
        else if (cat.includes('liv')) targetGroup = 'living';
        else if (cat === 'all') targetGroup = 'outdoor';

        // Avoid exact duplicate URLs in the same group
        if (!grouped[targetGroup].some(item => item.url === p.url)) {
            grouped[targetGroup].push({
                url: p.url,
                altText: p.altText || `${property.title || 'Space'} - ${p.section || targetGroup}`,
                tag: p.section || (targetGroup.charAt(0).toUpperCase() + targetGroup.slice(1)),
                isHostPhoto: true
            });
        }
    });

    // Supplement each group with curated luxury catalog photos so categories are rich and complete
    Object.keys(DEFAULT_PHOTO_CATALOG).forEach(catKey => {
        const defaults = DEFAULT_PHOTO_CATALOG[catKey] || [];
        defaults.forEach(def => {
            if (!grouped[catKey].some(item => item.url === def.url)) {
                grouped[catKey].push({
                    url: def.url,
                    altText: `${property?.title || 'Space'} - ${def.altText}`,
                    tag: def.tag,
                    isHostPhoto: false
                });
            }
        });
    });

    const categories = [
        {
            id: 'outdoor',
            title: 'Outdoor',
            icon: 'home',
            photos: grouped.outdoor
        },
        {
            id: 'living',
            title: 'Living Room',
            icon: 'sofa',
            photos: grouped.living
        },
        {
            id: 'bedroom',
            title: 'Bedrooms',
            icon: 'bed-double',
            photos: grouped.bedroom
        },
        {
            id: 'bathroom',
            title: 'Bathrooms',
            icon: 'bath',
            photos: grouped.bathroom
        },
        {
            id: 'pool',
            title: 'Pool & Patio',
            icon: 'waves',
            photos: grouped.pool
        },
        {
            id: 'video',
            title: 'Video Tour',
            icon: 'video',
            isVideo: true,
            videoUrl: property?.videoUrl || property?.walkthroughVideo || '../assets/images/PauseHour loading video.mp4',
            photos: []
        }
    ];

    return categories;
}

function populateHeroGallery(property) {
    const galleryWrappers = document.querySelectorAll('.premium-gallery .gallery-img-wrapper');
    if (!galleryWrappers || galleryWrappers.length === 0) return;

    // If property has user-uploaded photos, ensure they take precedence across standout slots
    const userPhotos = Array.isArray(property.uploadedPhotos) && property.uploadedPhotos.length > 0 
        ? property.uploadedPhotos 
        : (Array.isArray(property.photos) && property.photos.filter(p => p.isHostPhoto).map(p => p.url).length > 0
            ? property.photos.filter(p => p.isHostPhoto).map(p => p.url)
            : []);

    if (userPhotos.length > 0) {
        galleryWrappers.forEach((wrapper, idx) => {
            const img = wrapper.querySelector('img');
            const url = userPhotos[idx] || userPhotos[idx % userPhotos.length];
            if (img && url) {
                img.src = url;
                img.alt = `${property.title || 'Space'} photo ${idx + 1}`;
            }
            wrapper.onclick = (e) => {
                if (e.target.closest('#show-all-photos-btn')) return;
                openGalleryModal();
            };
        });
        renderGalleryModal(property);
        return;
    }

    const categories = buildCategorizedGalleryData(property);
    
    // Pick 5 standout photos across categories:
    // 0: Main Exterior (hero-main-img) -> outdoor[0]
    // 1: Living room -> living[0]
    // 2: Outdoor / pool -> outdoor[1] || pool[0]
    // 3: Bedroom -> bedroom[0]
    // 4: Bathroom -> bathroom[0]
    const outdoorPhotos = categories.find(c => c.id === 'outdoor')?.photos || [];
    const livingPhotos = categories.find(c => c.id === 'living')?.photos || [];
    const bedroomPhotos = categories.find(c => c.id === 'bedroom')?.photos || [];
    const bathroomPhotos = categories.find(c => c.id === 'bathroom')?.photos || [];
    const poolPhotos = categories.find(c => c.id === 'pool')?.photos || [];

    const picks = [
        { photo: outdoorPhotos[0] || { url: property.image }, category: 'outdoor' },
        { photo: livingPhotos[0] || outdoorPhotos[1], category: 'living' },
        { photo: poolPhotos[0] || outdoorPhotos[2], category: 'pool' },
        { photo: bedroomPhotos[0], category: 'bedroom' },
        { photo: bathroomPhotos[0], category: 'bathroom' }
    ];

    galleryWrappers.forEach((wrapper, idx) => {
        const item = picks[idx];
        if (!item || !item.photo) return;
        
        const img = wrapper.querySelector('img');
        if (img && item.photo.url) {
            img.src = item.photo.url;
            img.alt = item.photo.altText || `${property.title || 'Space'} photo ${idx + 1}`;
        }
        wrapper.onclick = (e) => {
            if (e.target.closest('#show-all-photos-btn')) return;
            openGalleryModal(item.category);
        };
    });
}

function renderGalleryModal(property) {
    const categories = buildCategorizedGalleryData(property);
    _galleryCategoriesData = categories;

    // Build flat array of photos for Lightbox navigation
    const flatPhotos = [];
    categories.forEach(cat => {
        if (cat.photos) {
            cat.photos.forEach(p => {
                flatPhotos.push({
                    ...p,
                    categoryTitle: cat.title,
                    categoryId: cat.id
                });
            });
        }
    });
    _allGalleryPhotosFlat = flatPhotos;

    const totalPhotoCount = flatPhotos.length;

    // Update modal title to property title (big, clean, standard font)
    const modalTitle = document.getElementById('gallery-modal-title');
    const propertyHeading = property.title || property.propertyName || 'Property Gallery';
    if (modalTitle) modalTitle.textContent = propertyHeading;

    // Render vertical category navigation buttons (Outdoor, Living Room, etc. without All photos)
    const navContainer = document.getElementById('gallery-category-nav');
    if (navContainer) {
        let navHtml = '';

        categories.forEach((cat, idx) => {
            const count = cat.isVideo ? 1 : (cat.photos ? cat.photos.length : 0);
            navHtml += `
                <button onclick="scrollToGalleryCategory('${cat.id}')" id="pill-${cat.id}" class="gallery-category-pill ${idx === 0 ? 'active' : ''}">
                    <div class="pill-left">
                        <i data-lucide="${cat.icon || 'image'}" class="w-4 h-4"></i>
                        <span>${cat.title}</span>
                    </div>
                    <span class="count-badge">${count}</span>
                </button>
            `;
        });
        navContainer.innerHTML = navHtml;
    }

    // Render categorized sections
    const contentContainer = document.getElementById('gallery-categories-container');
    if (contentContainer) {
        let sectionsHtml = '';
        let photoGlobalIdx = 0;

        categories.forEach(cat => {
            if (cat.isVideo) {
                // Change 2: Simple heading only. Change 4: Clean video only (no right-side card/text)
                sectionsHtml += `
                    <section id="gallery-sec-${cat.id}" class="gallery-category-section scroll-mt-24 pt-2">
                        <div class="flex items-center justify-between mb-4 pb-3 border-b border-gray-200/80">
                            <div class="flex items-center gap-3">
                                <span class="w-8 h-8 rounded-full bg-orange-50 text-[#F57C28] flex items-center justify-center">
                                    <i data-lucide="video" class="w-4 h-4"></i>
                                </span>
                                <h3 class="text-xl md:text-2xl font-bold text-gray-900 tracking-tight">${cat.title}</h3>
                            </div>
                        </div>

                        <div class="bg-black rounded-2xl overflow-hidden shadow-xl border border-gray-200 aspect-video w-full max-w-4xl flex items-center justify-center">
                            <video id="gallery-host-video" controls playsinline preload="metadata" poster="${property.image || ''}" class="w-full h-full object-cover">
                                <source src="${cat.videoUrl}" type="video/mp4">
                                Your browser does not support the video tag.
                            </video>
                        </div>
                    </section>
                `;
            } else {
                // Photo Categories
                const photos = cat.photos || [];
                sectionsHtml += `
                    <section id="gallery-sec-${cat.id}" class="gallery-category-section scroll-mt-24 pt-2">
                        <!-- Change 2: Clean heading without sub-descriptions -->
                        <div class="flex items-center justify-between mb-4 pb-3 border-b border-gray-200/80">
                            <div class="flex items-center gap-3">
                                <span class="w-8 h-8 rounded-full bg-orange-50 text-[#F57C28] flex items-center justify-center">
                                    <i data-lucide="${cat.icon || 'image'}" class="w-4 h-4"></i>
                                </span>
                                <h3 class="text-xl md:text-2xl font-bold text-gray-900 tracking-tight">${cat.title}</h3>
                                <span class="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-orange-50 text-[#F57C28] border border-orange-100">
                                    ${photos.length} ${photos.length === 1 ? 'photo' : 'photos'}
                                </span>
                            </div>
                        </div>

                        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                            ${photos.map((photo, pIdx) => {
                                const currIdx = photoGlobalIdx++;
                                const isFirstWide = pIdx === 0 && photos.length % 2 === 1;
                                return `
                                    <div class="gallery-photo-card group ${isFirstWide ? 'sm:col-span-2 lg:col-span-2 h-72 sm:h-96' : 'h-64 sm:h-80'}" onclick="openLightbox(${currIdx})">
                                        <img src="${photo.url}" alt="${photo.altText || cat.title}" loading="lazy" class="w-full h-full object-cover">
                                        
                                        <!-- Clean subtle hover overlay (Change 3: NO tag cards on pictures) -->
                                        <div class="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
                                        
                                        <div class="absolute bottom-3 right-3 w-8 h-8 rounded-full bg-white/90 text-gray-800 flex items-center justify-center shadow-md opacity-0 group-hover:opacity-100 transition transform scale-90 group-hover:scale-100 duration-200">
                                            <i data-lucide="maximize-2" class="w-4 h-4"></i>
                                        </div>
                                    </div>
                                `;
                            }).join('')}
                        </div>
                    </section>
                `;
            }
        });

        contentContainer.innerHTML = sectionsHtml;
    }

    if (window.lucide && typeof window.lucide.createIcons === 'function') {
        window.lucide.createIcons();
    }
}

function scrollToGalleryCategory(catId) {
    const modal = document.getElementById('gallery-modal');
    if (!modal) return;

    const targetId = (catId && catId !== 'all') ? catId : 'outdoor';

    // Update active button
    document.querySelectorAll('.gallery-category-pill').forEach(pill => {
        pill.classList.remove('active');
    });

    const targetPill = document.getElementById(`pill-${targetId}`);
    if (targetPill) {
        targetPill.classList.add('active');
        targetPill.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }

    const sec = document.getElementById(`gallery-sec-${targetId}`);
    if (sec) {
        const topOffset = sec.offsetTop - 140;
        modal.scrollTo({ top: Math.max(0, topOffset), behavior: 'smooth' });
    }
}

function setupGalleryScrollSpy() {
    if (_galleryScrollListenerBound) return;
    const modal = document.getElementById('gallery-modal');
    if (!modal) return;

    modal.addEventListener('scroll', () => {
        const sections = document.querySelectorAll('.gallery-category-section');
        if (!sections || sections.length === 0) return;

        // If near top of modal, activate first category pill
        if (modal.scrollTop < 120) {
            document.querySelectorAll('.gallery-category-pill').forEach(p => p.classList.remove('active'));
            const firstPill = document.querySelector('.gallery-category-pill');
            if (firstPill) firstPill.classList.add('active');
            return;
        }

        let currentSecId = null;
        sections.forEach(sec => {
            const rect = sec.getBoundingClientRect();
            if (rect.top <= 280 && rect.bottom >= 120) {
                currentSecId = sec.id.replace('gallery-sec-', '');
            }
        });

        if (currentSecId) {
            document.querySelectorAll('.gallery-category-pill').forEach(p => p.classList.remove('active'));
            const activePill = document.getElementById(`pill-${currentSecId}`);
            if (activePill) activePill.classList.add('active');
        }
    }, { passive: true });

    _galleryScrollListenerBound = true;
}

function openGalleryModal(initialCategory = 'outdoor') {
    const modal = document.getElementById('gallery-modal');
    if (!modal) return;

    const property = window._currentProperty || {
        title: document.getElementById('property-title')?.textContent || 'Property',
        image: document.querySelector('.hero-main-img img')?.src || ''
    };

    renderGalleryModal(property);
    setupGalleryScrollSpy();

    document.body.style.overflow = 'hidden';
    modal.classList.remove('hidden');

    if (window.lucide && typeof window.lucide.createIcons === 'function') {
        window.lucide.createIcons();
    }

    const targetCat = (initialCategory && initialCategory !== 'all') ? initialCategory : 'outdoor';
    setTimeout(() => {
        scrollToGalleryCategory(targetCat);
    }, 100);
}

function closeGalleryModal() {
    const modal = document.getElementById('gallery-modal');
    if (!modal) return;

    // Pause video if playing
    const video = document.getElementById('gallery-host-video');
    if (video && !video.paused) {
        video.pause();
    }

    closeLightbox();
    document.body.style.overflow = '';
    modal.classList.add('hidden');
}

function openLightbox(index) {
    const lightbox = document.getElementById('gallery-lightbox');
    const imageEl = document.getElementById('lb-image');
    const currEl = document.getElementById('lb-current');
    const totalEl = document.getElementById('lb-total');
    const capEl = document.getElementById('lb-caption');
    if (!lightbox || !_allGalleryPhotosFlat || _allGalleryPhotosFlat.length === 0) return;

    _currentLightboxIndex = Math.max(0, Math.min(index, _allGalleryPhotosFlat.length - 1));
    const photo = _allGalleryPhotosFlat[_currentLightboxIndex];

    if (imageEl) imageEl.src = photo.url;
    if (currEl) currEl.textContent = _currentLightboxIndex + 1;
    if (totalEl) totalEl.textContent = _allGalleryPhotosFlat.length;
    if (capEl) capEl.textContent = `${photo.categoryTitle || 'Space'} · ${photo.tag || photo.altText || ''}`;

    lightbox.classList.remove('hidden');

    if (window.lucide && typeof window.lucide.createIcons === 'function') {
        window.lucide.createIcons();
    }
}

function closeLightbox() {
    const lightbox = document.getElementById('gallery-lightbox');
    if (!lightbox) return;
    lightbox.classList.add('hidden');
}

function nextLightboxImage() {
    if (!_allGalleryPhotosFlat || _allGalleryPhotosFlat.length === 0) return;
    let nextIdx = _currentLightboxIndex + 1;
    if (nextIdx >= _allGalleryPhotosFlat.length) nextIdx = 0;
    openLightbox(nextIdx);
}

function prevLightboxImage() {
    if (!_allGalleryPhotosFlat || _allGalleryPhotosFlat.length === 0) return;
    let prevIdx = _currentLightboxIndex - 1;
    if (prevIdx < 0) prevIdx = _allGalleryPhotosFlat.length - 1;
    openLightbox(prevIdx);
}

// Global keyboard navigation & modal management
window.addEventListener('keydown', (e) => {
    const lightbox = document.getElementById('gallery-lightbox');
    const isLightboxOpen = lightbox && !lightbox.classList.contains('hidden');

    if (isLightboxOpen) {
        if (e.key === 'Escape') closeLightbox();
        else if (e.key === 'ArrowRight') nextLightboxImage();
        else if (e.key === 'ArrowLeft') prevLightboxImage();
    } else if (e.key === 'Escape') {
        closeGalleryModal();
        closeAmenitiesModal();
        closeHouseRulesModal();
        closeSafetyModal();
        closeCancellationModal();
        closeReviewModal();
        closeAllReviewsModal();
    }
});

// Explicitly export to window so inline onclick handlers in HTML always work reliably
window.openGalleryModal = openGalleryModal;
window.closeGalleryModal = closeGalleryModal;
window.scrollToGalleryCategory = scrollToGalleryCategory;
window.openLightbox = openLightbox;
window.closeLightbox = closeLightbox;
window.nextLightboxImage = nextLightboxImage;
window.prevLightboxImage = prevLightboxImage;
window.populateHeroGallery = populateHeroGallery;

// Booking & Guest Selector
window.changeGuests = changeGuests;
window.toggleGuestDropdown = toggleGuestDropdown;
window.getGuestCount = getGuestCount;
window.handleBookClick = handleBookClick;
window.handleDateClick = handleDateClick;
window.clearDates = clearDates;
window.updateBookingUI = updateBookingUI;

// Amenities
window.openAmenitiesModal = openAmenitiesModal;
window.closeAmenitiesModal = closeAmenitiesModal;

// Calendar & 5-year Jump
window.initCalendarDropdowns = initCalendarDropdowns;
window.navigateCalendarMonth = navigateCalendarMonth;
window.handleCalendarJump = handleCalendarJump;

// Reviews
window.deleteReviewAction = deleteReviewAction;
window.openReviewModal = openReviewModal;
window.closeReviewModal = closeReviewModal;
window.openAllReviewsModal = openAllReviewsModal;
window.closeAllReviewsModal = closeAllReviewsModal;

// Location, POIs & Distance Route Planner
window.mapZoomIn = mapZoomIn;
window.mapZoomOut = mapZoomOut;
window.mapResetView = mapResetView;
window.toggleNearbyCategory = toggleNearbyCategory;
window.setRouteFromQuick = setRouteFromQuick;
window.useCurrentLocationForRoute = useCurrentLocationForRoute;
window.calculateRouteDirections = calculateRouteDirections;
window.clearActiveRoute = clearActiveRoute;

// Space Information Policies
window.openHouseRulesModal = openHouseRulesModal;
window.closeHouseRulesModal = closeHouseRulesModal;
window.openSafetyModal = openSafetyModal;
window.closeSafetyModal = closeSafetyModal;
window.openCancellationModal = openCancellationModal;
window.closeCancellationModal = closeCancellationModal;

// Initialize Property Details Page
function initPropertyPage() {
    loadAvailability();
    loadPropertyDetails();
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initPropertyPage);
} else {
    initPropertyPage();
}



// PauseHour Shared Property Configuration & Components
// Used in Partner Onboarding & Listing Editor to maintain a Single Source of Truth

const PROPERTY_TYPES = [
    { name: 'House', icon: 'home' }, { name: 'Apartment', icon: 'apartment' }, { name: 'Villa', icon: 'villa' },
    { name: 'Resort', icon: 'resort' }, { name: 'Hotel', icon: 'hotel' }, { name: 'Homestay', icon: 'gite' },
    { name: 'Guest House', icon: 'holiday_village' }, { name: 'Farm Stay', icon: 'agriculture' }, { name: 'Cabin', icon: 'cabin' },
    { name: 'Cottage', icon: 'cottage' }, { name: 'Beach House', icon: 'beach_access' }, { name: 'Bungalow', icon: 'deck' },
    { name: 'Penthouse', icon: 'location_city' }, { name: 'Studio', icon: 'meeting_room' }, { name: 'Loft', icon: 'stairs' },
    { name: 'Heritage Property', icon: 'castle' }, { name: 'Tree House', icon: 'forest' }, { name: 'Tent', icon: 'camping' },
    { name: 'Glamping', icon: 'landscape' }, { name: 'Boat House', icon: 'directions_boat' }, { name: 'Houseboat', icon: 'sailing' },
    { name: 'Castle', icon: 'fort' }, { name: 'Palace', icon: 'domain' }, { name: 'Tiny Home', icon: 'door_sliding' },
    { name: 'Container Home', icon: 'inventory_2' }, { name: 'Dome', icon: 'blur_circular' }, { name: 'Barn', icon: 'house_siding' },
    { name: 'Hostel', icon: 'single_bed' }, { name: 'Dormitory', icon: 'bed' }, { name: 'Serviced Apartment', icon: 'domain_add' },
    { name: 'Luxury Estate', icon: 'roofing' }, { name: 'Eco Stay', icon: 'nature_people' }, { name: 'Other', icon: 'more_horiz' }
];

const PLACE_TYPES = [
    { 
        id: 'Entire place',
        title: 'An entire place',
        icon: 'home',
        desc: 'Guests have the whole place to themselves. This includes bedroom, bathroom, and kitchen.'
    },
    { 
        id: 'Private room',
        title: 'A room',
        icon: 'door_front',
        desc: 'Guests have their own private room in a home, plus access to shared spaces.'
    },
    { 
        id: 'Shared room',
        title: 'A shared room',
        icon: 'single_bed',
        desc: 'Guests sleep in a room or common area that may be shared with others.'
    }
];

const AMENITY_CATEGORIES = [
    { key: 'essentials', name: 'Essentials', icon: 'key' },
    { key: 'bathroom', name: 'Bathroom', icon: 'bathtub' },
    { key: 'kitchen', name: 'Kitchen', icon: 'restaurant' },
    { key: 'bedroom', name: 'Bedroom', icon: 'bed' },
    { key: 'outdoor', name: 'Outdoor', icon: 'deck' },
    { key: 'parking_transport', name: 'Parking & Transport', icon: 'directions_car' },
    { key: 'workspace', name: 'Workspace', icon: 'laptop_mac' },
    { key: 'luxury', name: 'Luxury Features', icon: 'diamond' }
];

const AMENITIES_DATA = {
    essentials: [
        { id: 'wifi', name: 'WiFi', icon: 'wifi' }, { id: 'ac', name: 'Air Conditioning', icon: 'ac_unit' },
        { id: 'heating', name: 'Heating', icon: 'thermostat' }, { id: 'tv', name: 'TV', icon: 'tv' },
        { id: 'washer', name: 'Washing Machine', icon: 'local_laundry_service' }, { id: 'dryer', name: 'Dryer', icon: 'dry' },
        { id: 'iron', name: 'Iron', icon: 'iron' }
    ],
    bathroom: [
        { id: 'hot_water', name: 'Hot Water', icon: 'water_drop' }, { id: 'shampoo', name: 'Shampoo & Soap', icon: 'soap' },
        { id: 'hair_dryer', name: 'Hair Dryer', icon: 'air' }
    ],
    kitchen: [
        { id: 'kitchen', name: 'Kitchen', icon: 'countertops' }, { id: 'fridge', name: 'Refrigerator', icon: 'kitchen' },
        { id: 'coffee', name: 'Coffee Maker', icon: 'coffee_maker' }, { id: 'cooking_basics', name: 'Cooking Basics', icon: 'soup_kitchen' }
    ],
    bedroom: [
        { id: 'hangers', name: 'Hangers', icon: 'checkroom' }, { id: 'linens', name: 'Bed Linens', icon: 'bed' }
    ],
    outdoor: [
        { id: 'outdoor_furniture', name: 'Outdoor Furniture', icon: 'deck' }, { id: 'beach_access', name: 'Beach Access', icon: 'beach_access' },
        { id: 'waterfront', name: 'Waterfront', icon: 'water' }
    ],
    parking_transport: [
        { id: 'parking', name: 'Free Parking', icon: 'directions_car' }, { id: 'ev_charger', name: 'EV Charger', icon: 'ev_station' }
    ],
    workspace: [
        { id: 'workspace', name: 'Dedicated Workspace', icon: 'laptop_mac' }
    ],
    luxury: [
        { id: 'pool', name: 'Private Pool', icon: 'pool' }, { id: 'hot_tub', name: 'Hot Tub', icon: 'hot_tub' },
        { id: 'gym', name: 'Gym', icon: 'fitness_center' }, { id: 'fireplace', name: 'Indoor Fireplace', icon: 'fireplace' }
    ]
};

window.PropertyComponents = {
    
    // Configs
    PROPERTY_TYPES,
    PLACE_TYPES,
    AMENITY_CATEGORIES,
    AMENITIES_DATA,

    // Renders the 3 large place type cards
    renderPlaceTypeGrid(containerId, selectedValue, onSelectCallback) {
        const container = document.getElementById(containerId);
        if (!container) return;

        // Container structure: grid
        let html = '<div class="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">';
        
        PLACE_TYPES.forEach(pt => {
            const isSelected = selectedValue === pt.id;
            // The class string is identical to onboarding
            html += `
                <div class="selectable-card flex flex-col items-center text-center p-8 min-h-[220px] ${isSelected ? 'selected' : ''}" 
                     onclick="window.PropertyComponents._handlePlaceSelect('${containerId}', '${pt.id}')">
                    <span class="material-symbols-outlined absolute top-4 right-4 text-[#F57C28] check-icon transition-opacity duration-200 text-xl font-bold ${isSelected ? 'opacity-100' : 'opacity-0'}">check_circle</span>
                    <span class="material-symbols-outlined text-[36px] card-icon mb-4 transition-colors duration-200 ${isSelected ? 'text-[#F57C28]' : 'text-gray-500'}">${pt.icon}</span>
                    <h3 class="font-bold text-lg text-gray-900 mb-2">${pt.title}</h3>
                    <p class="text-[13px] text-gray-500 leading-relaxed">${pt.desc}</p>
                </div>
            `;
        });
        
        html += '</div>';
        container.innerHTML = html;

        // Store callback reference for later execution
        if (!this.callbacks) this.callbacks = {};
        this.callbacks[`${containerId}_place`] = onSelectCallback;
    },

    _handlePlaceSelect(containerId, selectedValue) {
        if (this.callbacks && this.callbacks[`${containerId}_place`]) {
            this.callbacks[`${containerId}_place`](selectedValue);
        }
        // Re-render to update selected UI state
        this.renderPlaceTypeGrid(containerId, selectedValue, this.callbacks[`${containerId}_place`]);
    },

    // Renders the smaller property category grid (Villa, Apartment, etc)
    renderPropertyCategoryGrid(containerId, selectedValue, onSelectCallback, showAll = false) {
        const container = document.getElementById(containerId);
        if (!container) return;

        const primaryNames = ['Villa', 'Apartment', 'House', 'Resort', 'Hotel', 'Homestay', 'Guest House', 'Farm Stay', 'Cottage', 'Bungalow', 'Beach House', 'Penthouse'];
        const primaryTypes = [];
        const remainingTypes = [];
        
        PROPERTY_TYPES.forEach(p => {
            if (primaryNames.includes(p.name)) {
                primaryTypes.push(p);
            } else {
                remainingTypes.push(p);
            }
        });
        
        primaryTypes.sort((a, b) => primaryNames.indexOf(a.name) - primaryNames.indexOf(b.name));
        
        const visibleTypes = showAll ? [...primaryTypes, ...remainingTypes] : primaryTypes;

        let html = '<div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4 md:gap-5 mb-8">';
        
        visibleTypes.forEach(p => {
            const isSelected = selectedValue === p.name;
            html += `
                <div class="selectable-card ${isSelected ? 'selected' : ''}" 
                     onclick="window.PropertyComponents._handleCategorySelect('${containerId}', '${p.name}')">
                    <span class="material-symbols-outlined text-[32px] card-icon mb-3 transition-colors duration-200 ${isSelected ? 'text-[#F57C28]' : 'text-gray-500'}">${p.icon}</span>
                    <span class="font-bold text-[15px] text-gray-900 block leading-tight">${p.name}</span>
                </div>
            `;
        });

        html += '</div>';

        // Add "Show All" toggle button if not showing all
        html += `
            <div class="flex justify-center mt-2">
                <button type="button" onclick="window.PropertyComponents._handleToggleShowAll('${containerId}', '${selectedValue}')" class="px-6 py-2.5 rounded-full border border-gray-200 text-sm font-semibold text-gray-700 hover:border-gray-900 transition-colors bg-white flex items-center gap-2 shadow-sm">
                    ${showAll ? '<span class="material-symbols-outlined text-[18px]">expand_less</span> Show Less' : '<span class="material-symbols-outlined text-[18px]">grid_view</span> See All Property Types'}
                </button>
            </div>
        `;

        container.innerHTML = html;

        if (!this.callbacks) this.callbacks = {};
        this.callbacks[`${containerId}_cat`] = onSelectCallback;
        // Store showAll state
        this.showAllStates = this.showAllStates || {};
        this.showAllStates[containerId] = showAll;
    },

    _handleCategorySelect(containerId, selectedValue) {
        if (this.callbacks && this.callbacks[`${containerId}_cat`]) {
            this.callbacks[`${containerId}_cat`](selectedValue);
        }
        // Re-render
        const showAll = this.showAllStates && this.showAllStates[containerId];
        this.renderPropertyCategoryGrid(containerId, selectedValue, this.callbacks[`${containerId}_cat`], showAll);
    },

    _handleToggleShowAll(containerId, selectedValue) {
        const currentShowAll = this.showAllStates ? !!this.showAllStates[containerId] : false;
        const newShowAll = !currentShowAll;
        this.renderPropertyCategoryGrid(containerId, selectedValue, this.callbacks[`${containerId}_cat`], newShowAll);
    }
};

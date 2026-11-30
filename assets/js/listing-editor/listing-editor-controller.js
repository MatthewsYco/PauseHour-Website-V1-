// Global state
let listingData = {};
let currentListingId = null;
let saveTimeout = null;

let editorLeafletMap = null;
let editorLeafletMarker = null;

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    loadListingData();
    setupDragDrop();
    handleHashNavigation();
});

window.addEventListener('hashchange', () => {
    handleHashNavigation();
});

function handleHashNavigation() {
    const hash = window.location.hash;
    if (hash) {
        const sec = hash.replace('#section-', '').replace('#', '');
        if (sec && typeof SIDEBAR !== 'undefined' && SIDEBAR.selectSection) {
            setTimeout(() => {
                SIDEBAR.selectSection(sec);
                const el = document.getElementById(`section-${sec}`);
                if (el) el.scrollIntoView({ behavior: 'smooth' });
            }, 100);
        }
    }
}

function loadListingData() {
    const urlParams = new URLSearchParams(window.location.search);
    currentListingId = urlParams.get('id');
    const isDraft = urlParams.get('draft') === 'true';

    let draftData = localStorage.getItem('pausehour_partner_draft');
    let publishedData = localStorage.getItem('pausehour_published_listings');
    
    draftData = draftData ? JSON.parse(draftData) : {};
    let publishedArray = publishedData ? JSON.parse(publishedData) : [];
    
    if (currentListingId !== null && !isDraft) {
        listingData = publishedArray[parseInt(currentListingId)] || {};
    } else {
        listingData = draftData;
    }
    
    listingData._listingIndex = currentListingId;
    listingData._isDraft = isDraft;

    if (!listingData.counterState) listingData.counterState = { guests: 1, bedrooms: 1, beds: 1, bathrooms: 1 };
    if (!listingData.selectedAmenities) listingData.selectedAmenities = [];
    if (!listingData.uploadedPhotos) listingData.uploadedPhotos = [];
    if (!listingData.checkoutInstructions) listingData.checkoutInstructions = [];
    
    populateFormFields();
    updateProgress();
    renderPhotos();

    // Wire header preview button for live guest property preview
    const previewBtn = document.getElementById('header-preview-btn');
    if (previewBtn) {
        const previewUrl = `../guest/property.html?preview=true&${isDraft ? 'draft=true' : `id=${currentListingId !== null ? currentListingId : 0}`}`;
        previewBtn.href = previewUrl;
        previewBtn.target = '_blank';
        previewBtn.onclick = () => {
            EDITOR.performSave();
            try {
                localStorage.setItem('pausehour_preview_listing_current', JSON.stringify(listingData));
                localStorage.setItem('pausehour_preview_sync_timestamp', Date.now().toString());
            } catch(e) {}
        };
    }
}

function populateFormFields() {
    setVal('edit-title', listingData.title);
    setVal('edit-description', listingData.description);
    if (window.PropertyComponents) {
        window.PropertyComponents.renderPlaceTypeGrid(
            'editor-place-type-grid', 
            listingData.selectedPlaceType || "Entire place", 
            (val) => EDITOR.handleInput('selectedPlaceType', val)
        );
        window.PropertyComponents.renderPropertyCategoryGrid(
            'editor-property-category-grid', 
            listingData.selectedPropertyType || "Villa", 
            (val) => EDITOR.handleInput('selectedPropertyType', val)
        );
    }
    
    PRICING.init();
    PROMOTIONS.init();

    
    document.getElementById('counter-guests').textContent = listingData.counterState.guests || 1;
    document.getElementById('counter-bedrooms').textContent = listingData.counterState.bedrooms || 1;
    document.getElementById('counter-beds').textContent = listingData.counterState.beds || 1;
    document.getElementById('counter-bathrooms').textContent = listingData.counterState.bathrooms || 1;
    
    setVal('edit-street', listingData.street);
    setVal('edit-city', listingData.city);
    setVal('edit-pincode', listingData.pincode);
    
    if (!listingData.customAmenities) listingData.customAmenities = [];
    
    // Backward compatibility for old hardcoded values
    const oldMappings = {
        'Wifi': 'wifi', 'TV': 'tv', 'Kitchen': 'kitchen', 
        'Air conditioning': 'ac', 'Pool': 'pool', 'Free parking': 'parking'
    };
    if (listingData.selectedAmenities) {
        listingData.selectedAmenities = listingData.selectedAmenities.map(id => oldMappings[id] || id);
    } else {
        listingData.selectedAmenities = [];
    }

    EDITOR.renderEditorAmenities();
    
    if (listingData.cancellationPolicy === 'Strict') {
        listingData.cancellationPolicy = 'Firm';
    } else if (!listingData.cancellationPolicy) {
        listingData.cancellationPolicy = 'Flexible';
    }
    if (!listingData.cancellationPolicyLongTerm) {
        listingData.cancellationPolicyLongTerm = 'Firm Long-Term';
    }
    if (listingData.nonRefundableDiscount === undefined) {
        listingData.nonRefundableDiscount = false;
    }
    EDITOR.renderCancellationPolicy();
    
    setVal('edit-checkin-time', listingData.checkinTime || "15:00");
    setVal('edit-checkin-window', listingData.checkinWindow);
    setVal('edit-checkout-time', listingData.checkoutTime || "11:00");
    setVal('edit-late-checkout', listingData.lateCheckoutNotes);
    
    setVal('edit-directions-route', listingData.directionsRoute);
    setVal('edit-directions-landmark', listingData.directionsLandmark);
    setVal('edit-directions-parking', listingData.directionsParking);
    setVal('edit-directions-maps', listingData.directionsMapsLink);
    
    setVal('edit-checkin-method', listingData.checkinMethod);
    setVal('edit-checkin-code', listingData.checkinCode);
    setVal('edit-checkin-instructions', listingData.checkinInstructions);
    
    setVal('edit-wifi-ssid', listingData.wifiSSID);
    setVal('edit-wifi-pass', listingData.wifiPass);
    setVal('edit-wifi-speed', listingData.wifiSpeed);
    
    setVal('edit-house-manual', listingData.houseManual);
    
    document.getElementById('edit-rule-smoking').checked = listingData.ruleSmoking || false;
    document.getElementById('edit-rule-pets').checked = listingData.rulePets || false;
    document.getElementById('edit-rule-parties').checked = listingData.ruleParties || false;
    
    // House Rules backward compatibility
    if (listingData.ruleQuiet && typeof listingData.ruleQuiet === 'string' && !listingData.quietHoursEnabled) {
        listingData.quietHoursEnabled = true;
        listingData.quietHoursStart = "22:00";
        listingData.quietHoursEnd = "07:00";
        delete listingData.ruleQuiet;
    }
    if (!listingData.customHouseRules) listingData.customHouseRules = [];
    if (listingData.commercialPhotographyAllowed === undefined) listingData.commercialPhotographyAllowed = false;

    EDITOR.renderHouseRules();
    
    document.querySelectorAll('.chk-inst-cb').forEach(cb => {
        cb.checked = listingData.checkoutInstructions.includes(cb.value);
    });
    setVal('edit-checkout-special', listingData.checkoutSpecial);
    
    setVal('edit-guide-food', listingData.guideFood);
    setVal('edit-guide-medical', listingData.guideMedical);
    
    setVal('edit-interaction', listingData.interactionPref);
    setVal('edit-languages', listingData.languages);

    if (window.TitleManager) {
        TitleManager.init();
    }
    
    EDITOR.initMap();
}

function setVal(id, val) {
    const el = document.getElementById(id);
    if (el && val !== undefined && val !== null) el.value = val;
}

const EDITOR = {
    initMap() {
        if (editorLeafletMap) return;
        
        const mapContainer = document.getElementById('editor-leaflet-map');
        if (!mapContainer) return;
        
        // Fallback for older listings
        if (!listingData.lat || !listingData.lng) {
            listingData.lat = 17.3850;
            listingData.lng = 78.4867;
        }
        
        editorLeafletMap = L.map('editor-leaflet-map').setView([listingData.lat, listingData.lng], 15);
        
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            maxZoom: 19,
            attribution: '© OpenStreetMap'
        }).addTo(editorLeafletMap);
        
        editorLeafletMarker = L.marker([listingData.lat, listingData.lng], { draggable: true }).addTo(editorLeafletMap);
        
        const geoText = document.getElementById('editor-geo-lat-lng');
        if (geoText) {
            geoText.textContent = `${listingData.lat.toFixed(4)}° N, ${listingData.lng.toFixed(4)}° E`;
        }
        
        editorLeafletMarker.on('dragend', function (event) {
            const position = editorLeafletMarker.getLatLng();
            listingData.lat = position.lat;
            listingData.lng = position.lng;
            if (geoText) geoText.textContent = `${position.lat.toFixed(4)}° N, ${position.lng.toFixed(4)}° E`;
            EDITOR.triggerAutoSave();
            updateProgress();
        });
        
        // Map sizing fix for hidden tabs
        setTimeout(() => { editorLeafletMap.invalidateSize(); }, 500);
    },

    handleInput(key, value) {
        listingData[key] = value;
        try {
            localStorage.setItem('pausehour_preview_listing_current', JSON.stringify(listingData));
            localStorage.setItem('pausehour_preview_sync_timestamp', Date.now().toString());
        } catch(e) {}
        this.triggerAutoSave();
        updateProgress();
    },

    selectPolicy(type, value) {
        if (type === 'short') {
            listingData.cancellationPolicy = value;
        } else if (type === 'long') {
            listingData.cancellationPolicyLongTerm = value;
        }
        this.renderCancellationPolicy();
        this.triggerAutoSave();
        updateProgress();
    },

    toggleNonRefundable(checked) {
        listingData.nonRefundableDiscount = checked;
        this.triggerAutoSave();
        updateProgress();
    },

    renderCancellationPolicy() {
        const shortPolicies = ['Flexible', 'Moderate', 'Limited', 'Firm'];
        const longPolicies = ['Firm Long-Term', 'Strict Long-Term'];
        
        shortPolicies.forEach(pol => {
            const el = document.getElementById(`cancel-short-${pol}`);
            if (!el) return;
            const isSelected = (listingData.cancellationPolicy === pol);
            
            if (isSelected) {
                el.className = "relative p-5 rounded-2xl border transition-all duration-200 cursor-pointer flex items-start gap-4 hover:-translate-y-[2px] hover:shadow-md bg-[rgba(245,124,40,0.06)] border-[#F57C28] shadow-[0_4px_16px_rgba(245,124,40,0.15)] scale-[1.02]";
                const radioOuter = el.querySelector('.policy-radio');
                if (radioOuter) {
                    radioOuter.className = "policy-radio w-5 h-5 rounded-full border-2 flex items-center justify-center transition-colors border-[#F57C28] bg-[#F57C28]";
                    radioOuter.querySelector('div').className = "w-2.5 h-2.5 rounded-full bg-white transition-opacity opacity-100";
                }
            } else {
                el.className = "relative p-5 rounded-2xl border transition-all duration-200 cursor-pointer flex items-start gap-4 hover:-translate-y-[2px] hover:shadow-md bg-white border-gray-200 hover:border-gray-300";
                const radioOuter = el.querySelector('.policy-radio');
                if (radioOuter) {
                    radioOuter.className = "policy-radio w-5 h-5 rounded-full border-2 flex items-center justify-center transition-colors border-gray-300 bg-white";
                    radioOuter.querySelector('div').className = "w-2.5 h-2.5 rounded-full bg-white transition-opacity opacity-0";
                }
            }
        });
        
        longPolicies.forEach(pol => {
            const el = document.getElementById(`cancel-long-${pol}`);
            if (!el) return;
            const isSelected = (listingData.cancellationPolicyLongTerm === pol);
            
            if (isSelected) {
                el.className = "relative p-5 rounded-2xl border transition-all duration-200 cursor-pointer flex items-start gap-4 hover:-translate-y-[2px] hover:shadow-md bg-[rgba(245,124,40,0.06)] border-[#F57C28] shadow-[0_4px_16px_rgba(245,124,40,0.15)] scale-[1.02]";
                const radioOuter = el.querySelector('.policy-radio');
                if (radioOuter) {
                    radioOuter.className = "policy-radio w-5 h-5 rounded-full border-2 flex items-center justify-center transition-colors border-[#F57C28] bg-[#F57C28]";
                    radioOuter.querySelector('div').className = "w-2.5 h-2.5 rounded-full bg-white transition-opacity opacity-100";
                }
            } else {
                el.className = "relative p-5 rounded-2xl border transition-all duration-200 cursor-pointer flex items-start gap-4 hover:-translate-y-[2px] hover:shadow-md bg-white border-gray-200 hover:border-gray-300";
                const radioOuter = el.querySelector('.policy-radio');
                if (radioOuter) {
                    radioOuter.className = "policy-radio w-5 h-5 rounded-full border-2 flex items-center justify-center transition-colors border-gray-300 bg-white";
                    radioOuter.querySelector('div').className = "w-2.5 h-2.5 rounded-full bg-white transition-opacity opacity-0";
                }
            }
        });
        
        const nonRefToggle = document.getElementById('toggle-non-refundable');
        if (nonRefToggle) {
            nonRefToggle.checked = !!listingData.nonRefundableDiscount;
        }
    },

    toggleQuietHours(checked) {
        listingData.quietHoursEnabled = checked;
        if (checked) {
            if (!listingData.quietHoursStart) listingData.quietHoursStart = "22:00";
            if (!listingData.quietHoursEnd) listingData.quietHoursEnd = "07:00";
        }
        this.renderHouseRules();
        this.triggerAutoSave();
        updateProgress();
    },

    addCustomRule() {
        if (!listingData.customHouseRules) listingData.customHouseRules = [];
        listingData.customHouseRules.push("");
        this.renderHouseRules();
        this.triggerAutoSave();
        updateProgress();
    },

    removeCustomRule(idx) {
        if (listingData.customHouseRules) {
            listingData.customHouseRules.splice(idx, 1);
            this.renderHouseRules();
            this.triggerAutoSave();
            updateProgress();
        }
    },

    updateCustomRule(idx, value) {
        if (listingData.customHouseRules) {
            listingData.customHouseRules[idx] = value;
            this.renderHouseRulesPreview();
            this.triggerAutoSave();
            updateProgress();
        }
    },

    renderHouseRules() {
        document.getElementById('edit-rule-smoking').checked = !!listingData.ruleSmoking;
        document.getElementById('edit-rule-pets').checked = !!listingData.rulePets;
        document.getElementById('edit-rule-parties').checked = !!listingData.ruleParties;
        document.getElementById('edit-rule-commercial').checked = !!listingData.commercialPhotographyAllowed;
        
        const quietToggle = document.getElementById('edit-rule-quiet-toggle');
        const quietSelectors = document.getElementById('quiet-hours-selectors');
        quietToggle.checked = !!listingData.quietHoursEnabled;
        
        if (listingData.quietHoursEnabled) {
            quietSelectors.classList.remove('hidden');
            setVal('edit-rule-quiet-start', listingData.quietHoursStart);
            setVal('edit-rule-quiet-end', listingData.quietHoursEnd);
        } else {
            quietSelectors.classList.add('hidden');
        }

        const maxGuests = listingData.counterState ? (listingData.counterState.guests || 1) : 1;
        document.getElementById('rules-summary-guests').textContent = `${maxGuests} ${maxGuests === 1 ? 'guest' : 'guests'}`;

        const cIn = listingData.checkinTime || "15:00";
        const cOut = listingData.checkoutTime || "11:00";
        function formatTime(t24) {
            if (t24 === "Flexible") return "Flexible";
            let [h, m] = t24.split(':');
            h = parseInt(h);
            const ampm = h >= 12 ? 'PM' : 'AM';
            h = h % 12;
            if (h === 0) h = 12;
            return `${h}:${m} ${ampm}`;
        }
        document.getElementById('rules-summary-times').textContent = `Check-in: ${formatTime(cIn)} / Check-out: ${formatTime(cOut)}`;

        const customContainer = document.getElementById('custom-rules-list');
        if (customContainer) {
            customContainer.innerHTML = '';
            (listingData.customHouseRules || []).forEach((rule, idx) => {
                const ruleDiv = document.createElement('div');
                ruleDiv.className = 'flex items-start gap-3';
                ruleDiv.innerHTML = `
                    <div class="flex-1">
                        <textarea class="input-field w-full min-h-[60px] py-3 text-sm" placeholder="e.g. Please remove shoes before entering." oninput="EDITOR.updateCustomRule(${idx}, this.value)">${rule}</textarea>
                    </div>
                    <button class="w-10 h-10 rounded-full flex items-center justify-center text-gray-400 hover:text-red-500 hover:bg-red-50 transition shrink-0" onclick="EDITOR.removeCustomRule(${idx})">
                        <span class="material-symbols-outlined text-[20px]">delete</span>
                    </button>
                `;
                customContainer.appendChild(ruleDiv);
            });
        }
        
        this.renderHouseRulesPreview();
    },

    renderHouseRulesPreview() {
        const previewCard = document.getElementById('rules-preview-card');
        if (!previewCard) return;

        const maxGuests = listingData.counterState ? (listingData.counterState.guests || 1) : 1;
        const cIn = listingData.checkinTime || "15:00";
        const cOut = listingData.checkoutTime || "11:00";
        function formatTime(t24) {
            if (t24 === "Flexible") return "Flexible";
            let [h, m] = t24.split(':');
            h = parseInt(h);
            const ampm = h >= 12 ? 'PM' : 'AM';
            h = h % 12;
            if (h === 0) h = 12;
            return `${h}:${m} ${ampm}`;
        }

        let html = '<div class="space-y-3">';
        
        html += `
            <div class="flex items-center gap-3 text-sm">
                <span class="material-symbols-outlined text-green-600 w-5 text-[20px]">check</span>
                <span class="text-gray-800">Maximum ${maxGuests} ${maxGuests === 1 ? 'guest' : 'guests'}</span>
            </div>
        `;
        
        html += `
            <div class="flex items-center gap-3 text-sm">
                <span class="material-symbols-outlined text-green-600 w-5 text-[20px]">check</span>
                <span class="text-gray-800">Check-in: ${formatTime(cIn)} / Check-out: ${formatTime(cOut)}</span>
            </div>
        `;

        if (listingData.rulePets) {
            html += `<div class="flex items-center gap-3 text-sm"><span class="material-symbols-outlined text-green-600 w-5 text-[20px]">check</span><span class="text-gray-800">Pets allowed</span></div>`;
        } else {
            html += `<div class="flex items-center gap-3 text-sm"><span class="material-symbols-outlined text-red-500 w-5 text-[20px]">close</span><span class="text-gray-800">No pets allowed</span></div>`;
        }
        
        if (listingData.ruleParties) {
            html += `<div class="flex items-center gap-3 text-sm"><span class="material-symbols-outlined text-green-600 w-5 text-[20px]">check</span><span class="text-gray-800">Events allowed</span></div>`;
        } else {
            html += `<div class="flex items-center gap-3 text-sm"><span class="material-symbols-outlined text-red-500 w-5 text-[20px]">close</span><span class="text-gray-800">No events or parties</span></div>`;
        }

        if (listingData.ruleSmoking) {
            html += `<div class="flex items-center gap-3 text-sm"><span class="material-symbols-outlined text-green-600 w-5 text-[20px]">check</span><span class="text-gray-800">Smoking, vaping allowed</span></div>`;
        } else {
            html += `<div class="flex items-center gap-3 text-sm"><span class="material-symbols-outlined text-red-500 w-5 text-[20px]">close</span><span class="text-gray-800">No smoking or vaping</span></div>`;
        }

        if (listingData.commercialPhotographyAllowed) {
            html += `<div class="flex items-center gap-3 text-sm"><span class="material-symbols-outlined text-green-600 w-5 text-[20px]">check</span><span class="text-gray-800">Commercial photography allowed</span></div>`;
        } else {
            html += `<div class="flex items-center gap-3 text-sm"><span class="material-symbols-outlined text-red-500 w-5 text-[20px]">close</span><span class="text-gray-800">No commercial photography</span></div>`;
        }
        
        if (listingData.quietHoursEnabled) {
            html += `<div class="flex items-center gap-3 text-sm"><span class="material-symbols-outlined text-green-600 w-5 text-[20px]">check</span><span class="text-gray-800">Quiet hours: ${formatTime(listingData.quietHoursStart)} - ${formatTime(listingData.quietHoursEnd)}</span></div>`;
        }

        html += '</div>';

        const customRules = (listingData.customHouseRules || []).filter(r => r.trim() !== "");
        if (customRules.length > 0) {
            html += '<div class="mt-6 pt-5 border-t border-gray-100">';
            html += '<h4 class="text-sm font-semibold text-gray-900 mb-3">Additional rules</h4>';
            html += '<ul class="space-y-2">';
            customRules.forEach(rule => {
                html += `<li class="text-sm text-gray-600 flex items-start gap-2"><span class="text-gray-400 mt-[2px]">•</span> <span>${rule.replace(/</g, "&lt;")}</span></li>`;
            });
            html += '</ul>';
            html += '</div>';
        }

        previewCard.innerHTML = html;
    },
    
    toggleAmenity(id) {
        if (!listingData.selectedAmenities) listingData.selectedAmenities = [];
        if (listingData.selectedAmenities.includes(id)) {
            listingData.selectedAmenities = listingData.selectedAmenities.filter(a => a !== id);
        } else {
            listingData.selectedAmenities.push(id);
        }
        this.renderEditorAmenities();
        this.triggerAutoSave();
        updateProgress();
    },

    filterAmenities(query) {
        this.renderEditorAmenities(query);
    },

    addCustomAmenity() {
        const input = document.getElementById('editor-custom-amenity-input');
        if (!input) return;
        const val = input.value.trim();
        if (!val) return;
        
        const newId = 'custom_' + Date.now();
        if (!listingData.customAmenities) listingData.customAmenities = [];
        listingData.customAmenities.push({
            id: newId,
            name: val,
            icon: 'stars'
        });
        
        if (!listingData.selectedAmenities) listingData.selectedAmenities = [];
        listingData.selectedAmenities.push(newId);
        
        input.value = '';
        this.renderEditorAmenities();
        this.triggerAutoSave();
        updateProgress();
    },

    removeCustomAmenity(id) {
        if (listingData.customAmenities) {
            listingData.customAmenities = listingData.customAmenities.filter(a => a.id !== id);
        }
        if (listingData.selectedAmenities) {
            listingData.selectedAmenities = listingData.selectedAmenities.filter(a => a !== id);
        }
        this.renderEditorAmenities();
        this.triggerAutoSave();
        updateProgress();
    },

    renderEditorAmenities(searchQuery = '') {
        const container = document.getElementById('editor-amenities-container');
        if (!container) return;

        const query = searchQuery.toLowerCase().trim();
        let html = '';

        const customAmenities = listingData.customAmenities || [];
        const visibleCustoms = customAmenities.filter(a => a.name.toLowerCase().includes(query));
        
        if (visibleCustoms.length > 0) {
            html += `
                <div>
                    <h3 class="font-bold text-xl text-gray-900 mb-6 flex items-center gap-2">
                        <span class="material-symbols-outlined text-[#F57C28] text-2xl">stars</span> Custom Amenities
                    </h3>
                    <div class="grid grid-cols-2 sm:grid-cols-3 gap-4">
                        ${visibleCustoms.map(a => {
                            const isSelected = (listingData.selectedAmenities || []).includes(a.id);
                            return `
                                <div class="relative p-4 rounded-xl border transition-all duration-200 cursor-pointer flex flex-col items-start gap-2 ${isSelected ? 'bg-[rgba(245,124,40,0.06)] border-[#F57C28] shadow-[0_4px_16px_rgba(245,124,40,0.15)] scale-[1.02]' : 'bg-white border-gray-200 hover:border-gray-300'}" onclick="EDITOR.toggleAmenity('${a.id}')">
                                    <span class="material-symbols-outlined text-[28px] transition-colors duration-200 ${isSelected ? 'text-[#F57C28]' : 'text-gray-500'}">${a.icon}</span>
                                    <span class="font-bold text-sm text-gray-900 leading-tight">${a.name}</span>
                                    <button onclick="event.stopPropagation(); EDITOR.removeCustomAmenity('${a.id}')" class="absolute bottom-2 right-2 text-xs text-gray-400 hover:text-red-500 font-medium">Remove</button>
                                    <div class="absolute top-3 right-3 w-5 h-5 rounded-full bg-[#F57C28] text-white flex items-center justify-center transition-all duration-200 ${isSelected ? 'opacity-100 scale-100' : 'opacity-0 scale-50'} shadow-sm">
                                        <span class="material-symbols-outlined text-[14px] font-bold">check</span>
                                    </div>
                                </div>
                            `;
                        }).join('')}
                    </div>
                </div>
            `;
        }

        if (window.PropertyComponents && window.PropertyComponents.AMENITY_CATEGORIES) {
            window.PropertyComponents.AMENITY_CATEGORIES.forEach(cat => {
                const items = (window.PropertyComponents.AMENITIES_DATA[cat.key] || []).filter(a => a.name.toLowerCase().includes(query));
                if (items.length === 0) return;

                html += `
                    <div class="mt-8">
                        <h3 class="font-bold text-xl text-gray-900 mb-6 flex items-center gap-2">
                            <span class="material-symbols-outlined text-[#F57C28] text-2xl">${cat.icon}</span> ${cat.name}
                        </h3>
                        <div class="grid grid-cols-2 sm:grid-cols-3 gap-4">
                            ${items.map(a => {
                                const isSelected = (listingData.selectedAmenities || []).includes(a.id);
                                return `
                                    <div class="relative p-4 rounded-xl border transition-all duration-200 cursor-pointer flex flex-col items-start gap-2 ${isSelected ? 'bg-[rgba(245,124,40,0.06)] border-[#F57C28] shadow-[0_4px_16px_rgba(245,124,40,0.15)] scale-[1.02]' : 'bg-white border-gray-200 hover:border-gray-300'}" onclick="EDITOR.toggleAmenity('${a.id}')">
                                        <span class="material-symbols-outlined text-[28px] transition-colors duration-200 ${isSelected ? 'text-[#F57C28]' : 'text-gray-500'}">${a.icon}</span>
                                        <span class="font-bold text-sm text-gray-900 leading-tight">${a.name}</span>
                                        <div class="absolute top-3 right-3 w-5 h-5 rounded-full bg-[#F57C28] text-white flex items-center justify-center transition-all duration-200 ${isSelected ? 'opacity-100 scale-100' : 'opacity-0 scale-50'} shadow-sm">
                                            <span class="material-symbols-outlined text-[14px] font-bold">check</span>
                                        </div>
                                    </div>
                                `;
                            }).join('')}
                        </div>
                    </div>
                `;
            });
        }

        if (html === '') {
            html = '<div class="text-center py-12 text-gray-500 font-medium">No amenities found matching your search.</div>';
        }

        container.innerHTML = html;

        const counter = document.getElementById('editor-amenities-counter');
        if (counter) {
            const count = (listingData.selectedAmenities || []).length;
            counter.textContent = `${count} selected`;
        }
    },
    
    toggleCheckoutInst(cb) {
        if (!listingData.checkoutInstructions) listingData.checkoutInstructions = [];
        if (cb.checked) {
            if (!listingData.checkoutInstructions.includes(cb.value)) listingData.checkoutInstructions.push(cb.value);
        } else {
            listingData.checkoutInstructions = listingData.checkoutInstructions.filter(a => a !== cb.value);
        }
        this.triggerAutoSave();
        updateProgress();
    },
    
    updateCounter(type, change) {
        if (!listingData.counterState) listingData.counterState = {};
        let current = parseInt(listingData.counterState[type] || 1);
        current += change;
        if (current < 1 && type !== 'bedrooms' && type !== 'bathrooms') current = 1;
        if (current < 0) current = 0;
        
        listingData.counterState[type] = current;
        document.getElementById(`counter-${type}`).textContent = current;
        
        this.triggerAutoSave();
        updateProgress();
    },
    
    uploadPhotos(e) {
        const files = Array.from(e.target.files);
        if (!listingData.uploadedPhotos) listingData.uploadedPhotos = [];
        
        files.forEach(file => {
            const reader = new FileReader();
            reader.onload = (ev) => {
                listingData.uploadedPhotos.push(ev.target.result);
                renderPhotos();
                this.triggerAutoSave();
                updateProgress();
            };
            reader.readAsDataURL(file);
        });
    },
    
    removePhoto(index) {
        listingData.uploadedPhotos.splice(index, 1);
        renderPhotos();
        this.triggerAutoSave();
        updateProgress();
    },
    
    triggerAutoSave() {
        const spinner = document.getElementById('save-spinner');
        const check = document.getElementById('save-check');
        const statusText = document.getElementById('save-text');
        
        if (check) check.style.display = 'none';
        if (spinner) spinner.style.display = 'block';
        if (statusText) statusText.textContent = 'Auto Saving...';
        
        try {
            localStorage.setItem('pausehour_preview_listing_current', JSON.stringify(listingData));
            localStorage.setItem('pausehour_preview_sync_timestamp', Date.now().toString());
        } catch(e) {}

        clearTimeout(saveTimeout);
        saveTimeout = setTimeout(() => {
            this.performSave();
            if (spinner) spinner.style.display = 'none';
            if (check) check.style.display = 'block';
            if (statusText) statusText.textContent = 'Saved';
        }, 800);
    },
    
    performSave() {
        const isDraft = new URLSearchParams(window.location.search).get('draft') === 'true';
        
        if (currentListingId !== null && !isDraft) {
            let publishedData = localStorage.getItem('pausehour_published_listings');
            let publishedArray = publishedData ? JSON.parse(publishedData) : [];
            publishedArray[parseInt(currentListingId)] = listingData;
            localStorage.setItem('pausehour_published_listings', JSON.stringify(publishedArray));
        } else {
            localStorage.setItem('pausehour_partner_draft', JSON.stringify(listingData));
        }

        try {
            localStorage.setItem('pausehour_preview_listing_current', JSON.stringify(listingData));
            localStorage.setItem('pausehour_preview_sync_timestamp', Date.now().toString());
        } catch(e) {}
    }
};

const SIDEBAR = {
    switchTab(tab) {
        document.querySelectorAll('.sidebar-tab').forEach(el => el.classList.remove('active'));
        document.getElementById(`tab-${tab}`).classList.add('active');
        
        document.getElementById('sidebar-space').classList.add('hidden');
        document.getElementById('sidebar-arrival').classList.add('hidden');
        document.getElementById(`sidebar-${tab}`).classList.remove('hidden');
    },
    selectSection(sectionId) {
        document.querySelectorAll('.sidebar-nav-item').forEach(el => el.classList.remove('active'));
        const activeItem = document.getElementById(`nav-${sectionId}`);
        if(activeItem) activeItem.classList.add('active');
        
        document.querySelectorAll('.editor-section').forEach(el => el.classList.remove('active'));
        const activeSection = document.getElementById(`section-${sectionId}`);
        if(activeSection) activeSection.classList.add('active');
        
        if (sectionId === 'location' && editorLeafletMap) {
            setTimeout(() => { editorLeafletMap.invalidateSize(); }, 100);
        }
    }
};

function updateProgress() {
    const d = listingData;
    const checks = {
        'photos': d.uploadedPhotos && d.uploadedPhotos.length > 0,
        'title': !!d.title,
        'property-type': !!d.selectedPlaceType,
        'rooms-guests': true, // Defaults always set
        'pricing': !!d.basePrice,
        'discounts': !!d.weeklyDiscount || !!d.monthlyDiscount,

        'description': !!d.description,
        'amenities': d.selectedAmenities && d.selectedAmenities.length > 0,
        'location': !!d.city && !!d.street,
        'cancellation': !!d.cancellationPolicy,
        'checkin': !!d.checkinTime,
        'checkout': !!d.checkoutTime,
        'directions': !!d.directionsRoute,
        'checkin-method': !!d.checkinMethod,
        'wifi': !!d.wifiSSID,
        'house-manual': !!d.houseManual,
        'house-rules': true, // Toggles always have state
        'checkout-instructions': d.checkoutInstructions && d.checkoutInstructions.length > 0,
        'guidebooks': !!d.guideFood,
        'interaction': !!d.interactionPref
    };

    let completed = 0;
    let total = Object.keys(checks).length;

    for (const [key, isComplete] of Object.entries(checks)) {
        const dot = document.getElementById(`dot-${key}`);
        if (dot) {
            if (isComplete) {
                dot.classList.add('complete');
                completed++;
            } else {
                dot.classList.remove('complete');
            }
        }
    }

    const percent = Math.round((completed / total) * 100);
    document.getElementById('completion-percent').textContent = `${percent}%`;
    document.getElementById('progress-bar').style.width = `${percent}%`;
}

function renderPhotos() {
    const grid = document.getElementById('photo-grid');
    const dragArea = document.getElementById('drag-drop-area');
    if (!grid) return;
    grid.innerHTML = '';
    
    const photos = listingData.uploadedPhotos || [];
    
    if (photos.length > 0) {
        dragArea.style.display = 'none';
        photos.forEach((src, index) => {
            const div = document.createElement('div');
            div.className = "relative group rounded-xl overflow-hidden aspect-video bg-gray-100 border border-gray-200 shadow-sm";
            div.innerHTML = `
                <img src="${src}" class="w-full h-full object-cover transition duration-300 group-hover:scale-105">
                <button onclick="EDITOR.removePhoto(${index})" class="absolute top-3 right-3 w-8 h-8 bg-white/90 backdrop-blur text-red-500 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition shadow-lg hover:bg-white z-10"><i data-lucide="trash-2" class="w-4 h-4"></i></button>
                ${index === 0 ? '<div class="absolute top-3 left-3 px-3 py-1 bg-white/90 backdrop-blur text-xs font-bold text-gray-900 rounded-lg shadow-sm z-10">Cover</div>' : ''}
            `;
            grid.appendChild(div);
        });
        
        // Add a smaller drag drop area at the end
        const div = document.createElement('label');
        div.className = "relative rounded-xl overflow-hidden aspect-video border-2 border-dashed border-gray-300 bg-gray-50 hover:bg-orange-50 hover:border-[#F57C28] flex flex-col items-center justify-center cursor-pointer transition";
        div.innerHTML = `
            <input type="file" multiple accept="image/*" class="hidden" onchange="EDITOR.uploadPhotos(event)">
            <i data-lucide="plus" class="w-6 h-6 text-gray-400 mb-2"></i>
            <span class="text-sm font-semibold text-gray-600">Add more</span>
        `;
        grid.appendChild(div);
        lucide.createIcons();
    } else {
        dragArea.style.display = 'block';
    }
}

function setupDragDrop() {
    const area = document.getElementById('drag-drop-area');
    if(!area) return;
    
    area.addEventListener('dragover', (e) => {
        e.preventDefault();
        area.classList.add('dragover');
    });
    
    area.addEventListener('dragleave', () => {
        area.classList.remove('dragover');
    });
    
    area.addEventListener('drop', (e) => {
        e.preventDefault();
        area.classList.remove('dragover');
        
        const files = Array.from(e.dataTransfer.files).filter(f => f.type.startsWith('image/'));
        if (!listingData.uploadedPhotos) listingData.uploadedPhotos = [];
        
        files.forEach(file => {
            const reader = new FileReader();
            reader.onload = (ev) => {
                listingData.uploadedPhotos.push(ev.target.result);
                renderPhotos();
                EDITOR.triggerAutoSave();
                updateProgress();
            };
            reader.readAsDataURL(file);
        });
    });
}

// ── Pricing Logic ──
const PRICING = {
    getCalPricing() {
        try {
            const v = localStorage.getItem('ph_cal_pricing');
            return v ? JSON.parse(v) : { basePrice: 3000, weekendType: 'percent', weekendAdj: 10, smartPricing: false };
        } catch {
            return { basePrice: 3000, weekendType: 'percent', weekendAdj: 10, smartPricing: false };
        }
    },
    saveCalPricing(data) {
        localStorage.setItem('ph_cal_pricing', JSON.stringify(data));
    },
    updateBasePrice(val) {
        const base = parseFloat(val) || 0;
        EDITOR.handleInput('basePrice', base);
        
        const cal = this.getCalPricing();
        cal.basePrice = base;
        this.saveCalPricing(cal);
        
        this.updateWeekendText(base);
    },
    updateWeekendText(base) {
        const cal = this.getCalPricing();
        const adjPct = cal.weekendType === 'percent' ? parseFloat(cal.weekendAdj || 10) : 10;
        const wknd = Math.round(base * (1 + adjPct/100));
        const el = document.getElementById('weekend-preview-text');
        if (el) el.textContent = `₹${wknd.toLocaleString('en-IN')} for Fri and Sat`;
    },
    updateWeekendAdj(val) {
        const adj = parseFloat(val) || 0;
        EDITOR.handleInput('weekendAdj', adj);
        
        const cal = this.getCalPricing();
        cal.weekendAdj = adj;
        this.saveCalPricing(cal);
        
        const base = cal.basePrice || 5999;
        this.updateWeekendText(base);
    },
    toggleSmartPricing(checked) {
        EDITOR.handleInput('smartPricing', checked);
        const cal = this.getCalPricing();
        cal.smartPricing = checked;
        this.saveCalPricing(cal);
        
        const guardrails = document.getElementById('smart-pricing-guardrails');
        if (guardrails) {
            if (checked) {
                guardrails.classList.remove('opacity-50', 'pointer-events-none');
            } else {
                guardrails.classList.add('opacity-50', 'pointer-events-none');
            }
        }
    },
    updateMinPrice(val) {
        EDITOR.handleInput('minPrice', parseFloat(val) || 0);
    },
    updateMaxPrice(val) {
        EDITOR.handleInput('maxPrice', parseFloat(val) || 0);
    },
    init() {
        const cal = this.getCalPricing();
        const base = listingData.basePrice || cal.basePrice || 5999;
        const wkndAdj = listingData.weekendAdj !== undefined ? listingData.weekendAdj : (cal.weekendAdj !== undefined ? cal.weekendAdj : 10);
        
        const smart = listingData.smartPricing !== undefined ? listingData.smartPricing : cal.smartPricing;
        const minP = listingData.minPrice || 2157;
        const maxP = listingData.maxPrice || 9243;
        
        const priceEl = document.getElementById('edit-price');
        if (priceEl) priceEl.value = base;
        
        const wkndAdjEl = document.getElementById('edit-weekend-adj');
        if (wkndAdjEl) wkndAdjEl.value = wkndAdj;
        
        const smartEl = document.getElementById('smart-pricing-toggle');
        if (smartEl) smartEl.checked = smart;
        
        const minEl = document.getElementById('edit-min-price');
        if (minEl) minEl.value = minP;
        
        const maxEl = document.getElementById('edit-max-price');
        if (maxEl) maxEl.value = maxP;
        
        // Ensure defaults are saved if not present
        if (cal.basePrice === undefined) {
            cal.basePrice = base;
            cal.weekendAdj = wkndAdj;
            this.saveCalPricing(cal);
        }
        
        this.updateWeekendText(base);
        this.toggleSmartPricing(smart);
    }
};

// ── Promotions Logic ──
const PROMOTIONS = {
    data: {
        weekly: { enabled: false, pct: 10, code: '' },
        monthly: { enabled: false, pct: 20, code: '' },
        lastMinute: { enabled: false, days: 7, pct: 5, code: '' },
        earlyBird: { enabled: false, days: 30, pct: 5, code: '' },
        newListing: { enabled: false, bookings: 5, code: '' },
        topRatedGuest: { enabled: false, pct: 5, code: '' }
    },
    init() {
        try {
            const v = localStorage.getItem('ph_cal_discounts');
            if (v) this.data = JSON.parse(v);
        } catch (e) {}

        const d = this.data;
        const setC = (id, val) => { const e = document.getElementById(id); if (e) e.checked = val; };
        const setV = (id, val) => { const e = document.getElementById(id); if (e) e.value = val; };

        setC('edit-disc-weekly-on', d.weekly?.enabled);
        setV('edit-disc-weekly-pct', d.weekly?.pct);
        
        setC('edit-disc-monthly-on', d.monthly?.enabled);
        setV('edit-disc-monthly-pct', d.monthly?.pct);
        
        setC('edit-disc-lastmin-on', d.lastMinute?.enabled);
        setV('edit-disc-lastmin-days', d.lastMinute?.days);
        setV('edit-disc-lastmin-pct', d.lastMinute?.pct);
        
        setC('edit-disc-earlybird-on', d.earlyBird?.enabled);
        setV('edit-disc-earlybird-days', d.earlyBird?.days);
        setV('edit-disc-earlybird-pct', d.earlyBird?.pct);
        
        setC('edit-disc-newlisting-on', d.newListing?.enabled);
        setV('edit-disc-newlisting-bookings', d.newListing?.bookings);
        
        setC('edit-disc-toprated-on', d.topRatedGuest?.enabled);
        setV('edit-disc-toprated-pct', d.topRatedGuest?.pct);
        
        this.renderBadges();
        
        // Add event listeners for instant sync
        ['weekly', 'monthly', 'lastmin', 'earlybird', 'newlisting', 'toprated'].forEach(p => {
            ['on', 'pct', 'days', 'bookings'].forEach(s => {
                const el = document.getElementById(`edit-disc-${p}-${s}`);
                if (el) el.addEventListener('input', () => PROMOTIONS.save());
            });
        });
    },
    save() {
        const getC = id => document.getElementById(id)?.checked || false;
        const getV = (id, def) => parseFloat(document.getElementById(id)?.value) || def;
        
        const d = this.data;
        d.weekly = { enabled: getC('edit-disc-weekly-on'), pct: getV('edit-disc-weekly-pct', 10) };
        d.weekly.code = d.weekly.enabled ? `WEEKLY${d.weekly.pct}` : '';
        
        d.monthly = { enabled: getC('edit-disc-monthly-on'), pct: getV('edit-disc-monthly-pct', 20) };
        d.monthly.code = d.monthly.enabled ? `MONTHLY${d.monthly.pct}` : '';
        
        d.lastMinute = { enabled: getC('edit-disc-lastmin-on'), days: getV('edit-disc-lastmin-days', 7), pct: getV('edit-disc-lastmin-pct', 5) };
        d.lastMinute.code = d.lastMinute.enabled ? `LASTMIN${d.lastMinute.pct}` : '';
        
        d.earlyBird = { enabled: getC('edit-disc-earlybird-on'), days: getV('edit-disc-earlybird-days', 30), pct: getV('edit-disc-earlybird-pct', 5) };
        d.earlyBird.code = d.earlyBird.enabled ? `EARLY${d.earlyBird.pct}` : '';
        
        d.newListing = { enabled: getC('edit-disc-newlisting-on'), bookings: getV('edit-disc-newlisting-bookings', 5) };
        d.newListing.code = d.newListing.enabled ? `NEWHOST${d.newListing.bookings}` : '';
        
        d.topRatedGuest = { enabled: getC('edit-disc-toprated-on'), pct: getV('edit-disc-toprated-pct', 5) };
        d.topRatedGuest.code = d.topRatedGuest.enabled ? `TOPRATED${d.topRatedGuest.pct}` : '';
        
        localStorage.setItem('ph_cal_discounts', JSON.stringify(d));
        this.renderBadges();
        
        // Push to calendar if it's on the page
        if (window.CAL && typeof window.CAL.render === 'function') {
            window.CAL.render();
            if (typeof window.CAL.refreshMainPanelSummaries === 'function') window.CAL.refreshMainPanelSummaries();
        }
        
        EDITOR.triggerAutoSave();
    },
    renderBadges() {
        const setBadge = (id, enabled, code) => {
            const el = document.getElementById(id);
            if (!el) return;
            if (enabled && code) {
                el.textContent = code;
                el.classList.remove('hidden');
            } else {
                el.classList.add('hidden');
            }
        };
        const d = this.data;
        setBadge('badge-weekly', d.weekly?.enabled, d.weekly?.code);
        setBadge('badge-monthly', d.monthly?.enabled, d.monthly?.code);
        setBadge('badge-lastminute', d.lastMinute?.enabled, d.lastMinute?.code);
        setBadge('badge-earlybird', d.earlyBird?.enabled, d.earlyBird?.code);
        setBadge('badge-newlisting', d.newListing?.enabled, d.newListing?.code);
        setBadge('badge-toprated', d.topRatedGuest?.enabled, d.topRatedGuest?.code);
    }
};

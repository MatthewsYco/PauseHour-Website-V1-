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

// ── Guard against double-initialising the Leaflet map ──
let _propertyMapInstance = null;

async function loadPropertyDetails() {
    const propertyId = getPropertyId();
    if (!propertyId) return;

    try {
        const response = await fetch(`/api/properties/${encodeURIComponent(propertyId)}`, {
            headers: { Accept: 'application/json' }
        });
        if (!response.ok) throw new Error('Failed to load property');

        const property = await response.json();

        // Save globally so the messaging wrapper can re-use without a 2nd fetch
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
        const reviewCount   = rs.reviewCount  || property.reviewsCount || 0;

        if (titleEl)    titleEl.textContent = property.title || property.propertyName || 'Property';
        if (locationEl) locationEl.textContent = [property.locality, property.city, property.state].filter(Boolean).join(', ');
        if (ratingEl)   ratingEl.textContent = Number(displayRating).toFixed(1);
        if (reviewsEl)  reviewsEl.textContent = `(${reviewCount} review${reviewCount === 1 ? '' : 's'})`;
        if (priceEl)    priceEl.textContent = `₹${Number(property.nightlyPrice || 0).toLocaleString('en-IN')}`;
        if (stickyPrice) stickyPrice.textContent = `₹${Number(property.nightlyPrice || 0).toLocaleString('en-IN')}`;
        if (descEl && property.details) {
            descEl.textContent = `${property.title || property.propertyName || 'This stay'} is located in ${[property.locality, property.city].filter(Boolean).join(', ')} and offers ${property.details}.`;
        }

        updateGuestDropdownDisplay();

        const heroImage = document.querySelector('.hero-main-img img');
        if (heroImage && property.image) {
            heroImage.src = property.image;
            heroImage.alt = property.title || property.propertyName || 'Property image';
        }

        renderMap(property);
        renderReviews(property);
        checkReviewEligibility(property.listingId || property.id);

        document.title = `PauseHour | ${property.title || property.propertyName || 'Property Details'}`;
    } catch (error) {
        console.error('Property details load failed:', error);
    }
}

function renderMap(property) {
    if (!property.exactLocation || !property.exactLocation.latitude || !property.exactLocation.longitude) return;

    const { latitude, longitude, city, locality, state, country } = property.exactLocation;
    const mapContainer = document.getElementById('property-map');
    if (!mapContainer) return;

    // Prevent Leaflet from initialising twice (hot-reload / double script exec)
    if (_propertyMapInstance) {
        _propertyMapInstance.setView([latitude, longitude], 14);
        return;
    }

    // Update textual location below heading
    const locationText = document.querySelector('#location p');
    if (locationText) {
        locationText.textContent = [locality, city, state, country].filter(Boolean).join(', ');
    }

    // Initialize Leaflet Map
    _propertyMapInstance = L.map('property-map', {
        center: [latitude, longitude],
        zoom: 14,
        zoomControl: false,
        scrollWheelZoom: false,
        dragging: !L.Browser.mobile
    });

    L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
        attribution: '&copy; OpenStreetMap &copy; CARTO',
        subdomains: 'abcd',
        maxZoom: 20
    }).addTo(_propertyMapInstance);

    const pinIcon = L.divIcon({
        className: 'custom-pin',
        html: `
            <div class="bg-[#F57C28] text-white w-10 h-10 rounded-full flex items-center justify-center shadow-lg border-2 border-white relative z-50">
                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>
            </div>
        `,
        iconSize: [40, 40],
        iconAnchor: [20, 40]
    });
    L.marker([latitude, longitude], { icon: pinIcon }).addTo(_propertyMapInstance);

    L.control.zoom({ position: 'bottomright' }).addTo(_propertyMapInstance);
}

function renderReviews(property) {
    const container = document.getElementById('reviews-content-container');
    if (!container) return;

    const rs = property.ratingSummary || {};
    const displayRating = rs.displayRating || 4.0;
    const reviewCount   = rs.reviewCount   || 0;
    const isMatureRating = rs.isMatureRating || false;

    if (!property.reviews || property.reviews.length === 0) {
        container.innerHTML = `<div class="py-12 text-center text-gray-500 font-medium">No reviews yet. Be the first to review!</div>`;
        return;
    }

    // Build a single review card (fields: guestName, rating, body, createdAt)
    function buildReviewCard(r) {
        const name    = r.guestName || 'Verified Guest';
        const score   = Number(r.rating || 0);
        const text    = r.body   || r.comment || '';
        const date    = r.createdAt ? new Date(r.createdAt).toLocaleDateString('en-US', { month: 'long', year: 'numeric' }) : '';
        return `
        <div>
            <div class="flex items-center gap-4 mb-3">
                <img src="https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=F57C28&color=fff&bold=true" class="w-12 h-12 rounded-full object-cover">
                <div>
                    <p class="font-bold text-gray-900 text-base">${name}</p>
                    <p class="text-xs text-gray-500">Verified Guest</p>
                </div>
            </div>
            <div class="flex items-center gap-2 text-xs text-gray-900 font-semibold mb-2">
                <span class="flex items-center gap-0.5">
                    ${Array(5).fill(0).map((_, i) => `<i data-lucide="star" class="w-3 h-3 ${i < score ? 'fill-gray-900 text-gray-900' : 'text-gray-300'}"></i>`).join('')}
                </span>
                ${date ? `<span class="text-gray-300">&bull;</span><span>${date}</span>` : ''}
            </div>
            <p class="text-gray-700 text-base leading-relaxed line-clamp-3">${text}</p>
        </div>`;
    }

    const reviewsHtml = property.reviews.slice(0, 4).map(buildReviewCard).join('');

    if (!isMatureRating) {
        container.innerHTML = `
            <h3 class="text-[22px] font-bold text-gray-900 mb-2 tracking-tight">
                <span class="flex items-center gap-2"><i data-lucide="star" class="w-6 h-6 fill-gray-900 text-gray-900"></i>${Number(displayRating).toFixed(1)}</span>
            </h3>
            <p class="text-sm text-gray-500 mb-6">${reviewCount} review${reviewCount === 1 ? '' : 's'}</p>
            <div class="grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-8">${reviewsHtml}</div>
            ${property.reviews.length > 4 ? `<button onclick="openAllReviewsModal()" class="mt-8 px-6 py-3 border-2 border-gray-900 text-gray-900 font-bold rounded-xl hover:bg-[#F57C28] hover:border-[#F57C28] hover:text-white transition">Show all ${reviewCount} reviews</button>` : ''}
        `;
        if (window.lucide) lucide.createIcons();
        return;
    }

    // Mature rating: compute real category averages from actual review data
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
            <p class="text-sm font-semibold text-gray-900">${label}</p>
            <p class="text-[15px] font-bold text-gray-900">${avg.toFixed(1)}</p>
            <div class="w-full bg-gray-200 h-1 rounded-full"><div class="bg-gray-900 h-1 rounded-full" style="width:${pct}%"></div></div>
        </div>`;
    }).join('');

    container.innerHTML = `
        <div class="flex items-baseline gap-3 mb-8">
            <h2 class="text-5xl font-bold text-gray-900 tracking-tight">${Number(displayRating).toFixed(1)}</h2>
            <div>
                <p class="font-bold text-gray-900 text-lg">Overall rating</p>
                <p class="text-sm text-gray-500">${reviewCount} review${reviewCount === 1 ? '' : 's'}</p>
            </div>
        </div>

        <div class="grid grid-cols-2 md:grid-cols-6 gap-x-8 gap-y-6 mb-8 border-t border-b border-gray-100 py-6">
            ${detailedScoresHtml}
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-8">
            ${reviewsHtml}
        </div>

        ${property.reviews.length > 4 ? `<button onclick="openAllReviewsModal()" class="mt-8 px-6 py-3 border-2 border-gray-900 text-gray-900 font-bold rounded-xl hover:bg-[#F57C28] hover:border-[#F57C28] hover:text-white transition">Show all ${reviewCount} reviews</button>` : ''}
    `;

    if (window.lucide) lucide.createIcons();
}

// ── Review Eligibility + "Write a Review" Flow ──
async function checkReviewEligibility(listingId) {
    if (!listingId) return;
    try {
        const user = window.getCurrentUser ? getCurrentUser() : null;
        const guestId = user?.email || localStorage.getItem('ph_guest_id') || 'guest-local';
        const isLoggedIn = localStorage.getItem('isLoggedIn') === 'true';
        
        if (!isLoggedIn) return; // Only logged in users can write a review

        const res = await fetch(`/api/listings/${encodeURIComponent(listingId)}/review-eligibility?guestId=${encodeURIComponent(guestId)}`);
        
        let orderId = '';
        if (res.ok) {
            const data = await res.json();
            if (data.reason === 'already_reviewed') {
                injectAlreadyReviewedMessage();
                return;
            }
            if (data.eligible) {
                orderId = data.orderId;
            }
        }
        
        injectWriteReviewButton(orderId);
    } catch (e) {
        // Unconditionally show the review button for logged-in users even if check fails
        injectWriteReviewButton(''); 
    }
}

function injectAlreadyReviewedMessage() {
    const container = document.getElementById('reviews-content-container');
    if (!container) return;
    const msg = document.createElement('div');
    msg.className = 'mt-8 p-4 bg-gray-50 border border-gray-200 rounded-xl max-w-sm';
    msg.innerHTML = `
        <div class="flex items-start gap-3">
            <i data-lucide="check-circle" class="w-5 h-5 text-[#F57C28] shrink-0 mt-0.5"></i>
            <div>
                <p class="font-bold text-gray-900 text-sm">You reviewed this Space</p>
                <p class="text-xs text-gray-500 mt-0.5">Thank you for sharing your experience!</p>
            </div>
        </div>`;
    container.appendChild(msg);
    if (window.lucide) lucide.createIcons();
}

function injectWriteReviewButton(orderId) {
    const container = document.getElementById('reviews-content-container');
    if (!container) return;
    const btn = document.createElement('div');
    btn.className = 'mt-8';
    btn.innerHTML = `
        <button onclick="openReviewModal('${orderId}')" class="inline-flex items-center gap-2 px-6 py-3 border-2 border-[#F57C28] text-[#F57C28] font-bold rounded-xl hover:bg-[#F57C28] hover:text-white transition">
            <i data-lucide="edit-2" class="w-4 h-4"></i> Write a Review
        </button>`;
    container.appendChild(btn);
    if (window.lucide) lucide.createIcons();
}

function openReviewModal(orderId) {
    const modal = document.getElementById('write-review-modal');
    if (modal) {
        modal.dataset.orderId = orderId;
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
        const html = window._currentProperty.reviews.map(r => {
            const name    = r.guestName || 'Verified Guest';
            const score   = Number(r.rating || 0);
            const text    = r.body   || r.comment || '';
            const date    = r.createdAt ? new Date(r.createdAt).toLocaleDateString('en-US', { month: 'long', year: 'numeric' }) : '';
            return `
            <div class="mb-8 pb-8 border-b border-gray-100 last:border-0 last:mb-0 last:pb-0">
                <div class="flex items-center gap-4 mb-3">
                    <img src="https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=F57C28&color=fff&bold=true" class="w-12 h-12 rounded-full object-cover">
                    <div>
                        <p class="font-bold text-gray-900 text-base">${name}</p>
                        <p class="text-xs text-gray-500">Verified Guest</p>
                    </div>
                </div>
                <div class="flex items-center gap-2 text-xs text-gray-900 font-semibold mb-2">
                    <span class="flex items-center gap-0.5">
                        ${Array(5).fill(0).map((_, i) => `<i data-lucide="star" class="w-3 h-3 ${i < score ? 'fill-gray-900 text-gray-900' : 'text-gray-300'}"></i>`).join('')}
                    </span>
                    ${date ? `<span class="text-gray-300">&bull;</span><span>${date}</span>` : ''}
                </div>
                <p class="text-gray-700 text-base leading-relaxed">${text}</p>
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
    const modal = document.getElementById('write-review-modal');
    const orderId = modal?.dataset.orderId;
    const rating = Number(document.getElementById('review-rating-value')?.value || 0);
    const body   = document.getElementById('review-body-input')?.value?.trim();
    const btn    = document.getElementById('submit-review-btn');

    if (rating < 1 || rating > 5) {
        alert('Please select a star rating.');
        return;
    }
    if (!body) {
        alert('Please write a review.');
        return;
    }

    if (btn) { btn.disabled = true; btn.textContent = 'Submitting…'; }

    try {
        const listingId = window._currentProperty?.listingId;
        const user = window.getCurrentUser ? getCurrentUser() : null;
        const guestId = user?.email || localStorage.getItem('ph_guest_id') || 'guest-local';
        const guestName = localStorage.getItem('userName') || 'Guest';

        const url = orderId 
            ? `/api/bookings/${encodeURIComponent(orderId)}/review` 
            : `/api/listings/${encodeURIComponent(listingId)}/review`;
            
        const payload = {
            rating,
            body,
            guestId,
            guestName,
            title: 'Guest review'
        };

        const res = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        const data = await res.json();
        if (res.ok && data.review) {
            closeReviewModal();
            // Reload reviews section
            const propId = getPropertyId();
            if (propId) {
                const resp = await fetch(`/api/properties/${encodeURIComponent(propId)}`, { headers: { Accept: 'application/json' } });
                if (resp.ok) { const p = await resp.json(); renderReviews(p); }
            }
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
    const adultEl = document.getElementById('guest-count-adults');
    const childEl = document.getElementById('guest-count-children');
    if (adultEl) adultEl.textContent = window._guestCounts.adults;
    if (childEl) childEl.textContent = window._guestCounts.children;
    
    // Set initial minus button states
    const btnAdultsMinus = document.getElementById('btn-adults-minus');
    const btnChildrenMinus = document.querySelector(`button[onclick="changeGuests('children', -1)"]`);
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
    if (label) label.textContent = `${total} guest${total !== 1 ? 's' : ''}`;
    // Keep the hidden input in sync for the quote/booking APIs
    const hidden = document.getElementById('booking-guests-count');
    if (hidden) hidden.value = total;
    updateBookingQuote();
}

function changeGuests(type, delta) {
    const total = window._guestCounts.adults + window._guestCounts.children;

    if (type === 'adults') {
        window._guestCounts.adults = Math.max(1, window._guestCounts.adults + delta);
    } else if (type === 'children') {
        window._guestCounts.children = Math.max(0, window._guestCounts.children + delta);
    }
    
    const newTotal = window._guestCounts.adults + window._guestCounts.children;
    
    // Update counter display
    const adultEl = document.getElementById('guest-count-adults');
    const childEl = document.getElementById('guest-count-children');
    if (adultEl)  adultEl.textContent  = window._guestCounts.adults;
    if (childEl)  childEl.textContent  = window._guestCounts.children;
    
    // Update minus buttons state
    const btnAdultsMinus = document.getElementById('btn-adults-minus');
    const btnChildrenMinus = document.querySelector(`button[onclick="changeGuests('children', -1)"]`);
    if (btnAdultsMinus) btnAdultsMinus.disabled = window._guestCounts.adults <= 1;
    if (btnChildrenMinus) btnChildrenMinus.disabled = window._guestCounts.children <= 0;
    
    // Update URL parameter
    const url = new URL(window.location);
    url.searchParams.set('guests', newTotal);
    window.history.replaceState({}, '', url);
    
    updateGuestDropdownDisplay();
}

function toggleGuestDropdown() {
    const panel = document.getElementById('guest-dropdown-panel');
    if (panel) panel.classList.toggle('hidden');
}

// Close the guest dropdown when clicking outside
document.addEventListener('click', (e) => {
    const widget = document.querySelector('.booking-widget');
    const panel  = document.getElementById('guest-dropdown-panel');
    if (panel && widget && !widget.contains(e.target)) panel.classList.add('hidden');
});

// ── Calendar Generation ──
async function loadAvailability() {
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

function renderCalendar() {
    const cal1 = document.getElementById('cal-month-1');
    const cal2 = document.getElementById('cal-month-2');
    if (!cal1 || !cal2) return;

    const renderMonth = (container, monthOffset) => {
        let date = new Date(currentYear, currentMonth + monthOffset, 1);
        const y = date.getFullYear();
        const m = date.getMonth();
        
        container.previousElementSibling.previousElementSibling.textContent = date.toLocaleString('default', { month: 'long', year: 'numeric' });
        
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
                    classes += "bg-gray-900 text-white font-bold";
                } else if (selectedCheckOut === dateStr) {
                    classes += "bg-gray-900 text-white font-bold";
                } else if (selectedCheckIn && selectedCheckOut && dateStr > selectedCheckIn && dateStr < selectedCheckOut) {
                    classes += "bg-gray-100";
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
    
    renderMonth(cal1, 0);
    renderMonth(cal2, 1);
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
    
    if (selectedCheckIn && selectedCheckOut) {
        btnReserve.removeAttribute('disabled');
        await updateBookingQuote();
        quoteDetails.classList.remove('hidden');
    } else {
        btnReserve.setAttribute('disabled', 'true');
        quoteDetails.classList.add('hidden');
    }
}

async function updateBookingQuote() {
    if (!selectedCheckIn || !selectedCheckOut) return;
    
    const propertyId = getPropertyId();
    const guests = getGuestCount();
    
    try {
        const url = `/api/bookings/quote?listingId=${encodeURIComponent(propertyId)}&checkIn=${selectedCheckIn}&checkOut=${selectedCheckOut}&guests=${guests}`;
        const res = await fetch(url);
        if (res.ok) {
            const data = await res.json();
            document.getElementById('booking-price-x-nights').textContent = `₹${(data.baseAmount / data.nights).toLocaleString('en-IN')} x ${data.nights} nights`;
            document.getElementById('booking-base-amount').textContent = `₹${data.baseAmount.toLocaleString('en-IN')}`;
            document.getElementById('booking-service-fee').textContent = `₹${data.serviceFee.toLocaleString('en-IN')}`;
            document.getElementById('booking-taxes').textContent = `₹${data.taxes.toLocaleString('en-IN')}`;
            document.getElementById('booking-total').textContent = `₹${data.total.toLocaleString('en-IN')}`;
        }
    } catch (e) {
        console.error('Failed to get quote:', e);
    }
}

function handleBookClick(event) {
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

loadAvailability();
loadPropertyDetails();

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
let currentProperty = null;

// Hook into loadPropertyDetails to save current property for messaging
// Use the globally stored property to avoid a 2nd network fetch
const originalLoadPropertyDetails = loadPropertyDetails;
loadPropertyDetails = async function() {
    await originalLoadPropertyDetails();
    currentProperty = window._currentProperty || null;
    if (currentProperty) {
        const hostName   = currentProperty.host?.name || 'Host';
        const modalTitle = document.getElementById('modal-host-name');
        if (modalTitle) modalTitle.textContent = `Contact ${hostName}`;
    }
};

async function openMessageModal() {
    document.getElementById('message-modal').classList.remove('hidden');
    if (!currentProperty) return;
    
    const partnerId = currentProperty.host?.id || 1;
    const partnerName = currentProperty.host?.name || 'Host';
    
    // Ensure conversation exists
    const conversation = await PauseHourMessaging.ensureConversation(currentProperty.listingId, partnerId, partnerName);
    if (conversation) {
        PauseHourMessaging.currentConversationId = conversation.conversationId;
        await refreshMessages();
        
        // Start polling
        if (!PauseHourMessaging.pollingInterval) {
            PauseHourMessaging.pollingInterval = setInterval(refreshMessages, 3000);
        }
    }
}

function closeMessageModal() {
    document.getElementById('message-modal').classList.add('hidden');
    if (PauseHourMessaging.pollingInterval) {
        clearInterval(PauseHourMessaging.pollingInterval);
        PauseHourMessaging.pollingInterval = null;
    }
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
        const hostName = currentProperty?.host?.name || 'the host';
        const hostAvatar = currentProperty?.host?.image || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=150';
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

// ── Photo Gallery Modal Logic ──
function openGalleryModal() {
    const modal = document.getElementById('gallery-modal');
    if (!modal) return;
    
    // In a real app we'd get all property images. For now we use the existing ones in the DOM.
    const images = Array.from(document.querySelectorAll('.premium-gallery img')).map(img => img.src);
    const content = document.getElementById('gallery-modal-content');
    if (content && content.children.length === 0) {
        content.innerHTML = images.map((src, index) => `
            <div class="${index % 3 === 0 ? 'md:col-span-2' : ''} h-64 md:h-96 rounded-xl overflow-hidden relative group cursor-pointer">
                <img src="${src}" class="w-full h-full object-cover transition duration-500 group-hover:scale-105" alt="Property Image ${index + 1}">
            </div>
        `).join('');
    }
    
    document.body.style.overflow = 'hidden'; // Prevent background scrolling
    modal.classList.remove('hidden');
}

function closeGalleryModal() {
    const modal = document.getElementById('gallery-modal');
    if (!modal) return;
    
    document.body.style.overflow = '';
    modal.classList.add('hidden');
}

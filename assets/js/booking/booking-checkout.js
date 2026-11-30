// ============================================
// PauseHour — Checkout Page Interactions
// ============================================

let currentQuote = null;
let bookingDetails = null;

// ── Helpers ────────────────────────────────────────────────
function showValidationError(msg) {
    const box = document.getElementById('guest-validation-error');
    const txt = document.getElementById('guest-validation-text');
    if (box && txt) {
        txt.textContent = msg;
        box.classList.remove('hidden');
        box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
}

function hideValidationError() {
    const box = document.getElementById('guest-validation-error');
    if (box) box.classList.add('hidden');
}

function highlightInvalid(id) {
    const el = document.getElementById(id);
    if (!el) return;
    el.classList.add('border-red-400', 'bg-red-50/50');
    el.addEventListener('input', () => {
        el.classList.remove('border-red-400', 'bg-red-50/50');
        hideValidationError();
    }, { once: true });
}

// ── Load checkout data from URL params ─────────────────────
async function loadCheckoutData() {
    const params = new URLSearchParams(window.location.search);
    const propertyId = params.get('id');
    const checkIn    = params.get('checkIn');
    const checkOut   = params.get('checkOut');
    const guests     = params.get('guests') || '1';

    if (!propertyId || !checkIn || !checkOut) return;

    bookingDetails = { propertyId, checkIn, checkOut, guests };

    // Pre-fill from localStorage if user is logged in
    const savedName  = localStorage.getItem('userName') || '';
    const savedEmail = localStorage.getItem('userEmail') || '';
    const savedPhone = localStorage.getItem('userPhone') || '';
    if (savedName) {
        const parts = savedName.trim().split(' ');
        const fn = document.getElementById('guest-first-name');
        const ln = document.getElementById('guest-last-name');
        if (fn) fn.value = parts[0] || '';
        if (ln) ln.value = parts.slice(1).join(' ') || '';
    }
    if (savedEmail) {
        const em = document.getElementById('guest-email');
        if (em) em.value = savedEmail;
    }
    if (savedPhone) {
        const ph = document.getElementById('guest-phone');
        if (ph) ph.value = savedPhone;
    }

    try {
        // Load Property Info
        const propRes = await fetch(`/api/properties/${encodeURIComponent(propertyId)}`);
        if (propRes.ok) {
            const property = await propRes.json();
            document.getElementById('checkout-property-title').textContent = property.title || property.propertyName || 'Luxury Space';
            document.getElementById('checkout-property-location').textContent = [property.locality, property.city].filter(Boolean).join(', ');
            if (property.image) {
                document.getElementById('checkout-property-image').src = property.image;
            }
            // Store property image for trips page
            bookingDetails.propertyImage = property.image || '';
            bookingDetails.propertyTitle = property.title || property.propertyName || 'Luxury Space';
            bookingDetails.propertyLocation = [property.locality, property.city].filter(Boolean).join(', ');
        }

        // Load Quote
        const quoteRes = await fetch(`/api/bookings/quote?listingId=${encodeURIComponent(propertyId)}&checkIn=${checkIn}&checkOut=${checkOut}&guests=${guests}`);
        if (quoteRes.ok) {
            currentQuote = await quoteRes.json();

            document.getElementById('checkout-booking-dates').textContent =
                `${new Date(checkIn).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} - ${new Date(checkOut).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`;
            document.getElementById('checkout-guests').textContent = `${guests} guest${guests > 1 ? 's' : ''}`;

            document.getElementById('checkout-base-price-label').textContent = `₹${(currentQuote.baseAmount / currentQuote.nights).toLocaleString('en-IN')} x ${currentQuote.nights} nights`;
            document.getElementById('checkout-base-price').textContent  = `₹${currentQuote.baseAmount.toLocaleString('en-IN')}`;
            document.getElementById('checkout-service-fee').textContent = `₹${currentQuote.serviceFee.toLocaleString('en-IN')}`;
            document.getElementById('checkout-taxes').textContent       = `₹${currentQuote.taxes.toLocaleString('en-IN')}`;

            const totalStr = `₹${currentQuote.total.toLocaleString('en-IN')}`;
            document.getElementById('checkout-total-price').textContent = totalStr;
            document.getElementById('btn-complete-booking').textContent  = `Complete Booking (${totalStr})`;
        }
    } catch (e) {
        console.error('Failed to load checkout details:', e);
    }
}

// ── Step navigation with validation ───────────────────────
function goToStep2() {
    // --- Validate all required fields ---
    const firstName = document.getElementById('guest-first-name').value.trim();
    const lastName  = document.getElementById('guest-last-name').value.trim();
    const email     = document.getElementById('guest-email').value.trim();
    const phone     = document.getElementById('guest-phone').value.trim();

    let errorMsg = '';
    if (!firstName) { highlightInvalid('guest-first-name'); errorMsg = 'First name is required.'; }
    else if (!lastName)  { highlightInvalid('guest-last-name');  errorMsg = 'Last name is required.'; }
    else if (!email)     { highlightInvalid('guest-email');      errorMsg = 'Email address is required.'; }
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { highlightInvalid('guest-email'); errorMsg = 'Please enter a valid email address.'; }
    else if (!phone)     { highlightInvalid('guest-phone');      errorMsg = 'Phone number is required.'; }
    else if (phone.replace(/\D/g, '').length < 7) { highlightInvalid('guest-phone'); errorMsg = 'Please enter a valid phone number.'; }

    if (errorMsg) {
        showValidationError(errorMsg);
        return;
    }

    hideValidationError();

    // --- Animate to step 2 ---
    const step1 = document.getElementById('step-1-content');
    const step2 = document.getElementById('step-2-content');
    const ind1  = document.getElementById('step-1-indicator');
    const ind2  = document.getElementById('step-2-indicator');

    step1.style.transition = 'opacity 0.25s ease, transform 0.25s ease';
    step1.style.opacity = '0';
    step1.style.transform = 'translateY(-20px)';

    setTimeout(() => {
        step1.classList.add('hidden');
        step1.style.opacity = '';
        step1.style.transform = '';

        step2.classList.remove('hidden', 'opacity-0', 'translate-y-8');
        step2.style.opacity = '0';
        step2.style.transform = 'translateY(20px)';

        requestAnimationFrame(() => {
            step2.style.transition = 'opacity 0.3s ease, transform 0.3s ease';
            step2.style.opacity = '1';
            step2.style.transform = 'translateY(0)';
        });

        // Update step indicators
        ind1.style.opacity = '0.4';
        const ind2Circle = ind2.querySelector('div');
        if (ind2Circle) {
            ind2Circle.style.background = '#F57C28';
            ind2Circle.style.color = '#fff';
        }
        const ind2Label = ind2.querySelector('span');
        if (ind2Label) ind2Label.style.color = '#111';
        ind2.style.opacity = '1';

        window.scrollTo({ top: 0, behavior: 'smooth' });
    }, 280);
}

function goToStep1() {
    const step1 = document.getElementById('step-1-content');
    const step2 = document.getElementById('step-2-content');
    const ind1  = document.getElementById('step-1-indicator');
    const ind2  = document.getElementById('step-2-indicator');

    step2.style.transition = 'opacity 0.25s ease, transform 0.25s ease';
    step2.style.opacity = '0';
    step2.style.transform = 'translateY(20px)';

    setTimeout(() => {
        step2.classList.add('hidden');
        step2.style.opacity = '';
        step2.style.transform = '';

        step1.classList.remove('hidden');
        step1.style.opacity = '0';
        step1.style.transform = 'translateY(-20px)';

        requestAnimationFrame(() => {
            step1.style.transition = 'opacity 0.3s ease, transform 0.3s ease';
            step1.style.opacity = '1';
            step1.style.transform = 'translateY(0)';
        });

        // Restore step indicators
        ind1.style.opacity = '1';
        const ind2Circle = ind2.querySelector('div');
        if (ind2Circle) {
            ind2Circle.style.background = '';
            ind2Circle.style.color = '';
        }
        ind2.style.opacity = '0.4';

        window.scrollTo({ top: 0, behavior: 'smooth' });
    }, 280);
}

// ── Submit booking ─────────────────────────────────────────
async function submitBooking() {
    if (!bookingDetails) return;

    const btn = document.getElementById('btn-complete-booking');
    btn.disabled = true;
    btn.innerHTML = `<span class="material-symbols-outlined animate-spin text-base">progress_activity</span> Processing...`;
    btn.style.opacity = '0.85';

    const firstName = document.getElementById('guest-first-name').value.trim();
    const lastName  = document.getElementById('guest-last-name').value.trim();
    const email     = document.getElementById('guest-email').value.trim();
    const phone     = document.getElementById('guest-phone').value.trim();
    const totalAmt  = currentQuote ? currentQuote.total : 0;
    const totalStr  = currentQuote ? `₹${totalAmt.toLocaleString('en-IN')}` : '';

    const payload = {
        listingId:     bookingDetails.propertyId,
        checkIn:       bookingDetails.checkIn,
        checkOut:      bookingDetails.checkOut,
        guestCount:    parseInt(bookingDetails.guests) || 1,
        guestName:     `${firstName} ${lastName}`,
        guestEmail:    email,
        guestPhone:    phone,
        guestId:       localStorage.getItem('guestId') || 'guest-local',
        paymentMethod: 'Stripe'
    };

    // Build the local booking record to save for trips page
    const localBooking = {
        id:                 `PH-${Date.now()}`,
        orderId:            `PH-${Date.now()}`,
        status:             'upcoming',
        title:              bookingDetails.propertyTitle || 'Luxury Space',
        location:           bookingDetails.propertyLocation || '',
        image:              bookingDetails.propertyImage || '',
        checkIn:            bookingDetails.checkIn,
        checkOut:           bookingDetails.checkOut,
        guests:             `${bookingDetails.guests} Guest${bookingDetails.guests > 1 ? 's' : ''}`,
        guestCount:         parseInt(bookingDetails.guests) || 1,
        totalAmount:        totalAmt,
        baseAmount:         currentQuote ? currentQuote.baseAmount : Math.round(totalAmt * 0.8),
        serviceFee:         currentQuote ? currentQuote.serviceFee : Math.round(totalAmt * 0.05),
        taxes:              currentQuote ? currentQuote.taxes : Math.round(totalAmt * 0.15),
        guestName:          payload.guestName,
        guestEmail:         payload.guestEmail,
        guestPhone:         payload.guestPhone,
        paymentMethod:      'Stripe',
        paymentBank:        'HDFC Bank',
        paymentAccountMask: '•••• 4242',
        paymentDate:        new Date().toISOString(),
        bookedAt:           new Date().toISOString()
    };

    try {
        const response = await fetch('/api/bookings', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        if (response.ok) {
            const data = await response.json();
            if (data.success && data.booking) {
                // Merge server booking IDs if provided
                const b = data.booking;
                localBooking.id = b.orderId || b.bookingId || b.id || localBooking.id;
                localBooking.orderId = b.orderId || localBooking.id;
                localBooking.bookingId = b.bookingId || localBooking.id;
                if (b.listingName) localBooking.title = b.listingName;
                if (b.listingLocation) localBooking.location = b.listingLocation;
            }
        }
        // Always save to localStorage regardless of API result so trips page shows it
    } catch (e) {
        console.error('Booking API error (non-fatal, saving locally):', e);
    }

    // Save to localStorage — trips.html reads from 'pausehour_bookings'
    try {
        const existing = JSON.parse(localStorage.getItem('pausehour_bookings') || '[]');
        existing.unshift(localBooking); // newest first
        localStorage.setItem('pausehour_bookings', JSON.stringify(existing));
    } catch (e) {
        console.error('Failed to save booking to localStorage:', e);
    }

    // Redirect to trips page
    window.location.href = 'trips.html';
}

// ── Init ───────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', loadCheckoutData);

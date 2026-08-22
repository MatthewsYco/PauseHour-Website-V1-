// ============================================
// PauseHour — Checkout Page Interactions
// ============================================

let currentQuote = null;
let bookingDetails = null;

async function loadCheckoutData() {
    const params = new URLSearchParams(window.location.search);
    const propertyId = params.get('id');
    const checkIn = params.get('checkIn');
    const checkOut = params.get('checkOut');
    const guests = params.get('guests');
    
    if (!propertyId || !checkIn || !checkOut) return;
    
    bookingDetails = { propertyId, checkIn, checkOut, guests };

    try {
        // Load Property Info
        const propRes = await fetch(`/api/properties/${encodeURIComponent(propertyId)}`);
        if (propRes.ok) {
            const property = await propRes.json();
            document.getElementById('checkout-property-title').textContent = property.title || property.propertyName;
            document.getElementById('checkout-property-location').textContent = [property.locality, property.city].filter(Boolean).join(', ');
            if (property.image) {
                document.getElementById('checkout-property-image').src = property.image;
            }
        }

        // Load Quote
        const quoteRes = await fetch(`/api/bookings/quote?listingId=${encodeURIComponent(propertyId)}&checkIn=${checkIn}&checkOut=${checkOut}&guests=${guests}`);
        if (quoteRes.ok) {
            currentQuote = await quoteRes.json();
            
            document.getElementById('checkout-booking-dates').textContent = `${new Date(checkIn).toLocaleDateString('en-US', {month:'short', day:'numeric'})} - ${new Date(checkOut).toLocaleDateString('en-US', {month:'short', day:'numeric', year:'numeric'})}`;
            document.getElementById('checkout-guests').textContent = `${guests} guests`;
            
            document.getElementById('checkout-base-price-label').textContent = `₹${(currentQuote.baseAmount / currentQuote.nights).toLocaleString('en-IN')} x ${currentQuote.nights} nights`;
            document.getElementById('checkout-base-price').textContent = `₹${currentQuote.baseAmount.toLocaleString('en-IN')}`;
            document.getElementById('checkout-service-fee').textContent = `₹${currentQuote.serviceFee.toLocaleString('en-IN')}`;
            document.getElementById('checkout-taxes').textContent = `₹${currentQuote.taxes.toLocaleString('en-IN')}`;
            
            const totalStr = `₹${currentQuote.total.toLocaleString('en-IN')}`;
            document.getElementById('checkout-total-price').textContent = totalStr;
            document.getElementById('btn-complete-booking').innerHTML = `<span class="material-symbols-outlined">lock</span> Complete Booking (${totalStr})`;
        }
    } catch (e) {
        console.error('Failed to load checkout details:', e);
    }
}

async function submitBooking() {
    if (!currentQuote || !bookingDetails) return;
    
    const btn = document.getElementById('btn-complete-booking');
    btn.disabled = true;
    btn.textContent = 'Processing...';

    const payload = {
        listingId: bookingDetails.propertyId,
        checkIn: bookingDetails.checkIn,
        checkOut: bookingDetails.checkOut,
        guestCount: parseInt(bookingDetails.guests) || 1,
        guestName: `${document.getElementById('guest-first-name').value} ${document.getElementById('guest-last-name').value}`.trim(),
        guestEmail: document.getElementById('guest-email').value,
        guestId: localStorage.getItem('guestId') || 'guest-local',
        paymentMethod: 'Razorpay'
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
                window.location.href = `trips.html`;
            }
        } else {
            const err = await response.json();
            alert('Failed to book: ' + (err.error || 'Unknown error'));
            btn.disabled = false;
            btn.innerHTML = `<span class="material-symbols-outlined">lock</span> Complete Booking (₹${currentQuote.total.toLocaleString('en-IN')})`;
        }
    } catch (e) {
        console.error(e);
        alert('An error occurred during checkout.');
        btn.disabled = false;
        btn.innerHTML = `<span class="material-symbols-outlined">lock</span> Complete Booking (₹${currentQuote.total.toLocaleString('en-IN')})`;
    }
}

document.addEventListener('DOMContentLoaded', loadCheckoutData);

function goToStep2() {
    const step1 = document.getElementById('step-1-content');
    const step2 = document.getElementById('step-2-content');
    const indicator1 = document.getElementById('step-1-indicator');
    const indicator2 = document.getElementById('step-2-indicator');

    step1.classList.add('opacity-0', '-translate-y-8');
    setTimeout(() => {
        step1.classList.add('hidden');
        step2.classList.remove('hidden');
        setTimeout(() => { step2.classList.remove('opacity-0', 'translate-y-8'); }, 50);
        
        indicator1.classList.add('opacity-40');
        indicator2.classList.remove('opacity-40');
        indicator2.querySelector('div').classList.replace('bg-surface-container-highest', 'bg-primary');
        indicator2.querySelector('div').classList.replace('text-on-surface', 'text-white');
        indicator2.querySelector('span').classList.add('text-primary');
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }, 300);
}

function goToStep1() {
    const step1 = document.getElementById('step-1-content');
    const step2 = document.getElementById('step-2-content');
    const indicator1 = document.getElementById('step-1-indicator');
    const indicator2 = document.getElementById('step-2-indicator');

    step2.classList.add('opacity-0', 'translate-y-8');
    setTimeout(() => {
        step2.classList.add('hidden');
        step1.classList.remove('hidden');
        setTimeout(() => { step1.classList.remove('opacity-0', '-translate-y-8'); }, 50);
        
        indicator1.classList.remove('opacity-40');
        indicator2.classList.add('opacity-40');
        indicator2.querySelector('div').classList.replace('bg-primary', 'bg-surface-container-highest');
        indicator2.querySelector('div').classList.replace('text-white', 'text-on-surface');
        indicator2.querySelector('span').classList.remove('text-primary');
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }, 300);
}

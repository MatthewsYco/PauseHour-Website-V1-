// ============================================
// PauseHour — Boarding Pass Interactions
// ============================================

document.addEventListener('DOMContentLoaded', async () => {
    const params = new URLSearchParams(window.location.search);
    const orderId = params.get('orderId');
    if (!orderId) {
        alert("No order ID provided");
        return;
    }

    try {
        const response = await fetch(`/api/bookings/${encodeURIComponent(orderId)}`);
        if (!response.ok) throw new Error('Failed to fetch booking');
        const { booking } = await response.json();

        // Populate elements
        document.getElementById('pass-guest-name').textContent = booking.guestName;
        
        const checkIn = new Date(booking.checkIn);
        const checkOut = new Date(booking.checkOut);
        
        document.getElementById('pass-booking-date').textContent = checkIn.toLocaleDateString('en-US', {month: 'short', day: 'numeric', year: 'numeric'});
        
        // Use property API to get city/details
        try {
            const propRes = await fetch(`/api/properties/${encodeURIComponent(booking.listingId)}`);
            if (propRes.ok) {
                const property = await propRes.json();
                document.getElementById('pass-city').textContent = property.city || 'Hyderabad';
                document.getElementById('pass-property-title').textContent = property.title || property.propertyName;
                document.getElementById('pass-property-address').textContent = [property.locality, property.city, property.state].filter(Boolean).join(', ');
            }
        } catch (e) {
            console.error('Property fetch failed', e);
        }

        const nights = Math.max(1, Math.round((checkOut - checkIn) / (1000 * 60 * 60 * 24)));
        document.getElementById('pass-time-slot').textContent = `${nights} Night${nights > 1 ? 's' : ''}`;
        
        document.getElementById('pass-id-small').textContent = booking.bookingId;
        document.getElementById('pass-id-large').textContent = booking.bookingId;

    } catch (e) {
        console.error('Error populating boarding pass:', e);
        document.getElementById('pass-guest-name').textContent = "Error loading ticket";
    }
});

// Simple button press animation
document.querySelectorAll('button').forEach(button => {
    button.addEventListener('mousedown', () => button.classList.add('scale-95'));
    button.addEventListener('mouseup', () => button.classList.remove('scale-95'));
    button.addEventListener('mouseleave', () => button.classList.remove('scale-95'));
});

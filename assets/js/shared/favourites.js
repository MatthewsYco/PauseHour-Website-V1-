// ============================================
// PauseHour — Favourites / Wishlist System (Shared)
// ============================================

const FAV_KEY = 'pausehour_favourites';

function getFavourites() {
    try {
        return JSON.parse(localStorage.getItem(FAV_KEY)) || [];
    } catch { return []; }
}

function saveFavourites(favs) {
    localStorage.setItem(FAV_KEY, JSON.stringify(favs));
}

function isFavourite(propertyId) {
    return getFavourites().some(f => f.id === propertyId);
}

function toggleFavourite(propertyData) {
    let favs = getFavourites();
    const exists = favs.findIndex(f => f.id === propertyData.id);
    let wasAdded = false;
    
    if (exists > -1) {
        favs.splice(exists, 1);
        wasAdded = false;
    } else {
        favs.unshift({
            id: propertyData.id,
            name: propertyData.name,
            location: propertyData.location,
            price: propertyData.price,
            rating: propertyData.rating,
            reviews: propertyData.reviews || '',
            image: propertyData.image,
            savedAt: Date.now()
        });
        wasAdded = true;
    }

    saveFavourites(favs);

    // Dispatch custom event for any listeners
    window.dispatchEvent(new CustomEvent('favouritesChanged', { detail: { favourites: favs } }));

    return wasAdded;
}

function removeFavourite(propertyId) {
    let favs = getFavourites();
    favs = favs.filter(f => f.id !== propertyId);
    saveFavourites(favs);
    window.dispatchEvent(new CustomEvent('favouritesChanged', { detail: { favourites: favs } }));
}

// Heart button click handler with animation
function handleHeartClick(event, buttonEl) {
    event.preventDefault();
    event.stopPropagation();

    const id = buttonEl.getAttribute('data-fav-id');
    if (!id) return;

    const propertyData = {
        id: id,
        name: buttonEl.getAttribute('data-fav-name') || 'Untitled Space',
        location: buttonEl.getAttribute('data-fav-location') || '',
        price: buttonEl.getAttribute('data-fav-price') || '',
        rating: buttonEl.getAttribute('data-fav-rating') || '',
        reviews: buttonEl.getAttribute('data-fav-reviews') || '',
        image: buttonEl.getAttribute('data-fav-image') || ''
    };

    const wasAdded = toggleFavourite(propertyData);
    const icon = buttonEl.querySelector('.material-symbols-outlined');

    // Animate the heart
    buttonEl.classList.add('heart-bounce');
    setTimeout(() => buttonEl.classList.remove('heart-bounce'), 400);

    // Update visual state
    syncHeartButton(buttonEl);
}

// Sync a single heart button's visual state
function syncHeartButton(btn) {
    const id = btn.getAttribute('data-fav-id');
    if (!id) return;

    const icon = btn.querySelector('.material-symbols-outlined');
    if (!icon) return;

    if (isFavourite(id)) {
        icon.style.fontVariationSettings = "'FILL' 1";
        icon.classList.add('text-red-500');
        icon.classList.remove('text-white', 'text-gray-600', 'text-primary');
    } else {
        icon.style.fontVariationSettings = "'FILL' 0";
        icon.classList.remove('text-red-500');
        // Restore default color based on context
        if (btn.closest('.unified-card') || btn.closest('[class*="bg-black"]')) {
            icon.classList.add('text-white');
        } else {
            icon.classList.add('text-gray-600');
        }
    }
}

// Initialize all heart buttons on the page
function initFavouriteButtons() {
    const buttons = document.querySelectorAll('[data-fav-id]');
    buttons.forEach(btn => {
        // Sync visual state
        syncHeartButton(btn);

        // Remove old listeners and add new one (avoid duplicates)
        if (!btn.dataset.favInitialized) {
            btn.dataset.favInitialized = 'true';
            btn.removeAttribute('onclick');
            btn.addEventListener('click', function(e) {
                handleHeartClick(e, this);
            }, { once: false });
        }
    });
}

// Listen for changes and re-sync all buttons
window.addEventListener('favouritesChanged', () => {
    document.querySelectorAll('[data-fav-id]').forEach(syncHeartButton);
});

// Auto-initialize when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => setTimeout(initFavouriteButtons, 100));
} else {
    setTimeout(initFavouriteButtons, 100);
}

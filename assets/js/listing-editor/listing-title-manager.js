// ==========================================
// TITLE MANAGER
// Handles the Live Guest Preview for the Title Section
// ==========================================

const TitleManager = {
    init() {
        const titleInput = document.getElementById('edit-title');
        if (titleInput && window.listingData?.title) {
            titleInput.value = window.listingData.title;
        }

        if (titleInput) {
            this.updatePreview(titleInput.value);
        }
    },

    handleInput(value) {
        if (window.EDITOR) window.EDITOR.handleInput('title', value);
        this.updatePreview(value);
    },

    updatePreview(value) {
        const titleEl = document.getElementById('preview-title-text');
        if (titleEl) {
            titleEl.innerText = value.trim() || 'Example: Luxury Pool Villa near Candolim Beach';
        }

        const locEl = document.getElementById('preview-location-text');
        if (locEl && window.listingData) {
            const loc = window.listingData.location || window.listingData.city || 'Goa, India';
            locEl.innerText = loc;
        }

        // Try to fetch hero image if MediaManager is loaded and has a cover image
        const imgEl = document.getElementById('preview-hero-img');
        if (imgEl && window.MediaManager && window.MediaManager.state) {
            const coverMedia = window.MediaManager.state.media.filter(m => m.sectionId === 'c-cover');
            const hero = coverMedia.find(m => m.isHeroImage) || coverMedia[0];
            if (hero && hero.type === 'image') {
                imgEl.src = hero.url;
            }
        }
    }
};

// Initialize globally when loaded
document.addEventListener('DOMContentLoaded', () => {
    // We defer slightly to ensure listingData is populated if coming from DB
    setTimeout(() => TitleManager.init(), 500);
});

// ============================================
// PauseHour — Shared Authentication System
// ============================================

document.addEventListener('DOMContentLoaded', () => {
    initAuthUI();
});

function initAuthUI() {
    const isLoggedIn = localStorage.getItem('isLoggedIn') === 'true';
    const userEmail = localStorage.getItem('userEmail') || '';
    const userPhone = localStorage.getItem('userPhone') || '';
    const userName = localStorage.getItem('userName') || '';
    
    let initial = 'P';
    if (userName && userName.trim().length > 0) {
        initial = userName.trim().charAt(0).toUpperCase();
    } else if (userEmail && userEmail.trim().length > 0) {
        initial = userEmail.trim().charAt(0).toUpperCase();
    }

    const identity = userName || userEmail || userPhone || 'Guest User';

    const path = window.location.pathname;
    // Determine how deep we are relative to project root
    const isInPartner = /\/pages\/partner\//.test(path);
    const isInGuest = /\/pages\/guest\//.test(path);
    const isInPagesRoot = /\/pages\//.test(path) && !isInPartner && !isInGuest;
    const isInSubfolder = isInPartner || isInGuest || isInPagesRoot;

    // Prefix to reach pages/guest/ from current location
    let guestPrefix, partnerPrefix;
    if (isInPartner) {
        guestPrefix = '../guest/';
        partnerPrefix = '';
    } else if (isInGuest) {
        guestPrefix = '';
        partnerPrefix = '../partner/';
    } else if (isInPagesRoot) {
        guestPrefix = 'guest/';
        partnerPrefix = 'partner/';
    } else {
        // root level (index.html)
        guestPrefix = 'pages/guest/';
        partnerPrefix = 'pages/partner/';
    }

    // Update Profile Button Initial
    const profileInitialSpan = document.getElementById('profile-initial');
    if (profileInitialSpan) {
        if (isLoggedIn) {
            profileInitialSpan.textContent = initial;
        } else {
            profileInitialSpan.innerHTML = '<span class="material-symbols-outlined text-xl">person</span>';
        }
    }

    buildProfileDropdown('ph-profile-wrapper', isLoggedIn, identity, guestPrefix, partnerPrefix, initial);

    const bellWrapper = document.getElementById('ph-bell-wrapper');
    if (bellWrapper && typeof renderNotificationBadge === 'function') {
        renderNotificationBadge(bellWrapper);
    }
}

// ============================================
// PROFILE DROPDOWN BUILDER
// ============================================
function buildProfileDropdown(wrapperId, isLoggedIn, identity, guestPrefix, partnerPrefix, initial) {
    const wrapper = document.getElementById(wrapperId);
    if (!wrapper) return;

    const existingDd = document.getElementById('ph-profile-dropdown');
    if (existingDd) existingDd.remove();

    const isPartnerPage = /\/pages\/partner\//.test(window.location.pathname);

    let dropdownContent = '';

    if (isLoggedIn) {
        const partnerLabel = isPartnerPage ? 'Partner Account' : 'Guest Account';
        
        dropdownContent = `
            <div class="px-5 py-4 border-b border-gray-100 flex items-center gap-3">
                <div class="w-10 h-10 rounded-full bg-[#F57C28] text-white font-bold text-base flex items-center justify-center shrink-0">
                    ${initial || 'P'}
                </div>
                <div class="flex-1 min-w-0">
                    <p class="text-[10px] text-[#F57C28] font-bold uppercase tracking-wider mb-0.5">${partnerLabel}</p>
                    <p class="text-sm font-bold text-gray-800 truncate">${identity}</p>
                </div>
            </div>

            <div class="py-1.5">
                <a href="${guestPrefix}profile.html" class="block px-5 py-2.5 text-[13.5px] font-medium text-gray-700 hover:text-[#F57C28] hover:bg-[#fffaf5] hover:translate-x-1.5 transition-all duration-200 ease-out">
                    Profile
                </a>
                <a href="${guestPrefix}trips.html" class="block px-5 py-2.5 text-[13.5px] font-medium text-gray-700 hover:text-[#F57C28] hover:bg-[#fffaf5] hover:translate-x-1.5 transition-all duration-200 ease-out">
                    My Bookings
                </a>
                <a href="${guestPrefix}messages.html" class="block px-5 py-2.5 text-[13.5px] font-medium text-gray-700 hover:text-[#F57C28] hover:bg-[#fffaf5] hover:translate-x-1.5 transition-all duration-200 ease-out">
                    Messages
                </a>
                <a href="${guestPrefix}settings.html" class="block px-5 py-2.5 text-[13.5px] font-medium text-gray-700 hover:text-[#F57C28] hover:bg-[#fffaf5] hover:translate-x-1.5 transition-all duration-200 ease-out">
                    Settings
                </a>
            </div>
            
            <div class="h-px bg-gray-100 my-1 mx-3"></div>
            
            <div class="py-1.5 pb-2">
                <button onclick="handleLogout()" class="w-full block px-5 py-2.5 text-[13.5px] font-bold text-[#F57C28] hover:text-[#d4651a] hover:bg-[#fff5ee] hover:translate-x-1.5 transition-all duration-200 ease-out text-left cursor-pointer">
                    Log out
                </button>
            </div>
        `;
    } else {
        dropdownContent = `
            <div class="px-5 py-4 border-b border-gray-100 bg-gray-50/50 text-center">
                <p class="text-sm font-bold text-gray-900">Welcome to PauseHour</p>
            </div>
            <div class="p-4 space-y-3">
                <a href="${guestPrefix}login.html" class="block w-full bg-[#F57C28] text-white text-center py-3 rounded-xl text-sm font-bold hover:brightness-110 transition-all shadow-sm">
                    Log in
                </a>
                <a href="${guestPrefix}login.html?tab=signup" class="block w-full bg-white hover:bg-gray-50 text-gray-900 border-2 border-gray-200 text-center py-3 rounded-xl text-sm font-bold transition-all">
                    Sign up
                </a>
            </div>
        `;
    }

    const dropdown = document.createElement('div');
    dropdown.id = 'ph-profile-dropdown';
    dropdown.className = 'absolute right-0 top-[calc(100%+8px)] w-[260px] bg-white rounded-2xl shadow-[0_8px_30px_rgb(0,0,0,0.12)] border border-gray-100/80 overflow-hidden z-[100] opacity-0 pointer-events-none transform -translate-y-2 transition-all duration-200';
    dropdown.innerHTML = dropdownContent;

    wrapper.appendChild(dropdown);

    const btn = document.getElementById('ph-profile-btn');
    if (btn) {
        btn.removeAttribute('onclick'); // Remove inline onclick if it exists
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            toggleProfileDropdown();
        });
    }

    document.addEventListener('click', (e) => {
        if (!wrapper.contains(e.target)) {
            closeProfileDropdown();
        }
    });
}

function toggleProfileDropdown() {
    const dd = document.getElementById('ph-profile-dropdown');
    if (!dd) return;
    
    // Close notifications if open
    if (typeof closeNotifDropdown === 'function') closeNotifDropdown();
    
    if (dd.classList.contains('opacity-0')) {
        dd.classList.remove('opacity-0', 'pointer-events-none', '-translate-y-2');
        dd.classList.add('opacity-100', 'pointer-events-auto', 'translate-y-0');
    } else {
        closeProfileDropdown();
    }
}

function closeProfileDropdown() {
    const dd = document.getElementById('ph-profile-dropdown');
    if (dd) {
        dd.classList.add('opacity-0', 'pointer-events-none', '-translate-y-2');
        dd.classList.remove('opacity-100', 'pointer-events-auto', 'translate-y-0');
    }
}

function handleLogout() {
    if (typeof PH_SETTINGS !== 'undefined' && PH_SETTINGS.handleExplicitLogout) {
        PH_SETTINGS.handleExplicitLogout();
        return;
    }
    
    try {
        fetch('http://localhost:3000/api/auth/logout', { 
            method: 'POST',
            headers: { 'Authorization': `Bearer ${localStorage.getItem('auth_token')}` }
        });
    } catch(e) {}

    localStorage.clear();
    const isPartnerPage = /\/pages\/partner\//.test(window.location.pathname);
    
    if (isPartnerPage) {
        window.location.replace('/pages/guest/login.html');
    } else {
        window.location.reload();
    }
}

// ============================================
// PARTNER AUTHENTICATION NAVIGATION FLOW
// ============================================
document.addEventListener('click', (e) => {
    const link = e.target.closest('a');
    if (!link) return;
    
    const href = link.getAttribute('href');
    if (href && (
        href.includes('partner/onboarding.html') ||
        href === 'partner.html' ||
        href === '../partner.html' ||
        href.endsWith('onboarding.html')
    )) {
        const isLoggedIn = localStorage.getItem('isLoggedIn') === 'true';
        
        if (!isLoggedIn) {
            e.preventDefault();
            const isInPartner = /\/pages\/partner\//.test(window.location.pathname);
            const isInGuest = /\/pages\/guest\//.test(window.location.pathname);
            const isInPagesRoot = /\/pages\//.test(window.location.pathname) && !isInPartner && !isInGuest;
            let loginUrl;
            if (isInPartner || isInGuest) loginUrl = '../guest/login.html';
            else if (isInPagesRoot) loginUrl = 'guest/login.html';
            else loginUrl = 'pages/guest/login.html';
            window.location.href = `${loginUrl}?redirect=partner/onboarding.html`;
        }
    }
});

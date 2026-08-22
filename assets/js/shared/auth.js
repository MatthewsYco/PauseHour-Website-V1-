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
    const isInSubfolder = /\/pages\//.test(path);
    const prefix = isInSubfolder ? '../' : '';
    const pagePrefix = isInSubfolder ? '' : 'pages/';

    // Update Profile Button Initial
    const profileInitialSpan = document.getElementById('profile-initial');
    if (profileInitialSpan) {
        if (isLoggedIn) {
            profileInitialSpan.textContent = initial;
        } else {
            profileInitialSpan.innerHTML = '<span class="material-symbols-outlined text-xl">person</span>';
        }
    }

    buildProfileDropdown('ph-profile-wrapper', isLoggedIn, identity, prefix, pagePrefix, initial);

    const bellWrapper = document.getElementById('ph-bell-wrapper');
    if (bellWrapper && typeof renderNotificationBadge === 'function') {
        renderNotificationBadge(bellWrapper);
    }
}

// ============================================
// PROFILE DROPDOWN BUILDER
// ============================================
function buildProfileDropdown(wrapperId, isLoggedIn, identity, prefix, pagePrefix, initial) {
    const wrapper = document.getElementById(wrapperId);
    if (!wrapper) return;

    const existingDd = document.getElementById('ph-profile-dropdown');
    if (existingDd) existingDd.remove();

    const isInSubfolder = /\/pages\//.test(window.location.pathname);
    const pagesPath = isInSubfolder ? '' : 'pages/';
    const isPartnerPage = window.location.pathname.includes('host-dashboard') || window.location.pathname.includes('partner');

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
                <a href="${prefix}${isPartnerPage ? 'profile.html' : pagesPath + 'profile.html'}" class="flex items-center gap-3 px-5 py-2.5 text-[13px] font-medium text-gray-700 hover:bg-gray-50 hover:text-gray-900 transition-colors">
                    <span class="material-symbols-outlined text-[20px] text-gray-400 font-light">account_circle</span> Profile
                </a>
                <a href="/trips" class="flex items-center gap-3 px-5 py-2.5 text-[13px] font-medium text-gray-700 hover:bg-gray-50 hover:text-gray-900 transition-colors">
                    <span class="material-symbols-outlined text-[20px] text-gray-400 font-light">luggage</span> My Trips
                </a>
                <a href="/messages" class="flex items-center gap-3 px-5 py-2.5 text-[13px] font-medium text-gray-700 hover:bg-gray-50 hover:text-gray-900 transition-colors">
                    <span class="material-symbols-outlined text-[20px] text-gray-400 font-light">chat</span> Messages
                </a>
                <a href="${prefix}${isPartnerPage ? 'settings.html' : pagesPath + 'settings.html'}" class="flex items-center gap-3 px-5 py-2.5 text-[13px] font-medium text-gray-700 hover:bg-gray-50 hover:text-gray-900 transition-colors">
                    <span class="material-symbols-outlined text-[20px] text-gray-400 font-light">settings</span> Account / Settings
                </a>
                <a href="${prefix}index.html" class="flex items-center gap-3 px-5 py-2.5 text-[13px] font-medium text-gray-700 hover:bg-gray-50 hover:text-gray-900 transition-colors">
                    <span class="material-symbols-outlined text-[20px] text-gray-400 font-light">swap_horiz</span> Switch to ${isPartnerPage ? 'Spaces / Travelling' : 'Hosting'}
                </a>
                <a href="#" class="flex items-center gap-3 px-5 py-2.5 text-[13px] font-medium text-gray-700 hover:bg-gray-50 hover:text-gray-900 transition-colors">
                    <span class="material-symbols-outlined text-[20px] text-gray-400 font-light">help</span> Help / Support
                </a>
            </div>
            
            <div class="h-px bg-gray-100 my-1 mx-2"></div>
            
            <div class="py-1.5 pb-2">
                <button onclick="handleLogout()" class="w-full flex items-center gap-3 px-5 py-2.5 text-[13px] font-bold text-[#F57C28] hover:bg-orange-50 transition-colors text-left cursor-pointer">
                    <span class="material-symbols-outlined text-[20px] text-[#F57C28] font-light">logout</span> Log out
                </button>
            </div>
        `;
    } else {
        dropdownContent = `
            <div class="px-5 py-4 border-b border-gray-100 bg-gray-50/50 text-center">
                <p class="text-sm font-bold text-gray-900">Welcome to PauseHour</p>
            </div>
            <div class="p-4 space-y-3">
                <a href="${pagePrefix}login.html" class="block w-full bg-[#F57C28] text-white text-center py-3 rounded-xl text-sm font-bold hover:brightness-110 transition-all shadow-sm">
                    Log in
                </a>
                <a href="${pagePrefix}login.html?tab=signup" class="block w-full bg-white hover:bg-gray-50 text-gray-900 border-2 border-gray-200 text-center py-3 rounded-xl text-sm font-bold transition-all">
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

    localStorage.clear(); // Complete state wipe for consistency
    const isPartnerPage = window.location.pathname.includes('host-dashboard') || window.location.pathname.includes('partner');
    const isInSubfolder = /\/pages\//.test(window.location.pathname);
    const prefix = isInSubfolder ? '../' : '';
    
    // Redirect logic
    if (isPartnerPage) {
        window.location.replace(`${prefix}pages/login.html`);
    } else {
        window.location.reload();
    }
}

// ============================================
// PARTNER AUTHENTICATION NAVIGATION FLOW
// ============================================
document.addEventListener('click', (e) => {
    // Check if the clicked element or its parent is an anchor tag
    const link = e.target.closest('a');
    if (!link) return;
    
    const href = link.getAttribute('href');
    if (href && (href === 'partner.html' || href === 'pages/partner.html' || href === '../partner.html')) {
        const isLoggedIn = localStorage.getItem('isLoggedIn') === 'true';
        
        if (!isLoggedIn) {
            e.preventDefault(); // Stop normal navigation
            
            // Determine paths based on current location
            const isInSubfolder = /\/pages\//.test(window.location.pathname);
            const loginUrl = isInSubfolder ? 'login.html' : 'pages/login.html';
            const redirectUrl = 'partner.html';
            
            // Go to login with redirect parameter
            window.location.href = `${loginUrl}?redirect=${encodeURIComponent(redirectUrl)}`;
        }
    }
});

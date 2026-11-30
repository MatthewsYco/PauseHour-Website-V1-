// ============================================
// PauseHour — Notification System (Shared)
// ============================================

const NOTIF_KEY = 'pausehour_notifications';
const NOTIF_SEEDED_KEY = 'pausehour_notifications_seeded';

// Demo notifications seeded on first visit
const demoNotifications = [
    {
        id: 'n1',
        icon: 'check_circle',
        title: 'Booking Confirmed',
        description: 'Your booking at The Azure Infinity Pool for Oct 24 has been confirmed. Get ready for an unforgettable experience!',
        timestamp: Date.now() - 1000 * 60 * 12,  // 12 min ago
        read: false
    },
    {
        id: 'n2',
        icon: 'payments',
        title: 'Payment Successful',
        description: 'Your payment of ₹4,500 for The Falaknuma Experience was processed successfully.',
        timestamp: Date.now() - 1000 * 60 * 60 * 2, // 2 hrs ago
        read: false
    },
    {
        id: 'n3',
        icon: 'chat_bubble',
        title: 'Partner Replied',
        description: 'Priya from Banjara Hills Wellness Sanctuary replied to your message about early check-in availability.',
        timestamp: Date.now() - 1000 * 60 * 60 * 5, // 5 hrs ago
        read: false
    },
    {
        id: 'n4',
        icon: 'explore',
        title: 'New Spaces Near Goa',
        description: 'We just added 3 stunning new beachfront retreats in North Goa. Explore them now!',
        timestamp: Date.now() - 1000 * 60 * 60 * 24, // 1 day ago
        read: true
    },
    {
        id: 'n5',
        icon: 'local_offer',
        title: 'Weekend Special',
        description: 'Enjoy 20% off on all pool spaces this weekend. Use code PAUSEWEEKEND at checkout.',
        timestamp: Date.now() - 1000 * 60 * 60 * 48, // 2 days ago
        read: true
    }
];

function seedNotifications() {
    if (localStorage.getItem(NOTIF_SEEDED_KEY)) return;
    localStorage.setItem(NOTIF_KEY, JSON.stringify(demoNotifications));
    localStorage.setItem(NOTIF_SEEDED_KEY, 'true');
}

function getNotifications() {
    try {
        return JSON.parse(localStorage.getItem(NOTIF_KEY)) || [];
    } catch { return []; }
}

function saveNotifications(notifs) {
    localStorage.setItem(NOTIF_KEY, JSON.stringify(notifs));
}

function getUnreadCount() {
    try {
        const conversations = JSON.parse(localStorage.getItem('ph_msg_conversations') || 'null');
        if (conversations) {
            return Object.values(conversations)
                .filter(c => c && c.status !== 'archived')
                .reduce((sum, conversation) => sum + (conversation.unreadCount || 0), 0);
        }
    } catch {}

    return getNotifications().filter(n => !n.read).length;
}

function markAsRead(id) {
    const notifs = getNotifications();
    const n = notifs.find(x => x.id === id);
    if (n) { n.read = true; saveNotifications(notifs); }
    refreshNotificationUI();
}

function markAllRead() {
    const notifs = getNotifications();
    notifs.forEach(n => n.read = true);
    saveNotifications(notifs);
    refreshNotificationUI();
}

function formatTimestamp(ts) {
    const diff = Date.now() - ts;
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return 'Just now';
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    const days = Math.floor(hrs / 24);
    if (days < 7) return `${days}d ago`;
    return new Date(ts).toLocaleDateString('en-IN', { month: 'short', day: 'numeric' });
}

// Icon style helper for notifications
function getNotifIconStyle(icon) {
    const map = {
        'check_circle': 'bg-emerald-100 text-emerald-700',
        'payments': 'bg-blue-100 text-blue-700',
        'chat_bubble': 'bg-violet-100 text-violet-700',
        'explore': 'bg-orange-100 text-orange-700',
        'local_offer': 'bg-rose-100 text-rose-700'
    };
    return map[icon] || 'bg-gray-100 text-gray-700';
}

// Render notification badge positioned absolutely on top of the bell icon
function renderNotificationBadge(bellWrapper) {
    if (!bellWrapper) return;
    const existing = bellWrapper.querySelector('.ph-notif-badge');
    if (existing) existing.remove();

    const count = getUnreadCount();
    if (count > 0) {
        const badge = document.createElement('span');
        badge.className = 'ph-notif-badge absolute -top-1 -right-1 h-4 min-w-[16px] px-1 bg-[#F57C28] text-white text-[10px] font-extrabold rounded-full flex items-center justify-center shadow-md animate-pulse pointer-events-none z-20';
        badge.textContent = count > 99 ? '99+' : count;
        bellWrapper.style.position = 'relative';
        bellWrapper.appendChild(badge);
    }
}

// Build dropdown panel HTML using solid white background and clear high-contrast Tailwind styles
function buildNotificationDropdownHTML() {
    const notifs = getNotifications();
    const unreadCount = getUnreadCount();

    if (notifs.length === 0) {
        return `
            <div id="notif-dropdown" class="absolute right-0 top-full mt-3 w-80 sm:w-[380px] bg-white text-gray-900 rounded-2xl shadow-2xl border border-gray-200 z-[1000] overflow-hidden text-left slide-in-up">
                <div class="flex justify-between items-center px-5 py-4 border-b border-gray-100 bg-white">
                    <h3 class="font-bold text-base text-gray-900">Notifications</h3>
                    <button onclick="closeNotifDropdown()" class="p-1 rounded-full text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors">
                        <span class="material-symbols-outlined text-lg">close</span>
                    </button>
                </div>
                <div class="flex flex-col items-center justify-center py-12 px-6 bg-white text-center">
                    <div class="w-16 h-16 rounded-full bg-orange-50 text-brand-orange flex items-center justify-center mb-4 shadow-inner">
                        <span class="material-symbols-outlined text-3xl">notifications_active</span>
                    </div>
                    <h4 class="font-bold text-base text-gray-900 mb-1">You're all caught up</h4>
                    <p class="text-xs text-gray-500 max-w-[240px]">No new notifications right now. We'll alert you when something arrives.</p>
                </div>
            </div>
        `;
    }

    const notifItems = notifs.map(n => {
        const iconStyle = getNotifIconStyle(n.icon);
        const unreadBg = n.read ? 'bg-white hover:bg-gray-50' : 'bg-orange-50/60 hover:bg-orange-50 border-l-4 border-brand-orange';
        const unreadDot = n.read ? '' : '<span class="w-2 h-2 rounded-full bg-brand-orange shrink-0 mt-1"></span>';
        
        return `
            <div class="flex items-start gap-3.5 px-5 py-3.5 border-b border-gray-100 ${unreadBg} cursor-pointer transition-colors text-left" onclick="markAsRead('${n.id}')">
                <div class="w-9 h-9 rounded-xl ${iconStyle} flex items-center justify-center shrink-0 shadow-sm">
                    <span class="material-symbols-outlined text-lg">${n.icon}</span>
                </div>
                <div class="flex-1 min-w-0">
                    <div class="flex items-start justify-between gap-2">
                        <h5 class="font-bold text-xs text-gray-900 truncate">${n.title}</h5>
                        ${unreadDot}
                    </div>
                    <p class="text-xs text-gray-600 leading-relaxed mt-0.5 line-clamp-2">${n.description}</p>
                    <span class="text-[10px] text-gray-400 font-semibold mt-1 block">${formatTimestamp(n.timestamp)}</span>
                </div>
            </div>
        `;
    }).join('');

    return `
        <div id="notif-dropdown" class="absolute right-0 top-full mt-3 w-80 sm:w-[400px] bg-white text-gray-900 rounded-2xl shadow-2xl border border-gray-200 z-[1000] overflow-hidden text-left slide-in-up">
            <div class="flex justify-between items-center px-5 py-4 border-b border-gray-100 bg-white">
                <h3 class="font-bold text-sm text-gray-900">Notifications ${unreadCount > 0 ? `<span class="text-xs font-bold text-brand-orange ml-1">(${unreadCount} new)</span>` : ''}</h3>
                <div class="flex items-center gap-3">
                    ${unreadCount > 0 ? '<button onclick="markAllRead()" class="text-xs font-bold text-brand-orange hover:underline">Mark all read</button>' : ''}
                    <button onclick="closeNotifDropdown()" class="p-1 rounded-full text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors">
                        <span class="material-symbols-outlined text-lg">close</span>
                    </button>
                </div>
            </div>
            <div class="max-h-[380px] overflow-y-auto bg-white custom-scrollbar">
                ${notifItems}
            </div>
        </div>
    `;
}

function toggleNotifDropdown() {
    const existing = document.getElementById('notif-dropdown');
    if (existing) {
        closeNotifDropdown();
        return;
    }
    const bellWrapper = document.getElementById('ph-bell-wrapper');
    if (!bellWrapper) return;
    if (typeof closeProfileDropdown === 'function') closeProfileDropdown();
    bellWrapper.insertAdjacentHTML('beforeend', buildNotificationDropdownHTML());
    setTimeout(() => {
        document.addEventListener('click', notifOutsideClickHandler);
    }, 10);
}

function closeNotifDropdown() {
    const panel = document.getElementById('notif-dropdown');
    if (panel) panel.remove();
    document.removeEventListener('click', notifOutsideClickHandler);
}

function notifOutsideClickHandler(e) {
    const panel = document.getElementById('notif-dropdown');
    const wrapper = document.getElementById('ph-bell-wrapper');
    if (panel && !panel.contains(e.target) && wrapper && !wrapper.contains(e.target)) {
        closeNotifDropdown();
    }
}

function refreshNotificationUI() {
    const bellWrapper = document.getElementById('ph-bell-wrapper');
    renderNotificationBadge(bellWrapper);

    const panel = document.getElementById('notif-dropdown');
    if (panel && bellWrapper) {
        panel.remove();
        bellWrapper.insertAdjacentHTML('beforeend', buildNotificationDropdownHTML());
    }
}

// Initialize
function initNotifications() {
    seedNotifications();
    const bellWrapper = document.getElementById('ph-bell-wrapper');
    if (bellWrapper) {
        renderNotificationBadge(bellWrapper);
    }
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initNotifications);
} else {
    initNotifications();
}

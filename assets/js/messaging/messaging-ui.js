// ============================================================
// PauseHour — Unified Messaging UI Engine
// messaging-ui.js  (v2 — full-screen, archive/unarchive fix)
//
// Changes from v1:
//  - Full-screen layout (no inner card padding/margin needed)
//  - Removed "New Conversations" button/concept entirely
//  - Fixed archive flow: proper confirmation, immediate UI update
//  - Added unarchive: appears in three-dot when viewing Archived tab
//  - Three-dot menu context-aware per conversation status
//  - Conversation list item has its own three-dot for quick action
//  - Archive/unarchive persists correctly via PH_MESSAGING service
// ============================================================

const PH_MESSAGING_UI = (function () {

    // ── State ───────────────────────────────────────────────
    let state = {
        activeConversationId: null,
        activeFilter: 'all',
        searchQuery: '',
        typingTimeout: null,
        isTyping: false,
        otherParticipantTyping: false,
    };

    // ── DOM References ──────────────────────────────────────
    function $id(id) { return document.getElementById(id); }

    // ── XSS-safe escape ─────────────────────────────────────
    function esc(str) {
        if (!str) return '';
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function linkify(text) {
        return esc(text).replace(/\n/g, '<br>');
    }

    // ── Render: Full Messages Tab ────────────────────────────
    function render(containerId) {
        const container = document.getElementById(containerId);
        if (!container) return;

        PH_MESSAGING.init();

        container.innerHTML = buildInboxHTML();
        attachEventListeners();

        // Initialize real-time
        PH_REALTIME.on('onMessage', onIncomingMessage);
        PH_REALTIME.on('onTypingStart', onTypingStart);
        PH_REALTIME.on('onTypingStop', onTypingStop);
        PH_REALTIME.on('onStatusChange', onMessageStatusChange);
        PH_REALTIME.connect(null);

        // Load conversation list
        renderConversationList();

        // Auto-open first conversation
        const conversations = PH_MESSAGING.listConversations(state.activeFilter);
        if (conversations.length > 0) {
            openConversation(conversations[0].id);
        } else {
            showEmptyChat();
        }

        updateNavUnreadBadge();
    }

    // ── Build Main HTML Shell ────────────────────────────────
    // NOTE: The "New Conversation" (edit_square) button is intentionally absent.
    // Conversations are auto-created when guests book or inquire.
    function buildInboxHTML() {
        return `
        <div class="ph-inbox-shell" id="ph-inbox">

            <!-- Header bar: title + unread count only -->
            <div class="ph-inbox-header">
                <div class="ph-inbox-header-left">
                    <h1 class="ph-inbox-title">Messages</h1>
                    <span class="ph-inbox-badge" id="inbox-unread-badge"></span>
                </div>
            </div>

            <!-- Main 3-column grid -->
            <div class="ph-inbox-body" id="ph-inbox-body">

                <!-- LEFT: Conversation List -->
                <aside class="ph-conv-sidebar" id="ph-conv-sidebar">
                    <!-- Search -->
                    <div class="ph-conv-search-wrap">
                        <span class="material-symbols-outlined ph-conv-search-icon">search</span>
                        <input
                            id="ph-msg-search"
                            type="text"
                            placeholder="Search messages"
                            class="ph-conv-search-input"
                            style="padding-left: 44px !important;"
                            oninput="PH_MESSAGING_UI.onSearch(this.value)"
                            autocomplete="off"
                        >
                    </div>

                    <!-- Filter tabs: All, Unread, Reservations, Archived -->
                    <div class="ph-conv-tabs" role="tablist">
                        <button class="ph-conv-tab active" data-filter="all"          onclick="PH_MESSAGING_UI.setFilter('all', this)">All</button>
                        <button class="ph-conv-tab"        data-filter="unread"        onclick="PH_MESSAGING_UI.setFilter('unread', this)">Unread</button>
                        <button class="ph-conv-tab"        data-filter="reservations"  onclick="PH_MESSAGING_UI.setFilter('reservations', this)">Reservations</button>
                        <button class="ph-conv-tab"        data-filter="archived"      onclick="PH_MESSAGING_UI.setFilter('archived', this)">Archived</button>
                    </div>

                    <!-- Conversation thread list -->
                    <div class="ph-conv-list" id="ph-conv-list">
                        <div class="ph-conv-loading">
                            <div class="ph-skeleton ph-skeleton-conv"></div>
                            <div class="ph-skeleton ph-skeleton-conv"></div>
                            <div class="ph-skeleton ph-skeleton-conv"></div>
                        </div>
                    </div>
                </aside>

                <!-- CENTER: Chat Pane -->
                <main class="ph-chat-pane" id="ph-chat-pane">
                    <div class="ph-chat-empty" id="ph-chat-empty">
                        <div class="ph-chat-empty-icon">
                            <span class="material-symbols-outlined">chat</span>
                        </div>
                        <p class="ph-chat-empty-title">Your Messages</p>
                        <p class="ph-chat-empty-sub">Select a conversation to start messaging</p>
                    </div>
                </main>

                <!-- RIGHT: Reservation Context Panel -->
                <aside class="ph-context-panel" id="ph-context-panel">
                    <div class="ph-context-empty" id="ph-context-empty">
                        <span class="material-symbols-outlined" style="font-size:32px;color:#d1d5db">calendar_month</span>
                        <p style="font-size:12px;color:#9ca3af;margin-top:8px">Select a conversation</p>
                    </div>
                </aside>

            </div>
        </div>
        <!-- Modals & Toasts -->
        <div id="ph-msg-toast-container" class="ph-msg-toast-container"></div>
        <div id="ph-msg-modal-overlay" class="ph-msg-modal-overlay" style="display:none;" onclick="PH_MESSAGING_UI.closeModal(event)">
            <div class="ph-msg-modal" id="ph-msg-modal-content" onclick="event.stopPropagation()"></div>
        </div>
        `;
    }

    // ── Render: Conversation Thread List ────────────────────
    function renderConversationList() {
        const list = $id('ph-conv-list');
        if (!list) return;

        const conversations = state.searchQuery
            ? PH_MESSAGING.searchConversations(state.searchQuery)
            : PH_MESSAGING.listConversations(state.activeFilter);

        const currentUser = PH_MESSAGING.getCurrentUser();
        const isArchivedView = state.activeFilter === 'archived';

        if (conversations.length === 0) {
            list.innerHTML = `
                <div class="ph-conv-empty">
                    <span class="material-symbols-outlined" style="font-size:36px;color:#d1d5db">${isArchivedView ? 'archive' : 'inbox'}</span>
                    <p style="font-size:13px;color:#6b7280;margin-top:8px;text-align:center">
                        ${state.searchQuery
                            ? 'No conversations match your search'
                            : (isArchivedView ? 'No archived conversations' : 'No conversations yet')}
                    </p>
                </div>
            `;
            return;
        }

        list.innerHTML = conversations.map(conv => {
            const other = PH_MESSAGING.getOtherParticipant(conv);
            const isActive = conv.id === state.activeConversationId;
            const hasUnread = conv.unreadCount > 0;
            const lastMsg = conv.lastMessage;
            const isOwnLastMessage = lastMsg && lastMsg.senderId === currentUser.id;
            const isArchived = conv.status === 'archived';

            // Avatar
            const avatarImg = other?.avatarUrl
                ? `<img src="${esc(other.avatarUrl)}" alt="${esc(other?.name)}" class="ph-conv-avatar-img" loading="lazy">`
                : '';
            const avatarInitial = esc(other?.initial || '?');
            const onlineDot = other?.isOnline ? '<span class="ph-online-dot"></span>' : '';

            // Context label (listing title)
            const contextLabel = conv.listing?.title || (conv.type === 'inquiry' ? 'Inquiry' : '');

            // Preview text
            let preview = '';
            if (lastMsg) {
                const prefix = isOwnLastMessage ? 'You: ' : '';
                preview = prefix + (lastMsg.body || '');
                if (preview.length > 52) preview = preview.substring(0, 52) + '…';
            }

            const statusIcon = (isOwnLastMessage && lastMsg) ? getStatusIcon(lastMsg.status) : '';

            // Per-item three-dot action: Archive OR Unarchive
            const menuLabel = isArchived ? 'Unarchive' : 'Archive';
            const menuIcon  = isArchived ? 'unarchive' : 'archive';
            const menuFn    = isArchived
                ? `PH_MESSAGING_UI.showUnarchiveConfirm('${conv.id}', event)`
                : `PH_MESSAGING_UI.showArchiveConfirm('${conv.id}', event)`;

            return `
                <div class="ph-conv-item ${isActive ? 'active' : ''} ${hasUnread ? 'unread' : ''}"
                     id="conv-item-${conv.id}"
                     data-conv-id="${conv.id}"
                     onclick="PH_MESSAGING_UI.openConversation('${conv.id}')"
                     role="button"
                     aria-label="Conversation with ${esc(other?.name)}">
                    <div class="ph-conv-avatar">
                        ${avatarImg}
                        <span class="ph-conv-avatar-fallback" style="${other?.avatarUrl ? 'display:none' : ''}">${avatarInitial}</span>
                        ${onlineDot}
                    </div>
                    <div class="ph-conv-info">
                        <div class="ph-conv-name-row">
                            <span class="ph-conv-name">${esc(other?.name || 'Unknown')}</span>
                            <span class="ph-conv-time">${lastMsg ? PH_MESSAGING.formatTime(lastMsg.createdAt) : ''}</span>
                        </div>
                        ${contextLabel ? `<span class="ph-conv-context-label">${esc(contextLabel)}</span>` : ''}
                        <div class="ph-conv-preview-row">
                            <span class="ph-conv-preview">${statusIcon}${esc(preview)}</span>
                            ${hasUnread ? `<span class="ph-conv-unread-badge">${conv.unreadCount > 99 ? '99+' : conv.unreadCount}</span>` : ''}
                        </div>
                    </div>
                    <div style="position:relative;flex-shrink:0">
                        <button class="ph-conv-item-menu-btn"
                            onclick="${menuFn};event.stopPropagation()"
                            title="${menuLabel}"
                            aria-label="${menuLabel}">
                            <span class="material-symbols-outlined" style="font-size:17px">more_vert</span>
                        </button>
                    </div>
                </div>
            `;
        }).join('');
    }

    // ── Open a Conversation ──────────────────────────────────
    function openConversation(conversationId) {
        state.activeConversationId = conversationId;

        PH_MESSAGING.markConversationRead(conversationId);
        PH_REALTIME.setCurrentConversation(conversationId);

        // Update active highlight in list
        document.querySelectorAll('.ph-conv-item').forEach(el => {
            el.classList.toggle('active', el.dataset.convId === conversationId);
        });

        const conv = PH_MESSAGING.getConversation(conversationId);
        if (!conv) return;

        renderChatPane(conv);
        renderContextPanel(conv);

        // Remove unread badge from this item
        const convItem = $id(`conv-item-${conversationId}`);
        if (convItem) {
            convItem.classList.remove('unread');
            const badge = convItem.querySelector('.ph-conv-unread-badge');
            if (badge) badge.remove();
        }

        updateNavUnreadBadge();

        // Mobile: slide to chat
        const body = $id('ph-inbox-body');
        if (body) body.setAttribute('data-view', 'chat');
    }

    // ── Render Chat Pane ────────────────────────────────────
    function renderChatPane(conv) {
        const pane = $id('ph-chat-pane');
        if (!pane) return;

        const other = PH_MESSAGING.getOtherParticipant(conv);
        const currentUser = PH_MESSAGING.getCurrentUser();
        const isArchived = conv.status === 'archived';

        const statusColors = {
            confirmed:  { bg: '#f0fdf4', text: '#16a34a', label: 'Confirmed' },
            inquiry:    { bg: '#fff7ed', text: '#ea580c', label: 'Inquiry' },
            completed:  { bg: '#f0fdf4', text: '#15803d', label: 'Completed' },
            pending:    { bg: '#fefce8', text: '#ca8a04', label: 'Pending' },
            cancelled:  { bg: '#fef2f2', text: '#dc2626', label: 'Cancelled' },
        };
        const bookingStatus = conv.booking?.status || conv.type;
        const statusInfo = statusColors[bookingStatus] || statusColors.inquiry;

        pane.innerHTML = `
            <!-- Chat header -->
            <div class="ph-chat-header">
                <button class="ph-back-btn" onclick="PH_MESSAGING_UI.showConversationList()" aria-label="Back">
                    <span class="material-symbols-outlined">arrow_back</span>
                </button>
                <div class="ph-chat-header-avatar">
                    ${other?.avatarUrl
                        ? `<img src="${esc(other.avatarUrl)}" class="ph-chat-avatar-img" alt="${esc(other?.name)}" loading="lazy">`
                        : `<span class="ph-chat-avatar-fallback">${esc(other?.initial || '?')}</span>`
                    }
                    ${other?.isOnline ? '<span class="ph-online-dot" style="bottom:1px;right:1px"></span>' : ''}
                </div>
                <div class="ph-chat-header-info">
                    <p class="ph-chat-header-name">${esc(other?.name || 'Guest')}</p>
                    <p class="ph-chat-header-sub">
                        Guest${conv.listing ? ` · ${esc(conv.listing.title)}` : ''}
                        ${other?.isOnline
                            ? '<span class="ph-chat-online"> · Active now</span>'
                            : (other?.lastSeen ? ` · Last seen ${PH_MESSAGING.formatTime(other.lastSeen)}` : '')
                        }
                        ${isArchived ? ' · <span style="color:#9ca3af">Archived</span>' : ''}
                    </p>
                </div>
                <div class="ph-chat-header-actions">
                    <span class="ph-booking-status-pill" style="background:${statusInfo.bg};color:${statusInfo.text}">${statusInfo.label}</span>
                    <div style="position:relative" id="ph-chat-more-wrapper">
                        <button class="ph-inbox-icon-btn" onclick="PH_MESSAGING_UI.toggleChatMenu()" title="More options" aria-label="More options">
                            <span class="material-symbols-outlined" style="font-size:20px">more_vert</span>
                        </button>
                    </div>
                </div>
            </div>

            <!-- Message area -->
            <div class="ph-msg-area" id="ph-msg-area">
                <div class="ph-msg-inner" id="ph-msg-inner"></div>
            </div>

            <!-- Typing indicator -->
            <div class="ph-typing-indicator" id="ph-typing-indicator" style="display:none">
                <div class="ph-typing-dots"><span></span><span></span><span></span></div>
                <span class="ph-typing-text">${esc(other?.name?.split(' ')[0] || 'Guest')} is typing...</span>
            </div>

            <!-- Composer (hidden if archived) -->
            ${isArchived
                ? `<div style="padding:12px 16px;background:#fff;border-top:1px solid #f0f0f0;text-align:center">
                        <p style="font-size:12.5px;color:#9ca3af">This conversation is archived. <button onclick="PH_MESSAGING_UI.unarchiveActiveConversation()" style="color:#F57C28;font-weight:700;background:none;border:none;cursor:pointer;font-family:inherit;font-size:12.5px">Unarchive</button> to reply.</p>
                   </div>`
                : `<div class="ph-composer" id="ph-composer">
                        <div class="ph-composer-input-wrap">
                            <input
                                type="text"
                                id="ph-composer-input"
                                class="ph-composer-input"
                                placeholder="Write a message..."
                                maxlength="2000"
                                oninput="PH_MESSAGING_UI.onComposerInput(this)"
                                onkeydown="PH_MESSAGING_UI.onComposerKeydown(event)"
                                aria-label="Message composer"
                                autocomplete="off"
                            >
                        </div>
                        <button
                            id="ph-send-btn"
                            class="ph-send-btn"
                            onclick="PH_MESSAGING_UI.sendMessage()"
                            aria-label="Send message"
                            disabled
                        >
                            <span class="material-symbols-outlined" style="font-size:20px">send</span>
                        </button>
                   </div>
                   <div class="ph-mod-warning" id="ph-mod-warning" style="display:none">
                        <span class="material-symbols-outlined" id="ph-mod-warning-icon" style="font-size:18px;color:#dc2626;flex-shrink:0">gpp_bad</span>
                        <p class="ph-mod-warning-text" id="ph-mod-warning-text"></p>
                        <button onclick="PH_MESSAGING_UI.dismissModWarning()" class="ph-mod-dismiss" aria-label="Dismiss warning">
                            <span class="material-symbols-outlined" style="font-size:15px">close</span>
                        </button>
                   </div>`
            }
        `;

        renderMessages(conv.id);

        if (!isArchived) {
            setTimeout(() => {
                const input = $id('ph-composer-input');
                if (input) input.focus();
            }, 80);
        }
    }

    // ── Render Messages ──────────────────────────────────────
    function renderMessages(conversationId) {
        const inner = $id('ph-msg-inner');
        if (!inner) return;

        const { messages } = PH_MESSAGING.getMessages(conversationId);
        const currentUser = PH_MESSAGING.getCurrentUser();
        const conv = PH_MESSAGING.getConversation(conversationId);

        if (messages.length === 0) {
            inner.innerHTML = `
                <div style="text-align:center;padding:40px 20px;color:#9ca3af">
                    <span class="material-symbols-outlined" style="font-size:36px;color:#e5e7eb">chat_bubble</span>
                    <p style="font-size:13px;margin-top:8px">No messages yet. Say hello!</p>
                </div>
            `;
            return;
        }

        let currentDateStr = null;
        let html = '';

        messages.forEach((msg, idx) => {
            const msgDate = PH_MESSAGING.formatMessageDate(msg.createdAt);
            if (msgDate !== currentDateStr) {
                currentDateStr = msgDate;
                html += `<div class="ph-date-separator"><span>${esc(msgDate)}</span></div>`;
            }

            const isOwn = msg.senderId === currentUser.id;
            const isSystem = msg.type === 'system';

            if (isSystem) {
                html += `<div class="ph-msg-system">${esc(msg.body)}</div>`;
                return;
            }

            const sender = conv?.participants?.[msg.senderId];
            const timeStr = new Date(msg.createdAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
            const prevMsg = messages[idx - 1];
            const sameDate = prevMsg && PH_MESSAGING.formatMessageDate(prevMsg.createdAt) === msgDate;
            const isFirstInGroup = !prevMsg || prevMsg.senderId !== msg.senderId || !sameDate;

            if (isOwn) {
                const statusIcon = getStatusIconFull(msg.status);
                html += `
                    <div class="ph-msg-row ph-msg-row-own" id="msg-row-${msg.id}" data-msg-id="${msg.id}">
                        <div class="ph-msg-group-own">
                            <div class="ph-bubble ph-bubble-own" title="${timeStr}">
                                <span class="ph-bubble-text">${linkify(msg.body)}</span>
                            </div>
                            <div class="ph-msg-meta-own">
                                <span class="ph-msg-time">${timeStr}</span>
                                <span class="ph-msg-status" id="msg-status-${msg.id}" title="${msg.status}">${statusIcon}</span>
                            </div>
                        </div>
                    </div>
                `;
            } else {
                html += `
                    <div class="ph-msg-row ph-msg-row-other" id="msg-row-${msg.id}" data-msg-id="${msg.id}">
                        ${isFirstInGroup
                            ? (sender?.avatarUrl
                                ? `<img src="${esc(sender.avatarUrl)}" class="ph-msg-sender-avatar" alt="${esc(sender?.name)}" loading="lazy">`
                                : `<span class="ph-msg-sender-avatar-fallback">${esc(sender?.initial || '?')}</span>`)
                            : '<span class="ph-msg-sender-avatar-placeholder"></span>'
                        }
                        <div class="ph-msg-group-other">
                            <div class="ph-bubble ph-bubble-other" title="${timeStr}">
                                <span class="ph-bubble-text">${linkify(msg.body)}</span>
                            </div>
                            <span class="ph-msg-time">${timeStr}</span>
                        </div>
                    </div>
                `;
            }
        });

        inner.innerHTML = html;

        const area = $id('ph-msg-area');
        if (area) requestAnimationFrame(() => { area.scrollTop = area.scrollHeight; });
    }

    // ── Render Context Panel ─────────────────────────────────
    function renderContextPanel(conv) {
        const panel = $id('ph-context-panel');
        if (!panel) return;

        const other = PH_MESSAGING.getOtherParticipant(conv);
        const booking = conv.booking;
        const listing = conv.listing;

        if (!booking && !listing) {
            panel.innerHTML = `<div class="ph-context-empty"><span class="material-symbols-outlined" style="font-size:32px;color:#d1d5db">info</span></div>`;
            return;
        }

        const statusColors = {
            confirmed:  { bg: '#dcfce7', text: '#16a34a', label: 'Confirmed' },
            inquiry:    { bg: '#fff7ed', text: '#ea580c', label: 'Inquiry' },
            completed:  { bg: '#f0fdf4', text: '#15803d', label: 'Completed' },
            pending:    { bg: '#fefce8', text: '#b45309', label: 'Pending' },
            cancelled:  { bg: '#fef2f2', text: '#dc2626', label: 'Cancelled' },
        };
        const statusInfo = statusColors[booking?.status] || statusColors.inquiry;

        panel.innerHTML = `
            <div class="ph-context-inner">
                <p class="ph-context-section-label">Reservation</p>

                ${listing?.coverUrl ? `
                    <div class="ph-context-listing-img-wrap">
                        <img src="${esc(listing.coverUrl)}" alt="${esc(listing.title)}" class="ph-context-listing-img" loading="lazy">
                    </div>
                ` : ''}

                <p class="ph-context-listing-title">${esc(listing?.title || 'Property')}</p>
                ${listing?.location ? `<p class="ph-context-listing-loc"><span class="material-symbols-outlined" style="font-size:11px">location_on</span> ${esc(listing.location)}</p>` : ''}

                <div class="ph-context-details">
                    ${booking?.reference ? `
                        <div class="ph-context-row">
                            <span class="ph-context-label">Booking</span>
                            <span class="ph-context-value" style="font-family:monospace;font-size:10.5px">${esc(booking.reference)}</span>
                        </div>
                    ` : ''}
                    ${booking?.checkIn ? `
                        <div class="ph-context-row">
                            <span class="ph-context-label">Check-in</span>
                            <span class="ph-context-value">${PH_MESSAGING.formatBookingDate(booking.checkIn)}</span>
                        </div>
                        <div class="ph-context-row">
                            <span class="ph-context-label">Check-out</span>
                            <span class="ph-context-value">${PH_MESSAGING.formatBookingDate(booking.checkOut)}</span>
                        </div>
                    ` : ''}
                    ${booking?.guests ? `
                        <div class="ph-context-row">
                            <span class="ph-context-label">Guests</span>
                            <span class="ph-context-value">${esc(booking.guests)}</span>
                        </div>
                    ` : ''}
                    ${booking?.totalPaid ? `
                        <div class="ph-context-row">
                            <span class="ph-context-label">Total</span>
                            <span class="ph-context-value" style="color:#F57C28;font-weight:700">${PH_MESSAGING.formatCurrency(booking.totalPaid)}</span>
                        </div>
                    ` : ''}
                    <div class="ph-context-row">
                        <span class="ph-context-label">Status</span>
                        <span class="ph-context-status-badge" style="background:${statusInfo.bg};color:${statusInfo.text}">${statusInfo.label}</span>
                    </div>
                </div>

                ${booking?.status === 'confirmed' ? `
                    <button class="ph-context-action-btn" onclick="PH_MESSAGING_UI.showToast('Coming Soon', 'Reservation detail view available when backend is connected.', 'info')">
                        <span class="material-symbols-outlined" style="font-size:15px">open_in_new</span>
                        View reservation
                    </button>
                ` : ''}

                <!-- Guest details -->
                ${other ? `
                    <div class="ph-context-guest-card">
                        <p class="ph-context-section-label" style="margin-bottom:9px">Guest</p>
                        <div style="display:flex;align-items:center;gap:9px">
                            ${other.avatarUrl
                                ? `<img src="${esc(other.avatarUrl)}" style="width:34px;height:34px;border-radius:50%;object-fit:cover" alt="${esc(other.name)}">`
                                : `<span style="width:34px;height:34px;border-radius:50%;background:#F57C28;color:white;font-weight:700;font-size:13px;display:flex;align-items:center;justify-content:center">${esc(other.initial)}</span>`
                            }
                            <div>
                                <p style="font-size:12.5px;font-weight:600;color:#111">${esc(other.name)}</p>
                                <p style="font-size:10.5px;color:#9ca3af;margin-top:1px">${other.isOnline ? '<span style="color:#22c55e">● Active now</span>' : 'Offline'}</p>
                            </div>
                        </div>
                    </div>
                ` : ''}

                <!-- Safety notice -->
                <div class="ph-context-safety">
                    <span class="material-symbols-outlined" style="font-size:13px;color:#F57C28;flex-shrink:0">shield</span>
                    <p style="font-size:11px;color:#6b7280;line-height:1.4">Keep all payments and communication on PauseHour for your protection.</p>
                </div>
            </div>
        `;
    }

    // ── Send Message ─────────────────────────────────────────
    function sendMessage() {
        const input = $id('ph-composer-input');
        const convId = state.activeConversationId;
        if (!input || !convId) return;

        const text = input.value.trim();
        if (!text) return;

        // Check not archived
        const conv = PH_MESSAGING.getConversation(convId);
        if (conv?.status === 'archived') {
            showModWarning('This conversation is archived. Unarchive it to send messages.');
            return;
        }

        const sendBtn = $id('ph-send-btn');
        if (sendBtn) sendBtn.disabled = true;

        PH_MESSAGING.sendTypingSignal(convId, false);
        state.isTyping = false;
        clearTimeout(state.typingTimeout);

        const clientMessageId = `${convId}_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`;
        const result = PH_MESSAGING.sendMessage(convId, text, clientMessageId);

        if (result.blocked) {
            showModWarning(result.error || 'Message blocked. Keep communication on PauseHour.');
            if (sendBtn) sendBtn.disabled = false;
            return;
        }

        if (!result.success) {
            showModWarning(result.error || 'Could not send message. Please try again.');
            if (sendBtn) sendBtn.disabled = false;
            return;
        }

        if (result.moderationResult && !result.blocked) {
            showModWarning(result.moderationResult.message, 'warn');
        }

        input.value = '';
        if (sendBtn) sendBtn.disabled = true;

        appendMessage(result.message);
        renderConversationList();
    }

    // ── Append a single message ──────────────────────────────
    function appendMessage(msg) {
        const inner = $id('ph-msg-inner');
        const area = $id('ph-msg-area');
        if (!inner) return;

        const currentUser = PH_MESSAGING.getCurrentUser();
        const isOwn = msg.senderId === currentUser.id;
        const timeStr = new Date(msg.createdAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });

        const lastSeparator = inner.querySelector('.ph-date-separator:last-of-type');
        const msgDate = PH_MESSAGING.formatMessageDate(msg.createdAt);
        if (lastSeparator?.textContent?.trim() !== msgDate) {
            const sep = document.createElement('div');
            sep.className = 'ph-date-separator';
            sep.innerHTML = `<span>${esc(msgDate)}</span>`;
            inner.appendChild(sep);
        }

        const el = document.createElement('div');
        el.className = `ph-msg-row ${isOwn ? 'ph-msg-row-own' : 'ph-msg-row-other'}`;
        el.id = `msg-row-${msg.id}`;
        el.setAttribute('data-msg-id', msg.id);

        if (isOwn) {
            const statusIcon = getStatusIconFull(msg.status);
            el.innerHTML = `
                <div class="ph-msg-group-own">
                    <div class="ph-bubble ph-bubble-own ph-bubble-new" title="${timeStr}">
                        <span class="ph-bubble-text">${linkify(msg.body)}</span>
                    </div>
                    <div class="ph-msg-meta-own">
                        <span class="ph-msg-time">${timeStr}</span>
                        <span class="ph-msg-status" id="msg-status-${msg.id}" title="${msg.status}">${statusIcon}</span>
                    </div>
                </div>
            `;
        } else {
            const conv = PH_MESSAGING.getConversation(msg.conversationId);
            const sender = conv?.participants?.[msg.senderId];
            el.innerHTML = `
                <span class="ph-msg-sender-avatar-fallback">${esc(sender?.initial || '?')}</span>
                <div class="ph-msg-group-other">
                    <div class="ph-bubble ph-bubble-other ph-bubble-new" title="${timeStr}">
                        <span class="ph-bubble-text">${linkify(msg.body)}</span>
                    </div>
                    <span class="ph-msg-time">${timeStr}</span>
                </div>
            `;
        }

        inner.appendChild(el);
        if (area) requestAnimationFrame(() => { area.scrollTop = area.scrollHeight; });
    }

    // ── Incoming Real-time Message ───────────────────────────
    function onIncomingMessage(message) {
        const currentUser = PH_MESSAGING.getCurrentUser();
        if (message.senderId === currentUser.id) return;

        if (message.conversationId === state.activeConversationId) {
            appendMessage(message);
            PH_MESSAGING.markConversationRead(message.conversationId);
        }

        renderConversationList();
        updateNavUnreadBadge();
    }

    // ── Typing Indicator ─────────────────────────────────────
    function onTypingStart(conversationId, userId) {
        const currentUser = PH_MESSAGING.getCurrentUser();
        if (userId === currentUser.id) return;
        if (conversationId !== state.activeConversationId) return;

        const indicator = $id('ph-typing-indicator');
        if (indicator) { indicator.style.display = 'flex'; state.otherParticipantTyping = true; }
        const area = $id('ph-msg-area');
        if (area) area.scrollTop = area.scrollHeight;
    }

    function onTypingStop(conversationId, userId) {
        const currentUser = PH_MESSAGING.getCurrentUser();
        if (userId === currentUser.id) return;
        if (conversationId !== state.activeConversationId) return;

        const indicator = $id('ph-typing-indicator');
        if (indicator) { indicator.style.display = 'none'; state.otherParticipantTyping = false; }
    }

    // ── Message Status Update ────────────────────────────────
    function onMessageStatusChange(messageId, status) {
        const el = $id(`msg-status-${messageId}`);
        if (el) { el.innerHTML = getStatusIconFull(status); el.title = status; }
        // Keep conversation list preview tick in sync
        renderConversationList();
    }

    // ── Composer Event Handlers ──────────────────────────────
    function onComposerInput(inputEl) {
        const sendBtn = $id('ph-send-btn');
        if (sendBtn) sendBtn.disabled = inputEl.value.trim().length === 0;

        const convId = state.activeConversationId;
        if (!convId) return;

        if (!state.isTyping && inputEl.value.trim().length > 0) {
            state.isTyping = true;
            PH_MESSAGING.sendTypingSignal(convId, true);
        }

        clearTimeout(state.typingTimeout);
        state.typingTimeout = setTimeout(() => {
            if (state.isTyping) {
                state.isTyping = false;
                PH_MESSAGING.sendTypingSignal(convId, false);
            }
        }, 2000);
    }

    function onComposerKeydown(event) {
        if (event.key === 'Enter') {
            event.preventDefault();
            sendMessage();
        }
    }

    // ── Moderation Warning ───────────────────────────────────
    function showModWarning(message, type = 'block') {
        const warning = $id('ph-mod-warning');
        const text = $id('ph-mod-warning-text');
        const icon = $id('ph-mod-warning-icon');
        if (!warning || !text) return;
        text.textContent = message;
        warning.style.display = 'flex';
        warning.className = `ph-mod-warning${type === 'warn' ? ' ph-mod-warning-soft' : ''}`;
        if (icon) {
            icon.style.color = type === 'warn' ? '#F57C28' : '#dc2626';
            icon.textContent = type === 'warn' ? 'shield' : 'gpp_bad';
        }
        clearTimeout(warning._timer);
        if (type === 'warn') {
            warning._timer = setTimeout(() => { warning.style.display = 'none'; }, 6000);
        }
    }

    function dismissModWarning() {
        const warning = $id('ph-mod-warning');
        if (warning) warning.style.display = 'none';
    }

    // ── Archive: Inline confirm popper ───────────────────────
    // Shows a small popover next to the three-dot button in the conversation list.
    function showArchiveConfirm(conversationId, event) {
        if (event) event.stopPropagation();
        closeAllPopovers();

        showModal({
            title: 'Archive conversation?',
            bodyHTML: '<p class="ph-modal-desc" style="margin-bottom:0">This conversation will be moved to Archived. You can restore it later.</p>',
            primaryText: 'Archive',
            onPrimary: (e, btn) => {
                btn.innerHTML = 'Archiving...';
                btn.classList.add('ph-btn-loading');
                setTimeout(() => {
                    executeArchive(conversationId);
                    closeModal();
                }, 300);
            }
        });
    }

    function showUnarchiveConfirm(conversationId, event) {
        if (event) event.stopPropagation();
        closeAllPopovers();

        showModal({
            title: 'Unarchive conversation?',
            bodyHTML: '<p class="ph-modal-desc" style="margin-bottom:0">This conversation will return to your active conversations.</p>',
            primaryText: 'Unarchive',
            onPrimary: (e, btn) => {
                btn.innerHTML = 'Unarchiving...';
                btn.classList.add('ph-btn-loading');
                setTimeout(() => {
                    executeUnarchive(conversationId);
                    closeModal();
                }, 300);
            }
        });
    }

    function _outsidePopoverHandler(e) {
        const popover = document.querySelector('.ph-context-menu');
        if (popover && !popover.contains(e.target)) {
            closeAllPopovers();
        }
    }

    function closeAllPopovers() {
        document.querySelectorAll('.ph-context-menu').forEach(el => el.remove());
        document.removeEventListener('click', _outsidePopoverHandler);
    }

    // ── Execute Archive ──────────────────────────────────────
    function executeArchive(conversationId) {
        closeAllPopovers();

        const result = PH_MESSAGING.archiveConversation(conversationId);
        if (!result.success) {
            showToast('Something went wrong', result.error || 'Could not archive', 'error');
            return;
        }

        // If the archived conversation was selected, clear the chat pane
        if (state.activeConversationId === conversationId) {
            state.activeConversationId = null;
            showEmptyChat();
            const panel = $id('ph-context-panel');
            if (panel) panel.innerHTML = `<div class="ph-context-empty"><span class="material-symbols-outlined" style="font-size:32px;color:#d1d5db">archive</span><p style="font-size:12px;color:#9ca3af;margin-top:8px">Conversation archived</p></div>`;
        }

        renderConversationList();
        updateNavUnreadBadge();
        showToast('Conversation archived', 'Conversation moved to Archived.');
    }

    // ── Execute Unarchive ────────────────────────────────────
    function executeUnarchive(conversationId) {
        closeAllPopovers();

        const result = PH_MESSAGING.unarchiveConversation(conversationId);
        if (!result.success) {
            showToast('Something went wrong', result.error || 'Could not unarchive', 'error');
            return;
        }

        // Immediately refresh the list
        renderConversationList();
        updateNavUnreadBadge();
        showToast('Conversation unarchived', 'Conversation moved back to your active conversations.');

        // If this conversation was open in the chat pane, re-render it (composer should reappear)
        if (state.activeConversationId === conversationId) {
            const conv = PH_MESSAGING.getConversation(conversationId);
            if (conv) {
                renderChatPane(conv);
                renderContextPanel(conv);
            }
        }
    }

    // Convenience: unarchive the currently open conversation
    function unarchiveActiveConversation() {
        if (state.activeConversationId) {
            executeUnarchive(state.activeConversationId);
            // Switch to 'all' filter so it's visible
            setFilter('all');
        }
    }

    // ── Chat Three-dot Menu (header) ─────────────────────────
    // Context-aware: shows Archive for active, Unarchive for archived
    function toggleChatMenu() {
        const existing = document.getElementById('ph-chat-context-menu');
        if (existing) { existing.remove(); return; }

        const wrapper = document.getElementById('ph-chat-more-wrapper');
        if (!wrapper) return;

        const conv = PH_MESSAGING.getConversation(state.activeConversationId);
        const isArchived = conv?.status === 'archived';

        const menu = document.createElement('div');
        menu.id = 'ph-chat-context-menu';
        menu.className = 'ph-context-menu';
        menu.innerHTML = isArchived
            ? `<button onclick="PH_MESSAGING_UI.unarchiveActiveConversation()">
                    <span class="material-symbols-outlined" style="font-size:15px">unarchive</span> Unarchive
               </button>
               <button onclick="PH_MESSAGING_UI.reportActiveConversation()" style="color:#dc2626">
                    <span class="material-symbols-outlined" style="font-size:15px">flag</span> Report
               </button>`
            : `<button onclick="PH_MESSAGING_UI.showArchiveConfirmFromChat()">
                    <span class="material-symbols-outlined" style="font-size:15px">archive</span> Archive
               </button>
               <button onclick="PH_MESSAGING_UI.reportActiveConversation()" style="color:#dc2626">
                    <span class="material-symbols-outlined" style="font-size:15px">flag</span> Report
               </button>`;

        wrapper.appendChild(menu);

        setTimeout(() => {
            document.addEventListener('click', function closeMenu(e) {
                if (!menu.contains(e.target)) {
                    menu.remove();
                    document.removeEventListener('click', closeMenu);
                }
            });
        }, 10);
    }

    // Archive from the chat header three-dot menu (no conversation ID needed, uses active)
    function showArchiveConfirmFromChat() {
        const convId = state.activeConversationId;
        if (!convId) return;
        showArchiveConfirm(convId);
    }

    function reportActiveConversation() {
        const convId = state.activeConversationId;
        if (!convId) return;
        closeAllPopovers();

        const reasons = [
            'Harassment',
            'Spam',
            'Payment outside PauseHour',
            'Sharing contact information',
            'Inappropriate content',
            'Other'
        ];

        const bodyHTML = `
            <p class="ph-modal-desc">Why are you reporting this conversation?</p>
            <div class="ph-radio-list" id="ph-report-reasons">
                ${reasons.map((r, i) => `
                    <div class="ph-radio-item" data-value="${i}" onclick="PH_MESSAGING_UI.selectReportReason(this)">
                        <div class="ph-radio-circle"></div>
                        <span class="ph-radio-label">${r}</span>
                    </div>
                `).join('')}
            </div>
            <input type="text" class="ph-report-other-input" id="ph-report-other" placeholder="Describe the issue (optional)" style="display:none">
        `;

        showModal({
            title: 'Report conversation',
            bodyHTML: bodyHTML,
            primaryText: 'Report',
            onMount: () => {
                const btnPrimary = $id('ph-modal-btn-primary');
                if (btnPrimary) btnPrimary.disabled = true;
            },
            onPrimary: (e, btn) => {
                const selected = document.querySelector('.ph-radio-item.selected');
                if (!selected) return;

                const idx = parseInt(selected.getAttribute('data-value'), 10);
                let reason = reasons[idx];
                const otherText = $id('ph-report-other')?.value.trim();
                if (reason === 'Other' && otherText) {
                    reason = `Other: ${otherText}`;
                }

                btn.innerHTML = 'Reporting...';
                btn.classList.add('ph-btn-loading');
                
                setTimeout(() => {
                    PH_MESSAGING.reportConversation(convId, reason);
                    closeModal();
                    showToast('Report submitted', "Thank you. We've received your report and will review this conversation.");
                }, 400);
            }
        });
    }

    function selectReportReason(el) {
        document.querySelectorAll('.ph-radio-item').forEach(item => item.classList.remove('selected'));
        el.classList.add('selected');
        
        const btnPrimary = $id('ph-modal-btn-primary');
        if (btnPrimary) btnPrimary.disabled = false;

        const input = $id('ph-report-other');
        const reasonText = el.querySelector('.ph-radio-label').textContent;
        if (input) {
            input.style.display = reasonText === 'Other' ? 'block' : 'none';
            if (reasonText === 'Other') input.focus();
        }
    }

    // ── Status Icons (WhatsApp-Style Single & Double Ticks) ─────────────────────────
    function getStatusIcon(status) {
        if (status === 'sending') {
            return `<span class="ph-status-icon ph-status-sending" title="Sending…"><svg viewBox="0 0 14 14" width="12" height="12" fill="none" stroke="#d1d5db" stroke-width="1.8"><circle cx="7" cy="7" r="5" stroke-dasharray="20" stroke-dashoffset="6"/></svg></span> `;
        }
        if (status === 'sent') {
            // Single tick (grey): sent, partner not available online
            return `<span class="ph-status-icon ph-status-sent" title="Sent · Partner offline"><svg viewBox="0 0 14 14" width="13" height="12" fill="none" stroke="#9ca3af" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 7.5L5.3 10.8L12 4"/></svg></span> `;
        }
        if (status === 'delivered') {
            // Double tick (grey): delivered, recipient online
            return `<span class="ph-status-icon ph-status-delivered" title="Delivered · Partner online"><svg viewBox="0 0 18 14" width="15" height="12" fill="none" stroke="#9ca3af" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1.5 7.5L4.8 10.8L11.5 4"/><path d="M6.2 7.5L9.5 10.8L16.5 4"/></svg></span> `;
        }
        if (status === 'read' || status === 'seen') {
            // Orange double tick (#F57C28): seen / read in PauseHour brand theme
            return `<span class="ph-status-icon ph-status-read" title="Read"><svg viewBox="0 0 18 14" width="15" height="12" fill="none" stroke="#F57C28" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1.5 7.5L4.8 10.8L11.5 4"/><path d="M6.2 7.5L9.5 10.8L16.5 4"/></svg></span> `;
        }
        if (status === 'blocked') {
            return `<span class="ph-status-icon ph-status-blocked" title="Blocked" style="color:#dc2626;font-size:11px">⊘</span> `;
        }
        return '';
    }

    function getStatusIconFull(status) {
        if (status === 'sending') {
            return `<span class="ph-bubble-status ph-status-sending" title="Sending…"><svg viewBox="0 0 14 14" width="12" height="12" fill="none" stroke="#d1d5db" stroke-width="1.8"><circle cx="7" cy="7" r="5" stroke-dasharray="20" stroke-dashoffset="6"/></svg></span>`;
        }
        if (status === 'sent') {
            // Single tick (grey): sent, partner not available online
            return `<span class="ph-bubble-status ph-status-sent" title="Sent · Partner not available online"><svg viewBox="0 0 14 14" width="13.5" height="12.5" fill="none" stroke="#9ca3af" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 7.5L5.3 10.8L12 4"/></svg></span>`;
        }
        if (status === 'delivered') {
            // Double tick (grey): delivered, recipient online
            return `<span class="ph-bubble-status ph-status-delivered" title="Delivered · Partner online"><svg viewBox="0 0 18 14" width="16" height="12.5" fill="none" stroke="#9ca3af" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1.5 7.5L4.8 10.8L11.5 4"/><path d="M6.2 7.5L9.5 10.8L16.5 4"/></svg></span>`;
        }
        if (status === 'read' || status === 'seen') {
            // Orange double tick (#F57C28): seen / read in PauseHour brand theme
            return `<span class="ph-bubble-status ph-status-read" title="Read"><svg viewBox="0 0 18 14" width="16" height="12.5" fill="none" stroke="#F57C28" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1.5 7.5L4.8 10.8L11.5 4"/><path d="M6.2 7.5L9.5 10.8L16.5 4"/></svg></span>`;
        }
        if (status === 'blocked') {
            return `<span class="ph-bubble-status ph-status-blocked" title="Blocked" style="color:#dc2626;font-size:11px">⊘</span>`;
        }
        return '';
    }

    // ── Filter Tabs ──────────────────────────────────────────
    function setFilter(filter, btn) {
        state.activeFilter = filter;
        state.searchQuery = '';
        const searchInput = $id('ph-msg-search');
        if (searchInput) searchInput.value = '';

        if (btn) {
            document.querySelectorAll('.ph-conv-tab').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
        } else {
            // Called programmatically — find the tab button and activate it
            document.querySelectorAll('.ph-conv-tab').forEach(b => {
                b.classList.toggle('active', b.dataset.filter === filter);
            });
        }

        renderConversationList();

        // Auto-open first conversation in the new filter
        const conversations = PH_MESSAGING.listConversations(filter);
        if (conversations.length > 0 && !conversations.find(c => c.id === state.activeConversationId)) {
            openConversation(conversations[0].id);
        } else if (conversations.length === 0) {
            state.activeConversationId = null;
            showEmptyChat();
        }
    }

    // ── Search ───────────────────────────────────────────────
    function onSearch(query) {
        state.searchQuery = query;
        renderConversationList();
    }

    // ── Navigation helpers ───────────────────────────────────
    function showConversationList() {
        const body = $id('ph-inbox-body');
        if (body) body.removeAttribute('data-view');
    }

    function showEmptyChat() {
        const pane = $id('ph-chat-pane');
        if (pane) {
            pane.innerHTML = `
                <div class="ph-chat-empty">
                    <div class="ph-chat-empty-icon">
                        <span class="material-symbols-outlined">chat</span>
                    </div>
                    <p class="ph-chat-empty-title">Your Messages</p>
                    <p class="ph-chat-empty-sub">Select a conversation to start messaging</p>
                </div>
            `;
        }
    }

    // ── Nav Unread Badge ─────────────────────────────────────
    function updateNavUnreadBadge() {
        const total = PH_MESSAGING.getTotalUnreadCount();
        const badge = $id('inbox-unread-badge');
        if (badge) {
            badge.textContent = total > 0 ? (total > 99 ? '99+' : total) : '';
            badge.style.display = total > 0 ? 'inline-flex' : 'none';
        }
        const navBadge = $id('msg-nav-badge');
        if (navBadge) {
            navBadge.textContent = total > 0 ? total : '';
            navBadge.style.display = total > 0 ? 'inline-flex' : 'none';
        }
    }

    // ── Generic Modal & Toast System ─────────────────────────
    function showToast(title, message, type = 'success') {
        const container = $id('ph-msg-toast-container');
        if (!container) return;

        const toast = document.createElement('div');
        toast.className = `ph-msg-toast ph-toast-${type}`;
        
        const icon = type === 'success' ? 'check_circle' : (type === 'error' ? 'error' : 'info');
        toast.innerHTML = `
            <span class="material-symbols-outlined ph-toast-icon">${icon}</span>
            <div class="ph-toast-content">
                <p class="ph-toast-title">${esc(title)}</p>
                <p class="ph-toast-desc">${esc(message)}</p>
            </div>
        `;
        
        container.appendChild(toast);
        
        setTimeout(() => {
            toast.classList.add('ph-toast-closing');
            setTimeout(() => toast.remove(), 200);
        }, 4000);
    }

    function showModal(options) {
        const overlay = $id('ph-msg-modal-overlay');
        const content = $id('ph-msg-modal-content');
        if (!overlay || !content) return;

        const title = options.title || '';
        const bodyHTML = options.bodyHTML || '';
        const primaryText = options.primaryText || 'Confirm';
        const cancelText = options.cancelText || 'Cancel';
        const onPrimary = options.onPrimary || (() => closeModal());
        
        let footerHtml = '';
        if (!options.hideFooter) {
            footerHtml = `
                <div class="ph-modal-footer">
                    <button class="ph-btn-cancel" id="ph-modal-btn-cancel">${esc(cancelText)}</button>
                    <button class="ph-btn-primary" id="ph-modal-btn-primary">${esc(primaryText)}</button>
                </div>
            `;
        }

        content.innerHTML = `
            <div class="ph-modal-header">
                <div class="ph-modal-title">${esc(title)}</div>
                <button class="ph-modal-close" id="ph-modal-btn-close" aria-label="Close modal">
                    <span class="material-symbols-outlined" style="font-size:20px">close</span>
                </button>
            </div>
            <div class="ph-modal-body">
                ${bodyHTML}
            </div>
            ${footerHtml}
        `;

        overlay.style.display = 'flex';

        const btnClose = $id('ph-modal-btn-close');
        if (btnClose) btnClose.onclick = () => closeModal();
        
        const btnCancel = $id('ph-modal-btn-cancel');
        if (btnCancel) btnCancel.onclick = () => closeModal();

        const btnPrimary = $id('ph-modal-btn-primary');
        if (btnPrimary) {
            btnPrimary.onclick = (e) => onPrimary(e, btnPrimary);
        }

        if (options.onMount) options.onMount(content);
    }

    function closeModal(event) {
        if (event && event.target !== event.currentTarget) return;
        const overlay = $id('ph-msg-modal-overlay');
        if (overlay) overlay.style.display = 'none';
        const content = $id('ph-msg-modal-content');
        if (content) content.innerHTML = '';
    }

    // ── Event Listeners ──────────────────────────────────────
    function attachEventListeners() {
        // Global escape key closes popovers
        document.addEventListener('keydown', e => {
            if (e.key === 'Escape') closeAllPopovers();
        });
    }

    // ── Public API ───────────────────────────────────────────
    return {
        render,
        openConversation,
        setFilter,
        onSearch,
        onComposerInput,
        onComposerKeydown,
        sendMessage,
        dismissModWarning,
        showConversationList,
        toggleChatMenu,
        showArchiveConfirm,
        showUnarchiveConfirm,
        showArchiveConfirmFromChat,
        closeAllPopovers,
        executeArchive,
        executeUnarchive,
        unarchiveActiveConversation,
        reportActiveConversation,
        selectReportReason,
        closeModal,
        showToast,
        updateNavUnreadBadge,
    };

})();

window.PH_MESSAGING_UI = PH_MESSAGING_UI;

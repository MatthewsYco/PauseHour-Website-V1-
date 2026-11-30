// ============================================================
// PauseHour — Unified Messaging Service
// messaging-service.js
//
// PURPOSE: Data layer for the unified messaging system.
// Mirrors the real backend API contract exactly.
// When the real backend is available, only this file's
// fetch() calls need to change — all UI code stays identical.
//
// DATA MODEL:
//   User → has roles (customer | partner)
//   Conversation → has participants, listing context, booking context
//   Message → belongs to conversation, has moderation status
//
// STORAGE: localStorage (Phase 1 simulation)
// REAL BACKEND: PostgreSQL + REST API (Phase 2)
// ============================================================

const PH_MESSAGING = (function () {

    // ── Storage Keys ───────────────────────────────────────
    const KEYS = {
        conversations:    'ph_msg_conversations',
        messages:         'ph_msg_messages',
        readStates:       'ph_msg_read_states',
        violationCounts:  'ph_msg_user_violations',
        seeded:           'ph_msg_seeded_v4',
    };

    // ── Utilities ───────────────────────────────────────────
    function uuid() {
        return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
            const r = Math.random() * 16 | 0;
            return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
        });
    }

    function now() { return new Date().toISOString(); }

    function load(key) {
        try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch { return null; }
    }

    function save(key, data) {
        try { localStorage.setItem(key, JSON.stringify(data)); } catch (e) {}
    }

    // ── Current User Identity ──────────────────────────────
    // Single PauseHour user, may hold multiple roles.
    function getCurrentUser() {
        const name  = localStorage.getItem('userName') || 'You';
        const email = localStorage.getItem('userEmail') || '';
        const phone = localStorage.getItem('userPhone') || '';
        const profile = load('pausehour_partner_profile') || {};
        const isPartner = !!localStorage.getItem('pausehour_partner_profile');

        const fullName = profile.firstName
            ? `${profile.firstName}${profile.lastName ? ' ' + profile.lastName : ''}`
            : name;

        const userId = email || phone || 'local-user';
        const initial = fullName.trim().charAt(0).toUpperCase() || 'Y';

        return {
            id: userId,
            name: fullName,
            email,
            phone,
            initial,
            roles: isPartner ? ['customer', 'partner'] : ['customer'],
            isPartner,
            avatarUrl: null,
        };
    }

    // ── Seed Data ───────────────────────────────────────────
    // Rich mock data matching MOCK_BOOKINGS from calendar-manager.js
    // These represent real conversations that would exist in the database.

    function seedInitialData() {
        if (localStorage.getItem(KEYS.seeded)) return;

        const user = getCurrentUser();
        const hostId = user.id;

        const GUEST_PRIYA = {
            id: 'guest-priya-sharma',
            name: 'Priya Sharma',
            initial: 'P',
            role: 'customer',
            avatarUrl: 'https://i.pravatar.cc/150?u=priya',
            isOnline: true,
            lastSeen: now(),
        };

        const GUEST_VIKRAM = {
            id: 'guest-vikram-rao',
            name: 'Vikram Rao',
            initial: 'V',
            role: 'customer',
            avatarUrl: 'https://i.pravatar.cc/150?u=vikram',
            isOnline: false,
            lastSeen: new Date(Date.now() - 1000 * 60 * 60 * 3).toISOString(),
        };

        const GUEST_ANANYA = {
            id: 'guest-ananya-iyer',
            name: 'Ananya Iyer',
            initial: 'A',
            role: 'customer',
            avatarUrl: 'https://i.pravatar.cc/150?u=ananya',
            isOnline: false,
            lastSeen: new Date(Date.now() - 1000 * 60 * 60 * 24).toISOString(),
        };

        const LISTING_AZURE = {
            id: 'listing-azure-villa',
            title: 'The Azure Infinity Pool Villa',
            location: 'Jubilee Hills, Hyderabad',
            coverUrl: 'https://images.unsplash.com/photo-1540555700478-4be289fbecef?auto=format&fit=crop&q=80&w=800',
        };

        const BOOKING_PH483920 = {
            id: 'booking-ph-483920',
            reference: '#PH-483920',
            listingId: LISTING_AZURE.id,
            guestId: GUEST_PRIYA.id,
            hostId,
            checkIn: '2026-08-12',
            checkOut: '2026-08-15',
            guests: '2 adults, 1 child',
            totalPaid: 18600,
            status: 'confirmed',
        };

        const BOOKING_PH483921 = {
            id: 'booking-ph-483921',
            reference: '#PH-483921',
            listingId: LISTING_AZURE.id,
            guestId: GUEST_VIKRAM.id,
            hostId,
            checkIn: '2026-07-20',
            checkOut: '2026-07-22',
            guests: '2 adults',
            totalPaid: 12000,
            status: 'completed',
        };

        const BOOKING_INQUIRY_ANANYA = {
            id: 'booking-inquiry-ananya',
            reference: '#PH-INQ-001',
            listingId: LISTING_AZURE.id,
            guestId: GUEST_ANANYA.id,
            hostId,
            checkIn: '2026-09-05',
            checkOut: '2026-09-07',
            guests: '4 adults',
            totalPaid: null,
            status: 'inquiry',
        };

        // ── Conversations ──────────────────────────────────
        const conv1Id = 'conv-priya-booking';
        const conv2Id = 'conv-vikram-completed';
        const conv3Id = 'conv-ananya-inquiry';

        const conversations = {
            [conv1Id]: {
                id: conv1Id,
                type: 'booking',
                status: 'active',
                listing: LISTING_AZURE,
                booking: BOOKING_PH483920,
                participants: {
                    [GUEST_PRIYA.id]: { ...GUEST_PRIYA, roleInConv: 'guest' },
                    [hostId]: { id: hostId, name: user.name, initial: user.initial, roleInConv: 'partner', isOnline: true, avatarUrl: null },
                },
                lastMessage: null,
                unreadCount: 2,
                createdAt: new Date(Date.now() - 1000 * 60 * 60 * 2).toISOString(),
                updatedAt: new Date(Date.now() - 1000 * 60 * 18).toISOString(),
            },
            [conv2Id]: {
                id: conv2Id,
                type: 'booking',
                status: 'archived',
                listing: LISTING_AZURE,
                booking: BOOKING_PH483921,
                participants: {
                    [GUEST_VIKRAM.id]: { ...GUEST_VIKRAM, roleInConv: 'guest' },
                    [hostId]: { id: hostId, name: user.name, initial: user.initial, roleInConv: 'partner', isOnline: true, avatarUrl: null },
                },
                lastMessage: null,
                unreadCount: 0,
                createdAt: new Date(Date.now() - 1000 * 60 * 60 * 48).toISOString(),
                updatedAt: new Date(Date.now() - 1000 * 60 * 60 * 22).toISOString(),
            },
            [conv3Id]: {
                id: conv3Id,
                type: 'inquiry',
                status: 'active',
                listing: LISTING_AZURE,
                booking: BOOKING_INQUIRY_ANANYA,
                participants: {
                    [GUEST_ANANYA.id]: { ...GUEST_ANANYA, roleInConv: 'guest' },
                    [hostId]: { id: hostId, name: user.name, initial: user.initial, roleInConv: 'partner', isOnline: true, avatarUrl: null },
                },
                lastMessage: null,
                unreadCount: 1,
                createdAt: new Date(Date.now() - 1000 * 60 * 60 * 26).toISOString(),
                updatedAt: new Date(Date.now() - 1000 * 60 * 60 * 24).toISOString(),
            },
        };

        // ── Messages ────────────────────────────────────────
        const priyaTs1 = new Date(Date.now() - 1000 * 60 * 60 * 2).toISOString();
        const priyaTs2 = new Date(Date.now() - 1000 * 60 * 110).toISOString();
        const priyaTs3 = new Date(Date.now() - 1000 * 60 * 100).toISOString();
        const priyaTs4 = new Date(Date.now() - 1000 * 60 * 18).toISOString();

        const vikramTs1 = new Date(Date.now() - 1000 * 60 * 60 * 24).toISOString();
        const vikramTs2 = new Date(Date.now() - 1000 * 60 * 60 * 23).toISOString();
        const vikramTs3 = new Date(Date.now() - 1000 * 60 * 60 * 22).toISOString();

        const ananyaTs1 = new Date(Date.now() - 1000 * 60 * 60 * 25).toISOString();
        const ananyaTs2 = new Date(Date.now() - 1000 * 60 * 60 * 24).toISOString();

        const messages = {
            [conv1Id]: [
                { id: uuid(), conversationId: conv1Id, senderId: GUEST_PRIYA.id, type: 'text', body: 'Hi! We are so excited about our upcoming stay at the Azure Villa.', status: 'read', moderationStatus: 'clean', createdAt: priyaTs1, readBy: [hostId] },
                { id: uuid(), conversationId: conv1Id, senderId: GUEST_PRIYA.id, type: 'text', body: 'We are arriving around 8 PM. Is late check-in available at the villa?', status: 'read', moderationStatus: 'clean', createdAt: priyaTs2, readBy: [hostId] },
                { id: uuid(), conversationId: conv1Id, senderId: hostId, type: 'text', body: 'Hello Priya! Yes absolutely — we have a digital key lock. I\'ll send you the access code on the morning of your check-in.', status: 'read', moderationStatus: 'clean', createdAt: priyaTs3, readBy: [GUEST_PRIYA.id] },
                { id: uuid(), conversationId: conv1Id, senderId: GUEST_PRIYA.id, type: 'text', body: 'That\'s perfect! Also, is the pool heated? We\'re coming with a child.', status: 'delivered', moderationStatus: 'clean', createdAt: priyaTs4, readBy: [] },
            ],
            [conv2Id]: [
                { id: uuid(), conversationId: conv2Id, senderId: GUEST_VIKRAM.id, type: 'text', body: 'Just wanted to say — the villa was absolutely stunning! The sunset view from the infinity pool was unreal.', status: 'read', moderationStatus: 'clean', createdAt: vikramTs1, readBy: [hostId] },
                { id: uuid(), conversationId: conv2Id, senderId: hostId, type: 'text', body: 'Thank you so much, Vikram! It was wonderful having you as our guest. Hope to see you again soon!', status: 'read', moderationStatus: 'clean', createdAt: vikramTs2, readBy: [GUEST_VIKRAM.id] },
                { id: uuid(), conversationId: conv2Id, senderId: GUEST_VIKRAM.id, type: 'text', body: 'Definitely! Already planning our next visit. 5 stars — thank you for the wonderful stay!', status: 'read', moderationStatus: 'clean', createdAt: vikramTs3, readBy: [hostId] },
            ],
            [conv3Id]: [
                { id: uuid(), conversationId: conv3Id, senderId: GUEST_ANANYA.id, type: 'text', body: 'Hi! I\'m interested in booking the villa for September 5-7 for a family gathering. We\'ll be 4 adults.', status: 'read', moderationStatus: 'clean', createdAt: ananyaTs1, readBy: [hostId] },
                { id: uuid(), conversationId: conv3Id, senderId: GUEST_ANANYA.id, type: 'text', body: 'Could you let me know if the property can accommodate a small birthday decoration setup inside?', status: 'delivered', moderationStatus: 'clean', createdAt: ananyaTs2, readBy: [] },
            ],
        };

        // Set last messages
        Object.keys(conversations).forEach(cId => {
            const msgs = messages[cId];
            if (msgs && msgs.length > 0) {
                conversations[cId].lastMessage = msgs[msgs.length - 1];
            }
        });

        save(KEYS.conversations, conversations);
        save(KEYS.messages, messages);
        localStorage.setItem(KEYS.seeded, 'true');
    }

    // ── API Methods ─────────────────────────────────────────
    // These mirror the real REST API contract exactly.

    /**
     * GET /api/conversations
     * Returns all conversations for the current user, sorted by updatedAt DESC.
     * In the real backend, this would filter by participant membership.
     */
    function listConversations(filter = 'all') {
        const conversations = load(KEYS.conversations) || {};
        const currentUser = getCurrentUser();
        let list = Object.values(conversations);

        // Server-side: only return conversations where user is a participant
        list = list.filter(c => c.participants && c.participants[currentUser.id]);

        // Apply filter tabs
        switch (filter) {
            case 'unread':
                list = list.filter(c => c.unreadCount > 0);
                break;
            case 'reservations':
                list = list.filter(c => c.booking && c.booking.status === 'confirmed');
                break;
            case 'archived':
                list = list.filter(c => c.status === 'archived');
                break;
            default: // 'all'
                list = list.filter(c => c.status !== 'archived');
        }

        // Sort by most recent message
        list.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
        return list;
    }

    /**
     * GET /api/conversations/:id
     * Returns a single conversation with full participant and context data.
     */
    function getConversation(conversationId) {
        const conversations = load(KEYS.conversations) || {};
        const conv = conversations[conversationId];
        if (!conv) return null;

        const currentUser = getCurrentUser();
        // Authorization check: user must be a participant
        if (!conv.participants || !conv.participants[currentUser.id]) return null;

        return conv;
    }

    /**
     * GET /api/conversations/:id/messages?cursor=...&limit=50
     * Returns messages for a conversation, newest first with cursor pagination.
     * In Phase 1, we load all messages (small dataset). In Phase 2, real pagination.
     */
    function getMessages(conversationId, cursor = null, limit = 50) {
        const allMessages = load(KEYS.messages) || {};
        const conv = getConversation(conversationId);
        if (!conv) return { messages: [], nextCursor: null };

        let msgs = allMessages[conversationId] || [];

        // Pagination simulation: cursor is an index
        let startIdx = 0;
        if (cursor !== null) {
            const cursorIdx = msgs.findIndex(m => m.id === cursor);
            if (cursorIdx > 0) startIdx = Math.max(0, cursorIdx - limit);
        } else {
            startIdx = Math.max(0, msgs.length - limit);
        }

        const page = msgs.slice(startIdx);
        const nextCursor = startIdx > 0 ? msgs[startIdx - 1]?.id : null;

        return { messages: page, nextCursor };
    }

    /**
     * POST /api/conversations/:id/messages
     * Send a message. Runs moderation before persistence.
     * Returns: { success, message, moderationResult }
     */
    function sendMessage(conversationId, body, clientMessageId = null) {
        const currentUser = getCurrentUser();
        const conv = getConversation(conversationId);
        if (!conv) return { success: false, error: 'Conversation not found' };

        // Authorization: sender must be a participant
        if (!conv.participants[currentUser.id]) {
            return { success: false, error: 'Not authorized to send in this conversation' };
        }

        // Idempotency: check if clientMessageId already exists
        if (clientMessageId) {
            const allMessages = load(KEYS.messages) || {};
            const msgs = allMessages[conversationId] || [];
            const existing = msgs.find(m => m.clientMessageId === clientMessageId);
            if (existing) return { success: true, message: existing, duplicate: true };
        }

        // Moderation
        const modResult = window.PH_MODERATION
            ? window.PH_MODERATION.analyze(body)
            : { level: 0, blocked: false };

        if (modResult.blocked) {
            // Record violation for escalation tracking
            if (window.PH_MODERATION) {
                window.PH_MODERATION.recordViolation(currentUser.id, conversationId, modResult.primaryType);
            }
            return {
                success: false,
                blocked: true,
                moderationResult: modResult,
                error: modResult.message,
            };
        }

        // Rate limiting (simple: max 30 messages per minute per conversation)
        const rateKey = `ph_msg_rate_${currentUser.id}_${conversationId}`;
        const rateData = load(rateKey) || { count: 0, windowStart: Date.now() };
        const windowMs = 60 * 1000;
        if (Date.now() - rateData.windowStart > windowMs) {
            rateData.count = 0;
            rateData.windowStart = Date.now();
        }
        rateData.count++;
        save(rateKey, rateData);
        if (rateData.count > 30) {
            return { success: false, error: 'You\'re sending messages too quickly. Please wait a moment.' };
        }

        // Persist message
        const message = {
            id: uuid(),
            conversationId,
            senderId: currentUser.id,
            type: 'text',
            body: body.trim(),
            status: 'sent',
            moderationStatus: modResult.level > 0 ? 'flagged' : 'clean',
            clientMessageId: clientMessageId || uuid(),
            createdAt: now(),
            readBy: [currentUser.id],
        };

        const allMessages = load(KEYS.messages) || {};
        if (!allMessages[conversationId]) allMessages[conversationId] = [];
        allMessages[conversationId].push(message);
        save(KEYS.messages, allMessages);

        // Update conversation's last message + updatedAt
        const conversations = load(KEYS.conversations) || {};
        if (conversations[conversationId]) {
            conversations[conversationId].lastMessage = message;
            conversations[conversationId].updatedAt = now();
        }
        save(KEYS.conversations, conversations);

        // WhatsApp tick logic:
        // 1. Initially saved as 'sent' (Single tick)
        // 2. Check if the recipient / partner is available online in this conversation:
        const otherParticipant = conv && conv.participants
            ? Object.values(conv.participants).find(p => p.id !== currentUser.id)
            : null;
        const isRecipientOnline = otherParticipant ? !!otherParticipant.isOnline : false;

        if (isRecipientOnline) {
            // Partner is available online:
            // -> Transitions to 'delivered' (Double grey tick) after network latency (~700ms)
            setTimeout(() => {
                _updateMessageStatus(conversationId, message.id, 'delivered');
                if (typeof window._ph_onMessageStatusChange === 'function') {
                    window._ph_onMessageStatusChange(message.id, 'delivered');
                }
            }, 700);

            // -> Transitions to 'read' (Orange double tick in brand theme #F57C28) when partner sees message (~2200ms)
            setTimeout(() => {
                _updateMessageStatus(conversationId, message.id, 'read');
                if (typeof window._ph_onMessageStatusChange === 'function') {
                    window._ph_onMessageStatusChange(message.id, 'read');
                }
            }, 2200);
        } else {
            // Partner is NOT available online:
            // -> Remains 'sent' (Single tick) until the partner comes online
        }

        return {
            success: true,
            message,
            moderationResult: modResult.level > 0 ? modResult : null,
        };
    }

    function _updateMessageStatus(conversationId, messageId, status) {
        const allMessages = load(KEYS.messages) || {};
        const msgs = allMessages[conversationId] || [];
        const msg = msgs.find(m => m.id === messageId);
        if (msg) {
            msg.status = status;
            save(KEYS.messages, allMessages);
        }

        // Keep lastMessage in conversation synchronized so conversation list preview updates
        const conversations = load(KEYS.conversations) || {};
        if (conversations[conversationId] && conversations[conversationId].lastMessage && conversations[conversationId].lastMessage.id === messageId) {
            conversations[conversationId].lastMessage.status = status;
            save(KEYS.conversations, conversations);
        }
    }

    /**
     * Toggles/sets online status of a participant and delivers pending messages if came online
     */
    function setParticipantOnline(conversationId, isOnline) {
        const conversations = load(KEYS.conversations) || {};
        const conv = conversations[conversationId];
        const currentUser = getCurrentUser();
        if (conv && conv.participants) {
            const other = Object.values(conv.participants).find(p => p.id !== currentUser.id);
            if (other) {
                other.isOnline = !!isOnline;
                if (!isOnline) {
                    other.lastSeen = now();
                }
                save(KEYS.conversations, conversations);

                if (isOnline) {
                    // Deliver any pending sent messages
                    const allMessages = load(KEYS.messages) || {};
                    const msgs = allMessages[conversationId] || [];
                    msgs.forEach(m => {
                        if (m.senderId === currentUser.id && m.status === 'sent') {
                            _updateMessageStatus(conversationId, m.id, 'delivered');
                            if (typeof window._ph_onMessageStatusChange === 'function') {
                                window._ph_onMessageStatusChange(m.id, 'delivered');
                            }
                        }
                    });
                }
                return true;
            }
        }
        return false;
    }

    /**
     * POST /api/conversations/:id/read
     * Mark all messages in a conversation as read by the current user.
     */
    function markConversationRead(conversationId) {
        const currentUser = getCurrentUser();
        const allMessages = load(KEYS.messages) || {};
        const msgs = allMessages[conversationId] || [];

        msgs.forEach(msg => {
            if (!msg.readBy) msg.readBy = [];
            if (!msg.readBy.includes(currentUser.id)) {
                msg.readBy.push(currentUser.id);
                if (msg.senderId !== currentUser.id) {
                    msg.status = 'read';
                }
            }
        });
        save(KEYS.messages, allMessages);

        // Reset unread counter for this conversation
        const conversations = load(KEYS.conversations) || {};
        if (conversations[conversationId]) {
            conversations[conversationId].unreadCount = 0;
        }
        save(KEYS.conversations, conversations);
    }

    /**
     * POST /api/conversations/:id/typing
     * Signal that the current user is typing.
     * In Phase 1: fires a local event. In Phase 2: WebSocket signal to server.
     */
    function sendTypingSignal(conversationId, isTyping) {
        const currentUser = getCurrentUser();
        if (typeof window._ph_onTyping === 'function') {
            window._ph_onTyping(conversationId, currentUser.id, isTyping);
        }
    }

    /**
     * POST /api/conversations/:id/archive
     */
    function archiveConversation(conversationId) {
        const conversations = load(KEYS.conversations) || {};
        if (conversations[conversationId]) {
            conversations[conversationId].status = 'archived';
            conversations[conversationId].updatedAt = now();
            save(KEYS.conversations, conversations);
            return { success: true };
        }
        return { success: false, error: 'Conversation not found' };
    }

    /**
     * POST /api/conversations/:id/unarchive
     * Restores the conversation to 'active' status.
     * All messages, reservation data, and guest info are preserved.
     */
    function unarchiveConversation(conversationId) {
        const conversations = load(KEYS.conversations) || {};
        if (conversations[conversationId]) {
            conversations[conversationId].status = 'active';
            conversations[conversationId].updatedAt = now();
            save(KEYS.conversations, conversations);
            return { success: true };
        }
        return { success: false, error: 'Conversation not found' };
    }

    /**
     * POST /api/conversations/:id/report
     */
    function reportConversation(conversationId, reason, description = '') {
        const currentUser = getCurrentUser();
        const conv = getConversation(conversationId);
        if (!conv) return { success: false };

        // In Phase 2: POST to /api/conversations/:id/report → stored in conversation_reports table
        console.warn('[PH_MESSAGING] Report filed:', {
            conversationId, reportedBy: currentUser.id, reason, description,
            timestamp: now()
        });
        return { success: true };
    }

    /**
     * GET total unread count across all conversations (for notification badge)
     */
    function getTotalUnreadCount() {
        const conversations = load(KEYS.conversations) || {};
        const currentUser = getCurrentUser();
        return Object.values(conversations)
            .filter(c => c.participants && c.participants[currentUser.id] && c.status !== 'archived')
            .reduce((sum, c) => sum + (c.unreadCount || 0), 0);
    }

    /**
     * Search conversations by guest name or listing
     */
    function searchConversations(query) {
        const conversations = load(KEYS.conversations) || {};
        const currentUser = getCurrentUser();
        const q = query.toLowerCase().trim();
        if (!q) return listConversations('all');

        return Object.values(conversations)
            .filter(c => {
                if (!c.participants || !c.participants[currentUser.id]) return false;
                if (c.status === 'archived') return false;

                // Search guest name
                const otherParticipant = Object.values(c.participants)
                    .find(p => p.id !== currentUser.id);
                if (otherParticipant?.name?.toLowerCase().includes(q)) return true;

                // Search listing title
                if (c.listing?.title?.toLowerCase().includes(q)) return true;

                // Search last message body
                if (c.lastMessage?.body?.toLowerCase().includes(q)) return true;

                return false;
            })
            .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
    }

    /**
     * Get the "other" participant in a conversation (not the current user)
     */
    function getOtherParticipant(conversation) {
        const currentUser = getCurrentUser();
        if (!conversation.participants) return null;
        return Object.values(conversation.participants)
            .find(p => p.id !== currentUser.id) || null;
    }

    // ── Format helpers ──────────────────────────────────────
    function formatTime(isoString) {
        const date = new Date(isoString);
        const now = new Date();
        const diffMs = now - date;
        const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

        if (diffDays === 0) {
            // Today: show time
            return date.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
        } else if (diffDays === 1) {
            return 'Yesterday';
        } else if (diffDays < 7) {
            return date.toLocaleDateString('en-IN', { weekday: 'short' });
        } else {
            return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
        }
    }

    function formatMessageDate(isoString) {
        const date = new Date(isoString);
        const now = new Date();
        const diffDays = Math.floor((now - date) / (1000 * 60 * 60 * 24));

        if (diffDays === 0) return 'Today';
        if (diffDays === 1) return 'Yesterday';
        return date.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });
    }

    function formatBookingDate(isoDate) {
        if (!isoDate) return '';
        const d = new Date(isoDate);
        return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
    }

    function formatCurrency(amount) {
        if (!amount) return '';
        return `₹${Number(amount).toLocaleString('en-IN')}`;
    }

    // ── Initialize ──────────────────────────────────────────
    function ensureConversation(listingId, hostId, hostName, hostAvatar) {
        const conversations = load(KEYS.conversations) || {};
        const currentUser = getCurrentUser();
        
        // Check if a conversation already exists
        let existingConvId = null;
        for (const [id, conv] of Object.entries(conversations)) {
            if (conv.listing?.id === listingId && 
                conv.participants && 
                conv.participants[hostId] && 
                conv.participants[currentUser.id]) {
                existingConvId = id;
                break;
            }
        }
        
        if (existingConvId) {
            conversations[existingConvId].status = 'active';
            conversations[existingConvId].updatedAt = now();
            save(KEYS.conversations, conversations);
            return existingConvId;
        }
        
        // Create new conversation
        const convId = 'conv-' + uuid();
        conversations[convId] = {
            id: convId,
            status: 'active',
            unreadCount: 0,
            listing: {
                id: listingId,
                title: 'Property ' + listingId,
                thumbnailUrl: 'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=150&q=80',
            },
            participants: {
                [currentUser.id]: currentUser,
                [hostId]: {
                    id: hostId,
                    name: hostName,
                    role: 'partner',
                    initial: hostName ? hostName.charAt(0).toUpperCase() : 'P',
                    avatarUrl: hostAvatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(hostName)}&background=F57C28&color=fff`,
                    isOnline: true,
                    lastSeen: now()
                }
            },
            updatedAt: now()
        };
        
        const allMessages = load(KEYS.messages) || {};
        allMessages[convId] = [];
        
        save(KEYS.conversations, conversations);
        save(KEYS.messages, allMessages);
        
        return convId;
    }

    function init() {
        seedInitialData();
        
        const params = new URLSearchParams(window.location.search);
        if (params.get('newChat') === 'true') {
            const hostId = params.get('hostId') || params.get('partnerId');
            const hostName = params.get('hostName') || params.get('partnerName') || 'Partner';
            const hostAvatar = params.get('hostAvatar') || params.get('partnerAvatar') || '';
            const listingId = params.get('listingId') || 'unknown';
            
            ensureConversation(listingId, hostId, hostName, hostAvatar);
            
            // Clean up URL
            window.history.replaceState({}, document.title, window.location.pathname);
        }
    }

    // ── Public API ──────────────────────────────────────────
    return {
        init,
        getCurrentUser,
        listConversations,
        getConversation,
        getMessages,
        sendMessage,
        markConversationRead,
        sendTypingSignal,
        archiveConversation,
        unarchiveConversation,
        reportConversation,
        getTotalUnreadCount,
        searchConversations,
        getOtherParticipant,
        formatTime,
        formatMessageDate,
        formatBookingDate,
        formatCurrency,
        setParticipantOnline,
    };

})();

window.PH_MESSAGING = PH_MESSAGING;

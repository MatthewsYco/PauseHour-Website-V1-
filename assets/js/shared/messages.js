// ============================================
// PauseHour — Shared Messaging Logic
// ============================================

window.PauseHourMessaging = {
    pollingInterval: null,
    currentConversationId: null,

    async ensureConversation(listingId, partnerId = 1, partnerName = 'Partner') {
        const guestId = window.getCurrentUser ? (getCurrentUser()?.email || 'guest-local') : 'guest-local';
        const guestName = window.getCurrentUser ? (getCurrentUser()?.name || 'Guest') : 'Guest';
        
        try {
            const res = await fetch('/api/conversations/ensure', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ listingId, partnerId, partnerName, guestId, guestName })
            });
            const data = await res.json();
            return data.conversation;
        } catch (e) {
            console.error('Failed to ensure conversation:', e);
            return null;
        }
    },

    async sendMessage(conversationId, body, senderId, senderName) {
        try {
            const res = await fetch(`/api/conversations/${conversationId}/messages`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ body, senderId, senderName })
            });
            return await res.json();
        } catch (e) {
            console.error('Failed to send message:', e);
            return null;
        }
    },
    
    async fetchMessages(conversationId) {
        try {
            const res = await fetch(`/api/conversations/${conversationId}`);
            const data = await res.json();
            return data.messages || [];
        } catch (e) {
            console.error('Failed to fetch messages:', e);
            return [];
        }
    }
};

// ============================================================
// PauseHour — Messaging Real-time Layer
// messaging-realtime.js
//
// PURPOSE: WebSocket client for real-time messaging.
// This module is PRODUCTION-READY: it will connect to a
// real WebSocket server when the backend is available.
// In Phase 1 (no backend), it runs in SIMULATION mode
// using local events and timers.
//
// ARCHITECTURE:
//   Phase 1: Simulation mode (local event bus)
//   Phase 2: Real WebSocket → wss://api.pausehour.com/messaging
// ============================================================

const PH_REALTIME = (function () {

    const SIMULATION_MODE = true; // Set to false when real backend is available
    const WS_URL = 'wss://api.pausehour.com/messaging'; // Real backend URL

    let ws = null;
    let currentConversationId = null;
    let reconnectAttempts = 0;
    let reconnectTimer = null;
    let heartbeatTimer = null;
    let isConnected = false;

    // Event handlers (set by messaging-ui.js)
    const handlers = {
        onMessage:       null,  // (message) => void
        onTypingStart:   null,  // (conversationId, userId) => void
        onTypingStop:    null,  // (conversationId, userId) => void
        onStatusChange:  null,  // (messageId, status) => void
        onConnect:       null,  // () => void
        onDisconnect:    null,  // () => void
    };

    // ── Simulation Mode Internals ───────────────────────────
    const typingTimers = {};  // conversationId → timer

    function simulateConnection() {
        isConnected = true;
        if (handlers.onConnect) handlers.onConnect();

        // Wire local event hooks that messaging-service.js calls
        window._ph_onTyping = (conversationId, userId, isTyping) => {
            // In simulation: the "other side" sees typing after a brief delay
            // This simulates the server broadcasting to all participants
            if (isTyping) {
                _handleTypingStart(conversationId, userId);
            } else {
                _handleTypingStop(conversationId, userId);
            }
        };

        window._ph_onMessageStatusChange = (messageId, status) => {
            if (handlers.onStatusChange) {
                handlers.onStatusChange(messageId, status);
            }
        };
    }

    function _handleTypingStart(conversationId, userId) {
        // Clear any existing stop timer
        if (typingTimers[conversationId]) {
            clearTimeout(typingTimers[conversationId]);
        }
        if (handlers.onTypingStart) {
            handlers.onTypingStart(conversationId, userId);
        }
        // Auto-stop after 3 seconds (simulate typing timeout)
        typingTimers[conversationId] = setTimeout(() => {
            _handleTypingStop(conversationId, userId);
        }, 3000);
    }

    function _handleTypingStop(conversationId, userId) {
        if (typingTimers[conversationId]) {
            clearTimeout(typingTimers[conversationId]);
            delete typingTimers[conversationId];
        }
        if (handlers.onTypingStop) {
            handlers.onTypingStop(conversationId, userId);
        }
    }

    // ── Real WebSocket Logic (Phase 2) ──────────────────────
    function connectReal(authToken) {
        if (ws) ws.close();

        try {
            ws = new WebSocket(`${WS_URL}?token=${encodeURIComponent(authToken)}`);

            ws.onopen = () => {
                isConnected = true;
                reconnectAttempts = 0;
                if (handlers.onConnect) handlers.onConnect();
                startHeartbeat();

                // Subscribe to current conversation if one is active
                if (currentConversationId) {
                    subscribe(currentConversationId);
                }
            };

            ws.onmessage = (event) => {
                try {
                    const data = JSON.parse(event.data);
                    handleServerEvent(data);
                } catch (e) {
                    console.warn('[PH_REALTIME] Invalid message:', e);
                }
            };

            ws.onerror = (err) => {
                console.warn('[PH_REALTIME] WebSocket error:', err);
            };

            ws.onclose = () => {
                isConnected = false;
                stopHeartbeat();
                if (handlers.onDisconnect) handlers.onDisconnect();
                scheduleReconnect(authToken);
            };
        } catch (e) {
            console.warn('[PH_REALTIME] Could not connect:', e);
            scheduleReconnect(authToken);
        }
    }

    function handleServerEvent(data) {
        switch (data.type) {
            case 'message.created':
                if (handlers.onMessage) handlers.onMessage(data.payload);
                break;
            case 'message.delivered':
            case 'message.read':
                if (handlers.onStatusChange) {
                    handlers.onStatusChange(data.payload.message_id, data.type === 'message.read' ? 'read' : 'delivered');
                }
                break;
            case 'typing.started':
                if (handlers.onTypingStart) {
                    handlers.onTypingStart(data.payload.conversation_id, data.payload.user_id);
                }
                break;
            case 'typing.stopped':
                if (handlers.onTypingStop) {
                    handlers.onTypingStop(data.payload.conversation_id, data.payload.user_id);
                }
                break;
            case 'ping':
                send({ type: 'pong' });
                break;
        }
    }

    function send(data) {
        if (ws && ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify(data));
        }
    }

    function subscribe(conversationId) {
        currentConversationId = conversationId;
        if (!SIMULATION_MODE) {
            send({ type: 'subscribe', payload: { conversation_id: conversationId } });
        }
    }

    function startHeartbeat() {
        heartbeatTimer = setInterval(() => {
            send({ type: 'ping' });
        }, 25000); // 25-second heartbeat
    }

    function stopHeartbeat() {
        if (heartbeatTimer) {
            clearInterval(heartbeatTimer);
            heartbeatTimer = null;
        }
    }

    function scheduleReconnect(authToken) {
        if (reconnectTimer) clearTimeout(reconnectTimer);
        const delay = Math.min(1000 * Math.pow(2, reconnectAttempts), 30000); // exponential backoff, max 30s
        reconnectAttempts++;
        reconnectTimer = setTimeout(() => {
            connectReal(authToken);
        }, delay);
    }

    // ── Public API ──────────────────────────────────────────
    function connect(authToken) {
        if (SIMULATION_MODE) {
            simulateConnection();
        } else {
            connectReal(authToken);
        }
    }

    function disconnect() {
        if (ws) ws.close();
        stopHeartbeat();
        isConnected = false;
    }

    function on(event, handler) {
        if (handlers.hasOwnProperty(event)) {
            handlers[event] = handler;
        }
    }

    function setCurrentConversation(conversationId) {
        subscribe(conversationId);
    }

    function getConnectionStatus() {
        return {
            connected: isConnected,
            mode: SIMULATION_MODE ? 'simulation' : 'websocket',
            reconnectAttempts,
        };
    }

    return {
        connect,
        disconnect,
        on,
        setCurrentConversation,
        getConnectionStatus,
        isConnected: () => isConnected,
    };

})();

window.PH_REALTIME = PH_REALTIME;

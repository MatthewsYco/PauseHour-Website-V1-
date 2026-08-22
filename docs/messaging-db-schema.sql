-- ============================================================
-- PauseHour — Unified Messaging System
-- Database Schema (PostgreSQL / Amazon Aurora PostgreSQL)
--
-- Phase 2 production schema. Ready for migration using
-- any standard PostgreSQL migration tool (Flyway, Liquibase,
-- db-migrate, or raw psql).
-- ============================================================

-- Enable UUID generation
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ── Users ────────────────────────────────────────────────────
CREATE TABLE users (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name        TEXT NOT NULL,
    email       TEXT UNIQUE,
    phone       TEXT UNIQUE,
    avatar_url  TEXT,
    status      TEXT NOT NULL DEFAULT 'active'
                    CHECK (status IN ('active', 'suspended', 'deleted')),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_users_email ON users(email) WHERE email IS NOT NULL;
CREATE INDEX idx_users_phone ON users(phone) WHERE phone IS NOT NULL;

-- ── User Roles ───────────────────────────────────────────────
-- A user can hold multiple roles simultaneously (customer AND partner)
CREATE TABLE user_roles (
    user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role       TEXT NOT NULL CHECK (role IN ('customer', 'partner', 'admin', 'support')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (user_id, role)
);

-- ── Listings ─────────────────────────────────────────────────
CREATE TABLE listings (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    host_id     UUID NOT NULL REFERENCES users(id),
    title       TEXT NOT NULL,
    location    TEXT,
    cover_url   TEXT,
    status      TEXT NOT NULL DEFAULT 'draft'
                    CHECK (status IN ('draft', 'published', 'suspended', 'deleted')),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_listings_host ON listings(host_id);

-- ── Bookings ─────────────────────────────────────────────────
CREATE TABLE bookings (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    listing_id  UUID NOT NULL REFERENCES listings(id),
    guest_id    UUID NOT NULL REFERENCES users(id),
    host_id     UUID NOT NULL REFERENCES users(id),
    check_in    DATE NOT NULL,
    check_out   DATE NOT NULL,
    guest_count INTEGER DEFAULT 1,
    status      TEXT NOT NULL DEFAULT 'pending'
                    CHECK (status IN ('pending', 'confirmed', 'cancelled', 'completed', 'inquiry')),
    total_price NUMERIC(12, 2),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_bookings_guest ON bookings(guest_id);
CREATE INDEX idx_bookings_host ON bookings(host_id);
CREATE INDEX idx_bookings_listing ON bookings(listing_id);

-- ── Conversations ────────────────────────────────────────────
-- The marketplace conversation model. Each conversation has
-- full context: listing, booking, and type.
CREATE TABLE conversations (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    listing_id          UUID REFERENCES listings(id),
    booking_id          UUID REFERENCES bookings(id),
    conversation_type   TEXT NOT NULL DEFAULT 'booking'
                            CHECK (conversation_type IN ('booking', 'inquiry', 'support', 'general')),
    status              TEXT NOT NULL DEFAULT 'active'
                            CHECK (status IN ('active', 'archived', 'resolved', 'blocked')),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Critical indexes for conversation lookup
CREATE INDEX idx_conv_booking    ON conversations(booking_id)  WHERE booking_id IS NOT NULL;
CREATE INDEX idx_conv_listing    ON conversations(listing_id)  WHERE listing_id IS NOT NULL;
CREATE INDEX idx_conv_updated    ON conversations(updated_at DESC);
CREATE INDEX idx_conv_status     ON conversations(status);

-- ── Conversation Participants ─────────────────────────────────
-- Who is in each conversation and in what role.
-- One user can be in thousands of conversations.
CREATE TABLE conversation_participants (
    conversation_id UUID NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
    user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role_in_conv    TEXT NOT NULL CHECK (role_in_conv IN ('guest', 'host', 'support', 'admin')),
    last_read_at    TIMESTAMPTZ,
    joined_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (conversation_id, user_id)
);

-- Primary access pattern: "show me all conversations for user X"
CREATE INDEX idx_cp_user_conv ON conversation_participants(user_id, conversation_id);

-- ── Messages ─────────────────────────────────────────────────
-- Core message table. Designed to be partitioned by created_at
-- for archival when volume grows (e.g., by month).
CREATE TABLE messages (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    conversation_id     UUID NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
    sender_id           UUID NOT NULL REFERENCES users(id),
    message_type        TEXT NOT NULL DEFAULT 'text'
                            CHECK (message_type IN ('text', 'image', 'document', 'system', 'event')),
    body                TEXT,
    status              TEXT NOT NULL DEFAULT 'sent'
                            CHECK (status IN ('sending', 'sent', 'delivered', 'read', 'blocked', 'removed')),
    moderation_status   TEXT NOT NULL DEFAULT 'clean'
                            CHECK (moderation_status IN ('clean', 'flagged', 'blocked', 'reviewed')),
    client_message_id   TEXT UNIQUE,    -- Idempotency key from frontend
    is_edited           BOOLEAN NOT NULL DEFAULT FALSE,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Primary query: "load messages for conversation X ordered by time"
CREATE INDEX idx_msg_conv_created  ON messages(conversation_id, created_at);
CREATE INDEX idx_msg_sender        ON messages(sender_id, created_at);
CREATE INDEX idx_msg_moderation    ON messages(moderation_status) WHERE moderation_status != 'clean';
CREATE UNIQUE INDEX idx_msg_idempotency ON messages(client_message_id) WHERE client_message_id IS NOT NULL;

-- ── Message Attachments ──────────────────────────────────────
-- Binary content stored in S3, never in PostgreSQL.
CREATE TABLE message_attachments (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    message_id      UUID NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
    storage_key     TEXT NOT NULL,      -- S3 object key
    cdn_url         TEXT,               -- CloudFront distribution URL
    file_type       TEXT,               -- MIME type: image/jpeg, application/pdf, etc.
    file_size       BIGINT,             -- in bytes
    original_name   TEXT,               -- original filename (sanitized)
    scan_status     TEXT DEFAULT 'pending'
                        CHECK (scan_status IN ('pending', 'clean', 'flagged', 'quarantined')),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_attachments_msg ON message_attachments(message_id);

-- ── Message Read States ──────────────────────────────────────
-- Tracks which users have read which messages.
-- Used for "✓✓ Read" receipts and unread count calculations.
CREATE TABLE message_read_states (
    message_id  UUID NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
    user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    read_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (message_id, user_id)
);

CREATE INDEX idx_mrs_user ON message_read_states(user_id);
CREATE INDEX idx_mrs_msg  ON message_read_states(message_id);

-- ── Message Moderation Events ────────────────────────────────
-- Detailed log of every moderation detection, even if allowed.
-- Used for Trust & Safety review, ML training, and abuse tracking.
CREATE TABLE message_moderation_events (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    message_id          UUID REFERENCES messages(id),
    user_id             UUID REFERENCES users(id),
    conversation_id     UUID REFERENCES conversations(id),
    moderation_type     TEXT CHECK (moderation_type IN (
                            'phone', 'email', 'external_url', 'social_handle',
                            'payment_diversion', 'upi', 'explicit', 'spam', 'other'
                        )),
    confidence          FLOAT,
    action_taken        TEXT CHECK (action_taken IN ('allowed', 'flagged', 'blocked', 'escalated')),
    raw_detections      JSONB,
    reviewed_by         UUID REFERENCES users(id),  -- support/admin reviewer
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_mod_events_user ON message_moderation_events(user_id, created_at);
CREATE INDEX idx_mod_events_conv ON message_moderation_events(conversation_id, created_at);
CREATE INDEX idx_mod_events_type ON message_moderation_events(moderation_type, action_taken);

-- ── Conversation Reports ─────────────────────────────────────
-- User-submitted reports on conversations for Trust & Safety.
CREATE TABLE conversation_reports (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    conversation_id UUID NOT NULL REFERENCES conversations(id),
    reported_by     UUID NOT NULL REFERENCES users(id),
    reason          TEXT CHECK (reason IN (
                        'harassment', 'spam', 'payment_diversion',
                        'contact_sharing', 'inappropriate', 'suspicious', 'other'
                    )),
    description     TEXT,
    status          TEXT NOT NULL DEFAULT 'open'
                        CHECK (status IN ('open', 'under_review', 'resolved', 'dismissed')),
    reviewed_by     UUID REFERENCES users(id),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    resolved_at     TIMESTAMPTZ
);

CREATE INDEX idx_reports_status ON conversation_reports(status, created_at);
CREATE INDEX idx_reports_user   ON conversation_reports(reported_by);

-- ── Notification Events ──────────────────────────────────────
-- Decoupled notification pipeline. This table feeds the
-- SQS worker that dispatches push/email/in-app notifications.
CREATE TABLE notification_events (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id         UUID NOT NULL REFERENCES users(id),
    event_type      TEXT NOT NULL,  -- message.created | message.read | conversation.created
    reference_id    UUID,           -- conversation_id or message_id
    reference_type  TEXT,           -- 'conversation' | 'message'
    status          TEXT NOT NULL DEFAULT 'pending'
                        CHECK (status IN ('pending', 'queued', 'delivered', 'failed', 'skipped')),
    channel         TEXT,           -- 'push' | 'email' | 'in_app' | 'sms'
    payload         JSONB,          -- The notification content
    retry_count     INTEGER NOT NULL DEFAULT 0,
    delivered_at    TIMESTAMPTZ,
    failed_at       TIMESTAMPTZ,
    error_message   TEXT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_notif_user_status ON notification_events(user_id, status);
CREATE INDEX idx_notif_pending     ON notification_events(status, created_at) WHERE status = 'pending';

-- ── Messaging Rate Limits ────────────────────────────────────
-- Used by the API for rate limiting decisions (Redis is primary,
-- this is a durable fallback for auditing).
CREATE TABLE messaging_rate_limits (
    user_id         UUID NOT NULL REFERENCES users(id),
    window_start    TIMESTAMPTZ NOT NULL,
    message_count   INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (user_id, window_start)
);

-- ── Helper Functions ─────────────────────────────────────────
-- Automatically update updated_at on any row change
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_conversations_updated
    BEFORE UPDATE ON conversations
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER trg_messages_updated
    BEFORE UPDATE ON messages
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ── Sample Partitioning Strategy (Phase 3+) ─────────────────
-- When message volume grows significantly, partition messages by month:
--
-- ALTER TABLE messages PARTITION BY RANGE (created_at);
-- CREATE TABLE messages_2026_08 PARTITION OF messages
--     FOR VALUES FROM ('2026-08-01') TO ('2026-09-01');
--
-- This allows archiving old partitions to cold storage
-- without deleting data, maintaining dispute evidence.

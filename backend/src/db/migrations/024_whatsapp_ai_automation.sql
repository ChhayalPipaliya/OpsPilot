-- Additive migration for OpsPilot Customer WhatsApp AI + Automation (Phase 1)
-- Preserves all existing tables and data.

CREATE TABLE IF NOT EXISTS organization_whatsapp_accounts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    waba_id VARCHAR(100) NOT NULL,
    phone_number_id VARCHAR(100) NOT NULL,
    display_phone_number VARCHAR(30),
    verified_name VARCHAR(255),
    encrypted_access_token TEXT NOT NULL,
    bot_enabled BOOLEAN NOT NULL DEFAULT true,
    ai_enabled BOOLEAN NOT NULL DEFAULT true,
    bot_config JSONB NOT NULL DEFAULT '{}'::jsonb,
    status VARCHAR(30) NOT NULL DEFAULT 'CONNECTED' CHECK (status IN ('CONNECTED', 'DISCONNECTED', 'ERROR')),
    last_error TEXT,
    connected_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_org_whatsapp_org UNIQUE (organization_id),
    CONSTRAINT uq_org_whatsapp_phone_number_id UNIQUE (phone_number_id)
);

CREATE INDEX IF NOT EXISTS idx_org_whatsapp_org ON organization_whatsapp_accounts(organization_id);
CREATE INDEX IF NOT EXISTS idx_org_whatsapp_status ON organization_whatsapp_accounts(status);

CREATE TABLE IF NOT EXISTS whatsapp_conversations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    whatsapp_account_id UUID NOT NULL REFERENCES organization_whatsapp_accounts(id) ON DELETE CASCADE,
    customer_id UUID REFERENCES customers(id) ON DELETE SET NULL,
    customer_phone VARCHAR(30) NOT NULL,
    customer_name VARCHAR(255),
    state VARCHAR(50) NOT NULL DEFAULT 'IDLE' CHECK (state IN ('IDLE', 'BOOKING_FLOW', 'AWAITING_CONFIRMATION', 'HUMAN_HANDOVER')),
    context JSONB NOT NULL DEFAULT '{}'::jsonb,
    consent_status VARCHAR(20) NOT NULL DEFAULT 'OPTED_IN' CHECK (consent_status IN ('OPTED_IN', 'OPTED_OUT')),
    assigned_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    last_message_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_whatsapp_conv_org_phone UNIQUE (organization_id, customer_phone)
);

CREATE INDEX IF NOT EXISTS idx_whatsapp_conv_org_state ON whatsapp_conversations(organization_id, state, last_message_at DESC);
CREATE INDEX IF NOT EXISTS idx_whatsapp_conv_customer ON whatsapp_conversations(customer_id);

CREATE TABLE IF NOT EXISTS whatsapp_messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    conversation_id UUID NOT NULL REFERENCES whatsapp_conversations(id) ON DELETE CASCADE,
    wa_message_id VARCHAR(255),
    direction VARCHAR(15) NOT NULL CHECK (direction IN ('INBOUND', 'OUTBOUND')),
    message_type VARCHAR(30) NOT NULL DEFAULT 'text',
    content TEXT,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    status VARCHAR(30) NOT NULL DEFAULT 'RECEIVED' CHECK (status IN ('RECEIVED', 'QUEUED', 'SENT', 'DELIVERED', 'READ', 'FAILED')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_whatsapp_messages_wa_id UNIQUE (wa_message_id)
);

CREATE INDEX IF NOT EXISTS idx_whatsapp_messages_conv ON whatsapp_messages(conversation_id, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_whatsapp_messages_org ON whatsapp_messages(organization_id, created_at DESC);

ALTER TABLE notification_deliveries
    ADD COLUMN IF NOT EXISTS read_at TIMESTAMPTZ;

DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'notification_deliveries_status_check'
    ) THEN
        ALTER TABLE notification_deliveries DROP CONSTRAINT notification_deliveries_status_check;
    END IF;
    ALTER TABLE notification_deliveries
        ADD CONSTRAINT notification_deliveries_status_check
        CHECK (status IN ('QUEUED', 'PROCESSING', 'SENT', 'DELIVERED', 'READ', 'FAILED', 'CANCELLED'));
END $$;

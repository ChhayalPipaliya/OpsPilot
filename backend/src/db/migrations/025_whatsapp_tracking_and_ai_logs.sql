-- Additive migration for OpsPilot WhatsApp Database Implementation (Step 3)
-- Adds webhook event tracking/idempotency, handover audit history, AI execution logs,
-- and consent timestamp tracking without modifying existing production data.

ALTER TABLE whatsapp_conversations
    ADD COLUMN IF NOT EXISTS consent_updated_at TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS whatsapp_webhook_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
    whatsapp_account_id UUID REFERENCES organization_whatsapp_accounts(id) ON DELETE SET NULL,
    phone_number_id VARCHAR(100),
    provider_event_id VARCHAR(255) NOT NULL,
    event_type VARCHAR(50) NOT NULL DEFAULT 'message',
    status VARCHAR(30) NOT NULL DEFAULT 'RECEIVED' CHECK (status IN ('RECEIVED', 'PROCESSED', 'FAILED', 'DUPLICATE')),
    payload JSONB NOT NULL DEFAULT '{}'::jsonb,
    error_message TEXT,
    processed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_whatsapp_webhook_provider_event_id UNIQUE (provider_event_id)
);

CREATE INDEX IF NOT EXISTS idx_wa_webhook_events_org ON whatsapp_webhook_events(organization_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_wa_webhook_events_status ON whatsapp_webhook_events(status, created_at DESC);

CREATE TABLE IF NOT EXISTS whatsapp_handovers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    conversation_id UUID NOT NULL REFERENCES whatsapp_conversations(id) ON DELETE CASCADE,
    assigned_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    reason VARCHAR(255) NOT NULL DEFAULT 'CUSTOMER_REQUESTED',
    status VARCHAR(30) NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'RESOLVED')),
    requested_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    resolved_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_wa_handovers_org_status ON whatsapp_handovers(organization_id, status, requested_at DESC);
CREATE INDEX IF NOT EXISTS idx_wa_handovers_conv ON whatsapp_handovers(conversation_id, requested_at DESC);

CREATE TABLE IF NOT EXISTS whatsapp_ai_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    conversation_id UUID REFERENCES whatsapp_conversations(id) ON DELETE CASCADE,
    message_id UUID REFERENCES whatsapp_messages(id) ON DELETE SET NULL,
    intent VARCHAR(50) NOT NULL,
    confidence NUMERIC(4, 3) NOT NULL DEFAULT 0,
    source VARCHAR(30) NOT NULL DEFAULT 'rule',
    model VARCHAR(80),
    prompt_injection_blocked BOOLEAN NOT NULL DEFAULT false,
    latency_ms INTEGER,
    error_message TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_wa_ai_logs_org ON whatsapp_ai_logs(organization_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_wa_ai_logs_conv ON whatsapp_ai_logs(conversation_id, created_at DESC);

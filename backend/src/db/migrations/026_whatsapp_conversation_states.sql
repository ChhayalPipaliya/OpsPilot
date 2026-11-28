-- Additive migration for OpsPilot Customer Conversation Engine (Step 7)
-- Expands whatsapp_conversations.state to support all 11 conversation states
-- and adds language + session expiry columns.

ALTER TABLE whatsapp_conversations
    ADD COLUMN IF NOT EXISTS language VARCHAR(10) NOT NULL DEFAULT 'en',
    ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ;

DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'whatsapp_conversations_state_check'
    ) THEN
        ALTER TABLE whatsapp_conversations DROP CONSTRAINT whatsapp_conversations_state_check;
    END IF;

    ALTER TABLE whatsapp_conversations
        ADD CONSTRAINT whatsapp_conversations_state_check
        CHECK (state IN (
            'IDLE',
            'BOOKING_FLOW',
            'AWAITING_CONFIRMATION',
            'HUMAN_HANDOVER',
            'INITIAL',
            'SERVICE_SELECTION',
            'CUSTOMER_DETAILS',
            'LOCATION_REQUIRED',
            'DATE_SELECTION',
            'TIME_SELECTION',
            'AVAILABILITY_CHECK',
            'CONFIRMATION_REQUIRED',
            'BOOKING_COMPLETED',
            'HUMAN_HANDOFF',
            'RESOLVED'
        ));
END $$;

CREATE INDEX IF NOT EXISTS idx_whatsapp_conv_expires ON whatsapp_conversations(expires_at)
    WHERE expires_at IS NOT NULL;

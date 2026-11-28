-- Additive migration for Step 13: Human Support Handover timestamps
ALTER TABLE whatsapp_handovers
    ADD COLUMN IF NOT EXISTS assigned_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS first_response_at TIMESTAMPTZ;

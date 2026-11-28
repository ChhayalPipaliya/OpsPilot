-- Rollback script for 025_whatsapp_tracking_and_ai_logs.sql
-- Only run manually if rolling back Step 3 WhatsApp tracking tables.

DROP TABLE IF EXISTS whatsapp_ai_logs;
DROP TABLE IF EXISTS whatsapp_handovers;
DROP TABLE IF EXISTS whatsapp_webhook_events;

ALTER TABLE whatsapp_conversations
    DROP COLUMN IF EXISTS consent_updated_at;

-- Rollback script for 026_whatsapp_conversation_states.sql

DROP INDEX IF EXISTS idx_whatsapp_conv_expires;

ALTER TABLE whatsapp_conversations
    DROP COLUMN IF EXISTS expires_at,
    DROP COLUMN IF EXISTS language;

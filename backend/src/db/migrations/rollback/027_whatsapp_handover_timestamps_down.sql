-- Rollback script for 027_whatsapp_handover_timestamps.sql
ALTER TABLE whatsapp_handovers
    DROP COLUMN IF EXISTS first_response_at,
    DROP COLUMN IF EXISTS assigned_at;

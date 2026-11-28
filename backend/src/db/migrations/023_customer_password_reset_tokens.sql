-- Additive migration to support password reset tokens for customer_portal_accounts
-- Preserves all existing users password_reset_tokens records

ALTER TABLE password_reset_tokens
    ALTER COLUMN user_id DROP NOT NULL;

ALTER TABLE password_reset_tokens
    ADD COLUMN IF NOT EXISTS customer_account_id UUID REFERENCES customer_portal_accounts(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS idx_password_reset_tokens_customer_account_id
    ON password_reset_tokens(customer_account_id);

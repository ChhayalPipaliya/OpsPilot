DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'customer_portal_accounts' AND column_name = 'is_demo_account'
    ) THEN
        ALTER TABLE customer_portal_accounts ADD COLUMN is_demo_account BOOLEAN NOT NULL DEFAULT false;
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_customer_portal_is_demo ON customer_portal_accounts(is_demo_account);

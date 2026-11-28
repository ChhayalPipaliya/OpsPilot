DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'users' AND column_name = 'is_demo_account'
    ) THEN
        ALTER TABLE users ADD COLUMN is_demo_account BOOLEAN NOT NULL DEFAULT false;
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_users_is_demo_account ON users(is_demo_account);
CREATE INDEX IF NOT EXISTS idx_organizations_is_demo ON organizations(is_demo);

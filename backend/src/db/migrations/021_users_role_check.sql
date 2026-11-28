DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'users_role_check'
    ) THEN
        ALTER TABLE users DROP CONSTRAINT users_role_check;
    END IF;

    DELETE FROM users WHERE role NOT IN ('OWNER', 'ADMIN', 'DISPATCHER', 'TECHNICIAN', 'PLATFORM_ADMIN', 'ACCOUNTANT');

    ALTER TABLE users ADD CONSTRAINT users_role_check
        CHECK (role IN ('OWNER', 'ADMIN', 'DISPATCHER', 'TECHNICIAN', 'PLATFORM_ADMIN', 'ACCOUNTANT'));

    ALTER TABLE subscription_events ALTER COLUMN organization_id DROP NOT NULL;
END $$;

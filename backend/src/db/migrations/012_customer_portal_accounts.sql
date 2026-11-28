CREATE TABLE IF NOT EXISTS customer_portal_accounts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
    email VARCHAR(255) NOT NULL,
    phone VARCHAR(50),
    password_hash VARCHAR(255) NOT NULL,
    status VARCHAR(50) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'INACTIVE', 'SUSPENDED')),
    last_login_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_customer_portal_customer UNIQUE (customer_id),
    CONSTRAINT uq_customer_portal_org_email UNIQUE (organization_id, email)
);

CREATE INDEX IF NOT EXISTS idx_cust_portal_org ON customer_portal_accounts(organization_id);
CREATE INDEX IF NOT EXISTS idx_cust_portal_email ON customer_portal_accounts(email);
CREATE INDEX IF NOT EXISTS idx_cust_portal_customer ON customer_portal_accounts(customer_id);
CREATE INDEX IF NOT EXISTS idx_cust_portal_status ON customer_portal_accounts(status);

CREATE TABLE IF NOT EXISTS customer_portal_refresh_tokens (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    account_id UUID NOT NULL REFERENCES customer_portal_accounts(id) ON DELETE CASCADE,
    token_hash VARCHAR(255) NOT NULL UNIQUE,
    revoked BOOLEAN NOT NULL DEFAULT false,
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_cust_refresh_account_id ON customer_portal_refresh_tokens(account_id);
CREATE INDEX IF NOT EXISTS idx_cust_refresh_token_hash ON customer_portal_refresh_tokens(token_hash);

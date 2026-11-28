CREATE TABLE IF NOT EXISTS expense_categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_expense_categories_org ON expense_categories (organization_id);

CREATE TABLE IF NOT EXISTS expenses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    category_id UUID NOT NULL REFERENCES expense_categories(id),
    technician_id UUID NOT NULL REFERENCES technicians(id) ON DELETE CASCADE,
    amount NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
    expense_date DATE NOT NULL,
    description TEXT,
    receipt_media_id UUID REFERENCES job_media(id) ON DELETE SET NULL,
    receipt_url TEXT,
    no_receipt_reason TEXT,
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED')),
    rejection_reason TEXT,
    job_id UUID REFERENCES jobs(id) ON DELETE SET NULL,
    approved_by UUID REFERENCES users(id) ON DELETE SET NULL,
    approved_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    CONSTRAINT chk_expense_receipt_or_reason CHECK (
        receipt_media_id IS NOT NULL OR receipt_url IS NOT NULL OR (no_receipt_reason IS NOT NULL AND TRIM(no_receipt_reason) != '')
    )
);

CREATE INDEX IF NOT EXISTS idx_expenses_org_status ON expenses (organization_id, status);
CREATE INDEX IF NOT EXISTS idx_expenses_org_tech ON expenses (organization_id, technician_id);
CREATE INDEX IF NOT EXISTS idx_expenses_org_date ON expenses (organization_id, expense_date DESC);
CREATE INDEX IF NOT EXISTS idx_expenses_job ON expenses (organization_id, job_id) WHERE job_id IS NOT NULL;
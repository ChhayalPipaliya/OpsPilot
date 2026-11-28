CREATE TABLE IF NOT EXISTS invoices (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    job_id UUID REFERENCES jobs(id) ON DELETE SET NULL,
    customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
    invoice_number VARCHAR(50) NOT NULL,
    status VARCHAR(50) NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT', 'FINALIZED', 'PENDING_PAYMENT', 'PARTIALLY_PAID', 'PAID', 'VOID', 'REFUNDED')),
    subtotal NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    tax_rate NUMERIC(5, 2) NOT NULL DEFAULT 18.00,
    tax_amount NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    discount_amount NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    total_amount NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    balance_due NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    currency VARCHAR(10) NOT NULL DEFAULT 'INR',
    due_date DATE,
    finalized_at TIMESTAMPTZ,
    paid_at TIMESTAMPTZ,
    notes TEXT,
    terms TEXT,
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_invoices_org_number UNIQUE (organization_id, invoice_number)
);

CREATE INDEX IF NOT EXISTS idx_invoices_org_status ON invoices(organization_id, status);
CREATE INDEX IF NOT EXISTS idx_invoices_org_job ON invoices(organization_id, job_id);
CREATE INDEX IF NOT EXISTS idx_invoices_org_customer ON invoices(organization_id, customer_id);
CREATE INDEX IF NOT EXISTS idx_invoices_created_at ON invoices(organization_id, created_at DESC);

CREATE TABLE IF NOT EXISTS invoice_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    invoice_id UUID NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
    item_type VARCHAR(50) NOT NULL DEFAULT 'SERVICE' CHECK (item_type IN ('SERVICE', 'PART', 'CUSTOM_LABOR', 'DISCOUNT')),
    description VARCHAR(255) NOT NULL,
    quantity NUMERIC(10, 2) NOT NULL DEFAULT 1.00,
    unit_price NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    total_price NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_inv_items_org_invoice ON invoice_items(organization_id, invoice_id);

CREATE TABLE IF NOT EXISTS payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    invoice_id UUID NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
    job_id UUID REFERENCES jobs(id) ON DELETE SET NULL,
    customer_id UUID REFERENCES customers(id) ON DELETE SET NULL,
    payment_method VARCHAR(50) NOT NULL DEFAULT 'RAZORPAY' CHECK (payment_method IN ('RAZORPAY', 'CASH', 'UPI_QR', 'BANK_TRANSFER')),
    gateway_order_id VARCHAR(120),
    gateway_payment_id VARCHAR(120),
    gateway_signature TEXT,
    amount NUMERIC(12, 2) NOT NULL,
    currency VARCHAR(10) NOT NULL DEFAULT 'INR',
    status VARCHAR(50) NOT NULL DEFAULT 'CREATED' CHECK (status IN ('CREATED', 'AUTHORIZED', 'CAPTURED', 'FAILED', 'REFUNDED')),
    receipt_number VARCHAR(60),
    captured_at TIMESTAMPTZ,
    collected_by_technician_id UUID REFERENCES technicians(id) ON DELETE SET NULL,
    notes TEXT,
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_payment_gateway_payment_id UNIQUE (organization_id, gateway_payment_id)
);

CREATE INDEX IF NOT EXISTS idx_payments_org_invoice ON payments(organization_id, invoice_id);
CREATE INDEX IF NOT EXISTS idx_payments_org_job ON payments(organization_id, job_id);
CREATE INDEX IF NOT EXISTS idx_payments_order_id ON payments(gateway_order_id);
CREATE INDEX IF NOT EXISTS idx_payments_status ON payments(organization_id, status);

CREATE TABLE IF NOT EXISTS payment_reconciliations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    batch_date DATE NOT NULL,
    total_invoiced NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    total_collected_online NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    total_collected_cash NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    total_fees NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    reconciled_status VARCHAR(50) NOT NULL DEFAULT 'BALANCED' CHECK (reconciled_status IN ('BALANCED', 'DISCREPANCY', 'PENDING')),
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_reconciliation_org_date UNIQUE (organization_id, batch_date)
);

CREATE INDEX IF NOT EXISTS idx_recon_org_date ON payment_reconciliations(organization_id, batch_date DESC);
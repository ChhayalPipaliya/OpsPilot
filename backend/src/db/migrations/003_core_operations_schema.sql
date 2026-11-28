-- ==============================================================================
-- OpsPilot Migration 003: Core Operations Schema
-- Creates service_requests table, enhances customers, assets, jobs, and adds performance indexes
-- ==============================================================================

-- 1. Create service_requests table
CREATE TABLE IF NOT EXISTS service_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    request_number VARCHAR(50) NOT NULL,
    customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
    asset_id UUID REFERENCES assets(id) ON DELETE SET NULL,
    service_id UUID NOT NULL REFERENCES services(id) ON DELETE RESTRICT,
    priority VARCHAR(20) NOT NULL DEFAULT 'MEDIUM' CHECK (priority IN ('LOW', 'MEDIUM', 'HIGH', 'URGENT')),
    source VARCHAR(50) NOT NULL DEFAULT 'WEB',
    title VARCHAR(255) NOT NULL,
    description TEXT,
    custom_fields_data JSONB DEFAULT '{}'::jsonb,
    preferred_date DATE,
    preferred_time_start TIME,
    preferred_time_end TIME,
    status VARCHAR(50) NOT NULL DEFAULT 'NEW' CHECK (status IN ('NEW', 'CONTACTED', 'QUOTATION_REQUIRED', 'APPROVED', 'SCHEDULED', 'CONVERTED', 'CANCELLED', 'CLOSED')),
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_request_number_org UNIQUE(organization_id, request_number)
);

-- 2. Enhance customers table
ALTER TABLE customers ADD COLUMN IF NOT EXISTS notes TEXT;
ALTER TABLE customers ADD COLUMN IF NOT EXISTS is_archived BOOLEAN NOT NULL DEFAULT FALSE;

-- 3. Enhance assets table
ALTER TABLE assets ADD COLUMN IF NOT EXISTS is_archived BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE assets ADD COLUMN IF NOT EXISTS installation_date DATE;

-- 4. Enhance jobs table
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS request_id UUID REFERENCES service_requests(id) ON DELETE SET NULL;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS priority VARCHAR(20) NOT NULL DEFAULT 'MEDIUM';
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS started_at TIMESTAMPTZ;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS title VARCHAR(255);
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS description TEXT;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS internal_notes TEXT;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS created_by UUID REFERENCES users(id) ON DELETE SET NULL;

-- Normalize existing job status strings to uppercase
UPDATE jobs SET status = UPPER(REPLACE(status, ' ', '_')) WHERE status IS NOT NULL;

-- Normalize existing job status if any unexpected string
UPDATE jobs SET status = 'IN_PROGRESS' WHERE status = 'IN_PROGRESS';
UPDATE jobs SET status = 'COMPLETED' WHERE status = 'COMPLETED';
UPDATE jobs SET status = 'NEW' WHERE status NOT IN ('NEW', 'SCHEDULED', 'ASSIGNED', 'EN_ROUTE', 'ON_SITE', 'IN_PROGRESS', 'AWAITING_CUSTOMER', 'COMPLETED', 'CANCELLED');

-- Add check constraint for jobs status and priority if not existing
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'chk_jobs_status'
    ) THEN
        ALTER TABLE jobs ADD CONSTRAINT chk_jobs_status 
            CHECK (status IN ('NEW', 'SCHEDULED', 'ASSIGNED', 'EN_ROUTE', 'ON_SITE', 'IN_PROGRESS', 'AWAITING_CUSTOMER', 'COMPLETED', 'CANCELLED'));
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'chk_jobs_priority'
    ) THEN
        ALTER TABLE jobs ADD CONSTRAINT chk_jobs_priority 
            CHECK (priority IN ('LOW', 'MEDIUM', 'HIGH', 'URGENT'));
    END IF;
END $$;

-- 5. Performance Composite Indexes
CREATE INDEX IF NOT EXISTS idx_cust_org_search ON customers(organization_id, name, phone, email);
CREATE INDEX IF NOT EXISTS idx_req_org_status ON service_requests(organization_id, status);
CREATE INDEX IF NOT EXISTS idx_req_org_created ON service_requests(organization_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_req_customer ON service_requests(customer_id);
CREATE INDEX IF NOT EXISTS idx_req_asset ON service_requests(asset_id);
CREATE INDEX IF NOT EXISTS idx_jobs_org_status ON jobs(organization_id, status);
CREATE INDEX IF NOT EXISTS idx_jobs_org_scheduled ON jobs(organization_id, scheduled_at);
CREATE INDEX IF NOT EXISTS idx_jobs_org_tech ON jobs(organization_id, technician_id);
CREATE INDEX IF NOT EXISTS idx_jobs_request ON jobs(request_id);
CREATE INDEX IF NOT EXISTS idx_assets_org_cust ON assets(organization_id, customer_id);

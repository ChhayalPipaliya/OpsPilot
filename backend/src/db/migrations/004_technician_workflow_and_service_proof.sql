CREATE TABLE IF NOT EXISTS job_location_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    job_id UUID NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
    technician_id UUID NOT NULL REFERENCES technicians(id) ON DELETE CASCADE,
    event_type VARCHAR(50) NOT NULL CHECK (event_type IN ('EN_ROUTE', 'ARRIVAL', 'DEPARTURE', 'ON_SITE')),
    latitude NUMERIC(10, 7) NOT NULL CHECK (latitude >= -90 AND latitude <= 90),
    longitude NUMERIC(10, 7) NOT NULL CHECK (longitude >= -180 AND longitude <= 180),
    accuracy_meters NUMERIC(10, 2),
    captured_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_loc_org_job ON job_location_events(organization_id, job_id);
CREATE INDEX IF NOT EXISTS idx_loc_tech_captured ON job_location_events(technician_id, captured_at);
CREATE INDEX IF NOT EXISTS idx_loc_job_captured ON job_location_events(job_id, captured_at);

CREATE TABLE IF NOT EXISTS job_activity_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    job_id UUID NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
    actor_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    event_type VARCHAR(80) NOT NULL,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_act_org_job ON job_activity_events(organization_id, job_id, created_at);
CREATE INDEX IF NOT EXISTS idx_act_job_created ON job_activity_events(job_id, created_at);

CREATE TABLE IF NOT EXISTS job_media (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    job_id UUID NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
    uploaded_by UUID REFERENCES users(id) ON DELETE SET NULL,
    media_type VARCHAR(50) NOT NULL DEFAULT 'IMAGE' CHECK (media_type IN ('IMAGE', 'VIDEO', 'DOCUMENT')),
    stage VARCHAR(50) NOT NULL CHECK (stage IN ('BEFORE', 'AFTER', 'OTHER')),
    storage_key VARCHAR(500) NOT NULL,
    storage_url TEXT NOT NULL,
    original_filename VARCHAR(255) NOT NULL,
    mime_type VARCHAR(100) NOT NULL,
    file_size INTEGER NOT NULL,
    captured_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_media_org_job_stage ON job_media(organization_id, job_id, stage);
CREATE INDEX IF NOT EXISTS idx_media_job_stage ON job_media(job_id, stage);

CREATE TABLE IF NOT EXISTS job_parts_used (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    job_id UUID NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
    technician_id UUID REFERENCES technicians(id) ON DELETE SET NULL,
    part_name VARCHAR(200) NOT NULL,
    part_code VARCHAR(100),
    quantity NUMERIC(10, 2) NOT NULL DEFAULT 1.00,
    unit_cost NUMERIC(12, 2),
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_parts_org_job ON job_parts_used(organization_id, job_id);

CREATE TABLE IF NOT EXISTS job_customer_approvals (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    job_id UUID NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
    status VARCHAR(50) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED')),
    approval_method VARCHAR(50) NOT NULL DEFAULT 'OTP' CHECK (approval_method IN ('OTP', 'SIGNATURE', 'VERBAL')),
    customer_name_snapshot VARCHAR(150),
    requested_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    approved_at TIMESTAMPTZ,
    rejected_at TIMESTAMPTZ,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_approvals_org_job ON job_customer_approvals(organization_id, job_id);
CREATE UNIQUE INDEX IF NOT EXISTS uq_job_approval_job ON job_customer_approvals(job_id);


CREATE TABLE IF NOT EXISTS job_execution_records (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    job_id UUID NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
    technician_id UUID REFERENCES technicians(id) ON DELETE SET NULL,
    diagnosis TEXT,
    work_performed TEXT,
    recommended_action TEXT,
    customer_notes TEXT,
    internal_notes TEXT,
    started_at TIMESTAMPTZ,
    completed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_job_execution_job UNIQUE (job_id)
);

CREATE INDEX IF NOT EXISTS idx_exec_org_job ON job_execution_records(organization_id, job_id);

CREATE TABLE IF NOT EXISTS asset_service_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    asset_id UUID NOT NULL REFERENCES assets(id) ON DELETE CASCADE,
    job_id UUID REFERENCES jobs(id) ON DELETE SET NULL,
    service_id UUID REFERENCES services(id) ON DELETE SET NULL,
    event_type VARCHAR(80) NOT NULL DEFAULT 'JOB_COMPLETED',
    summary TEXT NOT NULL,
    performed_by VARCHAR(150),
    occurred_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_asset_events_org_asset ON asset_service_events(organization_id, asset_id, occurred_at DESC);
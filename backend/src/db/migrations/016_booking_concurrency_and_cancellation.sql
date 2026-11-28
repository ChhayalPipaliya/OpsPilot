-- ==============================================================================
-- OpsPilot Migration 016: Booking Concurrency, Unique Job Invariant, Cancellation Audit & Idempotency
-- Phase 2G.4C: Database Safety, Cancellation Actor FKs and Concurrency Foundation
-- ==============================================================================

-- 1. Enforce at most one linked job per service request
CREATE UNIQUE INDEX IF NOT EXISTS uq_jobs_request_id_unique 
ON jobs (request_id) 
WHERE request_id IS NOT NULL;

-- 2. Idempotency columns and partial unique index on service_requests
ALTER TABLE service_requests 
ADD COLUMN IF NOT EXISTS idempotency_key VARCHAR(255),
ADD COLUMN IF NOT EXISTS request_hash VARCHAR(64);

CREATE UNIQUE INDEX IF NOT EXISTS uq_service_requests_idempotency 
ON service_requests (organization_id, idempotency_key) 
WHERE idempotency_key IS NOT NULL;

-- 3. Cancellation and decline audit fields on service_requests
-- Explicit FK columns represent staff users, customer entities, and portal accounts safely
ALTER TABLE service_requests 
ADD COLUMN IF NOT EXISTS cancellation_source VARCHAR(50),
ADD COLUMN IF NOT EXISTS cancellation_reason TEXT,
ADD COLUMN IF NOT EXISTS cancelled_at TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS previous_status VARCHAR(50),
ADD COLUMN IF NOT EXISTS cancelled_by UUID REFERENCES users(id) ON DELETE SET NULL,
ADD COLUMN IF NOT EXISTS cancelled_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
ADD COLUMN IF NOT EXISTS cancelled_by_customer_id UUID REFERENCES customers(id) ON DELETE SET NULL,
ADD COLUMN IF NOT EXISTS cancelled_by_portal_account_id UUID REFERENCES customer_portal_accounts(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_sr_cancellation_source 
ON service_requests (organization_id, cancellation_source) 
WHERE cancellation_source IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_sr_cancelled_by_cust 
ON service_requests (organization_id, cancelled_by_customer_id) 
WHERE cancelled_by_customer_id IS NOT NULL;

-- 4. Cancellation audit fields on jobs
-- Explicit FK columns represent staff users, customer entities, and portal accounts safely
ALTER TABLE jobs 
ADD COLUMN IF NOT EXISTS cancellation_source VARCHAR(50),
ADD COLUMN IF NOT EXISTS cancellation_reason TEXT,
ADD COLUMN IF NOT EXISTS cancelled_at TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS previous_status VARCHAR(50),
ADD COLUMN IF NOT EXISTS cancelled_by UUID REFERENCES users(id) ON DELETE SET NULL,
ADD COLUMN IF NOT EXISTS cancelled_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
ADD COLUMN IF NOT EXISTS cancelled_by_customer_id UUID REFERENCES customers(id) ON DELETE SET NULL,
ADD COLUMN IF NOT EXISTS cancelled_by_portal_account_id UUID REFERENCES customer_portal_accounts(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_jobs_cancellation_source 
ON jobs (organization_id, cancellation_source) 
WHERE cancellation_source IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_jobs_cancelled_by_cust 
ON jobs (organization_id, cancelled_by_customer_id) 
WHERE cancelled_by_customer_id IS NOT NULL;

-- 5. Cancellation cutoff configuration on organization_settings
-- Range: 0 to 168 hours (up to 7 days). Default: 2 hours.
ALTER TABLE organization_settings 
ADD COLUMN IF NOT EXISTS cancellation_cutoff_hours INTEGER NOT NULL DEFAULT 2 
CHECK (cancellation_cutoff_hours >= 0 AND cancellation_cutoff_hours <= 168);

-- 6. Atomic deduplication unique index on notification_deliveries
CREATE UNIQUE INDEX IF NOT EXISTS uq_notification_deliveries_idempotency 
ON notification_deliveries (organization_id, idempotency_key) 
WHERE idempotency_key IS NOT NULL;

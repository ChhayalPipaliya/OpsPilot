CREATE TABLE IF NOT EXISTS job_ratings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    job_id UUID NOT NULL UNIQUE REFERENCES jobs(id) ON DELETE CASCADE,
    customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
    technician_id UUID REFERENCES technicians(id) ON DELETE SET NULL,
    rating SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
    review_text TEXT,
    tags TEXT[] NOT NULL DEFAULT '{}'::TEXT[],
    owner_reply TEXT,
    owner_reply_at TIMESTAMPTZ,
    is_published BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_job_ratings_org ON job_ratings (organization_id);
CREATE INDEX IF NOT EXISTS idx_job_ratings_technician ON job_ratings (technician_id) WHERE technician_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_job_ratings_rating ON job_ratings (rating);
CREATE INDEX IF NOT EXISTS idx_job_ratings_published ON job_ratings (organization_id, is_published, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_job_ratings_customer ON job_ratings (customer_id);

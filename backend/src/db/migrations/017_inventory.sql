CREATE TABLE IF NOT EXISTS parts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    part_code VARCHAR(100) NOT NULL,
    name VARCHAR(200) NOT NULL,
    category VARCHAR(100),
    description TEXT,
    purchase_price NUMERIC(12, 2) DEFAULT 0.00,
    selling_price NUMERIC(12, 2) DEFAULT 0.00,
    unit VARCHAR(20) DEFAULT 'PCS',
    current_stock NUMERIC(10, 2) DEFAULT 0.00 CHECK (current_stock >= 0),
    low_stock_threshold NUMERIC(10, 2) DEFAULT 5.00,
    low_stock_alerted BOOLEAN DEFAULT false,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    CONSTRAINT uq_parts_org_part_code UNIQUE (organization_id, part_code)
);

CREATE INDEX IF NOT EXISTS idx_parts_org ON parts (organization_id);
CREATE INDEX IF NOT EXISTS idx_parts_org_category ON parts (organization_id, category);
CREATE INDEX IF NOT EXISTS idx_parts_org_active ON parts (organization_id, is_active);
CREATE INDEX IF NOT EXISTS idx_parts_low_stock ON parts (organization_id, current_stock, low_stock_threshold) WHERE is_active = true;

CREATE TABLE IF NOT EXISTS stock_movements (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    part_id UUID NOT NULL REFERENCES parts(id) ON DELETE CASCADE,
    movement_type VARCHAR(20) NOT NULL CHECK (movement_type IN ('IN', 'OUT', 'ADJUST')),
    quantity NUMERIC(10, 2) NOT NULL CHECK (quantity > 0),
    reference_type VARCHAR(30) NOT NULL CHECK (reference_type IN ('JOB', 'RESTOCK', 'ADJUST')),
    reference_id UUID,
    job_id UUID REFERENCES jobs(id) ON DELETE SET NULL,
    notes TEXT,
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_stock_movements_org_part_created ON stock_movements (organization_id, part_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_stock_movements_job ON stock_movements (organization_id, job_id) WHERE job_id IS NOT NULL;

ALTER TABLE job_parts_used 
ADD COLUMN IF NOT EXISTS part_id UUID REFERENCES parts(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_job_parts_used_part_id ON job_parts_used (part_id) WHERE part_id IS NOT NULL;

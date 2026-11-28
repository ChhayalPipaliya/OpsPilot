ALTER TABLE organizations ADD COLUMN IF NOT EXISTS base_address TEXT;
ALTER TABLE organizations ADD COLUMN IF NOT EXISTS base_latitude NUMERIC(10, 7) CHECK (base_latitude IS NULL OR (base_latitude >= -90 AND base_latitude <= 90));
ALTER TABLE organizations ADD COLUMN IF NOT EXISTS base_longitude NUMERIC(10, 7) CHECK (base_longitude IS NULL OR (base_longitude >= -180 AND base_longitude <= 180));
ALTER TABLE organizations ADD COLUMN IF NOT EXISTS service_radius_km NUMERIC(6, 2) DEFAULT 25;
ALTER TABLE organizations ADD COLUMN IF NOT EXISTS distance_method VARCHAR(20) DEFAULT 'STRAIGHT_LINE' CHECK (distance_method IN ('STRAIGHT_LINE', 'ROAD'));
ALTER TABLE organizations ADD COLUMN IF NOT EXISTS allow_approval_zone BOOLEAN DEFAULT true;

ALTER TABLE service_requests ADD COLUMN IF NOT EXISTS service_latitude NUMERIC(10, 7) CHECK (service_latitude IS NULL OR (service_latitude >= -90 AND service_latitude <= 90));
ALTER TABLE service_requests ADD COLUMN IF NOT EXISTS service_longitude NUMERIC(10, 7) CHECK (service_longitude IS NULL OR (service_longitude >= -180 AND service_longitude <= 180));
ALTER TABLE service_requests ADD COLUMN IF NOT EXISTS out_of_area BOOLEAN DEFAULT false;
ALTER TABLE service_requests ADD COLUMN IF NOT EXISTS distance_km NUMERIC(6, 2);
ALTER TABLE service_requests ADD COLUMN IF NOT EXISTS distance_method VARCHAR(30);

DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'service_requests_status_check'
    ) THEN
        ALTER TABLE service_requests DROP CONSTRAINT service_requests_status_check;
    END IF;
    ALTER TABLE service_requests ADD CONSTRAINT service_requests_status_check 
        CHECK (status IN ('NEW', 'PENDING', 'CONTACTED', 'QUOTATION_REQUIRED', 'APPROVED', 'SCHEDULED', 'CONVERTED', 'CANCELLED', 'CLOSED', 'DECLINED'));
END $$;

CREATE INDEX IF NOT EXISTS idx_organizations_base_coords ON organizations(base_latitude, base_longitude) WHERE base_latitude IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_service_requests_out_of_area ON service_requests(organization_id, out_of_area) WHERE out_of_area = true;

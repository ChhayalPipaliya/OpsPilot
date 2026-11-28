ALTER TABLE jobs ADD COLUMN IF NOT EXISTS service_latitude NUMERIC(10, 7) CHECK (service_latitude IS NULL OR (service_latitude >= -90 AND service_latitude <= 90));
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS service_longitude NUMERIC(10, 7) CHECK (service_longitude IS NULL OR (service_longitude >= -180 AND service_longitude <= 180));

CREATE INDEX IF NOT EXISTS idx_jobs_service_coords ON jobs(service_latitude, service_longitude) WHERE service_latitude IS NOT NULL;

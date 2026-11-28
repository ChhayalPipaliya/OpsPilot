DO $$
BEGIN
    CREATE INDEX IF NOT EXISTS idx_service_requests_global_cust_created 
    ON service_requests(global_customer_id, created_at DESC) 
    WHERE global_customer_id IS NOT NULL;

    UPDATE organization_marketplace_profiles omp 
    SET service_radius_km = o.service_radius_km 
    FROM organizations o 
    WHERE omp.organization_id = o.id AND o.service_radius_km IS NOT NULL;
END $$;

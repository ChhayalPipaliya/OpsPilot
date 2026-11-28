const { query, getClient } = require('../config/db');
const { ValidationError, NotFoundError, ConflictError } = require('../utils/errors');
const serviceCoverageService = require('./serviceCoverageService');
const serviceRequestService = require('./serviceRequestService');
const customerPortalService = require('./customerPortalService');
const logger = require('../utils/logger');

class MarketplaceBookingService {
    async checkProviderArea({ slug, latitude, longitude }) {
        if (!slug || typeof slug !== 'string' || !slug.trim()) {
            throw new ValidationError('Provider slug is required.');
        }

        const latNum = parseFloat(latitude);
        const lngNum = parseFloat(longitude);
        if (latitude === undefined || latitude === null || longitude === undefined || longitude === null || isNaN(latNum) || isNaN(lngNum)) {
            throw new ValidationError('Valid latitude and longitude are required.');
        }

        const normalizedSlug = slug.trim().toLowerCase();
        const { rows } = await query(
            `SELECT omp.organization_id, o.status as org_status, omp.approval_status, omp.is_enabled
            FROM organization_marketplace_profiles omp
            JOIN organizations o ON o.id = omp.organization_id
            WHERE LOWER(omp.public_slug) = $1
            LIMIT 1`,
            [normalizedSlug]
        );

        if (rows.length === 0 || !rows[0].is_enabled || rows[0].approval_status !== 'APPROVED' || rows[0].org_status !== 'ACTIVE') {
            throw new NotFoundError('Provider not found or not active on marketplace.');
        }

        const coverage = await serviceCoverageService.checkAreaPublic({
            organizationId: rows[0].organization_id,
            latitude: latNum,
            longitude: lngNum,
        });

        return coverage;
    }

    async createBooking({
        globalCustomerId,
        idempotencyKey,
        providerSlug,
        serviceId,
        address,
        latitude,
        longitude,
        preferredDate,
        preferredTimeStart = null,
        preferredTimeEnd = null,
        description = null,
        contactPhone = null,
        customerNotes = null,
        priority = 'MEDIUM',
    }) {
        if (!globalCustomerId) {
            throw new ValidationError('Global customer ID is required.');
        }

        if (!idempotencyKey || typeof idempotencyKey !== 'string' || !idempotencyKey.trim()) {
            throw new ValidationError('Idempotency-Key header is required for marketplace bookings.');
        }

        if (!providerSlug || typeof providerSlug !== 'string' || !providerSlug.trim()) {
            throw new ValidationError('Provider slug is required.');
        }

        if (!serviceId) {
            throw new ValidationError('Service ID is required.');
        }

        if (!address || typeof address !== 'string' || !address.trim()) {
            throw new ValidationError('Service address is required.');
        }

        const latNum = parseFloat(latitude);
        const lngNum = parseFloat(longitude);
        if (latitude === undefined || latitude === null || longitude === undefined || longitude === null || isNaN(latNum) || isNaN(lngNum)) {
            throw new ValidationError('Valid latitude and longitude are required for marketplace bookings.');
        }

        if (!preferredDate) {
            throw new ValidationError('Preferred date is required.');
        }

        const normalizedSlug = providerSlug.trim().toLowerCase();
        const orgRes = await query(
            `SELECT o.id, o.name, o.business_type_id, o.status, omp.approval_status, omp.is_enabled
            FROM organizations o
            JOIN organization_marketplace_profiles omp ON omp.organization_id = o.id
            WHERE LOWER(omp.public_slug) = $1
            LIMIT 1`,
            [normalizedSlug]
        );

        if (orgRes.rows.length === 0 || !orgRes.rows[0].is_enabled || orgRes.rows[0].approval_status !== 'APPROVED' || orgRes.rows[0].status !== 'ACTIVE') {
            throw new NotFoundError('Provider not found or not active on marketplace.');
        }

        const providerOrg = orgRes.rows[0];
        const srvRes = await query(
            `SELECT s.id, s.name, s.estimated_duration_minutes, s.base_price
            FROM services s
            WHERE s.id = $1 AND s.business_type_id = $2 AND s.is_active = TRUE
            LIMIT 1`,
            [serviceId, providerOrg.business_type_id]
        );

        if (srvRes.rows.length === 0) {
            throw new ValidationError('Selected service is invalid or not offered by this provider.');
        }

        const selectedService = srvRes.rows[0];
        await serviceCoverageService.enforceBookingCoverage({
            organizationId: providerOrg.id,
            latitude: latNum,
            longitude: lngNum,
            isMarketplace: true,
        });

        let localCustomerId = null;
        let effectiveGlobalCustomerId = null;
        let gc = null;

        const gcRes = await query(
            `SELECT id, full_name, email, phone, status
            FROM global_customers
            WHERE id = $1
            LIMIT 1`,
            [globalCustomerId]
        );

        if (gcRes.rows.length > 0 && gcRes.rows[0].status === 'ACTIVE') {
            gc = gcRes.rows[0];
            effectiveGlobalCustomerId = gc.id;
            const memberRes = await query(
                `SELECT customer_id FROM global_customer_memberships
                WHERE global_customer_id = $1 AND organization_id = $2
                LIMIT 1`,
                [globalCustomerId, providerOrg.id]
            );

            if (memberRes.rows.length > 0) {
                localCustomerId = memberRes.rows[0].customer_id;
            } else {
                const client = await getClient();
                try {
                    await client.query('BEGIN');
                    const fullName = (gc.full_name && gc.full_name.trim()) || 'Marketplace Customer';
                    const effectivePhone = contactPhone || gc.phone || '+91 99999 99999';

                    const newCustRes = await client.query(
                        `INSERT INTO customers (
                            organization_id, name, email, phone, customer_type, address_line1, notes
                        ) VALUES (
                            $1, $2, $3, $4, 'residential', $5, 'Created via Marketplace Direct Booking'
                        ) RETURNING id`,
                        [providerOrg.id, fullName, gc.email, effectivePhone, address.trim()]
                    );
                    localCustomerId = newCustRes.rows[0].id;

                    await client.query(
                        `INSERT INTO global_customer_memberships (
                            global_customer_id, organization_id, customer_id, created_at, updated_at
                        ) VALUES ($1, $2, $3, NOW(), NOW())
                        ON CONFLICT (global_customer_id, organization_id) DO NOTHING`,
                        [globalCustomerId, providerOrg.id, localCustomerId]
                    );

                    await client.query('COMMIT');
                } catch (err) {
                    await client.query('ROLLBACK');
                    throw err;
                } finally {
                    client.release();
                }
            }
        } else {
            const custRes = await query(
                `SELECT c.id, c.name as full_name, c.email, c.phone, c.organization_id
                FROM customers c
                WHERE c.id = $1 LIMIT 1`,
                [globalCustomerId]
            );
            if (custRes.rows.length > 0) {
                gc = custRes.rows[0];
                localCustomerId = custRes.rows[0].id;
                effectiveGlobalCustomerId = null;
            } else {
                throw new NotFoundError('Customer account not found or inactive.');
            }
        }

        const booking = await serviceRequestService.createRequest({
            organizationId: providerOrg.id,
            userId: null,
            data: {
                customerId: localCustomerId,
                globalCustomerId: effectiveGlobalCustomerId,
                serviceId,
                title: `${selectedService.name} - Marketplace Booking`,
                description: description || customerNotes || `Marketplace booking for ${selectedService.name}`,
                source: 'MARKETPLACE',
                isMarketplace: true,
                priority,
                preferredDate,
                preferredTimeStart,
                preferredTimeEnd,
                latitude: latNum,
                longitude: lngNum,
                idempotencyKey: idempotencyKey.trim(),
                customFieldsData: {
                    serviceAddress: address.trim(),
                    contactPhone: contactPhone || gc.phone || '',
                    customerNotes: customerNotes || description || '',
                    latitude: latNum,
                    longitude: lngNum,
                },
            },
        });

        return {
            booking,
            provider: {
                name: providerOrg.name,
                slug: providerSlug.trim().toLowerCase(),
            },
            service: {
                name: selectedService.name,
                price: selectedService.base_price,
            },
        };
    }

    async listBookings({ globalCustomerId, page = 1, limit = 20 }) {
        if (!globalCustomerId) {
            throw new ValidationError('Global customer ID is required.');
        }

        const pageNum = Math.max(1, parseInt(page, 10) || 1);
        const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
        const offset = (pageNum - 1) * limitNum;

        const countRes = await query(
            `SELECT COUNT(*)::int as total
            FROM service_requests
            WHERE (global_customer_id = $1 OR customer_id = $1)`,
            [globalCustomerId]
        );
        const total = countRes.rows[0] ? countRes.rows[0].total : 0;
        const totalPages = Math.ceil(total / limitNum);

        const { rows } = await query(
            `SELECT 
                sr.id,
                sr.request_number,
                sr.organization_id,
                sr.customer_id,
                sr.global_customer_id,
                sr.service_id,
                sr.priority,
                sr.source,
                sr.title,
                sr.description,
                sr.status,
                sr.preferred_date,
                sr.preferred_time_start,
                sr.preferred_time_end,
                sr.service_latitude,
                sr.service_longitude,
                sr.distance_km,
                sr.out_of_area,
                sr.custom_fields_data,
                sr.created_at,
                sr.updated_at,
                o.name as provider_name,
                omp.public_slug as provider_slug,
                s.name as service_name,
                s.base_price as service_price,
                j.id as job_id,
                j.status as job_status,
                j.scheduled_at as job_scheduled_at
            FROM service_requests sr
            JOIN organizations o ON o.id = sr.organization_id
            LEFT JOIN organization_marketplace_profiles omp ON omp.organization_id = o.id
            LEFT JOIN services s ON s.id = sr.service_id
            LEFT JOIN jobs j ON j.request_id = sr.id
            WHERE (sr.global_customer_id = $1 OR sr.customer_id = $1)
            ORDER BY sr.created_at DESC
            LIMIT $2 OFFSET $3`,
            [globalCustomerId, limitNum, offset]
        );

        return {
            items: rows,
            pagination: {
                page: pageNum,
                limit: limitNum,
                total,
                totalPages,
            },
        };
    }

    async getBookingById({ globalCustomerId, bookingId }) {
        if (!globalCustomerId || !bookingId) {
            throw new ValidationError('Customer ID and booking ID are required.');
        }

        const { rows } = await query(
            `SELECT 
                sr.id,
                sr.request_number,
                sr.organization_id,
                sr.customer_id,
                sr.global_customer_id,
                sr.service_id,
                sr.priority,
                sr.source,
                sr.title,
                sr.description,
                sr.status,
                sr.preferred_date,
                sr.preferred_time_start,
                sr.preferred_time_end,
                sr.service_latitude,
                sr.service_longitude,
                sr.distance_km,
                sr.out_of_area,
                sr.custom_fields_data,
                sr.created_at,
                sr.updated_at,
                o.name as provider_name,
                omp.public_slug as provider_slug,
                s.name as service_name,
                s.base_price as service_price,
                j.id as job_id,
                j.status as job_status,
                j.scheduled_at as job_scheduled_at
            FROM service_requests sr
            JOIN organizations o ON o.id = sr.organization_id
            LEFT JOIN organization_marketplace_profiles omp ON omp.organization_id = o.id
            LEFT JOIN services s ON s.id = sr.service_id
            LEFT JOIN jobs j ON j.request_id = sr.id
            WHERE sr.id = $1 AND (sr.global_customer_id = $2 OR sr.customer_id = $2)
            LIMIT 1`,
            [bookingId, globalCustomerId]
        );

        if (rows.length === 0) {
            throw new NotFoundError('Booking not found.');
        }

        return rows[0];
    }

    async cancelBooking({ globalCustomerId, bookingId, reason }) {
        if (!globalCustomerId || !bookingId) {
            throw new ValidationError('Customer ID and booking ID are required.');
        }

        const { rows } = await query(
            `SELECT sr.id, sr.organization_id, sr.customer_id, sr.status
            FROM service_requests sr
            WHERE sr.id = $1 AND (sr.global_customer_id = $2 OR sr.customer_id = $2)
            LIMIT 1`,
            [bookingId, globalCustomerId]
        );

        if (rows.length === 0) {
            throw new NotFoundError('Booking not found.');
        }

        const sr = rows[0];
        if (sr.status === 'CANCELLED') {
            throw new ValidationError('This booking has already been cancelled.');
        }

        const result = await customerPortalService.cancelCustomerBooking({
            organizationId: sr.organization_id,
            customerId: sr.customer_id,
            requestId: sr.id,
            reason: reason || 'Cancelled by customer via marketplace',
        });

        return result;
    }
}

module.exports = new MarketplaceBookingService();
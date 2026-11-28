const { query } = require('../config/db');
const { ValidationError, NotFoundError, ConflictError } = require('../utils/errors');
const logger = require('../utils/logger');

const SORT_MAP = {
    name: 'o.name',
    city: 'omp.service_city',
    createdAt: 'omp.created_at',
};

class MarketplaceService {
    async listProviders({
        page = 1,
        limit = 10,
        category = null,
        city = null,
        search = null,
        sortBy = 'name',
        sortOrder = 'ASC',
    } = {}) {
        const pageNum = Math.max(1, parseInt(page, 10) || 1);
        const limitNum = Math.min(50, Math.max(1, parseInt(limit, 10) || 10));
        const offset = (pageNum - 1) * limitNum;

        const sortCol = SORT_MAP[sortBy] || 'o.name';
        const sortDir = (sortOrder && String(sortOrder).toUpperCase() === 'DESC') ? 'DESC' : 'ASC';
        const conditions = [
            'omp.is_enabled = true',
            "omp.approval_status = 'APPROVED'",
            "o.status = 'ACTIVE'",
            'o.suspended_at IS NULL',
        ];
        const params = [];

        if (category && typeof category === 'string' && category.trim()) {
            params.push(category.trim().toLowerCase());
            conditions.push(`(LOWER(bt.key) = $${params.length} OR LOWER(bt.name) = $${params.length})`);
        }

        if (city && typeof city === 'string' && city.trim()) {
            params.push(city.trim().toLowerCase());
            conditions.push(`LOWER(omp.service_city) = $${params.length}`);
        }

        if (search && typeof search === 'string' && search.trim()) {
            params.push(`%${search.trim()}%`);
            const pIdx = params.length;
            conditions.push(`(o.name ILIKE $${pIdx} OR omp.tagline ILIKE $${pIdx} OR omp.description ILIKE $${pIdx})`);
        }

        const whereSql = conditions.join(' AND ');
        const countQuery = `
            SELECT COUNT(*) as total
            FROM organization_marketplace_profiles omp
            JOIN organizations o ON omp.organization_id = o.id
            JOIN business_types bt ON o.business_type_id = bt.id
            WHERE ${whereSql}
        `;
        const countRes = await query(countQuery, params);
        const total = parseInt(countRes.rows[0].total, 10) || 0;
        const totalPages = Math.ceil(total / limitNum) || 1;

        params.push(limitNum);
        const limitIdx = params.length;
        params.push(offset);
        const offsetIdx = params.length;

        const dataQuery = `
            SELECT 
                omp.public_slug,
                omp.tagline,
                omp.description,
                omp.service_city,
                omp.service_state,
                omp.service_postal_code,
                omp.service_radius_km,
                omp.created_at,
                o.id as organization_id,
                o.name as business_name,
                bt.key as category_key,
                bt.name as category_name,
                COALESCE(ROUND(AVG(jr.rating)::numeric, 1), 0.0) as average_rating,
                COUNT(jr.id)::int as total_reviews
            FROM organization_marketplace_profiles omp
            JOIN organizations o ON omp.organization_id = o.id
            JOIN business_types bt ON o.business_type_id = bt.id
            LEFT JOIN job_ratings jr ON jr.organization_id = o.id AND jr.is_published = true
            WHERE ${whereSql}
            GROUP BY omp.public_slug, omp.tagline, omp.description, omp.service_city, omp.service_state, omp.service_postal_code, omp.service_radius_km, omp.created_at, o.id, o.name, bt.key, bt.name
            ORDER BY ${sortCol} ${sortDir}
            LIMIT $${limitIdx} OFFSET $${offsetIdx}
        `;

        const { rows } = await query(dataQuery, params);
        const items = rows.map((r) => ({
            publicSlug: r.public_slug,
            businessName: r.business_name,
            category: {
                key: r.category_key,
                name: r.category_name,
            },
            tagline: r.tagline,
            description: r.description,
            serviceArea: {
                city: r.service_city,
                state: r.service_state,
                postalCode: r.service_postal_code,
                radiusKm: r.service_radius_km ? parseFloat(r.service_radius_km) : 25,
            },
            averageRating: parseFloat(r.average_rating || 0),
            avgRating: parseFloat(r.average_rating || 0),
            totalReviews: parseInt(r.total_reviews || 0, 10),
            ratingCount: parseInt(r.total_reviews || 0, 10),
            createdAt: r.created_at,
        }));

        return {
            items,
            pagination: {
                page: pageNum,
                limit: limitNum,
                total,
                totalPages,
            },
        };
    }

    async getProviderBySlug(slug) {
        if (!slug || typeof slug !== 'string' || !slug.trim()) {
            throw new NotFoundError('Provider not found.');
        }

        const normalizedSlug = slug.trim().toLowerCase();
        const providerQuery = `
            SELECT 
                omp.id as profile_id,
                omp.organization_id,
                omp.public_slug,
                omp.tagline,
                omp.description,
                omp.service_city,
                omp.service_state,
                omp.service_postal_code,
                omp.service_radius_km,
                omp.created_at,
                o.name as business_name,
                bt.key as category_key,
                bt.name as category_name
            FROM organization_marketplace_profiles omp
            JOIN organizations o ON omp.organization_id = o.id
            JOIN business_types bt ON o.business_type_id = bt.id
            WHERE LOWER(omp.public_slug) = $1
              AND omp.is_enabled = true
              AND omp.approval_status = 'APPROVED'
              AND o.status = 'ACTIVE'
              AND o.suspended_at IS NULL
            LIMIT 1
        `;

        const { rows } = await query(providerQuery, [normalizedSlug]);
        if (rows.length === 0) {
            throw new NotFoundError('Provider not found.');
        }

        const provider = rows[0];
        const [servicesRes, ratingsRes] = await Promise.all([
            query(
                `SELECT 
                    s.id,
                    s.key,
                    COALESCE(os.custom_name, s.name) as name,
                    s.description,
                    s.estimated_duration_minutes,
                    COALESCE(os.custom_price, s.base_price) as price
                FROM organization_services os
                JOIN services s ON os.service_id = s.id
                WHERE os.organization_id = $1
                  AND os.is_enabled = true
                  AND s.is_active = true
                ORDER BY s.sort_order ASC, s.name ASC`,
                [provider.organization_id]
            ),
            query(
                `SELECT 
                    COALESCE(ROUND(AVG(rating)::numeric, 1), 0.0) as average_rating,
                    COUNT(*)::int as total_reviews
                FROM job_ratings
                WHERE organization_id = $1 AND is_published = true`,
                [provider.organization_id]
            ),
        ]);

        const avgRating = parseFloat(ratingsRes.rows[0]?.average_rating || 0);
        const totalReviews = parseInt(ratingsRes.rows[0]?.total_reviews || 0, 10);

        return {
            organizationId: provider.organization_id,
            publicSlug: provider.public_slug,
            businessName: provider.business_name,
            category: {
                key: provider.category_key,
                name: provider.category_name,
            },
            tagline: provider.tagline,
            description: provider.description,
            serviceArea: {
                city: provider.service_city,
                state: provider.service_state,
                postalCode: provider.service_postal_code,
                radiusKm: provider.service_radius_km ? parseFloat(provider.service_radius_km) : 25,
            },
            averageRating: avgRating,
            avgRating: avgRating,
            totalReviews: totalReviews,
            ratingCount: totalReviews,
            services: servicesRes.rows.map((s) => ({
                id: s.id,
                key: s.key,
                name: s.name,
                description: s.description,
                estimatedDurationMinutes: s.estimated_duration_minutes,
                price: parseFloat(s.price),
            })),
            createdAt: provider.created_at,
        };
    }

    async listCategories() {
        const { rows } = await query(
            `SELECT key, name, description
            FROM business_types
            WHERE is_active = true
            ORDER BY name ASC`
        );
        return rows;
    }

    async getOrganizationProfile(organizationId) {
        if (!organizationId) {
            throw new ValidationError('Organization ID is required.');
        }

        const profileQuery = `
            SELECT 
                omp.id,
                omp.organization_id,
                omp.public_slug,
                omp.tagline,
                omp.description,
                omp.service_city,
                omp.service_state,
                omp.service_postal_code,
                omp.service_radius_km,
                omp.is_enabled,
                omp.approval_status,
                omp.approved_at,
                omp.created_at,
                omp.updated_at,
                o.name as business_name,
                bt.key as category_key,
                bt.name as category_name
            FROM organization_marketplace_profiles omp
            JOIN organizations o ON omp.organization_id = o.id
            JOIN business_types bt ON o.business_type_id = bt.id
            WHERE omp.organization_id = $1
            LIMIT 1
        `;

        const { rows } = await query(profileQuery, [organizationId]);
        if (rows.length === 0) {
            const orgRes = await query(
                `SELECT o.id, o.name, o.slug, bt.key as category_key, bt.name as category_name
                FROM organizations o
                JOIN business_types bt ON o.business_type_id = bt.id
                WHERE o.id = $1 LIMIT 1`,
                [organizationId]
            );

            if (orgRes.rows.length === 0) {
                throw new NotFoundError('Organization not found.');
            }

            const org = orgRes.rows[0];
            return {
                isConfigured: false,
                organizationId: org.id,
                businessName: org.name,
                category: { key: org.category_key, name: org.category_name },
                publicSlug: org.slug,
                tagline: null,
                description: null,
                serviceCity: null,
                serviceState: null,
                servicePostalCode: null,
                serviceRadiusKm: 25,
                isEnabled: false,
                approvalStatus: 'PENDING',
                approvedAt: null,
                createdAt: null,
                updatedAt: null,
            };
        }

        const r = rows[0];
        return {
            isConfigured: true,
            id: r.id,
            organizationId: r.organization_id,
            businessName: r.business_name,
            category: { key: r.category_key, name: r.category_name },
            publicSlug: r.public_slug,
            tagline: r.tagline,
            description: r.description,
            serviceCity: r.service_city,
            serviceState: r.service_state,
            servicePostalCode: r.service_postal_code,
            serviceRadiusKm: r.service_radius_km ? parseFloat(r.service_radius_km) : 25,
            isEnabled: !!r.is_enabled,
            approvalStatus: r.approval_status,
            approvedAt: r.approved_at,
            createdAt: r.created_at,
            updatedAt: r.updated_at,
        };
    }

    async saveOrganizationProfile({ organizationId, userId, data }) {
        if (!organizationId) {
            throw new ValidationError('Organization ID is required.');
        }

        const { publicSlug, tagline = null, description = null, serviceCity = null, serviceState = null, servicePostalCode = null, serviceRadiusKm = 25, isEnabled = false } = data;
        if (!publicSlug || typeof publicSlug !== 'string' || !publicSlug.trim()) {
            throw new ValidationError('Public slug is required.');
        }

        const normalizedSlug = publicSlug.trim().toLowerCase();
        const slugCheck = await query(
            `SELECT id FROM organization_marketplace_profiles
            WHERE LOWER(public_slug) = $1 AND organization_id != $2
            LIMIT 1`,
            [normalizedSlug, organizationId]
        );

        if (slugCheck.rows.length > 0) {
            throw new ConflictError('Public slug is already in use by another organization.');
        }

        const existingRes = await query(
            `SELECT public_slug, tagline, description, service_city, service_state, service_postal_code, service_radius_km, is_enabled, approval_status, approved_at, approved_by
            FROM organization_marketplace_profiles
            WHERE organization_id = $1 LIMIT 1`,
            [organizationId]
        );

        const normStr = (val) => (val && typeof val === 'string' && val.trim().length > 0 ? val.trim() : null);
        const normRadius = (val) => (val !== null && val !== undefined && !isNaN(parseFloat(val)) ? parseFloat(parseFloat(val).toFixed(2)) : 25.0);

        const newSlug = normalizedSlug;
        const newTagline = normStr(tagline);
        const newDescription = normStr(description);
        const newCity = normStr(serviceCity);
        const newState = normStr(serviceState);
        const newPostalCode = normStr(servicePostalCode);
        const newRadius = normRadius(serviceRadiusKm);

        let approvalStatus = 'PENDING';
        let approvedAt = null;
        let approvedBy = null;

        if (existingRes.rows.length > 0) {
            const current = existingRes.rows[0];
            if (current.approval_status === 'APPROVED') {
                const slugChanged = current.public_slug.toLowerCase() !== newSlug.toLowerCase();
                const taglineChanged = normStr(current.tagline) !== newTagline;
                const descChanged = normStr(current.description) !== newDescription;
                const cityChanged = normStr(current.service_city) !== newCity;
                const stateChanged = normStr(current.service_state) !== newState;
                const postalChanged = normStr(current.service_postal_code) !== newPostalCode;
                const radiusChanged = normRadius(current.service_radius_km) !== newRadius;

                const hasPublicContentChanged = slugChanged || taglineChanged || descChanged || cityChanged || stateChanged || postalChanged || radiusChanged;

                if (hasPublicContentChanged) {
                    approvalStatus = 'PENDING';
                    approvedAt = null;
                    approvedBy = null;
                    logger.info(`Organization ${organizationId} modified public marketplace content. Resetting approval_status to PENDING.`);
                } else {
                    approvalStatus = 'APPROVED';
                    approvedAt = current.approved_at;
                    approvedBy = current.approved_by;
                }
            } else {
                approvalStatus = 'PENDING';
                approvedAt = null;
                approvedBy = null;
            }
        }

        const upsertQuery = `
            INSERT INTO organization_marketplace_profiles (
                organization_id, public_slug, tagline, description,
                service_city, service_state, service_postal_code, service_radius_km,
                is_enabled, approval_status, approved_at, approved_by, created_at, updated_at
            ) VALUES (
                $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, NOW(), NOW()
            )
            ON CONFLICT (organization_id) DO UPDATE SET
                public_slug = EXCLUDED.public_slug,
                tagline = EXCLUDED.tagline,
                description = EXCLUDED.description,
                service_city = EXCLUDED.service_city,
                service_state = EXCLUDED.service_state,
                service_postal_code = EXCLUDED.service_postal_code,
                service_radius_km = EXCLUDED.service_radius_km,
                is_enabled = EXCLUDED.is_enabled,
                approval_status = EXCLUDED.approval_status,
                approved_at = EXCLUDED.approved_at,
                approved_by = EXCLUDED.approved_by,
                updated_at = NOW()
            RETURNING *
        `;

        const { rows } = await query(upsertQuery, [
            organizationId,
            newSlug,
            newTagline,
            newDescription,
            newCity,
            newState,
            newPostalCode,
            newRadius,
            Boolean(isEnabled),
            approvalStatus,
            approvedAt,
            approvedBy,
        ]);

        if (newRadius) {
            await query(
                `UPDATE organizations SET service_radius_km = $1 WHERE id = $2`,
                [newRadius, organizationId]
            );
        }

        return this.getOrganizationProfile(organizationId);
    }

    async listProfilesForAdmin({ page = 1, limit = 20, approvalStatus = null, search = null } = {}) {
        const pageNum = Math.max(1, parseInt(page, 10) || 1);
        const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
        const offset = (pageNum - 1) * limitNum;

        const conditions = [];
        const params = [];

        if (approvalStatus && ['PENDING', 'APPROVED', 'REJECTED'].includes(approvalStatus.toUpperCase())) {
            params.push(approvalStatus.toUpperCase());
            conditions.push(`omp.approval_status = $${params.length}`);
        }

        if (search && typeof search === 'string' && search.trim()) {
            params.push(`%${search.trim()}%`);
            const pIdx = params.length;
            conditions.push(`(o.name ILIKE $${pIdx} OR omp.public_slug ILIKE $${pIdx} OR omp.service_city ILIKE $${pIdx})`);
        }

        const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
        const countQuery = `
            SELECT COUNT(*) as total
            FROM organization_marketplace_profiles omp
            JOIN organizations o ON omp.organization_id = o.id
            ${whereSql}
        `;
        const countRes = await query(countQuery, params);
        const total = parseInt(countRes.rows[0].total, 10) || 0;

        params.push(limitNum);
        const limitIdx = params.length;
        params.push(offset);
        const offsetIdx = params.length;

        const dataQuery = `
            SELECT 
                omp.id,
                omp.organization_id,
                omp.public_slug,
                omp.tagline,
                omp.description,
                omp.service_city,
                omp.service_state,
                omp.service_postal_code,
                omp.service_radius_km,
                omp.is_enabled,
                omp.approval_status,
                omp.approved_at,
                omp.created_at,
                omp.updated_at,
                o.name as organization_name,
                o.status as organization_status,
                bt.key as category_key,
                bt.name as category_name
            FROM organization_marketplace_profiles omp
            JOIN organizations o ON omp.organization_id = o.id
            JOIN business_types bt ON o.business_type_id = bt.id
            ${whereSql}
            ORDER BY omp.created_at DESC
            LIMIT $${limitIdx} OFFSET $${offsetIdx}
        `;

        const { rows } = await query(dataQuery, params);
        return {
            items: rows,
            pagination: {
                page: pageNum,
                limit: limitNum,
                total,
                totalPages: Math.ceil(total / limitNum) || 1,
            },
        };
    }

    async setProfileApproval({ profileId, approvalStatus, adminUserId }) {
        if (!profileId) {
            throw new ValidationError('Profile ID is required.');
        }

        const statusUpper = String(approvalStatus).toUpperCase();
        if (!['APPROVED', 'REJECTED', 'PENDING'].includes(statusUpper)) {
            throw new ValidationError('Invalid approvalStatus. Must be APPROVED, REJECTED, or PENDING.');
        }

        const isApproved = statusUpper === 'APPROVED';
        const updateQuery = `
            UPDATE organization_marketplace_profiles
            SET approval_status = $1,
                approved_at = ${isApproved ? 'NOW()' : 'NULL'},
                approved_by = ${isApproved ? '$2' : 'NULL'},
                updated_at = NOW()
            WHERE id = $3
            RETURNING *
        `;

        const { rows } = await query(updateQuery, [statusUpper, isApproved ? adminUserId : null, profileId]);
        if (rows.length === 0) {
            throw new NotFoundError('Marketplace profile not found.');
        }

        return rows[0];
    }
}

module.exports = new MarketplaceService();
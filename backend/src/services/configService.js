const { query } = require('../config/db');
const { getRedisClient, isRedisAvailable } = require('../config/redis');
const env = require('../config/env');

const { NotFoundError } = require('../utils/errors');

class ConfigService {
    getConfigCacheKey(organizationId) {
        return `opspilot:org-config:${organizationId}`;
    }

    async invalidateOrgConfigCache(organizationId) {
        try {
            if (isRedisAvailable()) {
                const redis = getRedisClient();
                await redis.del(this.getConfigCacheKey(organizationId));
            }
        } catch (err) { }
    }

    async getOrganizationBusinessConfig(organizationId) {
        const cacheKey = this.getConfigCacheKey(organizationId);

        try {
            if (isRedisAvailable()) {
                const redis = getRedisClient();
                const cached = await redis.get(cacheKey);
                if (cached) {
                    return JSON.parse(cached);
                }
            }
        } catch (err) { }

        const { rows: orgRows } = await query(
            `SELECT 
                o.id, o.name, o.slug, o.status, o.onboarding_completed, o.onboarding_step,
                bt.id as business_type_id, bt.key as business_type_key, bt.name as business_type_name,
                bt.description as business_type_description
            FROM organizations o
            JOIN business_types bt ON bt.id = o.business_type_id
            WHERE o.id = $1 LIMIT 1 `,
            [organizationId]
        );

        if (orgRows.length === 0) {
            throw new NotFoundError('Organization not found.');
        }

        const org = orgRows[0];
        const businessTypeId = org.business_type_id;
        const { rows: settingRows } = await query(
            'SELECT * FROM organization_settings WHERE organization_id = $1 LIMIT 1',
            [organizationId]
        );
        const settings = settingRows[0] || {
            timezone: 'Asia/Kolkata',
            currency: 'INR',
            date_format: 'DD/MM/YYYY',
            phone_country_code: '+91',
            country: 'India',
        };

        const { rows: categories } = await query(
            `SELECT id, key, name, description, sort_order
            FROM service_categories
            WHERE business_type_id = $1 AND is_active = true
            ORDER BY sort_order ASC, name ASC`,
            [businessTypeId]
        );

        const { rows: services } = await query(
            `SELECT 
                s.id, s.key, s.name as default_name, s.description, s.estimated_duration_minutes,
                s.base_price, s.category_id, s.sort_order,
                c.key as category_key, c.name as category_name,
                COALESCE(os.custom_name, s.name) as name,
                COALESCE(os.custom_price, s.base_price) as price,
                COALESCE(os.is_enabled, true) as is_enabled
            FROM services s
            LEFT JOIN service_categories c ON c.id = s.category_id
            LEFT JOIN organization_services os ON os.service_id = s.id AND os.organization_id = $1
            WHERE s.business_type_id = $2 AND s.is_active = true
            ORDER BY s.sort_order ASC, s.name ASC`,
            [organizationId, businessTypeId]
        );

        const { rows: customFields } = await query(
            `SELECT 
                id, key, name, field_type, is_required, placeholder, options, default_value,
                sort_order, service_id, field_stage
            FROM custom_fields
            WHERE business_type_id = $1
            ORDER BY sort_order ASC, id ASC`,
            [businessTypeId]
        );

        const { rows: workflowRows } = await query(
            `SELECT 
                wt.id, wt.name, wt.description, wt.version,
                COALESCE(
                    json_agg(
                        json_build_object(
                            'id', ws.id,
                            'stepKey', ws.step_key,
                            'stepName', ws.step_name,
                            'stepType', ws.step_type,
                            'sortOrder', ws.sort_order,
                            'isRequired', ws.is_required,
                            'configuration', ws.configuration
                        ) ORDER BY ws.sort_order ASC
                    ) FILTER (WHERE ws.id IS NOT NULL),
                    '[]'::json
                ) as steps
            FROM workflow_templates wt
            LEFT JOIN workflow_steps ws ON ws.workflow_template_id = wt.id
            WHERE wt.business_type_id = $1 AND wt.is_default = true AND wt.is_active = true
            GROUP BY wt.id, wt.name, wt.description, wt.version
            LIMIT 1`,
            [businessTypeId]
        );

        const config = {
            organization: {
                id: org.id,
                name: org.name,
                slug: org.slug,
                status: org.status,
                onboardingCompleted: org.onboarding_completed,
                onboardingStep: org.onboarding_step,
            },
            businessType: {
                id: org.business_type_id,
                key: org.business_type_key,
                name: org.business_type_name,
                description: org.business_type_description,
            },
            settings,
            categories,
            services,
            customFields,
            workflows: workflowRows[0] || null,
        };

        try {
            if (isRedisAvailable()) {
                const redis = getRedisClient();
                await redis.setex(cacheKey, env.CACHE.CONFIG_TTL_SECONDS, JSON.stringify(config));
            }
        } catch (err) { }
        return config;
    }

    async getServices(organizationId) {
        const config = await this.getOrganizationBusinessConfig(organizationId);
        return config.services;
    }

    async getServiceByKey(organizationId, serviceKey) {
        const config = await this.getOrganizationBusinessConfig(organizationId);
        const service = config.services.find((s) => s.key === serviceKey);
        if (!service) {
            throw new NotFoundError(`Service "${serviceKey}" not found for this organization.`);
        }

        const applicableFields = config.customFields.filter(
            (f) => !f.service_id || f.service_id === service.id
        );

        return {
            ...service,
            customFields: applicableFields,
            workflow: config.workflows,
        };
    }

    async getWorkflows(organizationId) {
        const config = await this.getOrganizationBusinessConfig(organizationId);
        return config.workflows;
    }
}

module.exports = new ConfigService();
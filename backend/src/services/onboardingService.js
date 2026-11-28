const { query, getClient } = require('../config/db');
const configService = require('./configService');
const { ValidationError, NotFoundError } = require('../utils/errors');


class OnboardingService {
    async getOnboardingState(organizationId) {
        const { rows: orgRows } = await query(
            `SELECT 
                o.id, o.name as business_name, o.slug, o.status,
                o.onboarding_completed, o.onboarding_step,
                bt.id as business_type_id, bt.key as business_type_key, bt.name as business_type_name,
                bt.description as business_type_description
            FROM organizations o
            JOIN business_types bt ON bt.id = o.business_type_id
            WHERE o.id = $1 LIMIT 1`,
            [organizationId]
        );

        if (orgRows.length === 0) {
            throw new NotFoundError('Organization not found.');
        }
        const org = orgRows[0];

        const { rows: userRows } = await query(
            `SELECT id, full_name, email, phone FROM users WHERE organization_id = $1 AND role = 'OWNER' LIMIT 1`,
            [organizationId]
        );
        const owner = userRows[0] || null;

        const { rows: settingsRows } = await query(
            `SELECT * FROM organization_settings WHERE organization_id = $1 LIMIT 1`,
            [organizationId]
        );
        const settings = settingsRows[0] || {
            timezone: 'Asia/Kolkata',
            currency: 'INR',
            date_format: 'DD/MM/YYYY',
            phone_country_code: '+91',
            country: 'India',
        };

        const { rows: serviceCountRows } = await query(
            `SELECT COUNT(*) as total, 
                COUNT(*) FILTER (WHERE os.is_enabled = true) as enabled
            FROM services s
            LEFT JOIN organization_services os ON os.service_id = s.id AND os.organization_id = $1
            WHERE s.business_type_id = $2 AND s.is_active = true`,
            [organizationId, org.business_type_id]
        );

        return {
            organization: {
                id: org.id,
                businessName: org.business_name,
                slug: org.slug,
                onboardingCompleted: org.onboarding_completed,
                onboardingStep: org.onboarding_step,
            },
            businessType: {
                id: org.business_type_id,
                key: org.business_type_key,
                name: org.business_type_name,
                description: org.business_type_description,
            },
            owner,
            settings,
            servicesSummary: {
                total: parseInt(serviceCountRows[0]?.total || '0', 10),
                enabled: parseInt(serviceCountRows[0]?.enabled || '0', 10),
            },
        };
    }

    async updateBusiness(organizationId, userId, data) {
        const client = await getClient();
        try {
            await client.query('BEGIN');

            if (data.businessName) {
                await client.query(
                    `UPDATE organizations SET name = $1, updated_at = NOW() WHERE id = $2`,
                    [data.businessName.trim(), organizationId]
                );
            }

            if (data.ownerName || data.phone) {
                await client.query(
                    `UPDATE users 
                    SET full_name = COALESCE($1, full_name),
                        phone = COALESCE($2, phone),
                        updated_at = NOW()
                    WHERE id = $3 AND organization_id = $4`,
                    [data.ownerName ? data.ownerName.trim() : null, data.phone ? data.phone.trim() : null, userId, organizationId]
                );
            }

            if (data.address) {
                await client.query(
                    `INSERT INTO organization_settings (organization_id, address_line1)
                    VALUES ($1, $2)
                    ON CONFLICT (organization_id) DO UPDATE
                    SET address_line1 = EXCLUDED.address_line1,
                        updated_at = NOW();`,
                    [organizationId, data.address.trim()]
                );
            }

            await client.query(
                `UPDATE organizations SET onboarding_step = 'business_type', updated_at = NOW() WHERE id = $1`,
                [organizationId]
            );

            await client.query('COMMIT');
            await configService.invalidateOrgConfigCache(organizationId);

            return await this.getOnboardingState(organizationId);
        } catch (error) {
            await client.query('ROLLBACK');
            throw error;
        } finally {
            client.release();
        }
    }

    async updateBusinessType(organizationId, businessTypeKey) {
        const normalizedKey =
            businessTypeKey === 'ro_purifier' ? 'ro_water_purifier' : businessTypeKey;

        const { rows: orgRows } = await query(
            'SELECT onboarding_completed FROM organizations WHERE id = $1 LIMIT 1',
            [organizationId]
        );

        if (orgRows.length === 0) {
            throw new NotFoundError('Organization not found.');
        }

        if (orgRows[0].onboarding_completed) {
            throw new ValidationError(
                'Business type cannot be modified once organization onboarding is completed.'
            );
        }

        const { rows: btRows } = await query(
            'SELECT id, key, name FROM business_types WHERE key = $1 AND is_active = true LIMIT 1',
            [normalizedKey]
        );

        if (btRows.length === 0) {
            throw new ValidationError(`Invalid business type: "${businessTypeKey}".`);
        }
        const newBusinessType = btRows[0];

        const client = await getClient();
        try {
            await client.query('BEGIN');

            await client.query(
                `UPDATE organizations 
                SET business_type_id = $1,
                    onboarding_step = 'services',
                    updated_at = NOW()
                WHERE id = $2`,
                [newBusinessType.id, organizationId]
            );

            await client.query(
                `DELETE FROM organization_services 
                WHERE organization_id = $1 
                    AND service_id NOT IN (SELECT id FROM services WHERE business_type_id = $2)`,
                [organizationId, newBusinessType.id]
            );

            const { rows: newServices } = await client.query(
                'SELECT id, name, base_price FROM services WHERE business_type_id = $1 AND is_active = true',
                [newBusinessType.id]
            );

            for (const svc of newServices) {
                await client.query(
                    `INSERT INTO organization_services (organization_id, service_id, custom_name, custom_price, is_enabled)
                    VALUES ($1, $2, $3, $4, true)
                    ON CONFLICT (organization_id, service_id) DO NOTHING`,
                    [organizationId, svc.id, svc.name, svc.base_price]
                );
            }

            await client.query('COMMIT');
            await configService.invalidateOrgConfigCache(organizationId);

            return await this.getOnboardingState(organizationId);
        } catch (error) {
            await client.query('ROLLBACK');
            throw error;
        } finally {
            client.release();
        }
    }

    async getOnboardingServices(organizationId) {
        const { rows: orgRows } = await query(
            'SELECT business_type_id FROM organizations WHERE id = $1 LIMIT 1',
            [organizationId]
        );
        if (orgRows.length === 0) {
            throw new NotFoundError('Organization not found.');
        }
        
        const businessTypeId = orgRows[0].business_type_id;
        const { rows: services } = await query(
            `SELECT 
                s.id as service_id, s.key, s.name as default_name, s.description,
                s.estimated_duration_minutes, s.base_price as default_price,
                c.name as category_name,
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
        return services;
    }

    async updateServices(organizationId, servicesList) {
        const client = await getClient();
        try {
            await client.query('BEGIN');

            for (const item of servicesList) {
                await client.query(
                    `INSERT INTO organization_services (organization_id, service_id, custom_name, custom_price, is_enabled)
                    VALUES ($1, $2, $3, $4, $5)
                    ON CONFLICT (organization_id, service_id) DO UPDATE
                    SET custom_name = EXCLUDED.custom_name,
                        custom_price = EXCLUDED.custom_price,
                        is_enabled = EXCLUDED.is_enabled,
                        updated_at = NOW();`,
                    [organizationId, item.serviceId, item.customName ? item.customName.trim() : null, item.customPrice !== undefined ? item.customPrice : null, item.isEnabled]
                );
            }

            await client.query(
                `UPDATE organizations SET onboarding_step = 'settings', updated_at = NOW() WHERE id = $1`,
                [organizationId]
            );

            await client.query('COMMIT');
            await configService.invalidateOrgConfigCache(organizationId);

            return await this.getOnboardingServices(organizationId);
        } catch (error) {
            await client.query('ROLLBACK');
            throw error;
        } finally {
            client.release();
        }
    }

    async updateSettings(organizationId, data) {
        const client = await getClient();
        try {
            await client.query('BEGIN');

            await client.query(
                `INSERT INTO organization_settings (
                    organization_id, timezone, currency, date_format,
                    business_email, business_phone, address_line1, city, state, postal_code
                )
                VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
                ON CONFLICT (organization_id) DO UPDATE
                SET timezone = COALESCE(EXCLUDED.timezone, organization_settings.timezone),
                    currency = COALESCE(EXCLUDED.currency, organization_settings.currency),
                    date_format = COALESCE(EXCLUDED.date_format, organization_settings.date_format),
                    business_email = COALESCE(EXCLUDED.business_email, organization_settings.business_email),
                    business_phone = COALESCE(EXCLUDED.business_phone, organization_settings.business_phone),
                    address_line1 = COALESCE(EXCLUDED.address_line1, organization_settings.address_line1),
                    city = COALESCE(EXCLUDED.city, organization_settings.city),
                    state = COALESCE(EXCLUDED.state, organization_settings.state),
                    postal_code = COALESCE(EXCLUDED.postal_code, organization_settings.postal_code),
                    updated_at = NOW();`,
                [ organizationId, data.timezone || 'Asia/Kolkata', data.currency || 'INR', data.dateFormat || 'DD/MM/YYYY', data.businessEmail ? data.businessEmail.trim() : null,
                    data.businessPhone ? data.businessPhone.trim() : null, data.addressLine1 ? data.addressLine1.trim() : null, data.city ? data.city.trim() : null,
                    data.state ? data.state.trim() : null, data.postalCode ? data.postalCode.trim() : null,
                ]
            );

            await client.query(
                `UPDATE organizations SET onboarding_step = 'completion', updated_at = NOW() WHERE id = $1`,
                [organizationId]
            );

            await client.query('COMMIT');
            await configService.invalidateOrgConfigCache(organizationId);

            return await this.getOnboardingState(organizationId);
        } catch (error) {
            await client.query('ROLLBACK');
            throw error;
        } finally {
            client.release();
        }
    }

    async completeOnboarding(organizationId) {
        const client = await getClient();
        try {
            await client.query('BEGIN');

            const { rows } = await client.query(
                `UPDATE organizations 
                    SET onboarding_completed = true,
                    onboarding_step = 'completed',
                    updated_at = NOW()
                WHERE id = $1
                RETURNING id, name, slug, onboarding_completed, onboarding_step`,
                [organizationId]
            );

            if (rows.length === 0) {
                throw new NotFoundError('Organization not found.');
            }

            await client.query('COMMIT');
            await configService.invalidateOrgConfigCache(organizationId);

            return {
                success: true,
                message: 'Organization onboarding completed successfully!',
                organization: rows[0],
            };
        } catch (error) {
            await client.query('ROLLBACK');
            throw error;
        } finally {
            client.release();
        }
    }
}

module.exports = new OnboardingService();
const crypto = require('crypto');
const { getClient, query } = require('../config/db');
const { getRedisClient, isRedisAvailable } = require('../config/redis');

const env = require('../config/env');
const { ValidationError, AuthenticationError, ConflictError, NotFoundError, RateLimitError, DemoModeDisabledError } = require('../utils/errors');
const { generateUniqueSlug } = require('../utils/slug');
const { hashPassword, verifyPassword } = require('../utils/password');
const { generateAccessToken, generateRefreshToken, hashToken } = require('../utils/token');

class AuthService {
    async register(data) {
        const email = data.email.toLowerCase().trim();
        const ownerName = data.ownerName.trim();
        const businessName = data.businessName.trim();
        const phone = data.phone.trim();
        const businessTypeKey = data.businessType === 'ro_purifier' ? 'ro_water_purifier' : data.businessType;
        const client = await getClient();

        try {
            await client.query('BEGIN');
            const { rows: btRows } = await client.query(
                'SELECT id, key, name FROM business_types WHERE key = $1 AND is_active = true LIMIT 1',
                [businessTypeKey]
            );

            if (btRows.length === 0) {
                throw new ValidationError(`Unsupported or inactive business type: ${businessTypeKey}`);
            }
            const businessType = btRows[0];

            const { rows: existingUserRows } = await client.query(
                'SELECT id FROM users WHERE LOWER(email) = $1 LIMIT 1',
                [email]
            );

            if (existingUserRows.length > 0) {
                throw new ConflictError('An account with this email address already exists.');
            }

            const slug = await generateUniqueSlug(client, businessName);
            const { rows: orgRows } = await client.query(
                `INSERT INTO organizations (name, slug, business_type_id, status)
                VALUES ($1, $2, $3, 'ACTIVE')
                RETURNING id, name, slug, status, created_at`,
                [businessName, slug, businessType.id]
            );
            const organization = orgRows[0];

            const { rows: planRows } = await client.query(
                `SELECT id, trial_days FROM plans WHERE key = 'starter' LIMIT 1`
            );
            if (planRows.length > 0) {
                const starterPlan = planRows[0];
                const trialDays = starterPlan.trial_days || 7;
                const now = new Date();
                const trialEnd = new Date(now.getTime() + trialDays * 24 * 60 * 60 * 1000);
                await client.query(
                    `INSERT INTO subscriptions (
                        organization_id, plan_id, provider, provider_subscription_id,
                        status, billing_interval, amount, currency,
                        trial_start_at, trial_end_at, current_period_start, current_period_end
                    ) VALUES ($1, $2, 'DEMO', $3, 'TRIALING', 'monthly', 0.00, 'INR', $4, $5, $4, $5)`,
                    [organization.id, starterPlan.id, `sub_trial_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`, now, trialEnd]
                );
            }

            const passwordHash = await hashPassword(data.password);
            const { rows: userRows } = await client.query(
                `INSERT INTO users (organization_id, full_name, email, phone, password_hash, role, status)
                VALUES ($1, $2, $3, $4, $5, 'OWNER', 'ACTIVE')
                RETURNING id, organization_id, full_name, email, phone, role, status, created_at`,
                [organization.id, ownerName, email, phone, passwordHash]
            );
            const user = userRows[0];

            const accessToken = generateAccessToken({
                id: user.id,
                organizationId: organization.id,
                role: user.role,
            });

            const { rawToken: refreshToken, tokenHash, expiresAt } = generateRefreshToken();
            await client.query(
                `INSERT INTO refresh_tokens (user_id, token_hash, expires_at)
                VALUES ($1, $2, $3)`,
                [user.id, tokenHash, expiresAt]
            );

            await client.query('COMMIT');

            return {
                user: {
                    id: user.id,
                    name: user.full_name,
                    email: user.email,
                    phone: user.phone,
                    role: user.role,
                },
                organization: {
                    id: organization.id,
                    name: organization.name,
                    slug: organization.slug,
                    businessType: businessType.key,
                    businessTypeName: businessType.name,
                },
                accessToken,
                refreshToken,
            };
        } catch (error) {
            await client.query('ROLLBACK');
            throw error;
        } finally {
            client.release();
        }
    }

    async login({ email, password, rememberMe = false }) {
        const normalizedEmail = email.toLowerCase().trim();

        const { rows } = await query(
            `SELECT u.id, u.organization_id, u.full_name, u.email, u.phone, u.password_hash,
                u.role, u.status as user_status, u.is_demo_account,
                o.id as org_id, o.name as org_name, o.slug as org_slug, o.status as org_status,
                bt.key as business_type_key, bt.name as business_type_name
            FROM users u
            JOIN organizations o ON o.id = u.organization_id
            JOIN business_types bt ON bt.id = o.business_type_id
            WHERE LOWER(u.email) = $1
            LIMIT 1`,
            [normalizedEmail]
        );

        if (rows.length === 0) {
            const custAccRes = await query(
                `SELECT cpa.id FROM customer_portal_accounts cpa WHERE LOWER(cpa.email) = $1 LIMIT 1`,
                [normalizedEmail]
            );
            if (custAccRes.rows.length > 0) {
                const customerPortalService = require('./customerPortalService');
                return await customerPortalService.login({ email, password });
            }
            throw new AuthenticationError('Invalid email or password.');
        }

        const record = rows[0];
        if (record.is_demo_account) {
            throw new AuthenticationError('Demo accounts must be accessed using Demo Quick Login.');
        }

        if (record.user_status !== 'ACTIVE') {
            throw new AuthenticationError('Your account has been deactivated. Please contact support.');
        }

        if (record.role !== 'PLATFORM_ADMIN' && record.org_status === 'CLOSED') {
            throw new AuthenticationError('Your organization workspace is closed.');
        }

        const isMatch = await verifyPassword(password, record.password_hash);
        if (!isMatch) {
            throw new AuthenticationError('Invalid email or password.');
        }

        await query('UPDATE users SET last_login_at = NOW(), updated_at = NOW() WHERE id = $1', [
            record.id,
        ]);

        const isPlatformAdmin = record.role === 'PLATFORM_ADMIN';
        const accessToken = generateAccessToken({
            id: record.id,
            organizationId: record.org_id,
            role: record.role,
        });

        const { rawToken: refreshToken, tokenHash, expiresAt } = generateRefreshToken();
        await query(
            `INSERT INTO refresh_tokens (user_id, token_hash, expires_at)
            VALUES ($1, $2, $3)`,
            [record.id, tokenHash, expiresAt]
        );

        let plan = null;
        if (!isPlatformAdmin && record.org_id) {
            try {
                const planLimitService = require('./planLimitService');
                plan = await planLimitService.getOrganizationPlan(record.org_id);
            } catch (e) {}
        }

        return {
            user: {
                id: record.id,
                name: record.full_name,
                email: record.email,
                phone: record.phone,
                role: record.role,
                isPlatformAdmin,
            },
            organization: isPlatformAdmin ? null : {
                id: record.org_id,
                name: record.org_name,
                slug: record.org_slug,
                status: record.org_status,
                businessType: record.business_type_key,
                businessTypeName: record.business_type_name,
                plan,
            },
            accessToken,
            refreshToken,
            rememberMe: !!rememberMe,
        };
    }

    async platformDemoLogin() {
        if (!env.DEMO_QUICK_LOGIN_ENABLED || env.DEMO_MODE === false) {
            throw new DemoModeDisabledError('Demo quick login is currently disabled.');
        }

        const { rows } = await query(
            `SELECT u.id, u.organization_id, u.full_name, u.email, u.phone, u.role, u.status
            FROM users u
            WHERE u.role = 'PLATFORM_ADMIN'
              AND u.status = 'ACTIVE'
              AND u.is_demo_account = TRUE
            ORDER BY u.created_at ASC LIMIT 1`
        );

        if (rows.length === 0) {
            throw new NotFoundError('No platform admin user found. Please run seeds.');
        }

        const record = rows[0];
        await query('UPDATE users SET last_login_at = NOW(), updated_at = NOW() WHERE id = $1', [record.id]);

        const accessToken = generateAccessToken({
            id: record.id,
            organizationId: record.organization_id,
            role: record.role,
            isDemo: true,
        });

        const { rawToken: refreshToken, tokenHash, expiresAt } = generateRefreshToken();
        await query(
            `INSERT INTO refresh_tokens (user_id, token_hash, expires_at) VALUES ($1, $2, $3)`,
            [record.id, tokenHash, expiresAt]
        );

        return {
            user: {
                id: record.id,
                name: record.full_name,
                email: record.email,
                phone: record.phone,
                role: record.role,
                isDemo: true,
                isPlatformAdmin: true,
            },
            organization: null,
            accessToken,
            refreshToken,
        };
    }

    async demoLogin({ demoKey, businessType }) {
        if (!env.DEMO_QUICK_LOGIN_ENABLED || env.DEMO_MODE === false) {
            throw new DemoModeDisabledError('Demo quick login is currently disabled.');
        }

        const rawKey = demoKey || businessType;
        if (!rawKey) {
            throw new ValidationError('Demo key is required for demo login.');
        }

        let normalizedKey = rawKey.trim().toLowerCase();
        if (normalizedKey === 'ro_purifier') normalizedKey = 'ro_water_purifier';
        if (normalizedKey === 'customer_ro_purifier') normalizedKey = 'customer_ro_water_purifier';
        if (normalizedKey === 'platform_admin' || normalizedKey === 'role_platform_admin') {
            return this.platformDemoLogin();
        }

        if (normalizedKey.startsWith('customer_')) {
            return this.customerDemoLogin(normalizedKey);
        }

        const ROLE_KEY_CONFIG = {
            role_owner: { role: 'OWNER', email: 'demo@opspilot.local', orgSlug: 'apex-cooling-services' },
            owner: { role: 'OWNER', email: 'demo@opspilot.local', orgSlug: 'apex-cooling-services' },
            role_admin: { role: 'ADMIN', email: 'admin.ac@opspilot.local', orgSlug: 'apex-cooling-services' },
            admin: { role: 'ADMIN', email: 'admin.ac@opspilot.local', orgSlug: 'apex-cooling-services' },
            role_dispatcher: { role: 'DISPATCHER', email: 'dispatcher.ac@opspilot.local', orgSlug: 'apex-cooling-services' },
            dispatcher: { role: 'DISPATCHER', email: 'dispatcher.ac@opspilot.local', orgSlug: 'apex-cooling-services' },
            role_technician: { role: 'TECHNICIAN', email: 'rajesh.tech@opspilot.local', orgSlug: 'apex-cooling-services' },
            technician: { role: 'TECHNICIAN', email: 'rajesh.tech@opspilot.local', orgSlug: 'apex-cooling-services' },
            role_platform_admin: { role: 'PLATFORM_ADMIN' },
            platform_admin: { role: 'PLATFORM_ADMIN' },
            role_customer: { role: 'CUSTOMER', customerKey: 'customer_ac_hvac' },
            customer: { role: 'CUSTOMER', customerKey: 'customer_ac_hvac' },
        };

        if (ROLE_KEY_CONFIG[normalizedKey]) {
            const config = ROLE_KEY_CONFIG[normalizedKey];
            if (config.role === 'PLATFORM_ADMIN') {
                return this.platformDemoLogin();
            }
            if (config.role === 'CUSTOMER') {
                return this.customerDemoLogin(config.customerKey || 'customer_appliance_repair');
            }
            return this.roleDemoLogin(config.role, config);
        }

        const DEMO_ORG_MAPPING = {
            ac_hvac: { slug: 'apex-cooling-services', name: 'AC / HVAC Demo' },
            solar: { slug: 'sunpeak-solar-services', name: 'Solar Demo' },
            ro_water_purifier: { slug: 'pureflow-water-solutions', name: 'RO / Water Purifier Demo' },
            cctv_security: { slug: 'securevision-systems', name: 'CCTV / Security Demo' },
            appliance_repair: { slug: 'homefix-appliance-care', name: 'Appliance Repair Demo' },
            plumbing: { slug: 'aquafix-plumbing-services', name: 'Plumbing Demo' },
            electrical: { slug: 'voltedge-electrical-services', name: 'Electrical Demo' },
            cleaning: { slug: 'sparkpro-cleaning-services', name: 'Cleaning Demo' },
        };

        const targetDemo = DEMO_ORG_MAPPING[normalizedKey];
        if (!targetDemo) {
            throw new ValidationError(`Unsupported demo business type: ${rawKey}`);
        }

        const { rows } = await query(
            `SELECT u.id, u.organization_id, u.full_name, u.email, u.phone, u.role, u.status as user_status,
                o.id as org_id, o.name as org_name, o.slug as org_slug, o.status as org_status,
                bt.key as business_type_key, bt.name as business_type_name
            FROM organizations o
            JOIN business_types bt ON bt.id = o.business_type_id
            JOIN users u ON u.organization_id = o.id
                AND u.role = 'OWNER'
                AND u.is_demo_account = TRUE
            WHERE bt.key = $1 AND (o.slug = $2 OR o.name = $3)
            ORDER BY o.is_demo DESC, o.created_at ASC
            LIMIT 1`,
            [normalizedKey, targetDemo.slug, targetDemo.name]
        );

        if (rows.length === 0) {
            throw new NotFoundError(
                `Demo workspace for "${targetDemo.name}" (${normalizedKey}) is not provisioned. Please run database seeds.`
            );
        }

        const record = rows[0];
        if (record.user_status !== 'ACTIVE') {
            throw new AuthenticationError('This demo user account is currently inactive.');
        }

        if (record.org_status !== 'ACTIVE') {
            throw new AuthenticationError('This demo organization workspace is currently inactive.');
        }

        await query('UPDATE users SET last_login_at = NOW(), updated_at = NOW() WHERE id = $1', [
            record.id,
        ]);

        const accessToken = generateAccessToken({
            id: record.id,
            organizationId: record.org_id,
            role: record.role,
            isDemo: true,
            demoBusinessType: record.business_type_key,
        });

        const { rawToken: refreshToken, tokenHash, expiresAt } = generateRefreshToken();
        await query(
            `INSERT INTO refresh_tokens (user_id, token_hash, expires_at)
            VALUES ($1, $2, $3)`,
            [record.id, tokenHash, expiresAt]
        );

        let plan = null;
        if (record.org_id) {
            try {
                const planLimitService = require('./planLimitService');
                plan = await planLimitService.getOrganizationPlan(record.org_id);
            } catch (e) {}
        }

        return {
            user: {
                id: record.id,
                name: record.full_name,
                email: record.email,
                phone: record.phone,
                role: record.role,
                isDemo: true,
                demoBusinessType: record.business_type_key,
            },
            organization: {
                id: record.org_id,
                name: record.org_name,
                slug: record.org_slug,
                businessType: record.business_type_key,
                businessTypeName: record.business_type_name,
                isDemo: true,
                plan,
            },
            accessToken,
            refreshToken,
        };
    }

    async roleDemoLogin(targetRole, preferredConfig = null) {
        if (!env.DEMO_QUICK_LOGIN_ENABLED || env.DEMO_MODE === false) {
            throw new DemoModeDisabledError('Demo quick login is currently disabled.');
        }

        const normalizedRole = (targetRole || '').trim().toUpperCase();

        if (normalizedRole === 'PLATFORM_ADMIN') {
            return this.platformDemoLogin();
        }

        if (normalizedRole === 'CUSTOMER') {
            return this.customerDemoLogin('customer_appliance_repair');
        }

        const ROLE_DEFAULT_PREFERENCES = {
            OWNER: { email: 'demo@opspilot.local', orgSlug: 'apex-cooling-services' },
            ADMIN: { email: 'admin.ac@opspilot.local', orgSlug: 'apex-cooling-services' },
            DISPATCHER: { email: 'dispatcher.ac@opspilot.local', orgSlug: 'apex-cooling-services' },
            TECHNICIAN: { email: 'rajesh.tech@opspilot.local', orgSlug: 'apex-cooling-services' },
        };

        const config = preferredConfig || ROLE_DEFAULT_PREFERENCES[normalizedRole] || {};
        const preferredEmail = config.email || '';
        const preferredOrgSlug = config.orgSlug || '';

        const { rows } = await query(
            `SELECT u.id, u.organization_id, u.full_name, u.email, u.phone, u.role, u.status as user_status,
                o.id as org_id, o.name as org_name, o.slug as org_slug, o.status as org_status,
                bt.key as business_type_key, bt.name as business_type_name
            FROM users u
            JOIN organizations o ON o.id = u.organization_id
            JOIN business_types bt ON bt.id = o.business_type_id
            WHERE u.role = $1
              AND u.status = 'ACTIVE'
              AND u.is_demo_account = TRUE
              AND o.status = 'ACTIVE'
            ORDER BY
              (u.email = $2) DESC,
              (o.slug = $3) DESC,
              u.is_demo_account DESC,
              o.is_demo DESC,
              u.created_at ASC
            LIMIT 1`,
            [normalizedRole, preferredEmail, preferredOrgSlug]
        );

        if (rows.length === 0) {
            throw new NotFoundError(`No active demo user found for role: ${targetRole}. Please run seeds.`);
        }

        const record = rows[0];
        await query('UPDATE users SET last_login_at = NOW(), updated_at = NOW() WHERE id = $1', [
            record.id,
        ]);

        const accessToken = generateAccessToken({
            id: record.id,
            organizationId: record.org_id,
            role: record.role,
            isDemo: true,
            demoBusinessType: record.business_type_key,
        });

        const { rawToken: refreshToken, tokenHash, expiresAt } = generateRefreshToken();
        await query(
            `INSERT INTO refresh_tokens (user_id, token_hash, expires_at)
            VALUES ($1, $2, $3)`,
            [record.id, tokenHash, expiresAt]
        );

        let plan = null;
        if (record.org_id) {
            try {
                const planLimitService = require('./planLimitService');
                plan = await planLimitService.getOrganizationPlan(record.org_id);
            } catch (e) {}
        }

        return {
            user: {
                id: record.id,
                name: record.full_name,
                email: record.email,
                phone: record.phone,
                role: record.role,
                isDemo: true,
                demoBusinessType: record.business_type_key,
                isPlatformAdmin: record.role === 'PLATFORM_ADMIN',
            },
            organization: {
                id: record.org_id,
                name: record.org_name,
                slug: record.org_slug,
                businessType: record.business_type_key,
                businessTypeName: record.business_type_name,
                isDemo: true,
                plan,
            },
            accessToken,
            refreshToken,
        };
    }

    async customerDemoLogin(normalizedKey) {
        if (!env.DEMO_QUICK_LOGIN_ENABLED || env.DEMO_MODE === false) {
            throw new DemoModeDisabledError('Demo quick login is currently disabled.');
        }

        const CUSTOMER_DEMO_MAPPING = {
            customer_ac_hvac: { businessType: 'ac_hvac', slug: 'apex-cooling-services', name: 'AC / HVAC Demo' },
            customer_solar: { businessType: 'solar', slug: 'sunpeak-solar-services', name: 'Solar Demo' },
            customer_ro_water_purifier: { businessType: 'ro_water_purifier', slug: 'pureflow-water-solutions', name: 'RO / Water Purifier Demo' },
            customer_cctv_security: { businessType: 'cctv_security', slug: 'securevision-systems', name: 'CCTV / Security Demo' },
            customer_appliance_repair: { businessType: 'appliance_repair', slug: 'homefix-appliance-care', name: 'Appliance Repair Demo' },
            customer_plumbing: { businessType: 'plumbing', slug: 'aquafix-plumbing-services', name: 'Plumbing Demo' },
            customer_electrical: { businessType: 'electrical', slug: 'voltedge-electrical-services', name: 'Electrical Demo' },
            customer_cleaning: { businessType: 'cleaning', slug: 'sparkpro-cleaning-services', name: 'Cleaning Demo' },
        };

        const targetDemo = CUSTOMER_DEMO_MAPPING[normalizedKey];
        if (!targetDemo) {
            throw new ValidationError(`Unsupported customer demo key: ${normalizedKey}`);
        }

        const { rows: orgRows } = await query(
            `SELECT o.id, o.name, o.slug, o.status,
                bt.key as business_type_key, bt.name as business_type_name
            FROM organizations o
            JOIN business_types bt ON bt.id = o.business_type_id
            WHERE bt.key = $1 AND (o.slug = $2 OR o.name = $3)
            ORDER BY o.is_demo DESC, o.created_at ASC
            LIMIT 1`,
            [targetDemo.businessType, targetDemo.slug, targetDemo.name]
        );

        if (orgRows.length === 0) {
            throw new NotFoundError(
                `Demo workspace for "${targetDemo.name}" is not provisioned. Please run database seeds.`
            );
        }

        const org = orgRows[0];
        if (org.status !== 'ACTIVE') {
            throw new AuthenticationError('This demo organization workspace is currently inactive.');
        }

        const { rows: accRows } = await query(
            `SELECT cpa.id, cpa.organization_id, cpa.customer_id, cpa.email, cpa.phone, cpa.status, cpa.is_demo_account,
                c.name as customer_name, c.is_archived as customer_archived
            FROM customer_portal_accounts cpa
            JOIN customers c ON c.id = cpa.customer_id
            WHERE cpa.organization_id = $1 AND (cpa.is_demo_account = true OR LOWER(cpa.email) LIKE 'demo.customer%')
            ORDER BY cpa.is_demo_account DESC, cpa.created_at ASC
            LIMIT 1`,
            [org.id]
        );

        let account = accRows[0];
        if (!account) {
            const custRes = await query(
                `SELECT id, name, email, phone, is_archived
                FROM customers
                WHERE organization_id = $1 AND is_archived = false
                ORDER BY (LOWER(email) LIKE 'demo.customer%') DESC, (name = 'Demo Customer') DESC, created_at ASC
                LIMIT 1`,
                [org.id]
            );

            let customer = custRes.rows[0];
            if (!customer) {
                const newCustRes = await query(
                    `INSERT INTO customers (organization_id, name, email, phone, customer_type, address_line1, city, state, postal_code, notes)
                    VALUES ($1, 'Demo Customer', $2, '+91 98200 00001', 'residential', '101 Demo Heights, Main Road', 'Mumbai', 'Maharashtra', '400001', 'Demo customer account')
                    RETURNING id, name, email, phone, is_archived`,
                    [org.id, `demo.customer@${org.slug}.local`]
                );
                customer = newCustRes.rows[0];
            }

            const defaultPasswordHash = await hashPassword('DemoPass@123');
            const targetEmail = (customer.email || `demo.customer@${org.slug}.local`).toLowerCase().trim();

            const newAccRes = await query(
                `INSERT INTO customer_portal_accounts (
                    organization_id, customer_id, email, phone, password_hash, status, is_demo_account, created_at, updated_at
                )
                VALUES ($1, $2, $3, $4, $5, 'ACTIVE', true, NOW(), NOW())
                ON CONFLICT (customer_id) DO UPDATE
                SET is_demo_account = true, status = 'ACTIVE', updated_at = NOW()
                RETURNING id, organization_id, customer_id, email, phone, status, is_demo_account`,
                [org.id, customer.id, targetEmail, customer.phone, defaultPasswordHash]
            );

            account = {
                ...newAccRes.rows[0],
                customer_name: customer.name,
                customer_archived: customer.is_archived,
            };
        }

        if (account.status !== 'ACTIVE' || account.customer_archived) {
            throw new AuthenticationError('This demo customer account is currently inactive.');
        }

        await query(
            'UPDATE customer_portal_accounts SET last_login_at = NOW(), updated_at = NOW() WHERE id = $1',
            [account.id]
        );

        const accessToken = generateAccessToken({
            id: account.id,
            organizationId: org.id,
            customerId: account.customer_id,
            role: 'CUSTOMER',
            isDemo: true,
            demoBusinessType: org.business_type_key,
        });

        const { rawToken: refreshToken, tokenHash, expiresAt } = generateRefreshToken();
        await query(
            `INSERT INTO customer_portal_refresh_tokens (account_id, token_hash, expires_at)
            VALUES ($1, $2, $3)`,
            [account.id, tokenHash, expiresAt]
        );

        return {
            user: {
                id: account.id,
                userId: account.id,
                customerId: account.customer_id,
                organizationId: org.id,
                name: account.customer_name,
                email: account.email,
                phone: account.phone,
                role: 'CUSTOMER',
                isCustomer: true,
                is_demo_account: true,
                isDemo: true,
                demoBusinessType: org.business_type_key,
            },
            organization: {
                id: org.id,
                name: org.name,
                slug: org.slug,
                businessType: org.business_type_key,
                businessTypeName: org.business_type_name,
                isDemo: true,
            },
            accessToken,
            refreshToken,
        };
    }

    async refreshAccessToken(rawRefreshToken) {
        if (!rawRefreshToken) {
            throw new AuthenticationError('No refresh token provided.');
        }

        const tokenHash = hashToken(rawRefreshToken);
        const { rows: tokenRows } = await query(
            'SELECT * FROM refresh_tokens WHERE token_hash = $1 AND revoked = false AND expires_at > NOW() LIMIT 1',
            [tokenHash]
        );

        if (tokenRows.length === 0) {
            const customerPortalService = require('./customerPortalService');
            try {
                return await customerPortalService.refreshAccessToken(rawRefreshToken);
            } catch (err) {
                throw new AuthenticationError('Invalid or expired refresh token.');
            }
        }

        const tokenRecord = tokenRows[0];
        const { rows: userRows } = await query(
            `SELECT u.id, u.organization_id, u.role, u.status, u.email, u.full_name, o.status as org_status
            FROM users u
            LEFT JOIN organizations o ON o.id = u.organization_id
            WHERE u.id = $1 LIMIT 1`,
            [tokenRecord.user_id]
        );

        if (userRows.length === 0) {
            throw new AuthenticationError('User account associated with this token no longer exists.');
        }

        const user = userRows[0];
        if (user.status !== 'ACTIVE') {
            throw new AuthenticationError('This user account has been deactivated.');
        }

        if (user.role !== 'PLATFORM_ADMIN' && user.org_status === 'CLOSED') {
            throw new AuthenticationError('This organization account has been closed.');
        }

        const accessToken = generateAccessToken({
            id: user.id,
            organizationId: user.organization_id,
            role: user.role,
        });

        return {
            accessToken,
            user: {
                id: user.id,
                role: user.role,
                email: user.email,
                fullName: user.full_name,
                organizationId: user.organization_id,
            },
        };
    }

    async logout(rawRefreshToken) {
        if (rawRefreshToken) {
            const tokenHash = hashToken(rawRefreshToken);
            await query(
                'UPDATE refresh_tokens SET revoked = true WHERE token_hash = $1',
                [tokenHash]
            );
            await query(
                'UPDATE customer_portal_refresh_tokens SET revoked = true WHERE token_hash = $1',
                [tokenHash]
            );
        }
        return { success: true, message: 'Logged out successfully.' };
    }

    async forgotPassword(email) {
        const normalizedEmail = email.toLowerCase().trim();
        const redis = getRedisClient();
        const cooldownKey = `opspilot:password-reset:cooldown:${normalizedEmail}`;
        const inCooldown = await redis.get(cooldownKey);
        if (inCooldown) {
            throw new RateLimitError('Please wait 60 seconds before requesting another code.');
        }
        await redis.setex(cooldownKey, 60, '1');

        const { rows } = await query(
            'SELECT id, email, full_name FROM users WHERE LOWER(email) = $1 LIMIT 1',
            [normalizedEmail]
        );

        let accountType = null;
        let accountId = null;
        let organizationId = null;

        if (rows.length > 0) {
            accountType = 'USER';
            accountId = rows[0].id;
        } else {
            const { rows: custRows } = await query(
                `SELECT id, organization_id, email
                 FROM customer_portal_accounts
                 WHERE LOWER(email) = $1
                 ORDER BY (status = 'ACTIVE') DESC, created_at ASC
                 LIMIT 1`,
                [normalizedEmail]
            );
            if (custRows.length > 0) {
                accountType = 'CUSTOMER';
                accountId = custRows[0].id;
                organizationId = custRows[0].organization_id;
            }
        }

        const genericResponse = {
            success: true,
            message: 'If an account exists with this email address, reset instructions have been sent.',
        };

        if (!accountType || !accountId) {
            return genericResponse;
        }

        const otp = crypto.randomInt(100000, 999999).toString();
        const otpHash = hashToken(otp);
        const resetKey = `opspilot:password-reset:${normalizedEmail}`;
        const payload = JSON.stringify({
            accountType,
            userId: accountType === 'USER' ? accountId : null,
            customerAccountId: accountType === 'CUSTOMER' ? accountId : null,
            organizationId,
            otpHash,
            attempts: 0,
            createdAt: Date.now(),
        });

        await redis.setex(resetKey, 600, payload);
        const expiresAt = new Date(Date.now() + 10 * 60 * 1000);
        if (accountType === 'CUSTOMER') {
            await query(
                `INSERT INTO password_reset_tokens (customer_account_id, token_hash, expires_at)
                VALUES ($1, $2, $3)`,
                [accountId, otpHash, expiresAt]
            );
        } else {
            await query(
                `INSERT INTO password_reset_tokens (user_id, token_hash, expires_at)
                VALUES ($1, $2, $3)`,
                [accountId, otpHash, expiresAt]
            );
        }

        return {
            ...genericResponse,
            devOtp: process.env.NODE_ENV !== 'production' ? otp : undefined,
        };
    }

    async resetPassword({ email, otp, newPassword }) {
        const normalizedEmail = email.toLowerCase().trim();
        const cleanOtp = otp.toString().trim();
        const redis = getRedisClient();
        const resetKey = `opspilot:password-reset:${normalizedEmail}`;
        const data = await redis.get(resetKey);

        if (!data) {
            throw new ValidationError('Verification code has expired or is invalid. Please request a new one.');
        }

        const payload = JSON.parse(data);
        if (payload.attempts >= 5) {
            await redis.del(resetKey);
            throw new RateLimitError('Maximum verification attempts exceeded. Please request a new code.');
        }

        const suppliedOtpHash = hashToken(cleanOtp);
        if (suppliedOtpHash !== payload.otpHash) {
            payload.attempts += 1;
            const ttl = await redis.ttl(resetKey);
            if (ttl > 0) {
                await redis.setex(resetKey, ttl, JSON.stringify(payload));
            }
            const remaining = 5 - payload.attempts;
            throw new ValidationError(`Invalid verification code. ${remaining} attempt(s) remaining.`);
        }

        const newPasswordHash = await hashPassword(newPassword);
        const client = await getClient();
        try {
            await client.query('BEGIN');

            if (payload.accountType === 'CUSTOMER' || (!payload.userId && payload.customerAccountId)) {
                await client.query(
                    'UPDATE customer_portal_accounts SET password_hash = $1, updated_at = NOW() WHERE id = $2 AND organization_id = $3',
                    [newPasswordHash, payload.customerAccountId, payload.organizationId]
                );

                await client.query(
                    'UPDATE customer_portal_refresh_tokens SET revoked = true WHERE account_id = $1',
                    [payload.customerAccountId]
                );

                await client.query(
                    'UPDATE password_reset_tokens SET used = true WHERE customer_account_id = $1 AND token_hash = $2',
                    [payload.customerAccountId, payload.otpHash]
                );
            } else {
                await client.query(
                    'UPDATE users SET password_hash = $1, updated_at = NOW() WHERE id = $2',
                    [newPasswordHash, payload.userId]
                );

                await client.query(
                    'UPDATE refresh_tokens SET revoked = true WHERE user_id = $1',
                    [payload.userId]
                );

                await client.query(
                    'UPDATE password_reset_tokens SET used = true WHERE user_id = $1 AND token_hash = $2',
                    [payload.userId, payload.otpHash]
                );
            }

            await client.query('COMMIT');
        } catch (err) {
            await client.query('ROLLBACK');
            throw err;
        } finally {
            client.release();
        }

        await redis.del(resetKey);
        return {
            success: true,
            message: 'Your password has been reset successfully. You may now log in.',
        };
    }
}

module.exports = new AuthService();

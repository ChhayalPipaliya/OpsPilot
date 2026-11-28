const crypto = require('crypto');
const { query, getClient } = require('../config/db');
const { hashPassword, verifyPassword } = require('../utils/password');
const { generateAccessToken } = require('../utils/token');
const { ValidationError, AuthenticationError, AuthorizationError, ConflictError, NotFoundError } = require('../utils/errors');

class GlobalCustomerAuthService {
    async register({ fullName, email, password, phone }) {
        if (!fullName || !email || !password) {
            throw new ValidationError('Full name, email, and password are required.');
        }

        const normalizedEmail = email.trim().toLowerCase();
        const normalizedName = fullName.trim();
        const normalizedPhone = phone ? phone.trim() : null;

        const existing = await query(
            'SELECT id FROM global_customers WHERE LOWER(email) = $1 LIMIT 1',
            [normalizedEmail]
        );

        if (existing.rows.length > 0) {
            throw new ConflictError('An account with this email address already exists.');
        }

        const passwordHash = await hashPassword(password);

        try {
            const { rows } = await query(
                `INSERT INTO global_customers (
                    email, full_name, phone, password_hash, status, created_at, updated_at
                ) VALUES ($1, $2, $3, $4, 'ACTIVE', NOW(), NOW())
                RETURNING id, email, full_name, phone, status, created_at`,
                [normalizedEmail, normalizedName, normalizedPhone, passwordHash]
            );

            const newCustomer = rows[0];
            const accessToken = generateAccessToken({
                id: newCustomer.id,
                role: 'GLOBAL_CUSTOMER',
                isGlobalCustomer: true,
            });

            return {
                customer: {
                    id: newCustomer.id,
                    email: newCustomer.email,
                    fullName: newCustomer.full_name,
                    phone: newCustomer.phone,
                    status: newCustomer.status,
                    createdAt: newCustomer.created_at,
                },
                accessToken,
            };
        } catch (error) {
            if (error.code === '23505') {
                throw new ConflictError('An account with this email address already exists.');
            }
            throw error;
        }
    }

    async login({ email, password }) {
        if (!email || !password) {
            throw new ValidationError('Email and password are required.');
        }

        const normalizedEmail = email.trim().toLowerCase();
        const { rows } = await query(
            `SELECT id, email, full_name, phone, password_hash, status, created_at
            FROM global_customers
            WHERE LOWER(email) = $1
            LIMIT 1`,
            [normalizedEmail]
        );

        if (rows.length === 0) {
            throw new AuthenticationError('Invalid email or password.');
        }

        const customer = rows[0];
        if (customer.status !== 'ACTIVE') {
            throw new AuthenticationError('This account is suspended or inactive.');
        }

        const isMatch = await verifyPassword(password, customer.password_hash);
        if (!isMatch) {
            throw new AuthenticationError('Invalid email or password.');
        }

        await query(
            'UPDATE global_customers SET last_login_at = NOW(), updated_at = NOW() WHERE id = $1',
            [customer.id]
        );

        const accessToken = generateAccessToken({
            id: customer.id,
            role: 'GLOBAL_CUSTOMER',
            isGlobalCustomer: true,
        });

        return {
            customer: {
                id: customer.id,
                email: customer.email,
                fullName: customer.full_name,
                phone: customer.phone,
                status: customer.status,
                createdAt: customer.created_at,
            },
            accessToken,
        };
    }

    async getProfile(globalCustomerId) {
        const { rows } = await query(
            `SELECT id, email, full_name, phone, status, last_login_at, created_at, updated_at
            FROM global_customers
            WHERE id = $1
            LIMIT 1`,
            [globalCustomerId]
        );

        if (rows.length === 0) {
            throw new NotFoundError('Global customer not found.');
        }

        const c = rows[0];
        return {
            id: c.id,
            email: c.email,
            fullName: c.full_name,
            phone: c.phone,
            status: c.status,
            lastLoginAt: c.last_login_at,
            createdAt: c.created_at,
            updatedAt: c.updated_at,
        };
    }

    async listMemberships(globalCustomerId) {
        const { rows } = await query(
            `SELECT gcm.id as membership_id, gcm.organization_id, gcm.customer_id, gcm.created_at as linked_at,
                o.name as organization_name, o.slug as organization_slug, o.status as org_status,
                bt.key as business_type_key, bt.name as business_type_name,
                c.name as customer_name, c.email as customer_email, c.phone as customer_phone
            FROM global_customer_memberships gcm
            JOIN organizations o ON o.id = gcm.organization_id
            JOIN customers c ON c.id = gcm.customer_id AND c.organization_id = gcm.organization_id
            LEFT JOIN business_types bt ON bt.id = o.business_type_id
            WHERE gcm.global_customer_id = $1
            ORDER BY gcm.created_at DESC`,
            [globalCustomerId]
        );

        return rows.map((row) => ({
            membershipId: row.membership_id,
            organizationId: row.organization_id,
            organizationName: row.organization_name,
            organizationSlug: row.organization_slug,
            orgStatus: row.org_status,
            businessType: row.business_type_key,
            businessTypeName: row.business_type_name,
            customerId: row.customer_id,
            customerName: row.customer_name,
            customerEmail: row.customer_email,
            customerPhone: row.customer_phone,
            linkedAt: row.linked_at,
        }));
    }

    async linkLegacyAccount({ globalCustomerId, organizationId, email, password }) {
        if (!globalCustomerId || !organizationId || !email || !password) {
            throw new ValidationError('Global customer ID, organization ID, email, and password are required.');
        }

        const normalizedEmail = email.trim().toLowerCase();
        const gcRes = await query(
            'SELECT id, status FROM global_customers WHERE id = $1 LIMIT 1',
            [globalCustomerId]
        );
        if (gcRes.rows.length === 0 || gcRes.rows[0].status !== 'ACTIVE') {
            throw new AuthorizationError('Active global customer account required.');
        }

        const { rows: cpaRows } = await query(
            `SELECT cpa.id, cpa.organization_id, cpa.customer_id, cpa.email, cpa.password_hash, cpa.status,
                c.id as customer_id, c.name as customer_name, c.is_archived as customer_archived,
                o.id as org_id, o.name as org_name, o.slug as org_slug, o.status as org_status
            FROM customer_portal_accounts cpa
            JOIN customers c ON c.id = cpa.customer_id AND c.organization_id = cpa.organization_id
            JOIN organizations o ON o.id = cpa.organization_id
            WHERE cpa.organization_id = $1 AND LOWER(cpa.email) = $2
            LIMIT 1`,
            [organizationId, normalizedEmail]
        );

        if (cpaRows.length === 0) {
            throw new AuthenticationError('Invalid organization account credentials.');
        }

        const cpa = cpaRows[0];
        if (cpa.status !== 'ACTIVE' || cpa.customer_archived) {
            throw new AuthenticationError('This organization account has been deactivated.');
        }

        if (cpa.org_status === 'CLOSED') {
            throw new AuthenticationError('This organization has been closed.');
        }

        const isMatch = await verifyPassword(password, cpa.password_hash);
        if (!isMatch) {
            throw new AuthenticationError('Invalid organization account credentials.');
        }

        const client = await getClient();
        try {
            await client.query('BEGIN');
            const existingOrgMembership = await client.query(
                `SELECT id FROM global_customer_memberships 
                WHERE global_customer_id = $1 AND organization_id = $2 
                FOR UPDATE`,
                [globalCustomerId, organizationId]
            );

            if (existingOrgMembership.rows.length > 0) {
                throw new ConflictError('Your global account is already linked to an account in this organization.');
            }

            const existingCustomerMembership = await client.query(
                `SELECT id FROM global_customer_memberships 
                WHERE customer_id = $1 
                FOR UPDATE`,
                [cpa.customer_id]
            );

            if (existingCustomerMembership.rows.length > 0) {
                throw new ConflictError('This organization customer account is already linked to another global account.');
            }

            const { rows: inserted } = await client.query(
                `INSERT INTO global_customer_memberships (
                    global_customer_id, organization_id, customer_id, created_at, updated_at
                ) VALUES ($1, $2, $3, NOW(), NOW())
                RETURNING id, global_customer_id, organization_id, customer_id, created_at`,
                [globalCustomerId, organizationId, cpa.customer_id]
            );

            await client.query('COMMIT');
            return {
                membershipId: inserted[0].id,
                organizationId: cpa.org_id,
                organizationName: cpa.org_name,
                organizationSlug: cpa.org_slug,
                customerId: cpa.customer_id,
                customerName: cpa.customer_name,
                linkedAt: inserted[0].created_at,
            };
        } catch (error) {
            await client.query('ROLLBACK');
            if (error.code === '23505') {
                throw new ConflictError('A link between this account and organization already exists.');
            }
            throw error;
        } finally {
            client.release();
        }
    }

    async switchTenant({ globalCustomerId, organizationId }) {
        if (!globalCustomerId || !organizationId) {
            throw new ValidationError('Global customer ID and organization ID are required.');
        }

        const gcRes = await query(
            'SELECT id, status FROM global_customers WHERE id = $1 LIMIT 1',
            [globalCustomerId]
        );
        if (gcRes.rows.length === 0 || gcRes.rows[0].status !== 'ACTIVE') {
            throw new AuthorizationError('Active global customer account required.');
        }

        const membershipRes = await query(
            `SELECT gcm.id as membership_id, gcm.global_customer_id, gcm.organization_id, gcm.customer_id,
                c.id as customer_id, c.name as customer_name, c.email as customer_email, c.phone as customer_phone, c.is_archived,
                o.id as org_id, o.name as org_name, o.slug as org_slug, o.status as org_status,
                bt.key as business_type_key, bt.name as business_type_name
            FROM global_customer_memberships gcm
            JOIN customers c ON c.id = gcm.customer_id AND c.organization_id = gcm.organization_id
            JOIN organizations o ON o.id = gcm.organization_id
            LEFT JOIN business_types bt ON bt.id = o.business_type_id
            WHERE gcm.global_customer_id = $1 AND gcm.organization_id = $2
            LIMIT 1`,
            [globalCustomerId, organizationId]
        );

        if (membershipRes.rows.length === 0) {
            throw new AuthorizationError('You do not have a linked membership with this organization.');
        }

        const membership = membershipRes.rows[0];
        if (membership.is_archived) {
            throw new AuthorizationError('This customer account has been deactivated.');
        }

        if (membership.org_status === 'CLOSED') {
            throw new AuthorizationError('This organization account has been closed.');
        }

        const cpaRes = await query(
            `SELECT id, status FROM customer_portal_accounts
            WHERE customer_id = $1 AND organization_id = $2
            LIMIT 1`,
            [membership.customer_id, membership.org_id]
        );

        let cpaId;
        if (cpaRes.rows.length > 0) {
            const cpa = cpaRes.rows[0];
            if (cpa.status !== 'ACTIVE') {
                throw new AuthorizationError('This customer portal account has been deactivated.');
            }
            cpaId = cpa.id;
            await query(
                'UPDATE customer_portal_accounts SET last_login_at = NOW(), updated_at = NOW() WHERE id = $1',
                [cpaId]
            );
        } else {
            const randomPasswordHash = await hashPassword(crypto.randomBytes(32).toString('hex'));
            const shadowCpa = await query(
                `INSERT INTO customer_portal_accounts (
                    organization_id, customer_id, email, phone, password_hash, status, last_login_at, created_at, updated_at
                ) VALUES ($1, $2, $3, $4, $5, 'ACTIVE', NOW(), NOW(), NOW())
                RETURNING id`,
                [
                    membership.org_id,
                    membership.customer_id,
                    membership.customer_email || `customer_${membership.customer_id}@opspilot.local`,
                    membership.customer_phone,
                    randomPasswordHash,
                ]
            );
            cpaId = shadowCpa.rows[0].id;
        }

        const tenantAccessToken = generateAccessToken({
            id: cpaId,
            organizationId: membership.org_id,
            customerId: membership.customer_id,
            globalCustomerId: globalCustomerId,
            role: 'CUSTOMER',
        });

        return {
            accessToken: tenantAccessToken,
            tenant: {
                organizationId: membership.org_id,
                organizationName: membership.org_name,
                organizationSlug: membership.org_slug,
                businessType: membership.business_type_key,
                businessTypeName: membership.business_type_name,
                customerId: membership.customer_id,
                customerName: membership.customer_name,
                customerEmail: membership.customer_email,
            },
        };
    }
}

module.exports = new GlobalCustomerAuthService();
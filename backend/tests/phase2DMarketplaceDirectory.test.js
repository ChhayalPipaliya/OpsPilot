const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const app = require('../src/app');
const { query, closeDbPool } = require('../src/config/db');
const { closeRedisClient } = require('../src/config/redis');
const authService = require('../src/services/authService');
const { generateAccessToken } = require('../src/utils/token');
const { hashPassword } = require('../src/utils/password');

let server;
let baseUrl;

async function apiRequest(path, options = {}) {
    const url = `${baseUrl}${path}`;
    const response = await fetch(url, {
        method: options.method || 'GET',
        headers: {
            'Content-Type': 'application/json',
            ...(options.headers || {}),
        },
        body: options.body ? (typeof options.body === 'string' ? options.body : JSON.stringify(options.body)) : undefined,
    });

    const contentType = response.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
        const data = await response.json().catch(() => ({}));
        return { status: response.status, headers: response.headers, data };
    } else {
        const text = await response.text().catch(() => '');
        return { status: response.status, headers: response.headers, text };
    }
}

describe('PHASE 2D — MARKETPLACE PROVIDER DIRECTORY & DISCOVERY', () => {
    let orgA;
    let ownerAToken;
    let techAToken;
    let orgB;
    let ownerBToken;
    let platformAdminToken;
    let globalCustomerToken;
    let createdGlobalCustomerId;
    let createdCustomServiceId;

    const ts = Date.now();
    const slugA = `apex-aircon-${ts}`;
    const slugB = `solarpulse-${ts}`;

    before(async () => {
        server = http.createServer(app);
        await new Promise((resolve) => server.listen(0, resolve));
        const port = server.address().port;
        baseUrl = `http://localhost:${port}`;

        // 1. Create Org A (AC/HVAC) and Owner A
        const regA = await authService.register({
            businessName: `Apex Air Conditioning ${ts}`,
            ownerName: 'Apex Owner',
            email: `apex_${ts}@marketplacetest.com`,
            phone: '+91 98200 81001',
            password: 'Password123!',
            businessType: 'ac_hvac',
        });
        orgA = regA.organization;
        ownerAToken = regA.accessToken;

        // Technician in Org A
        const techRes = await query(
            `INSERT INTO users (organization_id, email, phone, password_hash, full_name, role, status)
             VALUES ($1, $2, '+91 98200 81099', $3, 'Tech Apex', 'TECHNICIAN', 'ACTIVE') RETURNING id`,
            [orgA.id, `tech_apex_${ts}@marketplacetest.com`, 'hash']
        );
        techAToken = generateAccessToken({
            id: techRes.rows[0].id,
            organizationId: orgA.id,
            role: 'TECHNICIAN',
        });

        // 2. Create Org B (Solar) and Owner B
        const regB = await authService.register({
            businessName: `SolarPulse Innovations ${ts}`,
            ownerName: 'Solar Owner',
            email: `solarpulse_${ts}@marketplacetest.com`,
            phone: '+91 98200 82001',
            password: 'Password123!',
            businessType: 'solar',
        });
        orgB = regB.organization;
        ownerBToken = regB.accessToken;

        // 3. Create Platform Admin
        const adminRes = await query(
            `INSERT INTO users (organization_id, email, phone, password_hash, full_name, role, status)
             VALUES ($1, $2, '+91 98200 80000', $3, 'Platform SuperAdmin', 'PLATFORM_ADMIN', 'ACTIVE') RETURNING id`,
            [orgA.id, `admin_${ts}@marketplacetest.com`, 'hash']
        );
        platformAdminToken = generateAccessToken({
            id: adminRes.rows[0].id,
            organizationId: orgA.id,
            role: 'PLATFORM_ADMIN',
        });

        // 4. Create Global Customer
        const gcRes = await query(
            `INSERT INTO global_customers (email, full_name, phone, password_hash, status)
             VALUES ($1, 'Global Explorer', '+91 98200 83000', $2, 'ACTIVE') RETURNING id`,
            [`global_${ts}@marketplacetest.com`, 'hash']
        );
        createdGlobalCustomerId = gcRes.rows[0].id;
        globalCustomerToken = generateAccessToken({
            id: createdGlobalCustomerId,
            role: 'GLOBAL_CUSTOMER',
        });

        // Setup a service for Org A in organization_services
        const orgARes = await query(`SELECT business_type_id FROM organizations WHERE id = $1`, [orgA.id]);
        const btId = orgARes.rows[0]?.business_type_id;
        let svcRes = await query(`SELECT id FROM services WHERE business_type_id = $1 LIMIT 1`, [btId]);
        let svcId = svcRes.rows[0]?.id;
        if (!svcId && btId) {
            const newSvc = await query(
                `INSERT INTO services (business_type_id, name, key, description, estimated_duration_minutes, base_price, is_active)
                 VALUES ($1, 'AC Overhaul', $2, 'Complete AC maintenance', 90, 1200.00, true)
                 RETURNING id`,
                [btId, `ac_overhaul_${ts}`]
            );
            svcId = newSvc.rows[0].id;
            createdCustomServiceId = svcId;
        }
        if (svcId) {
            await query(
                `INSERT INTO organization_services (organization_id, service_id, custom_name, custom_price, is_enabled)
                 VALUES ($1, $2, 'Premium AC Overhaul', 1499.00, true)
                 ON CONFLICT (organization_id, service_id) DO UPDATE SET custom_name = 'Premium AC Overhaul', custom_price = 1499.00, is_enabled = true`,
                [orgA.id, svcId]
            );
        }
    });

    after(async () => {
        if (server) {
            await new Promise((resolve) => server.close(resolve));
        }
        if (createdGlobalCustomerId || (orgA && orgB)) {
            await query(
                `DELETE FROM global_customer_memberships WHERE global_customer_id = $1 OR organization_id IN ($2, $3)`,
                [createdGlobalCustomerId || null, orgA?.id || null, orgB?.id || null]
            );
        }
        if (orgA && orgB) {
            await query(`DELETE FROM organization_marketplace_profiles WHERE organization_id IN ($1, $2)`, [orgA.id, orgB.id]);
            await query(`DELETE FROM organization_services WHERE organization_id IN ($1, $2)`, [orgA.id, orgB.id]);
            await query(`DELETE FROM refresh_tokens WHERE user_id IN (SELECT id FROM users WHERE organization_id IN ($1, $2))`, [orgA.id, orgB.id]);
            await query(`DELETE FROM subscriptions WHERE organization_id IN ($1, $2)`, [orgA.id, orgB.id]);
            await query(`DELETE FROM users WHERE organization_id IN ($1, $2)`, [orgA.id, orgB.id]);
            await query(`DELETE FROM organizations WHERE id IN ($1, $2)`, [orgA.id, orgB.id]);
        }
        if (createdGlobalCustomerId) {
            await query(`DELETE FROM global_customers WHERE id = $1`, [createdGlobalCustomerId]);
        }
        if (createdCustomServiceId) {
            await query(`DELETE FROM services WHERE id = $1`, [createdCustomServiceId]);
        }
        await closeDbPool();
        await closeRedisClient();
    });

    // =========================================================================
    // 1. PUBLIC CATEGORIES DIRECTORY
    // =========================================================================
    describe('1. Public Categories Directory', () => {
        test('GET /api/v1/marketplace/categories returns list of active business categories', async () => {
            const res = await apiRequest('/api/v1/marketplace/categories');
            assert.equal(res.status, 200);
            assert.equal(res.data.success, true);
            assert.ok(Array.isArray(res.data.data));
            assert.ok(res.data.data.length >= 8);

            const keys = res.data.data.map((c) => c.key);
            assert.ok(keys.includes('ac_hvac'));
            assert.ok(keys.includes('solar'));
            assert.ok(keys.includes('plumbing'));
            assert.ok(keys.includes('electrical'));

            // Check structure of first category
            const cat = res.data.data[0];
            assert.ok(cat.key);
            assert.ok(cat.name);
            assert.equal(cat.password_hash, undefined);
        });
    });

    // =========================================================================
    // 2. TENANT-SCOPED MARKETPLACE PROFILE MANAGEMENT
    // =========================================================================
    describe('2. Tenant-Scoped Marketplace Profile Management', () => {
        test('Unauthenticated user receives 401 on GET /api/v1/marketplace/profile', async () => {
            const res = await apiRequest('/api/v1/marketplace/profile');
            assert.equal(res.status, 401);
        });

        test('Technician role receives 403 on GET /api/v1/marketplace/profile', async () => {
            const res = await apiRequest('/api/v1/marketplace/profile', {
                headers: { Authorization: `Bearer ${techAToken}` },
            });
            assert.equal(res.status, 403);
        });

        test('Global customer receives 403 on GET /api/v1/marketplace/profile', async () => {
            const res = await apiRequest('/api/v1/marketplace/profile', {
                headers: { Authorization: `Bearer ${globalCustomerToken}` },
            });
            assert.ok([401, 403].includes(res.status));
        });

        test('Owner A can retrieve initial unconfigured profile', async () => {
            const res = await apiRequest('/api/v1/marketplace/profile', {
                headers: { Authorization: `Bearer ${ownerAToken}` },
            });
            assert.equal(res.status, 200);
            assert.equal(res.data.success, true);
            const data = res.data.data;
            assert.equal(data.organizationId, orgA.id);
            assert.equal(data.isEnabled, false);
            assert.equal(data.approvalStatus, 'PENDING');
        });

        test('Owner A can save valid marketplace profile (cannot self-approve)', async () => {
            const res = await apiRequest('/api/v1/marketplace/profile', {
                method: 'PUT',
                headers: { Authorization: `Bearer ${ownerAToken}` },
                body: {
                    publicSlug: slugA,
                    tagline: 'Cooling Mumbai with Precision HVAC Solutions',
                    description: 'Comprehensive residential and commercial air conditioning service provider.',
                    serviceCity: 'Mumbai',
                    serviceState: 'Maharashtra',
                    servicePostalCode: '400001',
                    serviceRadiusKm: 30,
                    isEnabled: true,
                    approvalStatus: 'APPROVED', // Malicious attempt to self-approve
                },
            });

            assert.equal(res.status, 200);
            assert.equal(res.data.success, true);
            const data = res.data.data;
            assert.equal(data.publicSlug, slugA);
            assert.equal(data.serviceCity, 'Mumbai');
            assert.equal(data.serviceRadiusKm, 30);
            assert.equal(data.isEnabled, true);
            // CRITICAL: approvalStatus must NOT be APPROVED by owner
            assert.equal(data.approvalStatus, 'PENDING');
            assert.equal(data.approvedAt, null);
        });

        test('Tenant isolation: Owner B profile is isolated from Owner A', async () => {
            const resB = await apiRequest('/api/v1/marketplace/profile', {
                headers: { Authorization: `Bearer ${ownerBToken}` },
            });
            assert.equal(resB.status, 200);
            assert.equal(resB.data.data.organizationId, orgB.id);
            assert.notEqual(resB.data.data.publicSlug, slugA);

            // Owner B saves their own profile
            const updateB = await apiRequest('/api/v1/marketplace/profile', {
                method: 'PUT',
                headers: { Authorization: `Bearer ${ownerBToken}` },
                body: {
                    publicSlug: slugB,
                    tagline: 'Leading Rooftop Solar Engineering in Pune',
                    description: 'Clean energy installations and ongoing solar maintenance.',
                    serviceCity: 'Pune',
                    serviceState: 'Maharashtra',
                    servicePostalCode: '411001',
                    serviceRadiusKm: 50,
                    isEnabled: true,
                },
            });
            assert.equal(updateB.status, 200);
            assert.equal(updateB.data.data.publicSlug, slugB);
            assert.equal(updateB.data.data.organizationId, orgB.id);

            // Confirm Owner A profile remains intact
            const checkA = await apiRequest('/api/v1/marketplace/profile', {
                headers: { Authorization: `Bearer ${ownerAToken}` },
            });
            assert.equal(checkA.data.data.publicSlug, slugA);
            assert.equal(checkA.data.data.organizationId, orgA.id);
        });

        test('Rejects duplicate public slug across organizations with 409 Conflict', async () => {
            const conflictRes = await apiRequest('/api/v1/marketplace/profile', {
                method: 'PUT',
                headers: { Authorization: `Bearer ${ownerBToken}` },
                body: {
                    publicSlug: slugA, // Attempting to steal Org A's slug
                    serviceCity: 'Pune',
                },
            });

            assert.equal(conflictRes.status, 409);
            assert.match(conflictRes.data.message, /slug is already in use/i);
        });

        test('Rejects invalid slug formats with 400 Bad Request', async () => {
            const invalidSlugs = ['Invalid Slug With Spaces', 'slug_with_underscores', 'slug--double-dash', 'ab'];
            for (const badSlug of invalidSlugs) {
                const res = await apiRequest('/api/v1/marketplace/profile', {
                    method: 'PUT',
                    headers: { Authorization: `Bearer ${ownerAToken}` },
                    body: { publicSlug: badSlug },
                });
                assert.equal(res.status, 400, `Slug '${badSlug}' must fail validation`);
            }
        });
    });

    // =========================================================================
    // 3. PLATFORM ADMIN APPROVAL WORKFLOW
    // =========================================================================
    describe('3. Platform Admin Approval Workflow', () => {
        let profileAId;

        before(async () => {
            const pRes = await query(`SELECT id FROM organization_marketplace_profiles WHERE organization_id = $1`, [orgA.id]);
            profileAId = pRes.rows[0].id;
        });

        test('Tenant owner receives 403 on platform marketplace endpoints', async () => {
            const res = await apiRequest('/api/v1/platform/marketplace/profiles', {
                headers: { Authorization: `Bearer ${ownerAToken}` },
            });
            assert.equal(res.status, 403);
        });

        test('Platform Admin can list all marketplace profiles', async () => {
            const res = await apiRequest('/api/v1/platform/marketplace/profiles', {
                headers: { Authorization: `Bearer ${platformAdminToken}` },
            });
            assert.equal(res.status, 200);
            assert.equal(res.data.success, true);
            assert.ok(Array.isArray(res.data.data));
            assert.ok(res.data.data.some((p) => p.public_slug === slugA));
        });

        test('Platform Admin approves Org A profile', async () => {
            const res = await apiRequest(`/api/v1/platform/marketplace/profiles/${profileAId}/approval`, {
                method: 'PATCH',
                headers: { Authorization: `Bearer ${platformAdminToken}` },
                body: { approvalStatus: 'APPROVED' },
            });

            assert.equal(res.status, 200);
            assert.equal(res.data.success, true);
            assert.equal(res.data.data.approval_status, 'APPROVED');
            assert.ok(res.data.data.approved_at);

            // Verify in DB directly
            const dbCheck = await query(`SELECT approval_status, approved_at, approved_by FROM organization_marketplace_profiles WHERE id = $1`, [profileAId]);
            assert.equal(dbCheck.rows[0].approval_status, 'APPROVED');
            assert.ok(dbCheck.rows[0].approved_at);
        });

        test('Saving unchanged profile values keeps approvalStatus as APPROVED', async () => {
            const res = await apiRequest('/api/v1/marketplace/profile', {
                method: 'PUT',
                headers: { Authorization: `Bearer ${ownerAToken}` },
                body: {
                    publicSlug: slugA,
                    tagline: 'Cooling Mumbai with Precision HVAC Solutions',
                    description: 'Comprehensive residential and commercial air conditioning service provider.',
                    serviceCity: 'Mumbai',
                    serviceState: 'Maharashtra',
                    servicePostalCode: '400001',
                    serviceRadiusKm: 30,
                    isEnabled: true,
                },
            });

            assert.equal(res.status, 200);
            assert.equal(res.data.data.approvalStatus, 'APPROVED');
            assert.ok(res.data.data.approvedAt);
        });

        test('Editing an approved profile description resets approval to PENDING', async () => {
            const res = await apiRequest('/api/v1/marketplace/profile', {
                method: 'PUT',
                headers: { Authorization: `Bearer ${ownerAToken}` },
                body: {
                    publicSlug: slugA,
                    tagline: 'Cooling Mumbai with Precision HVAC Solutions',
                    description: 'MODIFIED DESCRIPTION: We are now offering unverified industrial cooling services!',
                    serviceCity: 'Mumbai',
                    serviceState: 'Maharashtra',
                    servicePostalCode: '400001',
                    serviceRadiusKm: 30,
                    isEnabled: true,
                },
            });

            assert.equal(res.status, 200);
            assert.equal(res.data.data.approvalStatus, 'PENDING');
            assert.equal(res.data.data.approvedAt, null);

            // Verify in DB directly
            const dbCheck = await query(`SELECT approval_status, approved_at, approved_by FROM organization_marketplace_profiles WHERE id = $1`, [profileAId]);
            assert.equal(dbCheck.rows[0].approval_status, 'PENDING');
            assert.equal(dbCheck.rows[0].approved_at, null);
            assert.equal(dbCheck.rows[0].approved_by, null);
        });

        test('Pending profile is absent from public directory and detail endpoints', async () => {
            const dirRes = await apiRequest(`/api/v1/marketplace/providers?search=${ts}`);
            assert.equal(dirRes.status, 200);
            const slugs = dirRes.data.data.map((p) => p.publicSlug);
            assert.ok(!slugs.includes(slugA), 'Pending Org A must NOT be listed in public directory');

            const detailRes = await apiRequest(`/api/v1/marketplace/providers/${slugA}`);
            assert.equal(detailRes.status, 404);
            assert.match(detailRes.data.message, /Provider not found/i);
        });

        test('Editing public service city resets approval to PENDING and re-approval restores APPROVED status', async () => {
            // Re-approve Org A
            await apiRequest(`/api/v1/platform/marketplace/profiles/${profileAId}/approval`, {
                method: 'PATCH',
                headers: { Authorization: `Bearer ${platformAdminToken}` },
                body: { approvalStatus: 'APPROVED' },
            });

            // Owner alters serviceCity
            const res = await apiRequest('/api/v1/marketplace/profile', {
                method: 'PUT',
                headers: { Authorization: `Bearer ${ownerAToken}` },
                body: {
                    publicSlug: slugA,
                    tagline: 'Cooling Mumbai with Precision HVAC Solutions',
                    description: 'Comprehensive residential and commercial air conditioning service provider.',
                    serviceCity: 'Thane',
                    serviceState: 'Maharashtra',
                    servicePostalCode: '400001',
                    serviceRadiusKm: 30,
                    isEnabled: true,
                },
            });

            assert.equal(res.status, 200);
            assert.equal(res.data.data.approvalStatus, 'PENDING');
            assert.equal(res.data.data.approvedAt, null);

            // Restore expected values for Section 4 and re-approve
            await apiRequest('/api/v1/marketplace/profile', {
                method: 'PUT',
                headers: { Authorization: `Bearer ${ownerAToken}` },
                body: {
                    publicSlug: slugA,
                    tagline: 'Cooling Mumbai with Precision HVAC Solutions',
                    description: 'Comprehensive residential and commercial air conditioning service provider.',
                    serviceCity: 'Mumbai',
                    serviceState: 'Maharashtra',
                    servicePostalCode: '400001',
                    serviceRadiusKm: 30,
                    isEnabled: true,
                },
            });

            const reApprove = await apiRequest(`/api/v1/platform/marketplace/profiles/${profileAId}/approval`, {
                method: 'PATCH',
                headers: { Authorization: `Bearer ${platformAdminToken}` },
                body: { approvalStatus: 'APPROVED' },
            });
            assert.equal(reApprove.status, 200);
            assert.equal(reApprove.data.data.approval_status, 'APPROVED');
        });

        test('Toggling isEnabled alone (listing pause/unpause) preserves APPROVED status', async () => {
            // Pause listing
            const pauseRes = await apiRequest('/api/v1/marketplace/profile', {
                method: 'PUT',
                headers: { Authorization: `Bearer ${ownerAToken}` },
                body: {
                    publicSlug: slugA,
                    tagline: 'Cooling Mumbai with Precision HVAC Solutions',
                    description: 'Comprehensive residential and commercial air conditioning service provider.',
                    serviceCity: 'Mumbai',
                    serviceState: 'Maharashtra',
                    servicePostalCode: '400001',
                    serviceRadiusKm: 30,
                    isEnabled: false, // Paused
                },
            });
            assert.equal(pauseRes.status, 200);
            assert.equal(pauseRes.data.data.isEnabled, false);
            assert.equal(pauseRes.data.data.approvalStatus, 'APPROVED', 'Pausing listing must NOT revoke approval');
            assert.ok(pauseRes.data.data.approvedAt);

            // Unpause listing
            const unpauseRes = await apiRequest('/api/v1/marketplace/profile', {
                method: 'PUT',
                headers: { Authorization: `Bearer ${ownerAToken}` },
                body: {
                    publicSlug: slugA,
                    tagline: 'Cooling Mumbai with Precision HVAC Solutions',
                    description: 'Comprehensive residential and commercial air conditioning service provider.',
                    serviceCity: 'Mumbai',
                    serviceState: 'Maharashtra',
                    servicePostalCode: '400001',
                    serviceRadiusKm: 30,
                    isEnabled: true, // Unpaused
                },
            });
            assert.equal(unpauseRes.status, 200);
            assert.equal(unpauseRes.data.data.isEnabled, true);
            assert.equal(unpauseRes.data.data.approvalStatus, 'APPROVED', 'Unpausing listing must retain approval');
            assert.ok(unpauseRes.data.data.approvedAt);
        });

        test('Normalizing whitespace or identical content preserves APPROVED status', async () => {
            const res = await apiRequest('/api/v1/marketplace/profile', {
                method: 'PUT',
                headers: { Authorization: `Bearer ${ownerAToken}` },
                body: {
                    publicSlug: `  ${slugA}  `,
                    tagline: '  Cooling Mumbai with Precision HVAC Solutions  ',
                    description: '  Comprehensive residential and commercial air conditioning service provider.  ',
                    serviceCity: '  Mumbai  ',
                    serviceState: '  Maharashtra  ',
                    servicePostalCode: '  400001  ',
                    serviceRadiusKm: '30.00',
                    isEnabled: true,
                },
            });
            assert.equal(res.status, 200);
            assert.equal(res.data.data.approvalStatus, 'APPROVED', 'Whitespace normalization must not trigger false re-approval reset');
            assert.ok(res.data.data.approvedAt);
        });

        test('Editing service radius resets approval to PENDING', async () => {
            const res = await apiRequest('/api/v1/marketplace/profile', {
                method: 'PUT',
                headers: { Authorization: `Bearer ${ownerAToken}` },
                body: {
                    publicSlug: slugA,
                    tagline: 'Cooling Mumbai with Precision HVAC Solutions',
                    description: 'Comprehensive residential and commercial air conditioning service provider.',
                    serviceCity: 'Mumbai',
                    serviceState: 'Maharashtra',
                    servicePostalCode: '400001',
                    serviceRadiusKm: 45, // Changed radius from 30 to 45
                    isEnabled: true,
                },
            });
            assert.equal(res.status, 200);
            assert.equal(res.data.data.approvalStatus, 'PENDING', 'Radius change must reset approval');
            assert.equal(res.data.data.approvedAt, null);

            // Restore radius to 30 and re-approve for Section 4
            await apiRequest('/api/v1/marketplace/profile', {
                method: 'PUT',
                headers: { Authorization: `Bearer ${ownerAToken}` },
                body: {
                    publicSlug: slugA,
                    tagline: 'Cooling Mumbai with Precision HVAC Solutions',
                    description: 'Comprehensive residential and commercial air conditioning service provider.',
                    serviceCity: 'Mumbai',
                    serviceState: 'Maharashtra',
                    servicePostalCode: '400001',
                    serviceRadiusKm: 30,
                    isEnabled: true,
                },
            });
            await apiRequest(`/api/v1/platform/marketplace/profiles/${profileAId}/approval`, {
                method: 'PATCH',
                headers: { Authorization: `Bearer ${platformAdminToken}` },
                body: { approvalStatus: 'APPROVED' },
            });
        });
    });

    // =========================================================================
    // 4. PUBLIC PROVIDER DIRECTORY & FILTERING
    // =========================================================================
    describe('4. Public Provider Directory & Filtering', () => {
        test('Approved & enabled provider (Org A) appears in public directory', async () => {
            // 1. Verify default directory request returns items array and pagination meta
            const defaultRes = await apiRequest('/api/v1/marketplace/providers');
            assert.equal(defaultRes.status, 200);
            assert.equal(defaultRes.data.success, true);
            assert.ok(Array.isArray(defaultRes.data.data));
            assert.ok(defaultRes.data.meta);
            assert.equal(typeof defaultRes.data.meta.page, 'number');
            assert.equal(typeof defaultRes.data.meta.limit, 'number');
            assert.equal(typeof defaultRes.data.meta.total, 'number');
            assert.equal(typeof defaultRes.data.meta.totalPages, 'number');

            // 2. Verify approved provider is visible using per-run search filter
            const res = await apiRequest(`/api/v1/marketplace/providers?search=${ts}`);
            assert.equal(res.status, 200);
            assert.equal(res.data.success, true);
            assert.ok(Array.isArray(res.data.data));

            const slugs = res.data.data.map((p) => p.publicSlug);
            assert.ok(slugs.includes(slugA), 'Approved Org A must be listed');

            // Provider detail structure check
            const item = res.data.data.find((p) => p.publicSlug === slugA);
            assert.equal(item.businessName, `Apex Air Conditioning ${ts}`);
            assert.equal(item.category.key, 'ac_hvac');
            assert.equal(item.serviceArea.city, 'Mumbai');
            assert.equal(item.serviceArea.radiusKm, 30);
            assert.ok(item.description);

            // Privacy verification: no internal IDs or private records exposed
            assert.equal(item.organization_id, undefined);
            assert.equal(item.id, undefined);
            assert.equal(item.encrypted_secret, undefined);
            assert.equal(item.password_hash, undefined);
            assert.equal(item.rating, undefined, 'Must not return fabricated ratings');
            assert.equal(item.reviewsCount, undefined, 'Must not return fabricated review counts');
        });

        test('Unapproved provider (Org B with status PENDING) is EXCLUDED from public directory', async () => {
            const res = await apiRequest(`/api/v1/marketplace/providers?search=${ts}`);
            assert.equal(res.status, 200);
            const slugs = res.data.data.map((p) => p.publicSlug);
            assert.ok(!slugs.includes(slugB), 'Pending Org B must be strictly excluded from public listings');
        });

        test('Disabled provider is EXCLUDED from public directory', async () => {
            // Org A temporarily disables their listing
            await query(`UPDATE organization_marketplace_profiles SET is_enabled = false WHERE organization_id = $1`, [orgA.id]);

            const res = await apiRequest(`/api/v1/marketplace/providers?search=${ts}`);
            assert.equal(res.status, 200);
            const slugs = res.data.data.map((p) => p.publicSlug);
            assert.ok(!slugs.includes(slugA), 'Disabled provider must be excluded from public directory');

            // Re-enable Org A
            await query(`UPDATE organization_marketplace_profiles SET is_enabled = true WHERE organization_id = $1`, [orgA.id]);
        });

        test('Suspended organization is EXCLUDED from public directory', async () => {
            // Org A suspended by platform
            await query(`UPDATE organizations SET status = 'SUSPENDED', suspended_at = NOW() WHERE id = $1`, [orgA.id]);

            const res = await apiRequest(`/api/v1/marketplace/providers?search=${ts}`);
            assert.equal(res.status, 200);
            const slugs = res.data.data.map((p) => p.publicSlug);
            assert.ok(!slugs.includes(slugA), 'Suspended organization must be excluded from public directory');

            // Reactivate Org A
            await query(`UPDATE organizations SET status = 'ACTIVE', suspended_at = NULL WHERE id = $1`, [orgA.id]);
        });

        test('Category filter returns only matching providers', async () => {
            // Query for ac_hvac
            const hvacRes = await apiRequest(`/api/v1/marketplace/providers?category=ac_hvac&search=${ts}`);
            assert.equal(hvacRes.status, 200);
            const hvacSlugs = hvacRes.data.data.map((p) => p.publicSlug);
            assert.ok(hvacSlugs.includes(slugA));

            // Query for solar (Org B is pending, so 0 solar providers)
            const solarRes = await apiRequest(`/api/v1/marketplace/providers?category=solar&search=${ts}`);
            assert.equal(solarRes.status, 200);
            const solarSlugs = solarRes.data.data.map((p) => p.publicSlug);
            assert.ok(!solarSlugs.includes(slugA));
            assert.ok(!solarSlugs.includes(slugB));
        });

        test('City/area filter returns matching providers', async () => {
            const mumbaiRes = await apiRequest(`/api/v1/marketplace/providers?city=mumbai&search=${ts}`);
            assert.equal(mumbaiRes.status, 200);
            const mumbaiSlugs = mumbaiRes.data.data.map((p) => p.publicSlug);
            assert.ok(mumbaiSlugs.includes(slugA));

            const delhiRes = await apiRequest(`/api/v1/marketplace/providers?city=delhi&search=${ts}`);
            assert.equal(delhiRes.status, 200);
            const delhiSlugs = delhiRes.data.data.map((p) => p.publicSlug);
            assert.ok(!delhiSlugs.includes(slugA));
        });

        test('Search by business name and tagline', async () => {
            const searchRes = await apiRequest(`/api/v1/marketplace/providers?search=Air+Conditioning+${ts}`);
            assert.equal(searchRes.status, 200);
            const searchSlugs = searchRes.data.data.map((p) => p.publicSlug);
            assert.ok(searchSlugs.includes(slugA));

            const noMatchRes = await apiRequest(`/api/v1/marketplace/providers?search=NonExistentEnterpriseXYZ${ts}`);
            assert.equal(noMatchRes.status, 200);
            assert.equal(noMatchRes.data.data.length, 0);
        });

        test('Pagination parameters are respected and return meta', async () => {
            const res = await apiRequest('/api/v1/marketplace/providers?page=1&limit=1');
            assert.equal(res.status, 200);
            assert.equal(res.data.data.length, 1);
            assert.ok(res.data.meta);
            assert.equal(res.data.meta.page, 1);
            assert.equal(res.data.meta.limit, 1);
            assert.ok(res.data.meta.total >= 1);
        });

        test('Validation safely rejects invalid query parameters', async () => {
            const badLimit = await apiRequest('/api/v1/marketplace/providers?limit=9999');
            assert.equal(badLimit.status, 400);

            const badPage = await apiRequest('/api/v1/marketplace/providers?page=-1');
            assert.equal(badPage.status, 400);
        });

        test('Sort parameter allowlist prevents SQL injection', async () => {
            // Valid sort
            const validSort = await apiRequest('/api/v1/marketplace/providers?sortBy=name&sortOrder=ASC');
            assert.equal(validSort.status, 200);

            // SQL injection attempt in sortBy
            const sqlInjected = await apiRequest('/api/v1/marketplace/providers?sortBy=name;DROP+TABLE+users;--');
            assert.equal(sqlInjected.status, 400);

            // Invalid sort direction
            const badDir = await apiRequest('/api/v1/marketplace/providers?sortOrder=SIDEWAYS');
            assert.equal(badDir.status, 400);
        });
    });

    // =========================================================================
    // 5. PUBLIC PROVIDER DETAIL
    // =========================================================================
    describe('5. Public Provider Detail', () => {
        test('Approved provider detail by public slug includes active services and excludes private data', async () => {
            const res = await apiRequest(`/api/v1/marketplace/providers/${slugA}`);
            assert.equal(res.status, 200);
            assert.equal(res.data.success, true);
            const data = res.data.data;

            assert.equal(data.publicSlug, slugA);
            assert.equal(data.businessName, `Apex Air Conditioning ${ts}`);
            assert.equal(data.category.key, 'ac_hvac');
            assert.equal(data.serviceArea.city, 'Mumbai');
            assert.equal(data.serviceArea.state, 'Maharashtra');

            // Services list check
            assert.ok(Array.isArray(data.services));
            assert.ok(data.services.length >= 1);
            const svc = data.services[0];
            assert.equal(svc.name, 'Premium AC Overhaul');
            assert.equal(svc.price, 1499);

            // Privacy verification
            assert.equal(data.organization_id, undefined);
            assert.equal(data.id, undefined);
            assert.equal(data.password_hash, undefined);
            assert.equal(data.encrypted_secret, undefined);
            assert.equal(data.keySecret, undefined);
        });

        test('Unapproved provider slug returns 404', async () => {
            const res = await apiRequest(`/api/v1/marketplace/providers/${slugB}`);
            assert.equal(res.status, 404);
            assert.match(res.data.message, /Provider not found/i);
        });

        test('Non-existent slug returns 404', async () => {
            const res = await apiRequest('/api/v1/marketplace/providers/completely-imaginary-provider');
            assert.equal(res.status, 404);
            assert.match(res.data.message, /Provider not found/i);
        });
    });
});

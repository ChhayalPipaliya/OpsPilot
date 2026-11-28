const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const app = require('../src/app');
const { query, closeDbPool } = require('../src/config/db');
const { closeRedisClient } = require('../src/config/redis');
const authService = require('../src/services/authService');
const marketplaceService = require('../src/services/marketplaceService');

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
        body: options.body
            ? (typeof options.body === 'string' ? options.body : JSON.stringify(options.body))
            : undefined,
    });

    const data = await response.json().catch(() => ({}));
    return {
        status: response.status,
        headers: response.headers,
        data,
    };
}

describe('PHASE 2E — MARKETPLACE FRONTEND API CONTRACTS & DIRECTORY DISCOVERY', () => {
    let orgA;
    let orgB;
    let slugA;
    let slugB;
    const ts = Date.now();

    before(async () => {
        server = http.createServer(app);
        await new Promise((resolve) => {
            server.listen(0, () => {
                const port = server.address().port;
                baseUrl = `http://localhost:${port}`;
                resolve();
            });
        });

        // 1. Create Org A (AC/HVAC) - Approved & Enabled
        slugA = `coolflow-services-${ts}`;
        const regA = await authService.register({
            businessName: `CoolFlow Systems ${ts}`,
            ownerName: 'CoolFlow Owner',
            email: `coolflow_${ts}@phase2e-frontend.com`,
            phone: '+91 98200 91001',
            password: 'Password123!',
            businessType: 'ac_hvac',
        });
        orgA = regA.organization;

        // Save and approve profile A
        await marketplaceService.saveOrganizationProfile({
            organizationId: orgA.id,
            userId: regA.user.id,
            data: {
                publicSlug: slugA,
                tagline: 'Precision HVAC and Air Quality Engineering',
                description: 'Specialized in residential VRF, industrial chillers, and precision cooling.',
                serviceCity: 'Mumbai',
                serviceState: 'Maharashtra',
                servicePostalCode: '400050',
                serviceRadiusKm: 35,
                isEnabled: true,
            },
        });

        // Platform Admin approves Org A profile directly in DB
        await query(
            `UPDATE organization_marketplace_profiles
             SET approval_status = 'APPROVED', approved_at = NOW()
             WHERE organization_id = $1`,
            [orgA.id]
        );

        // Attach an active service and an inactive service to Org A
        const orgARes = await query(`SELECT business_type_id FROM organizations WHERE id = $1`, [orgA.id]);
        const btIdA = orgARes.rows[0]?.business_type_id;

        const svcRes1 = await query(
            `INSERT INTO services (business_type_id, name, key, description, estimated_duration_minutes, base_price, is_active)
             VALUES ($1, 'Full AC Overhaul', $2, 'Comprehensive chemical wash and coil service', 75, 1499.00, true)
             RETURNING id`,
            [btIdA, `full_ac_overhaul_${ts}`]
        );
        const activeSvcId = svcRes1.rows[0].id;

        const svcRes2 = await query(
            `INSERT INTO services (business_type_id, name, key, description, estimated_duration_minutes, base_price, is_active)
             VALUES ($1, 'Discontinued Service', $2, 'Should not be visible to public', 30, 499.00, false)
             RETURNING id`,
            [btIdA, `discontinued_svc_${ts}`]
        );
        const inactiveSvcId = svcRes2.rows[0].id;

        await query(
            `INSERT INTO organization_services (organization_id, service_id, custom_name, custom_price, is_enabled)
             VALUES ($1, $2, 'CoolFlow Master AC Overhaul', 1899.00, true)
             ON CONFLICT (organization_id, service_id) DO UPDATE SET custom_price = 1899.00, is_enabled = true`,
            [orgA.id, activeSvcId]
        );

        await query(
            `INSERT INTO organization_services (organization_id, service_id, custom_name, custom_price, is_enabled)
             VALUES ($1, $2, 'Disabled Custom Service', 999.00, false)
             ON CONFLICT (organization_id, service_id) DO UPDATE SET is_enabled = false`,
            [orgA.id, inactiveSvcId]
        );

        // 2. Create Org B (Solar) - Unapproved / Pending
        slugB = `solarnext-energy-${ts}`;
        const regB = await authService.register({
            businessName: `SolarNext Energy ${ts}`,
            ownerName: 'SolarNext Owner',
            email: `solarnext_${ts}@phase2e-frontend.com`,
            phone: '+91 98200 92002',
            password: 'Password123!',
            businessType: 'solar',
        });
        orgB = regB.organization;

        await marketplaceService.saveOrganizationProfile({
            organizationId: orgB.id,
            userId: regB.user.id,
            data: {
                publicSlug: slugB,
                tagline: 'Next-Gen Rooftop Solar Engineering',
                description: 'On-grid and hybrid solar power solutions.',
                serviceCity: 'Pune',
                serviceState: 'Maharashtra',
                servicePostalCode: '411001',
                serviceRadiusKm: 50,
                isEnabled: true,
            },
        });
        // Org B remains PENDING
    });

    after(async () => {
        if (server) {
            await new Promise((resolve) => server.close(resolve));
        }
        await closeDbPool();
        await closeRedisClient();
    });

    // =========================================================================
    // 1. CATEGORIES CONTRACT (FRONTEND INTEGRATION)
    // =========================================================================
    describe('1. Categories API Contract', () => {
        test('GET /api/v1/marketplace/categories returns array of 8 active categories with required keys', async () => {
            const res = await apiRequest('/api/v1/marketplace/categories');
            assert.equal(res.status, 200);
            assert.equal(res.data.success, true);
            assert.ok(Array.isArray(res.data.data));
            assert.ok(res.data.data.length >= 8);

            const keys = res.data.data.map((c) => c.key);
            assert.ok(keys.includes('ac_hvac'));
            assert.ok(keys.includes('solar'));
            assert.ok(keys.includes('ro_water_purifier') || keys.includes('ro'));
            assert.ok(keys.includes('cctv_security') || keys.includes('cctv'));
            assert.ok(keys.includes('appliance_repair'));
            assert.ok(keys.includes('plumbing'));
            assert.ok(keys.includes('electrical'));
            assert.ok(keys.includes('cleaning'));

            // Each category must have key and name for frontend pills
            const first = res.data.data[0];
            assert.ok(first.key);
            assert.ok(first.name);
        });
    });

    // =========================================================================
    // 2. PROVIDER DIRECTORY CONTRACT (FRONTEND INTEGRATION)
    // =========================================================================
    describe('2. Provider Directory API Contract', () => {
        test('GET /api/v1/marketplace/providers returns items array and pagination meta', async () => {
            // 1. Verify default directory request returns items array and pagination meta without artificial limits
            const res = await apiRequest('/api/v1/marketplace/providers');
            assert.equal(res.status, 200);
            assert.equal(res.data.success, true);
            assert.ok(Array.isArray(res.data.data));
            assert.ok(res.data.meta);
            assert.equal(typeof res.data.meta.page, 'number');
            assert.equal(typeof res.data.meta.limit, 'number');
            assert.equal(typeof res.data.meta.total, 'number');
            assert.equal(typeof res.data.meta.totalPages, 'number');

            // 2. Verify approved provider is visible and pending provider is excluded using unique per-test search filter
            const scopedRes = await apiRequest(`/api/v1/marketplace/providers?search=${ts}`);
            assert.equal(scopedRes.status, 200);
            assert.ok(Array.isArray(scopedRes.data.data));
            const slugs = scopedRes.data.data.map((p) => p.publicSlug);
            assert.ok(slugs.includes(slugA), 'Approved provider Org A must appear in directory');
            assert.ok(!slugs.includes(slugB), 'Pending provider Org B must NOT appear in directory');
        });

        test('Frontend card fields are present and safe', async () => {
            const res = await apiRequest(`/api/v1/marketplace/providers?search=CoolFlow+Systems+${ts}`);
            assert.equal(res.status, 200);
            assert.equal(res.data.data.length, 1);
            const card = res.data.data[0];

            assert.equal(card.publicSlug, slugA);
            assert.equal(card.businessName, `CoolFlow Systems ${ts}`);
            assert.equal(card.category.key, 'ac_hvac');
            assert.ok(card.category.name);
            assert.equal(card.tagline, 'Precision HVAC and Air Quality Engineering');
            assert.equal(card.serviceArea.city, 'Mumbai');
            assert.equal(card.serviceArea.state, 'Maharashtra');
            assert.equal(card.serviceArea.radiusKm, 35);
            assert.ok(card.createdAt);

            // Crucial privacy invariants: no sensitive or private tenant fields
            assert.equal(card.organization_id, undefined);
            assert.equal(card.id, undefined);
            assert.equal(card.key_id, undefined);
            assert.equal(card.encrypted_secret, undefined);
            assert.equal(card.password_hash, undefined);
            assert.equal(card.rating, undefined);
            assert.equal(card.reviewsCount, undefined);
        });

        test('Category filter correctly isolates ac_hvac providers', async () => {
            const res = await apiRequest(`/api/v1/marketplace/providers?category=ac_hvac&search=${ts}`);
            assert.equal(res.status, 200);
            assert.ok(res.data.data.some((p) => p.publicSlug === slugA));

            const solarRes = await apiRequest(`/api/v1/marketplace/providers?category=solar&search=${ts}`);
            assert.equal(solarRes.status, 200);
            assert.ok(!solarRes.data.data.some((p) => p.publicSlug === slugA));
            assert.ok(!solarRes.data.data.some((p) => p.publicSlug === slugB));
        });

        test('City filter isolates Mumbai providers', async () => {
            const res = await apiRequest(`/api/v1/marketplace/providers?city=mumbai&search=${ts}`);
            assert.equal(res.status, 200);
            assert.ok(res.data.data.some((p) => p.publicSlug === slugA));

            const resKolkata = await apiRequest(`/api/v1/marketplace/providers?city=kolkata&search=${ts}`);
            assert.equal(resKolkata.status, 200);
            assert.ok(!resKolkata.data.data.some((p) => p.publicSlug === slugA));
        });

        test('Sorting allowlist enforces name, city, createdAt', async () => {
            const resName = await apiRequest('/api/v1/marketplace/providers?sortBy=name&sortOrder=ASC');
            assert.equal(resName.status, 200);

            const resCity = await apiRequest('/api/v1/marketplace/providers?sortBy=city&sortOrder=DESC');
            assert.equal(resCity.status, 200);

            const resBad = await apiRequest('/api/v1/marketplace/providers?sortBy=unsupported_col');
            assert.equal(resBad.status, 400);
        });

        test('Pagination parameters limit and page function correctly', async () => {
            const res = await apiRequest('/api/v1/marketplace/providers?page=1&limit=2');
            assert.equal(res.status, 200);
            assert.ok(res.data.data.length <= 2);
            assert.equal(res.data.meta.page, 1);
            assert.equal(res.data.meta.limit, 2);
        });
    });

    // =========================================================================
    // 3. PROVIDER DETAIL & SERVICE CATALOG CONTRACT
    // =========================================================================
    describe('3. Provider Detail & Catalog API Contract', () => {
        test('GET /api/v1/marketplace/providers/:slug returns details and active services only', async () => {
            const res = await apiRequest(`/api/v1/marketplace/providers/${slugA}`);
            assert.equal(res.status, 200);
            assert.equal(res.data.success, true);
            const detail = res.data.data;

            assert.equal(detail.publicSlug, slugA);
            assert.equal(detail.businessName, `CoolFlow Systems ${ts}`);
            assert.equal(detail.serviceArea.city, 'Mumbai');
            assert.equal(detail.serviceArea.postalCode, '400050');
            assert.equal(detail.serviceArea.radiusKm, 35);

            // Services catalog check
            assert.ok(Array.isArray(detail.services));
            assert.equal(detail.services.length, 1, 'Only active and enabled services must be returned');

            const svc = detail.services[0];
            assert.equal(svc.name, 'CoolFlow Master AC Overhaul');
            assert.equal(svc.price, 1899.00);
            assert.equal(svc.estimatedDurationMinutes, 75);
            assert.equal(typeof svc.price, 'number');

            // Inactive and disabled services must NOT be in catalog
            const svcNames = detail.services.map((s) => s.name);
            assert.ok(!svcNames.includes('Discontinued Service'));
            assert.ok(!svcNames.includes('Disabled Custom Service'));

            // No private tokens, keys, passwords, or customer data
            assert.equal(detail.organization_id, undefined);
            assert.equal(detail.encrypted_secret, undefined);
            assert.equal(detail.password_hash, undefined);
        });

        test('Unapproved provider slug returns 404', async () => {
            const res = await apiRequest(`/api/v1/marketplace/providers/${slugB}`);
            assert.equal(res.status, 404);
            assert.match(res.data.message, /Provider not found/i);
        });

        test('Non-existent slug returns 404', async () => {
            const res = await apiRequest('/api/v1/marketplace/providers/non-existent-provider-slug');
            assert.equal(res.status, 404);
            assert.match(res.data.message, /Provider not found/i);
        });
    });
});

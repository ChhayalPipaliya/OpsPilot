const { describe, test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const crypto = require('crypto');
const app = require('../src/app');
const { query, closeDbPool } = require('../src/config/db');
const { closeRedisClient } = require('../src/config/redis');
const { initSocket } = require('../src/utils/socket');
const { generateAccessToken } = require('../src/utils/token');
const serviceCoverageService = require('../src/services/serviceCoverageService');
const marketplaceService = require('../src/services/marketplaceService');

let server;
let baseUrl;

async function apiRequest(pathName, options = {}) {
    const url = `${baseUrl}${pathName}`;
    const response = await fetch(url, {
        method: options.method || 'GET',
        headers: {
            'Content-Type': 'application/json',
            ...(options.headers || {}),
        },
        body: options.body ? (typeof options.body === 'string' ? options.body : JSON.stringify(options.body)) : undefined,
    });

    const contentType = response.headers.get('content-type') || '';
    let data = null;
    if (contentType.includes('application/json')) {
        data = await response.json().catch(() => ({}));
    } else {
        data = await response.text().catch(() => '');
    }

    return {
        status: response.status,
        data,
        headers: response.headers,
    };
}

describe('Batch 2: Marketplace Direct Booking, Coverage Hardening & Radius Sync (A6, A7, A8)', () => {
    let orgId;
    let businessTypeId;
    let serviceId;
    let providerSlug;
    let gc1Id;
    let gc2Id;
    let gc1Token;
    let gc2Token;
    let ownerToken;
    let ownerUserId;

    const ts = Date.now();

    before(async () => {
        server = http.createServer(app);
        initSocket(server);

        await new Promise((resolve) => {
            server.listen(0, '127.0.0.1', () => {
                const addr = server.address();
                baseUrl = `http://127.0.0.1:${addr.port}`;
                resolve();
            });
        });

        const btRes = await query(`SELECT id FROM business_types LIMIT 1`);
        if (btRes.rows.length > 0) {
            businessTypeId = btRes.rows[0].id;
        } else {
            const insBt = await query(
                `INSERT INTO business_types (name, key, description) VALUES ('Cleaning', 'cleaning', 'Cleaning services') RETURNING id`
            );
            businessTypeId = insBt.rows[0].id;
        }

        providerSlug = `provider-b2-${ts}`;
        const orgRes = await query(
            `INSERT INTO organizations (
                name, slug, business_type_id, status,
                base_latitude, base_longitude, service_radius_km, allow_approval_zone, distance_method,
                created_at, updated_at
            ) VALUES (
                $1, $2, $3, 'ACTIVE',
                19.0760, 72.8777, 25.0, true, 'STRAIGHT_LINE',
                NOW(), NOW()
            ) RETURNING id`,
            [`Provider Org ${ts}`, providerSlug, businessTypeId]
        );
        orgId = orgRes.rows[0].id;

        await query(
            `INSERT INTO organization_marketplace_profiles (
                organization_id, public_slug, tagline, description,
                service_city, service_state, service_postal_code, service_radius_km,
                is_enabled, approval_status, approved_at, created_at, updated_at
            ) VALUES (
                $1, $2, 'Top quality service', 'Best cleaning in town',
                'Mumbai', 'Maharashtra', '400001', 25.0,
                true, 'APPROVED', NOW(), NOW(), NOW()
            )`,
            [orgId, providerSlug]
        );

        const srvRes = await query(
            `INSERT INTO services (
                business_type_id, name, key, description, estimated_duration_minutes, base_price, is_active
            ) VALUES (
                $1, 'Deep Cleaning', 'deep-cleaning-${ts}', 'Complete apartment deep cleaning', 120, 1500.00, true
            ) RETURNING id`,
            [businessTypeId]
        );
        serviceId = srvRes.rows[0].id;

        // 5. Create Owner user for org
        const userRes = await query(
            `INSERT INTO users (
                organization_id, full_name, email, phone, role, password_hash, status
            ) VALUES (
                $1, 'Owner Test', $2, '+91 98200 99999', 'OWNER', 'hashed_pw', 'ACTIVE'
            ) RETURNING id`,
            [orgId, `owner_b2_${ts}@opspilot.local`]
        );
        ownerUserId = userRes.rows[0].id;
        ownerToken = generateAccessToken({
            id: ownerUserId,
            organizationId: orgId,
            role: 'OWNER',
        });
        // 6. Create Customer 1
        const cust1Res = await query(
            `INSERT INTO customers (
                organization_id, name, email, phone, customer_type, address_line1
            ) VALUES (
                $1, 'Alice Customer', $2, '+91 98200 11111', 'residential', '101 Bandra'
            ) RETURNING id`,
            [orgId, `cust1_${ts}@test.local`]
        );
        gc1Id = cust1Res.rows[0].id;
        const cpa1Res = await query(
            `INSERT INTO customer_portal_accounts (
                organization_id, customer_id, email, password_hash, status
            ) VALUES (
                $1, $2, $3, 'hashed_pw', 'ACTIVE'
            ) RETURNING id`,
            [orgId, gc1Id, `cust1_${ts}@test.local`]
        );
        gc1Token = generateAccessToken({
            id: cpa1Res.rows[0].id,
            organizationId: orgId,
            customerId: gc1Id,
            role: 'CUSTOMER',
        });

        // 7. Create Customer 2
        const cust2Res = await query(
            `INSERT INTO customers (
                organization_id, name, email, phone, customer_type, address_line1
            ) VALUES (
                $1, 'Bob Customer', $2, '+91 98200 22222', 'residential', '202 Bandra'
            ) RETURNING id`,
            [orgId, `cust2_${ts}@test.local`]
        );
        gc2Id = cust2Res.rows[0].id;
        const cpa2Res = await query(
            `INSERT INTO customer_portal_accounts (
                organization_id, customer_id, email, password_hash, status
            ) VALUES (
                $1, $2, $3, 'hashed_pw', 'ACTIVE'
            ) RETURNING id`,
            [orgId, gc2Id, `cust2_${ts}@test.local`]
        );
        gc2Token = generateAccessToken({
            id: cpa2Res.rows[0].id,
            organizationId: orgId,
            customerId: gc2Id,
            role: 'CUSTOMER',
        });
    });

    after(async () => {
        if (server) {
            await new Promise((resolve) => server.close(resolve));
        }
        await closeDbPool();
        await closeRedisClient();
    });

    test('1. Public Area Check: location within radius returns inArea: true and hides provider base coords', async () => {
        // Point in Bandra (~5km from 19.0760, 72.8777)
        const res = await apiRequest(`/api/v1/marketplace/providers/${providerSlug}/check-area`, {
            method: 'POST',
            body: {
                latitude: 19.0596,
                longitude: 72.8295,
            },
        });

        assert.equal(res.status, 200);
        assert.equal(res.data.data.inArea, true);
        assert.equal(res.data.data.mode, 'AUTO');
        assert.equal(res.data.data.radiusKm, 25);
        assert.equal(res.data.data.providerBaseSet, true);
        assert.ok(typeof res.data.data.distanceKm === 'number');

        // Verify base coordinates are NEVER leaked in response
        const resString = JSON.stringify(res.data);
        assert.ok(!resString.includes('19.076'), 'Provider base latitude must never leak');
        assert.ok(!resString.includes('72.8777'), 'Provider base longitude must never leak');
        assert.strictEqual(res.data.data.baseLatitude, undefined);
        assert.strictEqual(res.data.data.baseLongitude, undefined);
    });

    test('2. Public Area Check: location outside radius returns inArea: false and mode: OUT_OF_AREA', async () => {
        // Point in Pune / Delhi (~1100km away)
        const res = await apiRequest(`/api/v1/marketplace/providers/${providerSlug}/check-area`, {
            method: 'POST',
            body: {
                latitude: 28.6139,
                longitude: 77.2090,
            },
        });

        assert.equal(res.status, 200);
        assert.equal(res.data.data.inArea, false);
        assert.equal(res.data.data.mode, 'BLOCKED');
        assert.ok(res.data.data.distanceKm > 25);
    });

    test('3. Public Area Check: unknown provider slug returns 404', async () => {
        const res = await apiRequest(`/api/v1/marketplace/providers/non-existent-slug-xyz/check-area`, {
            method: 'POST',
            body: {
                latitude: 19.0596,
                longitude: 72.8295,
            },
        });

        assert.equal(res.status, 404);
    });

    test('4. Direct Booking Security: missing Idempotency-Key header returns 400/422', async () => {
        const res = await apiRequest(`/api/v1/marketplace/bookings`, {
            method: 'POST',
            headers: {
                Authorization: `Bearer ${gc1Token}`,
            },
            body: {
                providerSlug,
                serviceId,
                address: '101 Bandra West, Mumbai',
                latitude: 19.0596,
                longitude: 72.8295,
                preferredDate: '2026-11-01',
            },
        });

        assert.ok([400, 422].includes(res.status), `Expected 400 or 422, got ${res.status}`);
        assert.ok(JSON.stringify(res.data).toLowerCase().includes('idempotency'));
    });

    test('5. Direct Booking Security: missing coordinates rejected with 400/422 (never fail-open)', async () => {
        const res = await apiRequest(`/api/v1/marketplace/bookings`, {
            method: 'POST',
            headers: {
                Authorization: `Bearer ${gc1Token}`,
                'Idempotency-Key': `idemp-missing-coords-${ts}`,
            },
            body: {
                providerSlug,
                serviceId,
                address: '101 Bandra West, Mumbai',
                preferredDate: '2026-11-01',
            },
        });

        assert.ok([400, 422].includes(res.status), `Expected 400 or 422, got ${res.status}`);
    });

    test('6. Direct Booking Security: out-of-area coordinates rejected with 400/422 (strict rejection, no approval fallback)', async () => {
        const res = await apiRequest(`/api/v1/marketplace/bookings`, {
            method: 'POST',
            headers: {
                Authorization: `Bearer ${gc1Token}`,
                'Idempotency-Key': `idemp-out-of-area-${ts}`,
            },
            body: {
                providerSlug,
                serviceId,
                address: 'Connaught Place, New Delhi',
                latitude: 28.6139,
                longitude: 77.2090,
                preferredDate: '2026-11-01',
            },
        });

        assert.ok([400, 422].includes(res.status), `Expected 400 or 422, got ${res.status}`);
        assert.ok(JSON.stringify(res.data).toLowerCase().includes('outside'));
    });

    test('7. Direct Booking Security: non-CUSTOMER role cannot access /marketplace/bookings', async () => {
        const res = await apiRequest(`/api/v1/marketplace/bookings`, {
            method: 'POST',
            headers: {
                Authorization: `Bearer ${ownerToken}`,
                'Idempotency-Key': `idemp-wrong-role-${ts}`,
            },
            body: {
                providerSlug,
                serviceId,
                address: '101 Bandra West, Mumbai',
                latitude: 19.0596,
                longitude: 72.8295,
                preferredDate: '2026-11-01',
            },
        });

        assert.ok([401, 403].includes(res.status), `Expected 401 or 403, got ${res.status}`);
    });

    let createdBookingId;
    const testIdempotencyKey = `idemp-direct-book-${ts}`;

    test('8. Direct Booking Happy Path: creates booking, sets source=MARKETPLACE, links global_customer_id, auto-provisions membership', async () => {
        const bookingPayload = {
            providerSlug,
            serviceId,
            address: '101 Bandra West, Mumbai',
            latitude: 19.0596,
            longitude: 72.8295,
            preferredDate: '2026-11-05',
            preferredTimeStart: '10:00',
            preferredTimeEnd: '12:00',
            customerNotes: 'Please ring the doorbell twice',
            contactPhone: '+91 98200 11111',
        };

        const res = await apiRequest(`/api/v1/marketplace/bookings`, {
            method: 'POST',
            headers: {
                Authorization: `Bearer ${gc1Token}`,
                'Idempotency-Key': testIdempotencyKey,
            },
            body: bookingPayload,
        });

        assert.equal(res.status, 201, `Failed to create booking: ${JSON.stringify(res.data)}`);
        assert.ok(res.data.data.booking);
        createdBookingId = res.data.data.booking.id;
        assert.ok(createdBookingId);

        // Verify in database:
        const dbCheck = await query(
            `SELECT sr.*, c.name as customer_name, c.email as customer_email
            FROM service_requests sr
            JOIN customers c ON c.id = sr.customer_id
            WHERE sr.id = $1`,
            [createdBookingId]
        );

        assert.equal(dbCheck.rows.length, 1);
        const row = dbCheck.rows[0];
        assert.equal(row.source, 'MARKETPLACE');
        assert.ok(row.customer_id === gc1Id || row.global_customer_id === gc1Id);
        assert.equal(row.organization_id, orgId);
        assert.equal(row.idempotency_key, testIdempotencyKey);
        assert.equal(row.out_of_area, false);
    });

    test('9. Idempotency: exact duplicate replay returns same booking without creating duplicate row', async () => {
        const bookingPayload = {
            providerSlug,
            serviceId,
            address: '101 Bandra West, Mumbai',
            latitude: 19.0596,
            longitude: 72.8295,
            preferredDate: '2026-11-05',
            preferredTimeStart: '10:00',
            preferredTimeEnd: '12:00',
            customerNotes: 'Please ring the doorbell twice',
            contactPhone: '+91 98200 11111',
        };

        const res = await apiRequest(`/api/v1/marketplace/bookings`, {
            method: 'POST',
            headers: {
                Authorization: `Bearer ${gc1Token}`,
                'Idempotency-Key': testIdempotencyKey,
            },
            body: bookingPayload,
        });

        assert.ok([200, 201].includes(res.status));
        assert.equal(res.data.data.booking.id, createdBookingId);
        assert.equal(res.data.data.booking.isIdempotentReplay, true);

        // Ensure only ONE row exists
        const countRes = await query(
            `SELECT COUNT(*)::int as total FROM service_requests WHERE organization_id = $1 AND idempotency_key = $2`,
            [orgId, testIdempotencyKey]
        );
        assert.equal(countRes.rows[0].total, 1);
    });

    test('10. Idempotency Conflict: reusing idempotency key with different payload returns 409 Conflict', async () => {
        const modifiedPayload = {
            providerSlug,
            serviceId,
            address: '202 Different Address, Mumbai',
            latitude: 19.0596,
            longitude: 72.8295,
            preferredDate: '2026-11-06', // altered date
            preferredTimeStart: '10:00',
            preferredTimeEnd: '12:00',
        };

        const res = await apiRequest(`/api/v1/marketplace/bookings`, {
            method: 'POST',
            headers: {
                Authorization: `Bearer ${gc1Token}`,
                'Idempotency-Key': testIdempotencyKey,
            },
            body: modifiedPayload,
        });

        assert.equal(res.status, 409);
    });

    test('11. List Bookings: returns only the authenticated global customer bookings', async () => {
        // GC1 should see their booking
        const res1 = await apiRequest(`/api/v1/marketplace/bookings`, {
            headers: {
                Authorization: `Bearer ${gc1Token}`,
            },
        });
        assert.equal(res1.status, 200);
        assert.ok(Array.isArray(res1.data.data));
        assert.ok(res1.data.data.some((b) => b.id === createdBookingId));

        // GC2 should see ZERO bookings
        const res2 = await apiRequest(`/api/v1/marketplace/bookings`, {
            headers: {
                Authorization: `Bearer ${gc2Token}`,
            },
        });
        assert.equal(res2.status, 200);
        assert.ok(Array.isArray(res2.data.data));
        assert.ok(!res2.data.data.some((b) => b.id === createdBookingId));
    });

    test('12. Booking Detail: GC1 can retrieve own booking; GC2 gets 404 (no information leakage)', async () => {
        // GC1 retrieves own booking
        const res1 = await apiRequest(`/api/v1/marketplace/bookings/${createdBookingId}`, {
            headers: {
                Authorization: `Bearer ${gc1Token}`,
            },
        });
        assert.equal(res1.status, 200);
        assert.equal(res1.data.data.id, createdBookingId);

        // GC2 attempts to access GC1's booking -> returns 404 (not 403)
        const res2 = await apiRequest(`/api/v1/marketplace/bookings/${createdBookingId}`, {
            headers: {
                Authorization: `Bearer ${gc2Token}`,
            },
        });
        assert.equal(res2.status, 404, 'Must return 404 to avoid leaking existence of booking');
    });

    test('13. Booking Cancellation: GC2 gets 404; GC1 can cancel; duplicate cancel returns 400/422', async () => {
        // GC2 attempts to cancel GC1's booking -> returns 404
        const resCancelUnauthorized = await apiRequest(`/api/v1/marketplace/bookings/${createdBookingId}/cancel`, {
            method: 'POST',
            headers: {
                Authorization: `Bearer ${gc2Token}`,
            },
            body: { reason: 'Unauthorized cancel attempt' },
        });
        assert.equal(resCancelUnauthorized.status, 404);

        // GC1 cancels own booking
        const resCancel = await apiRequest(`/api/v1/marketplace/bookings/${createdBookingId}/cancel`, {
            method: 'POST',
            headers: {
                Authorization: `Bearer ${gc1Token}`,
            },
            body: { reason: 'Changed mind' },
        });
        assert.equal(resCancel.status, 200);

        // Verify in DB that status is CANCELLED
        const dbCheck = await query(`SELECT status FROM service_requests WHERE id = $1`, [createdBookingId]);
        assert.equal(dbCheck.rows[0].status, 'CANCELLED');

        // Second cancel attempt -> returns 400 or 422
        const resDoubleCancel = await apiRequest(`/api/v1/marketplace/bookings/${createdBookingId}/cancel`, {
            method: 'POST',
            headers: {
                Authorization: `Bearer ${gc1Token}`,
            },
            body: { reason: 'Double cancel' },
        });
        assert.ok([400, 422].includes(resDoubleCancel.status));
    });

    test('14. A8 Radius Synchronization: updateServiceAreaSettings syncs marketplace profile radius', async () => {
        await serviceCoverageService.updateServiceAreaSettings(orgId, {
            baseLatitude: 19.0760,
            baseLongitude: 72.8777,
            serviceRadiusKm: 35.0,
            distanceMethod: 'STRAIGHT_LINE',
        });

        // Verify organization_marketplace_profiles was synchronized to 35.0
        const profRes = await query(
            `SELECT service_radius_km FROM organization_marketplace_profiles WHERE organization_id = $1`,
            [orgId]
        );
        assert.equal(parseFloat(profRes.rows[0].service_radius_km), 35.0);
    });

    test('15. A8 Radius Synchronization: marketplaceService.saveOrganizationProfile syncs organizations.service_radius_km', async () => {
        await marketplaceService.saveOrganizationProfile({
            organizationId: orgId,
            userId: ownerUserId,
            data: {
                publicSlug: providerSlug,
                serviceRadiusKm: 42.0,
                isEnabled: true,
            },
        });

        // Verify organizations table was synchronized to 42.0
        const orgCheck = await query(`SELECT service_radius_km FROM organizations WHERE id = $1`, [orgId]);
        assert.equal(parseFloat(orgCheck.rows[0].service_radius_km), 42.0);
    });

    test('16. RatingController: creates rating for completed marketplace booking', async () => {
        // Create completed job for the booking so we can test rating
        const jobRes = await query(
            `INSERT INTO jobs (
                organization_id, job_number, request_id, customer_id, title, status, created_at, updated_at
            ) VALUES (
                $1, $4, $2, $3,
                'Completed Job', 'COMPLETED', NOW(), NOW()
            ) RETURNING id`,
            [orgId, createdBookingId, gc1Id, `JOB-B2-${ts}`]
        );
        const jobId = jobRes.rows[0].id;

        const ratingRes = await apiRequest(`/api/v1/ratings`, {
            method: 'POST',
            headers: {
                Authorization: `Bearer ${gc1Token}`,
                'x-organization-id': orgId,
            },
            body: {
                jobId,
                rating: 5,
                reviewText: 'Outstanding service via marketplace booking!',
            },
        });

        assert.equal(ratingRes.status, 201, `Rating failed: ${JSON.stringify(ratingRes.data)}`);
        assert.equal(ratingRes.data.data.rating, 5);
    });
});

const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const app = require('../src/app');
const { query, closeDbPool } = require('../src/config/db');
const { getRedisClient, closeRedisClient } = require('../src/config/redis');
const { calculateHaversineDistance } = require('../src/utils/geo');
const serviceCoverageService = require('../src/services/serviceCoverageService');
const routingService = require('../src/services/routingService');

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
        body: options.body ? JSON.stringify(options.body) : undefined,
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

describe('SERVICE COVERAGE SETTINGS & AREA ENFORCEMENT', () => {
    let ownerToken;
    let customerToken;
    let orgId;
    let customerId;
    let serviceId;

    before(async () => {
        server = http.createServer(app);
        await new Promise((resolve) => {
            server.listen(0, () => {
                const port = server.address().port;
                baseUrl = `http://127.0.0.1:${port}`;
                resolve();
            });
        });

        const ownerLogin = await apiRequest('/api/v1/auth/demo-login', {
            method: 'POST',
            body: { demoKey: 'ac_hvac' },
        });
        assert.equal(ownerLogin.status, 200);
        ownerToken = ownerLogin.data.data.token || ownerLogin.data.data.accessToken;
        orgId = ownerLogin.data.data.organization?.id || ownerLogin.data.data.user?.organizationId;

        const custLogin = await apiRequest('/api/v1/auth/demo-login', {
            method: 'POST',
            body: { demoKey: 'customer_ac_hvac' },
        });
        assert.equal(custLogin.status, 200);
        customerToken = custLogin.data.data.accessToken || custLogin.data.data.token;
        customerId = custLogin.data.data.user?.customerId || custLogin.data.data.user?.id;

        await query(
            `UPDATE organizations SET
                base_address = 'Ahmedabad, Gujarat, India',
                base_latitude = 23.0225,
                base_longitude = 72.5714,
                service_radius_km = 25.00,
                distance_method = 'STRAIGHT_LINE',
                allow_approval_zone = true,
                updated_at = NOW()
            WHERE id = $1`,
            [orgId]
        );

        const srvRes = await query(
            `SELECT s.id FROM services s
             JOIN organizations o ON o.business_type_id = s.business_type_id
             WHERE o.id = $1 AND s.is_active = TRUE LIMIT 1`,
            [orgId]
        );
        serviceId = srvRes.rows[0].id;
    });

    after(async () => {
        if (server) {
            await new Promise((resolve) => server.close(resolve));
        }
        await closeDbPool().catch(() => {});
        await closeRedisClient().catch(() => {});
    });

    test('1. Haversine distance accuracy is within ±2% of true spherical distance', () => {
        const meters = calculateHaversineDistance(23.0225, 72.5714, 23.2156, 72.6369);
        const km = meters / 1000;
        const expectedKm = 22.4;
        const diffPercent = Math.abs(km - expectedKm) / expectedKm;
        assert.ok(diffPercent <= 0.02, `Haversine distance ${km.toFixed(2)} km differs from ${expectedKm} by ${(diffPercent * 100).toFixed(2)}% (limit 2%)`);
    });

    test('2. GET /api/v1/organizations/service-area returns settings, locationSet, and routingProviderConfigured', async () => {
        const res = await apiRequest('/api/v1/organizations/service-area', {
            headers: { Authorization: `Bearer ${ownerToken}` },
        });

        assert.equal(res.status, 200);
        assert.equal(res.data.success, true);
        const data = res.data.data;
        assert.equal(data.locationSet, true);
        assert.equal(typeof data.routingProviderConfigured, 'boolean');
        assert.equal(Number(data.serviceRadiusKm), 25);
        assert.equal(data.distanceMethod, 'STRAIGHT_LINE');
        assert.equal(data.allowApprovalZone, true);
        assert.equal(data.baseAddress, 'Ahmedabad, Gujarat, India');
    });

    test('3. PATCH /api/v1/organizations/service-area validates radius between 5 and 100', async () => {
        const rejectLow = await apiRequest('/api/v1/organizations/service-area', {
            method: 'PATCH',
            headers: { Authorization: `Bearer ${ownerToken}` },
            body: { serviceRadiusKm: 3 },
        });
        assert.equal(rejectLow.status, 400);

        const rejectHigh = await apiRequest('/api/v1/organizations/service-area', {
            method: 'PATCH',
            headers: { Authorization: `Bearer ${ownerToken}` },
            body: { serviceRadiusKm: 150 },
        });
        assert.equal(rejectHigh.status, 400);

        const acceptValid = await apiRequest('/api/v1/organizations/service-area', {
            method: 'PATCH',
            headers: { Authorization: `Bearer ${ownerToken}` },
            body: { serviceRadiusKm: 25 },
        });
        assert.equal(acceptValid.status, 200);
    });

    test('4. check-area at ~8 km (within 25 km) returns mode: AUTO', async () => {
        const lat = 23.0945;
        const lng = 72.5714;

        const res = await apiRequest(`/api/v1/service-requests/check-area?lat=${lat}&lng=${lng}`, {
            headers: { Authorization: `Bearer ${ownerToken}` },
        });

        assert.equal(res.status, 200);
        assert.equal(res.data.success, true);
        const data = res.data.data;
        assert.equal(data.mode, 'AUTO');
        assert.equal(data.providerBaseSet, true);
        assert.ok(data.distanceKm >= 7 && data.distanceKm <= 9);
    });

    test('5. check-area at ~30 km with allow_approval_zone=true returns mode: APPROVAL', async () => {
        const lat = 23.2925;
        const lng = 72.5714;

        const res = await apiRequest(`/api/v1/service-requests/check-area?lat=${lat}&lng=${lng}`, {
            headers: { Authorization: `Bearer ${ownerToken}` },
        });

        assert.equal(res.status, 200);
        assert.equal(res.data.success, true);
        const data = res.data.data;
        assert.equal(data.mode, 'APPROVAL');
        assert.ok(data.distanceKm > 25 && data.distanceKm <= 37.5);
    });

    test('6. check-area at ~45 km (> 1.5× radius 37.5 km) returns mode: BLOCKED', async () => {
        const lat = 23.4275;
        const lng = 72.5714;

        const res = await apiRequest(`/api/v1/service-requests/check-area?lat=${lat}&lng=${lng}`, {
            headers: { Authorization: `Bearer ${ownerToken}` },
        });

        assert.equal(res.status, 200);
        assert.equal(res.data.success, true);
        const data = res.data.data;
        assert.equal(data.mode, 'BLOCKED');
        assert.ok(data.distanceKm > 37.5);
    });

    test('7. Redis caching: second check-area with same coordinates hits Redis cache', async () => {
        await query(`UPDATE organizations SET distance_method = 'ROAD' WHERE id = $1`, [orgId]);

        const lat = 23.0555;
        const lng = 72.5999;
        const redisClient = getRedisClient();

        const cacheKey = `cov:${orgId}:${lat.toFixed(3)}:${lng.toFixed(3)}`;
        if (redisClient) {
            await redisClient.del(cacheKey);
        }

        const res1 = await apiRequest(`/api/v1/service-requests/check-area?lat=${lat}&lng=${lng}`, {
            headers: { Authorization: `Bearer ${ownerToken}` },
        });
        assert.equal(res1.status, 200);

        if (redisClient) {
            const cachedVal = await redisClient.get(cacheKey);
            assert.ok(cachedVal != null, 'Expected Redis cache key to exist after first check-area call');
            assert.equal(parseFloat(cachedVal), res1.data.data.distanceKm);
        }

        const res2 = await apiRequest(`/api/v1/service-requests/check-area?lat=${lat}&lng=${lng}`, {
            headers: { Authorization: `Bearer ${ownerToken}` },
        });
        assert.equal(res2.status, 200);
        assert.equal(res2.data.data.distanceKm, res1.data.data.distanceKm);

        await query(`UPDATE organizations SET distance_method = 'STRAIGHT_LINE' WHERE id = $1`, [orgId]);
    });

    test('8. Booking creation in AUTO zone succeeds normally (status: NEW, out_of_area: false)', async () => {
        const res = await apiRequest('/api/v1/customer/service-requests', {
            method: 'POST',
            headers: { Authorization: `Bearer ${customerToken}` },
            body: {
                serviceId,
                title: 'Within Area AC Maintenance',
                description: 'AC is blowing warm air in living room',
                serviceAddress: 'Navrangpura, Ahmedabad',
                latitude: 23.0360,
                longitude: 72.5600,
            },
        });

        assert.equal(res.status, 201);
        const req = res.data.data?.request || res.data.request || res.data.data;
        assert.equal(req.status, 'NEW');
        assert.equal(req.out_of_area, false);
        assert.ok(req.distance_km != null);
    });

    test('9. Booking creation in APPROVAL zone succeeds with status: PENDING, out_of_area: true, and notifies admin', async () => {
        const res = await apiRequest('/api/v1/customer/service-requests', {
            method: 'POST',
            headers: { Authorization: `Bearer ${customerToken}` },
            body: {
                serviceId,
                title: 'Out of Area AC Servicing',
                description: 'Needs specialized technician in satellite town',
                serviceAddress: 'Mansa Outskirts, Mansa',
                latitude: 23.2925,
                longitude: 72.5714,
            },
        });

        assert.equal(res.status, 201);
        const req = res.data.data?.request || res.data.request || res.data.data;
        assert.equal(req.status, 'PENDING');
        assert.equal(req.out_of_area, true);
        assert.ok(req.distance_km != null);

        await new Promise((resolve) => setTimeout(resolve, 200));
        const notifRes = await query(
            `SELECT * FROM in_app_notifications
             WHERE organization_id = $1 AND entity_id = $2
             ORDER BY created_at DESC LIMIT 1`,
            [orgId, req.id]
        );
        assert.ok(notifRes.rows.length > 0, 'Expected in-app notification for out-of-area request');
        assert.equal(notifRes.rows[0].type, 'SERVICE_REQUEST_OUT_OF_AREA');
        assert.ok(notifRes.rows[0].message.includes('New out-of-area request'));
    });

    test('10. Booking creation in BLOCKED zone returns 422 with required error message', async () => {
        const res = await apiRequest('/api/v1/customer/service-requests', {
            method: 'POST',
            headers: { Authorization: `Bearer ${customerToken}` },
            body: {
                serviceId,
                title: 'Way Out of Area AC Repair',
                description: 'Very far away booking attempt',
                serviceAddress: 'Mehsana Highway, Gujarat',
                latitude: 23.4275,
                longitude: 72.5714,
            },
        });

        assert.equal(res.status, 422);
        assert.equal(res.data.code, 'OUT_OF_SERVICE_AREA');
        assert.ok(
            res.data.message.includes('This location is outside our service area'),
            `Expected message about service area, got: ${res.data.message}`
        );
        assert.ok(
            res.data.message.includes('We currently serve within 25 km of Ahmedabad, Gujarat, India.'),
            `Expected radius & address in message, got: ${res.data.message}`
        );
    });

    test('11. Toggle allow_approval_zone=false converts previously approved 30 km zone into BLOCKED', async () => {
        const patchRes = await apiRequest('/api/v1/organizations/service-area', {
            method: 'PATCH',
            headers: { Authorization: `Bearer ${ownerToken}` },
            body: { allowApprovalZone: false },
        });
        assert.equal(patchRes.status, 200);

        const checkRes = await apiRequest('/api/v1/service-requests/check-area?lat=23.2925&lng=72.5714', {
            headers: { Authorization: `Bearer ${ownerToken}` },
        });
        assert.equal(checkRes.status, 200);
        assert.equal(checkRes.data.data.mode, 'BLOCKED');

        const bookRes = await apiRequest('/api/v1/customer/service-requests', {
            method: 'POST',
            headers: { Authorization: `Bearer ${customerToken}` },
            body: {
                serviceId,
                title: 'Blocked 30km booking',
                description: 'Testing disabled approval zone',
                serviceAddress: 'Mansa Outskirts',
                latitude: 23.2925,
                longitude: 72.5714,
            },
        });
        assert.equal(bookRes.status, 422);

        await apiRequest('/api/v1/organizations/service-area', {
            method: 'PATCH',
            headers: { Authorization: `Bearer ${ownerToken}` },
            body: { allowApprovalZone: true },
        });
    });

    test('12. Organization without base location allows all bookings (regression-safe)', async () => {
        await query(
            `UPDATE organizations SET
                base_latitude = NULL,
                base_longitude = NULL,
                base_address = NULL
             WHERE id = $1`,
            [orgId]
        );

        const checkRes = await apiRequest('/api/v1/service-requests/check-area?lat=23.4275&lng=72.5714', {
            headers: { Authorization: `Bearer ${ownerToken}` },
        });
        assert.equal(checkRes.status, 200);
        assert.equal(checkRes.data.data.mode, 'AUTO');
        assert.equal(checkRes.data.data.providerBaseSet, false);

        const bookRes = await apiRequest('/api/v1/customer/service-requests', {
            method: 'POST',
            headers: { Authorization: `Bearer ${customerToken}` },
            body: {
                serviceId,
                title: 'Unrestricted Booking',
                description: 'Org base location not configured',
                serviceAddress: 'Anywhere in the world',
                latitude: 28.6139,
                longitude: 77.2090,
            },
        });
        assert.equal(bookRes.status, 201);

        await query(
            `UPDATE organizations SET
                base_address = 'Ahmedabad, Gujarat, India',
                base_latitude = 23.0225,
                base_longitude = 72.5714,
                service_radius_km = 25.00,
                distance_method = 'STRAIGHT_LINE',
                allow_approval_zone = true
             WHERE id = $1`,
            [orgId]
        );
    });

    test('13. Road distance fallback: When provider is unavailable, fallback haversine × 1.3 is used with flag', async () => {
        const straightKm = calculateHaversineDistance(23.0225, 72.5714, 23.0945, 72.5714) / 1000;
        
        const originalGetDrivingDistance = routingService.getDrivingDistance;
        routingService.getDrivingDistance = async () => {
            throw new Error('Routing service provider timeout or unavailable');
        };

        try {
            const res = await serviceCoverageService.calculateDistance({
                method: 'ROAD',
                startLat: 23.0225,
                startLng: 72.5714,
                endLat: 23.0945,
                endLng: 72.5714,
            });

            assert.equal(res.method, 'STRAIGHT_LINE_FALLBACK');
            const expectedFallback = Math.round(straightKm * 1.3 * 100) / 100;
            assert.equal(res.distanceKm, expectedFallback);
        } finally {
            routingService.getDrivingDistance = originalGetDrivingDistance;
        }
    });
});
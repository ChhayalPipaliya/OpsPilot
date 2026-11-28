const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const { io: ClientIo } = require('socket.io-client');
const app = require('../src/app');
const { query, closeDbPool } = require('../src/config/db');
const { closeRedisClient } = require('../src/config/redis');
const authService = require('../src/services/authService');
const customerService = require('../src/services/customerService');
const customerPortalService = require('../src/services/customerPortalService');
const technicianJobService = require('../src/services/technicianJobService');
const { initSocket } = require('../src/utils/socket');
const { calculateHaversineDistance, calculateEstimatedTravelMinutes, isValidCoordinate } = require('../src/utils/geo');
const { hashPassword } = require('../src/utils/password');

let server;
let baseUrl;
let socketUrl;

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
        return { status: response.status, data };
    }
    const text = await response.text().catch(() => '');
    return { status: response.status, text };
}

describe('STEP 5 — CUSTOMER PORTAL: LIVE TECHNICIAN LOCATION + ETA', () => {
    let org1;
    let ownerToken1;
    let adminToken1;
    let dispatcherToken1;
    let tech1;
    let tech1Token;
    let tech2;
    let tech2Token;
    let customer1;
    let customer1Token;
    let customer1b;
    let customer1bToken;
    let org2;
    let customer2;
    let customer2Token;
    let techOrg2;
    let techOrg2Token;
    let org1Services;
    let jobEnRoute;
    let jobAssigned;
    let jobUnassigned;
    let jobOnSite;
    let jobInProgress;
    let jobCompleted;
    let jobCancelled;
    let jobCustomer1b;
    let jobOrg2;

    before(async () => {
        server = http.createServer(app);
        initSocket(server);
        await new Promise((resolve) => server.listen(0, resolve));
        const port = server.address().port;
        baseUrl = `http://127.0.0.1:${port}`;
        socketUrl = `http://127.0.0.1:${port}`;

        const ts = Date.now();
        const reg1 = await authService.register({
            businessName: `Step5 HVAC Org ${ts}`,
            ownerName: 'HVAC Owner',
            email: `hvac_owner_${ts}@step5test.com`,
            phone: '+919900000001',
            password: 'Password123!',
            businessType: 'ac_hvac',
        });
        org1 = reg1.organization;
        ownerToken1 = reg1.accessToken;

        const adminPw = await hashPassword('Password123!');
        const adminUserRes = await query(
            `INSERT INTO users (organization_id, full_name, email, phone, password_hash, role, status)
             VALUES ($1, 'HVAC Admin', $2, '+919900000002', $3, 'ADMIN', 'ACTIVE') RETURNING id`,
            [org1.id, `hvac_admin_${ts}@step5test.com`, adminPw]
        );
        const adminLogin = await authService.login({
            email: `hvac_admin_${ts}@step5test.com`,
            password: 'Password123!',
        });
        adminToken1 = adminLogin.accessToken;

        const dispUserRes = await query(
            `INSERT INTO users (organization_id, full_name, email, phone, password_hash, role, status)
             VALUES ($1, 'HVAC Dispatcher', $2, '+919900000003', $3, 'DISPATCHER', 'ACTIVE') RETURNING id`,
            [org1.id, `hvac_disp_${ts}@step5test.com`, adminPw]
        );
        const dispLogin = await authService.login({
            email: `hvac_disp_${ts}@step5test.com`,
            password: 'Password123!',
        });
        dispatcherToken1 = dispLogin.accessToken;

        const tech1UserRes = await query(
            `INSERT INTO users (organization_id, full_name, email, phone, password_hash, role, status)
             VALUES ($1, 'Ramesh Tech', $2, '+919876543210', $3, 'TECHNICIAN', 'ACTIVE') RETURNING id`,
            [org1.id, `hvac_tech1_${ts}@step5test.com`, adminPw]
        );
        const tech1Rec = await query(
            `INSERT INTO technicians (organization_id, user_id, name, phone, email, status)
             VALUES ($1, $2, 'Ramesh Tech', '+919876543210', $3, 'available') RETURNING id`,
            [org1.id, tech1UserRes.rows[0].id, `hvac_tech1_${ts}@step5test.com`]
        );
        tech1 = { id: tech1Rec.rows[0].id, userId: tech1UserRes.rows[0].id };
        const tech1Login = await authService.login({
            email: `hvac_tech1_${ts}@step5test.com`,
            password: 'Password123!',
        });
        tech1Token = tech1Login.accessToken;

        const tech2UserRes = await query(
            `INSERT INTO users (organization_id, full_name, email, phone, password_hash, role, status)
             VALUES ($1, 'Suresh Tech', $2, '+919876543211', $3, 'TECHNICIAN', 'ACTIVE') RETURNING id`,
            [org1.id, `hvac_tech2_${ts}@step5test.com`, adminPw]
        );
        const tech2Rec = await query(
            `INSERT INTO technicians (organization_id, user_id, name, phone, email, status)
             VALUES ($1, $2, 'Suresh Tech', '+919876543211', $3, 'available') RETURNING id`,
            [org1.id, tech2UserRes.rows[0].id, `hvac_tech2_${ts}@step5test.com`]
        );
        tech2 = { id: tech2Rec.rows[0].id, userId: tech2UserRes.rows[0].id };
        const tech2Login = await authService.login({
            email: `hvac_tech2_${ts}@step5test.com`,
            password: 'Password123!',
        });
        tech2Token = tech2Login.accessToken;

        customer1 = await customerService.createCustomer({
            organizationId: org1.id,
            data: {
                name: 'Priya Sharma',
                email: `priya_${ts}@step5cust.com`,
                phone: '+919811122233',
                addressLine1: 'B-12 Sea View Apartments, Bandra West',
                city: 'Mumbai',
                state: 'Maharashtra',
                postalCode: '400050',
                customerType: 'RESIDENTIAL',
            },
        });
        await customerPortalService.createPortalAccount({
            organizationId: org1.id,
            customerId: customer1.id,
            email: `priya_${ts}@step5cust.com`,
            password: 'CustomerPass123!',
        });
        const c1Login = await customerPortalService.login({
            email: `priya_${ts}@step5cust.com`,
            password: 'CustomerPass123!',
            organizationId: org1.id,
        });
        customer1Token = c1Login.accessToken;

        customer1b = await customerService.createCustomer({
            organizationId: org1.id,
            data: {
                name: 'Amit Verma',
                email: `amit_${ts}@step5cust.com`,
                phone: '+919811122244',
                addressLine1: 'C-404 Sunshine Towers, Andheri East',
                city: 'Mumbai',
                state: 'Maharashtra',
                postalCode: '400069',
                customerType: 'RESIDENTIAL',
            },
        });
        await customerPortalService.createPortalAccount({
            organizationId: org1.id,
            customerId: customer1b.id,
            email: `amit_${ts}@step5cust.com`,
            password: 'CustomerPass123!',
        });
        const c1bLogin = await customerPortalService.login({
            email: `amit_${ts}@step5cust.com`,
            password: 'CustomerPass123!',
            organizationId: org1.id,
        });
        customer1bToken = c1bLogin.accessToken;

        const reg2 = await authService.register({
            businessName: `Step5 Solar Org ${ts}`,
            ownerName: 'Solar Owner',
            email: `solar_owner_${ts}@step5test.com`,
            phone: '+919900010001',
            password: 'Password123!',
            businessType: 'solar',
        });
        org2 = reg2.organization;

        const techOrg2UserRes = await query(
            `INSERT INTO users (organization_id, full_name, email, phone, password_hash, role, status)
             VALUES ($1, 'Solar Tech', $2, '+919876543299', $3, 'TECHNICIAN', 'ACTIVE') RETURNING id`,
            [org2.id, `solar_tech_${ts}@step5test.com`, adminPw]
        );
        const techOrg2Rec = await query(
            `INSERT INTO technicians (organization_id, user_id, name, phone, email, status)
             VALUES ($1, $2, 'Solar Tech', '+919876543299', $3, 'available') RETURNING id`,
            [org2.id, techOrg2UserRes.rows[0].id, `solar_tech_${ts}@step5test.com`]
        );
        techOrg2 = { id: techOrg2Rec.rows[0].id, userId: techOrg2UserRes.rows[0].id };
        const techOrg2Login = await authService.login({
            email: `solar_tech_${ts}@step5test.com`,
            password: 'Password123!',
        });
        techOrg2Token = techOrg2Login.accessToken;

        customer2 = await customerService.createCustomer({
            organizationId: org2.id,
            data: {
                name: 'Rajesh Nair',
                email: `rajesh_${ts}@step5solar.com`,
                phone: '+919822233344',
                addressLine1: 'Villa 14, Indiranagar',
                city: 'Bengaluru',
                state: 'Karnataka',
                postalCode: '560038',
                customerType: 'COMMERCIAL',
            },
        });
        await customerPortalService.createPortalAccount({
            organizationId: org2.id,
            customerId: customer2.id,
            email: `rajesh_${ts}@step5solar.com`,
            password: 'CustomerPass123!',
        });
        const c2Login = await customerPortalService.login({
            email: `rajesh_${ts}@step5solar.com`,
            password: 'CustomerPass123!',
            organizationId: org2.id,
        });
        customer2Token = c2Login.accessToken;

        const srvRes = await query(
            `SELECT s.id, s.name FROM services s
             JOIN organizations o ON o.business_type_id = s.business_type_id
             WHERE o.id = $1 LIMIT 2`,
            [org1.id]
        );
        org1Services = srvRes.rows;

        const jobEnRouteRes = await query(
            `INSERT INTO jobs (
                organization_id, customer_id, technician_id, service_id,
                job_number, status, priority, title, description,
                service_latitude, service_longitude, scheduled_at, created_at, updated_at
            ) VALUES ($1, $2, $3, $4, $5, 'EN_ROUTE', 'HIGH', 'AC Repair - Urgent Cooling Leak', 'Compressor issue', 19.0596, 72.8295, NOW(), NOW(), NOW())
            RETURNING *`,
            [org1.id, customer1.id, tech1.id, org1Services[0]?.id || null, `JOB-${ts}-ENROUTE`]
        );
        jobEnRoute = jobEnRouteRes.rows[0];

        await query(
            `INSERT INTO job_location_events (
                organization_id, job_id, technician_id, event_type, latitude, longitude, accuracy_meters, captured_at
             ) VALUES ($1, $2, $3, 'EN_ROUTE', 19.0300, 72.8400, 10.0, NOW() - INTERVAL '30 seconds')`,
            [org1.id, jobEnRoute.id, tech1.id]
        );

        const jobAssignedRes = await query(
            `INSERT INTO jobs (
                organization_id, customer_id, technician_id, service_id,
                job_number, status, priority, title, scheduled_at, service_latitude, service_longitude
            ) VALUES ($1, $2, $3, $4, $5, 'ASSIGNED', 'MEDIUM', 'Routine Maintenance', NOW() + INTERVAL '1 day', 19.0596, 72.8295)
            RETURNING *`,
            [org1.id, customer1.id, tech1.id, org1Services[0]?.id || null, `JOB-${ts}-ASSIGNED`]
        );
        jobAssigned = jobAssignedRes.rows[0];

        const jobUnassignedRes = await query(
            `INSERT INTO jobs (
                organization_id, customer_id, technician_id, service_id,
                job_number, status, priority, title
            ) VALUES ($1, $2, NULL, $3, $4, 'NEW', 'MEDIUM', 'New Request Job')
            RETURNING *`,
            [org1.id, customer1.id, org1Services[0]?.id || null, `JOB-${ts}-UNASSIGNED`]
        );
        jobUnassigned = jobUnassignedRes.rows[0];

        const jobOnSiteRes = await query(
            `INSERT INTO jobs (
                organization_id, customer_id, technician_id, service_id,
                job_number, status, priority, title, service_latitude, service_longitude
            ) VALUES ($1, $2, $3, $4, $5, 'ON_SITE', 'HIGH', 'Coil Replacement', 19.0596, 72.8295)
            RETURNING *`,
            [org1.id, customer1.id, tech1.id, org1Services[0]?.id || null, `JOB-${ts}-ONSITE`]
        );
        jobOnSite = jobOnSiteRes.rows[0];

        const jobInProgressRes = await query(
            `INSERT INTO jobs (
                organization_id, customer_id, technician_id, service_id,
                job_number, status, priority, title, service_latitude, service_longitude
            ) VALUES ($1, $2, $3, $4, $5, 'IN_PROGRESS', 'HIGH', 'Filter Overhaul', 19.0596, 72.8295)
            RETURNING *`,
            [org1.id, customer1.id, tech1.id, org1Services[0]?.id || null, `JOB-${ts}-INPROGRESS`]
        );
        jobInProgress = jobInProgressRes.rows[0];

        const jobCompletedRes = await query(
            `INSERT INTO jobs (
                organization_id, customer_id, technician_id, service_id,
                job_number, status, priority, title
            ) VALUES ($1, $2, $3, $4, $5, 'COMPLETED', 'MEDIUM', 'Serviced AC')
            RETURNING *`,
            [org1.id, customer1.id, tech1.id, org1Services[0]?.id || null, `JOB-${ts}-COMPLETED`]
        );
        jobCompleted = jobCompletedRes.rows[0];

        const jobCancelledRes = await query(
            `INSERT INTO jobs (
                organization_id, customer_id, technician_id, service_id,
                job_number, status, priority, title
            ) VALUES ($1, $2, $3, $4, $5, 'CANCELLED', 'LOW', 'Cancelled Consultation')
            RETURNING *`,
            [org1.id, customer1.id, tech1.id, org1Services[0]?.id || null, `JOB-${ts}-CANCELLED`]
        );
        jobCancelled = jobCancelledRes.rows[0];

        const jobCust1bRes = await query(
            `INSERT INTO jobs (
                organization_id, customer_id, technician_id, service_id,
                job_number, status, priority, title
            ) VALUES ($1, $2, $3, $4, $5, 'EN_ROUTE', 'MEDIUM', 'Customer 1b Job')
            RETURNING *`,
            [org1.id, customer1b.id, tech2.id, org1Services[0]?.id || null, `JOB-${ts}-CUST1B`]
        );
        jobCustomer1b = jobCust1bRes.rows[0];

        const jobOrg2Res = await query(
            `INSERT INTO jobs (
                organization_id, customer_id, technician_id,
                job_number, status, priority, title
            ) VALUES ($1, $2, $3, $4, 'EN_ROUTE', 'HIGH', 'Tenant 2 Solar Job')
            RETURNING *`,
            [org2.id, customer2.id, techOrg2.id, `JOB-${ts}-ORG2`]
        );
        jobOrg2 = jobOrg2Res.rows[0];
    });

    after(async () => {
        if (server) {
            await new Promise((resolve) => server.close(resolve));
        }
        await closeRedisClient();
        await closeDbPool();
    });

    test('1. Customer can request tracking for own EN_ROUTE job', async () => {
        const res = await apiRequest(`/api/v1/customer/jobs/${jobEnRoute.id}/tracking`, {
            headers: { Authorization: `Bearer ${customer1Token}` },
        });

        assert.strictEqual(res.status, 200);
        assert.strictEqual(res.data.success, true);
        const tracking = res.data.data;
        assert.strictEqual(tracking.jobId, jobEnRoute.id);
        assert.strictEqual(tracking.status, 'EN_ROUTE');
        assert.strictEqual(tracking.trackingAvailable, true);
        assert.ok(tracking.technician);
        assert.strictEqual(tracking.technician.name, 'Ramesh Tech');
        assert.ok(tracking.technicianLocation);
        assert.strictEqual(typeof tracking.technicianLocation.latitude, 'number');
        assert.strictEqual(typeof tracking.technicianLocation.longitude, 'number');
        assert.ok(tracking.serviceLocation);
        assert.strictEqual(typeof tracking.distanceMeters, 'number');
        assert.ok(tracking.distanceMeters > 0);
        assert.strictEqual(typeof tracking.etaMinutes, 'number');
        assert.strictEqual(tracking.etaSource, 'ESTIMATE');
    });

    test('2. Customer cannot track another customer\'s job (404)', async () => {
        const res = await apiRequest(`/api/v1/customer/jobs/${jobCustomer1b.id}/tracking`, {
            headers: { Authorization: `Bearer ${customer1Token}` },
        });

        assert.strictEqual(res.status, 404);
        assert.strictEqual(res.data.success, false);
    });

    test('3. Customer cannot track another tenant\'s job (404)', async () => {
        const res = await apiRequest(`/api/v1/customer/jobs/${jobOrg2.id}/tracking`, {
            headers: { Authorization: `Bearer ${customer1Token}` },
        });

        assert.strictEqual(res.status, 404);
        assert.strictEqual(res.data.success, false);
    });

    test('4. customerId spoofing blocked (query / body customerId ignored)', async () => {
        const res = await apiRequest(
            `/api/v1/customer/jobs/${jobCustomer1b.id}/tracking?customerId=${customer1b.id}`,
            {
                headers: { Authorization: `Bearer ${customer1Token}` },
            }
        );

        assert.strictEqual(res.status, 404);
    });

    test('5. organizationId spoofing blocked', async () => {
        const res = await apiRequest(
            `/api/v1/customer/jobs/${jobOrg2.id}/tracking?organizationId=${org2.id}`,
            {
                headers: { Authorization: `Bearer ${customer1Token}` },
            }
        );

        assert.strictEqual(res.status, 404);
    });

    test('6. Non-CUSTOMER roles (OWNER, ADMIN, DISPATCHER, TECHNICIAN) blocked (403)', async () => {
        for (const [role, token] of [
            ['OWNER', ownerToken1],
            ['ADMIN', adminToken1],
            ['DISPATCHER', dispatcherToken1],
            ['TECHNICIAN', tech1Token],
        ]) {
            const res = await apiRequest(`/api/v1/customer/jobs/${jobEnRoute.id}/tracking`, {
                headers: { Authorization: `Bearer ${token}` },
            });
            assert.strictEqual(res.status, 403, `Role ${role} should be blocked with 403`);
        }
    });

    test('7. Unauthenticated user blocked (401)', async () => {
        const res = await apiRequest(`/api/v1/customer/jobs/${jobEnRoute.id}/tracking`);
        assert.strictEqual(res.status, 401);
    });

    test('8. Unassigned job has trackingAvailable=false (TECHNICIAN_NOT_ASSIGNED)', async () => {
        const res = await apiRequest(`/api/v1/customer/jobs/${jobUnassigned.id}/tracking`, {
            headers: { Authorization: `Bearer ${customer1Token}` },
        });

        assert.strictEqual(res.status, 200);
        assert.strictEqual(res.data.data.trackingAvailable, false);
        assert.strictEqual(res.data.data.reason, 'TECHNICIAN_NOT_ASSIGNED');
        assert.strictEqual(res.data.data.technicianLocation, undefined);
    });

    test('9. ASSIGNED job has tracking unavailable (no location exposed)', async () => {
        const res = await apiRequest(`/api/v1/customer/jobs/${jobAssigned.id}/tracking`, {
            headers: { Authorization: `Bearer ${customer1Token}` },
        });

        assert.strictEqual(res.status, 200);
        assert.strictEqual(res.data.data.trackingAvailable, false);
        assert.strictEqual(res.data.data.status, 'ASSIGNED');
        assert.strictEqual(res.data.data.technicianLocation, undefined);
        assert.ok(res.data.data.technician);
        assert.strictEqual(res.data.data.technician.name, 'Ramesh Tech');
    });

    test('10. EN_ROUTE job exposes latest valid technician location', async () => {
        await query(
            `INSERT INTO job_location_events (
                organization_id, job_id, technician_id, event_type, latitude, longitude, accuracy_meters, captured_at
             ) VALUES ($1, $2, $3, 'EN_ROUTE', 19.0450, 72.8350, 8.0, NOW())`,
            [org1.id, jobEnRoute.id, tech1.id]
        );

        const res = await apiRequest(`/api/v1/customer/jobs/${jobEnRoute.id}/tracking`, {
            headers: { Authorization: `Bearer ${customer1Token}` },
        });

        assert.strictEqual(res.status, 200);
        const loc = res.data.data.technicianLocation;
        assert.strictEqual(parseFloat(loc.latitude.toFixed(4)), 19.045);
        assert.strictEqual(parseFloat(loc.longitude.toFixed(4)), 72.835);
        assert.strictEqual(loc.isStale, false);
    });

    test('11. ON_SITE hides technician location with message "Technician has arrived"', async () => {
        const res = await apiRequest(`/api/v1/customer/jobs/${jobOnSite.id}/tracking`, {
            headers: { Authorization: `Bearer ${customer1Token}` },
        });

        assert.strictEqual(res.status, 200);
        assert.strictEqual(res.data.data.trackingAvailable, false);
        assert.strictEqual(res.data.data.status, 'ON_SITE');
        assert.strictEqual(res.data.data.message, 'Technician has arrived');
        assert.strictEqual(res.data.data.technicianLocation, undefined);
    });

    test('12. IN_PROGRESS hides technician location', async () => {
        const res = await apiRequest(`/api/v1/customer/jobs/${jobInProgress.id}/tracking`, {
            headers: { Authorization: `Bearer ${customer1Token}` },
        });

        assert.strictEqual(res.status, 200);
        assert.strictEqual(res.data.data.trackingAvailable, false);
        assert.strictEqual(res.data.data.status, 'IN_PROGRESS');
        assert.strictEqual(res.data.data.technicianLocation, undefined);
    });

    test('13. COMPLETED hides technician location', async () => {
        const res = await apiRequest(`/api/v1/customer/jobs/${jobCompleted.id}/tracking`, {
            headers: { Authorization: `Bearer ${customer1Token}` },
        });

        assert.strictEqual(res.status, 200);
        assert.strictEqual(res.data.data.trackingAvailable, false);
        assert.strictEqual(res.data.data.status, 'COMPLETED');
        assert.strictEqual(res.data.data.technicianLocation, undefined);
    });

    test('14. CANCELLED hides technician location', async () => {
        const res = await apiRequest(`/api/v1/customer/jobs/${jobCancelled.id}/tracking`, {
            headers: { Authorization: `Bearer ${customer1Token}` },
        });

        assert.strictEqual(res.status, 200);
        assert.strictEqual(res.data.data.trackingAvailable, false);
        assert.strictEqual(res.data.data.status, 'CANCELLED');
        assert.strictEqual(res.data.data.technicianLocation, undefined);
    });

    test('15. Invalid latitude rejected/ignored', async () => {
        assert.strictEqual(isValidCoordinate(95.0, 72.8295), false);
        assert.strictEqual(isValidCoordinate(-95.0, 72.8295), false);
        assert.strictEqual(isValidCoordinate('invalid', 72.8295), false);

        const res = await apiRequest(`/api/v1/jobs/${jobEnRoute.id}/location-events`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${tech1Token}` },
            body: {
                latitude: 195.0,
                longitude: 72.8295,
                eventType: 'EN_ROUTE',
            },
        });
        assert.strictEqual(res.status, 400);
    });

    test('16. Invalid longitude rejected/ignored', async () => {
        assert.strictEqual(isValidCoordinate(19.0596, 185.0), false);
        assert.strictEqual(isValidCoordinate(19.0596, -185.0), false);
        assert.strictEqual(isValidCoordinate(19.0596, NaN), false);

        const res = await apiRequest(`/api/v1/jobs/${jobEnRoute.id}/location-events`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${tech1Token}` },
            body: {
                latitude: 19.0596,
                longitude: 272.8295,
                eventType: 'EN_ROUTE',
            },
        });
        assert.strictEqual(res.status, 400);
    });

    test('17. Stale location handled correctly (isStale: true when > max age)', async () => {
        const staleJobRes = await query(
            `INSERT INTO jobs (
                organization_id, customer_id, technician_id,
                job_number, status, title, service_latitude, service_longitude
            ) VALUES ($1, $2, $3, $4, 'EN_ROUTE', 'Stale Test Job', 19.0596, 72.8295)
            RETURNING *`,
            [org1.id, customer1.id, tech1.id, `JOB-STALE-${Date.now()}`]
        );
        const staleJob = staleJobRes.rows[0];

        await query(
            `INSERT INTO job_location_events (
                organization_id, job_id, technician_id, event_type, latitude, longitude, captured_at
            ) VALUES ($1, $2, $3, 'EN_ROUTE', 19.0400, 72.8300, NOW() - INTERVAL '10 minutes')`,
            [org1.id, staleJob.id, tech1.id]
        );

        const res = await apiRequest(`/api/v1/customer/jobs/${staleJob.id}/tracking`, {
            headers: { Authorization: `Bearer ${customer1Token}` },
        });

        assert.strictEqual(res.status, 200);
        assert.strictEqual(res.data.data.technicianLocation.isStale, true);
    });

    test('18. Distance calculation is correct using Haversine formula', () => {
        const distance = calculateHaversineDistance(19.0596, 72.8295, 19.0178, 72.8478);
        assert.ok(distance > 4800 && distance < 5200, `Expected distance ~5000m, got ${distance}m`);

        const zeroDist = calculateHaversineDistance(19.0596, 72.8295, 19.0596, 72.8295);
        assert.strictEqual(zeroDist, 0);
    });

    test('19. ETA calculation/source is clearly identified as ESTIMATE', () => {
        const eta5m = calculateEstimatedTravelMinutes(2500, 30);
        assert.strictEqual(eta5m, 5);

        const eta0 = calculateEstimatedTravelMinutes(0, 30);
        assert.strictEqual(eta0, 0);

        const etaShort = calculateEstimatedTravelMinutes(100, 30);
        assert.strictEqual(etaShort, 1);
    });

    test('20. Technician can update assigned job location', async () => {
        const res = await apiRequest(`/api/v1/jobs/${jobEnRoute.id}/location-events`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${tech1Token}` },
            body: {
                latitude: 19.0500,
                longitude: 72.8300,
                accuracyMeters: 5.5,
                eventType: 'EN_ROUTE',
            },
        });

        assert.strictEqual(res.status, 201);
        assert.strictEqual(res.data.success, true);
        assert.strictEqual(parseFloat(res.data.data.latitude), 19.05);
    });

    test('21. Technician cannot update another technician\'s job (403)', async () => {
        const res = await apiRequest(`/api/v1/jobs/${jobCustomer1b.id}/location-events`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${tech1Token}` },
            body: {
                latitude: 19.0500,
                longitude: 72.8300,
                eventType: 'EN_ROUTE',
            },
        });

        assert.strictEqual(res.status, 403);
    });

    test('22. Technician cannot update another tenant\'s job (404)', async () => {
        const res = await apiRequest(`/api/v1/jobs/${jobOrg2.id}/location-events`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${tech1Token}` },
            body: {
                latitude: 19.0500,
                longitude: 72.8300,
                eventType: 'EN_ROUTE',
            },
        });

        assert.strictEqual(res.status, 404);
    });

    test('23. Completed job cannot receive tracking updates (400)', async () => {
        const res = await apiRequest(`/api/v1/jobs/${jobCompleted.id}/location-events`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${tech1Token}` },
            body: {
                latitude: 19.0500,
                longitude: 72.8300,
                eventType: 'EN_ROUTE',
            },
        });

        assert.strictEqual(res.status, 400);
    });

    test('24. ON_SITE job cannot send EN_ROUTE location updates (400)', async () => {
        const res = await apiRequest(`/api/v1/jobs/${jobOnSite.id}/location-events`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${tech1Token}` },
            body: {
                latitude: 19.0500,
                longitude: 72.8300,
                eventType: 'EN_ROUTE',
            },
        });

        assert.strictEqual(res.status, 400);
    });

    test('25. Socket room authorization prevents cross-customer access', async () => {
        const clientSocket = ClientIo(socketUrl, {
            auth: { token: customer1Token },
            transports: ['websocket'],
        });

        await new Promise((resolve) => clientSocket.on('connect', resolve));

        const joinResult = await new Promise((resolve) => {
            clientSocket.emit('join_job_tracking', { jobId: jobCustomer1b.id }, resolve);
        });

        assert.strictEqual(joinResult.success, false);
        assert.ok(joinResult.error);

        clientSocket.disconnect();
    });

    test('26. Cross-tenant socket room access blocked', async () => {
        const clientSocket = ClientIo(socketUrl, {
            auth: { token: customer1Token },
            transports: ['websocket'],
        });

        await new Promise((resolve) => clientSocket.on('connect', resolve));

        const joinResult = await new Promise((resolve) => {
            clientSocket.emit('join_job_tracking', { jobId: jobOrg2.id }, resolve);
        });

        assert.strictEqual(joinResult.success, false);

        clientSocket.disconnect();
    });

    test('27. Location updates delivered only to authorized job subscribers', async () => {
        const authorizedSocket = ClientIo(socketUrl, {
            auth: { token: customer1Token },
            transports: ['websocket'],
        });

        await new Promise((resolve) => authorizedSocket.on('connect', resolve));

        const joinRes = await new Promise((resolve) => {
            authorizedSocket.emit('join_job_tracking', { jobId: jobEnRoute.id }, resolve);
        });
        assert.strictEqual(joinRes.success, true);

        const receivedPromise = new Promise((resolve) => {
            authorizedSocket.once('job.tracking.updated', (payload) => {
                resolve(payload);
            });
        });

        await apiRequest(`/api/v1/jobs/${jobEnRoute.id}/location-events`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${tech1Token}` },
            body: {
                latitude: 19.0550,
                longitude: 72.8310,
                eventType: 'EN_ROUTE',
            },
        });

        const receivedPayload = await Promise.race([
            receivedPromise,
            new Promise((_, reject) => setTimeout(() => reject(new Error('Socket timeout')), 4000)),
        ]);

        assert.ok(receivedPayload);
        assert.strictEqual(receivedPayload.jobId, jobEnRoute.id);
        assert.strictEqual(receivedPayload.status, 'EN_ROUTE');
        assert.strictEqual(receivedPayload.trackingAvailable, true);

        authorizedSocket.disconnect();
    });

    test('28. Customer receives stop event when job transitions to ON_SITE', async () => {
        const transitionJobRes = await query(
            `INSERT INTO jobs (
                organization_id, customer_id, technician_id,
                job_number, status, title, service_latitude, service_longitude
            ) VALUES ($1, $2, $3, $4, 'EN_ROUTE', 'Transition Test Job', 19.0596, 72.8295)
            RETURNING *`,
            [org1.id, customer1.id, tech1.id, `JOB-TRANS-${Date.now()}`]
        );
        const transitionJob = transitionJobRes.rows[0];

        const socketClient = ClientIo(socketUrl, {
            auth: { token: customer1Token },
            transports: ['websocket'],
        });
        await new Promise((resolve) => socketClient.on('connect', resolve));

        await new Promise((resolve) => {
            socketClient.emit('join_job_tracking', { jobId: transitionJob.id }, resolve);
        });

        const stopPromise = new Promise((resolve) => {
            socketClient.once('job.tracking.stopped', (data) => resolve(data));
        });

        await apiRequest(`/api/v1/jobs/${transitionJob.id}/location-events`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${tech1Token}` },
            body: {
                latitude: 19.0596,
                longitude: 72.8295,
                eventType: 'ARRIVAL',
            },
        });

        const stoppedData = await Promise.race([
            stopPromise,
            new Promise((_, reject) => setTimeout(() => reject(new Error('Stop timeout')), 4000)),
        ]);

        assert.ok(stoppedData);
        assert.strictEqual(stoppedData.jobId, transitionJob.id);
        assert.strictEqual(stoppedData.status, 'ON_SITE');
        assert.strictEqual(stoppedData.trackingAvailable, false);

        socketClient.disconnect();
    });

    test('29. No sensitive technician or internal data leaked in tracking payload', async () => {
        const res = await apiRequest(`/api/v1/customer/jobs/${jobEnRoute.id}/tracking`, {
            headers: { Authorization: `Bearer ${customer1Token}` },
        });

        assert.strictEqual(res.status, 200);
        const data = res.data.data;

        assert.strictEqual(data.technician.password, undefined);
        assert.strictEqual(data.technician.password_hash, undefined);
        assert.strictEqual(data.technician.email, undefined);
        assert.strictEqual(data.technician.user_id, undefined);
        assert.strictEqual(data.token, undefined);
        assert.strictEqual(data.accessToken, undefined);
        assert.strictEqual(data.refreshToken, undefined);
    });

    test('30. Step 4 My Jobs API still works without regressions', async () => {
        const listRes = await apiRequest('/api/v1/customer/jobs', {
            headers: { Authorization: `Bearer ${customer1Token}` },
        });
        assert.strictEqual(listRes.status, 200);
        assert.ok(Array.isArray(listRes.data.data.items));
        assert.ok(listRes.data.data.items.length >= 1);

        const detailRes = await apiRequest(`/api/v1/customer/jobs/${jobEnRoute.id}`, {
            headers: { Authorization: `Bearer ${customer1Token}` },
        });
        assert.strictEqual(detailRes.status, 200);
        assert.strictEqual(detailRes.data.data.job.id, jobEnRoute.id);
    });
});
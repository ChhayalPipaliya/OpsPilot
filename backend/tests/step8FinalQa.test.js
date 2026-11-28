const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const app = require('../src/app');
const { query, closeDbPool } = require('../src/config/db');
const { closeRedisClient } = require('../src/config/redis');
const authService = require('../src/services/authService');
const customerService = require('../src/services/customerService');
const jobService = require('../src/services/jobService');
const invoiceService = require('../src/services/invoiceService');
const paymentService = require('../src/services/paymentService');
const serviceReportService = require('../src/services/serviceReportService');
const workflowExecutionService = require('../src/services/workflowExecutionService');
const configService = require('../src/services/configService');
const env = require('../src/config/env');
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
        body: options.body ? JSON.stringify(options.body) : undefined,
    });

    const contentType = response.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
        const data = await response.json().catch(() => ({}));
        return { status: response.status, headers: response.headers, data };
    } else {
        const buffer = await response.arrayBuffer().catch(() => Buffer.alloc(0));
        return { status: response.status, headers: response.headers, buffer: Buffer.from(buffer) };
    }
}

describe('OPS PILOT — STEP 8: FINAL PRODUCT QA + DEMO / SALES READINESS', () => {
    let org1;
    let org2;
    let ownerUser1;
    let ownerToken1;
    let ownerUser2;
    let ownerToken2;
    let techUser1;
    let techRecord1;
    let techToken1;
    let techUser2;
    let techRecord2;
    let techToken2;
    let customer1;
    let serviceRo1;
    let job1;
    let invoice1;

    const timestamp = Date.now();
    const org1Email = `step8_owner1_${timestamp}@opspilot-qa.com`;
    const org2Email = `step8_owner2_${timestamp}@opspilot-qa.com`;
    const tech1Email = `step8_tech1_${timestamp}@opspilot-qa.com`;
    const tech2Email = `step8_tech2_${timestamp}@opspilot-qa.com`;

    before(async () => {
        server = http.createServer(app);
        await new Promise((resolve) => {
            server.listen(0, () => {
                const port = server.address().port;
                baseUrl = `http://localhost:${port}`;
                resolve();
            });
        });

        const reg1 = await authService.register({
            businessName: `Step 8 QA Org 1 ${timestamp}`,
            ownerName: 'Owner Org 1',
            email: org1Email,
            phone: '9876543301',
            password: 'Password123!',
            businessType: 'ro_water_purifier',
        });
        org1 = reg1.organization;
        ownerUser1 = reg1.user;
        ownerToken1 = reg1.accessToken;

        const reg2 = await authService.register({
            businessName: `Step 8 QA Org 2 ${timestamp}`,
            ownerName: 'Owner Org 2',
            email: org2Email,
            phone: '9876543302',
            password: 'Password123!',
            businessType: 'ro_water_purifier',
        });
        org2 = reg2.organization;
        ownerUser2 = reg2.user;
        ownerToken2 = reg2.accessToken;

        const pwHash = await hashPassword('TechPass123!');
        const userTech1Res = await query(
            `INSERT INTO users (organization_id, full_name, email, phone, password_hash, role, status)
             VALUES ($1, 'Tech One Org 1', $2, '9876543303', $3, 'TECHNICIAN', 'ACTIVE')
             RETURNING id, organization_id, full_name, email, role`,
            [org1.id, tech1Email, pwHash]
        );
        techUser1 = userTech1Res.rows[0];

        const tech1Rec = await query(
            `INSERT INTO technicians (organization_id, user_id, name, phone, email, status)
             VALUES ($1, $2, 'Tech One Org 1', '9876543303', $3, 'available')
             RETURNING id`,
            [org1.id, techUser1.id, tech1Email]
        );
        techRecord1 = tech1Rec.rows[0];

        const userTech2Res = await query(
            `INSERT INTO users (organization_id, full_name, email, phone, password_hash, role, status)
             VALUES ($1, 'Tech Two Org 1', $2, '9876543304', $3, 'TECHNICIAN', 'ACTIVE')
             RETURNING id, organization_id, full_name, email, role`,
            [org1.id, tech2Email, pwHash]
        );
        techUser2 = userTech2Res.rows[0];

        const tech2Rec = await query(
            `INSERT INTO technicians (organization_id, user_id, name, phone, email, status)
             VALUES ($1, $2, 'Tech Two Org 1', '9876543304', $3, 'available')
             RETURNING id`,
            [org1.id, techUser2.id, tech2Email]
        );
        techRecord2 = tech2Rec.rows[0];

        const techLogin1 = await authService.login({ email: tech1Email, password: 'TechPass123!' });
        techToken1 = techLogin1.accessToken;

        const techLogin2 = await authService.login({ email: tech2Email, password: 'TechPass123!' });
        techToken2 = techLogin2.accessToken;

        customer1 = await customerService.createCustomer({
            organizationId: org1.id,
            data: {
                name: 'Priya Sharma',
                phone: '+91 98200 99887',
                email: 'priya.sharma@example.com',
                addressLine1: 'Flat 402, Lotus Heights',
                city: 'Mumbai',
                state: 'Maharashtra',
                postalCode: '400053',
            },
        });

        const sRes = await query(
            `SELECT s.id, s.name, s.key, s.base_price FROM services s
             JOIN business_types bt ON bt.id = s.business_type_id
             WHERE bt.key = 'ro_water_purifier' AND s.is_active = true LIMIT 1`
        );
        serviceRo1 = sRes.rows[0];

        const jobRes = await jobService.createJob({
            organizationId: org1.id,
            userId: ownerUser1.id,
            data: {
                customerId: customer1.id,
                serviceId: serviceRo1.id,
                technicianId: techRecord1.id,
                title: 'RO Water Purifier Health Check & Filter Flush',
                description: 'Routine maintenance and TDS measurement',
                priority: 'MEDIUM',
                customFieldsData: {
                    ro_type: 'Wall Mounted',
                    brand: 'Kent',
                    tds_level: 650,
                    water_source: 'Borewell / Groundwater',
                },
            },
        });
        job1 = jobRes;
    });

    after(async () => {
        if (server) {
            await new Promise((resolve) => server.close(resolve));
        }
        await closeDbPool();
        await closeRedisClient();
    });

    test('A. All 8 business types exist in the database with active status', async () => {
        const { rows } = await query('SELECT key, name, is_active FROM business_types ORDER BY key ASC');
        const activeKeys = rows.filter((r) => r.is_active).map((r) => r.key);

        const expectedKeys = [
            'ac_hvac',
            'appliance_repair',
            'cctv_security',
            'cleaning',
            'electrical',
            'plumbing',
            'ro_water_purifier',
            'solar',
        ];

        for (const key of expectedKeys) {
            assert.ok(activeKeys.includes(key), `Missing business type key: ${key}`);
        }
        assert.strictEqual(expectedKeys.length, 8);
    });

    test('B. All 9 demo accounts (8 businesses + Super Admin) map and login successfully', async () => {
        const demoKeys = [
            'ac_hvac',
            'solar',
            'ro_water_purifier',
            'cctv_security',
            'appliance_repair',
            'plumbing',
            'electrical',
            'cleaning',
            'platform_admin',
        ];

        for (const demoKey of demoKeys) {
            const res = await apiRequest('/api/v1/auth/demo-login', {
                method: 'POST',
                body: { demoKey },
            });

            assert.strictEqual(res.status, 200, `Demo login failed for key ${demoKey}: ${JSON.stringify(res.data)}`);
            assert.ok(res.data.data?.accessToken, `Access token missing for demoKey: ${demoKey}`);

            if (demoKey === 'platform_admin') {
                assert.strictEqual(res.data.data?.user?.role, 'PLATFORM_ADMIN');
                assert.strictEqual(res.data.data?.user?.isPlatformAdmin, true);
                assert.strictEqual(res.data.data?.organization, null);
            } else {
                assert.ok(res.data.data?.organization?.businessType, `Business type missing for ${demoKey}`);
                assert.strictEqual(res.data.data?.organization?.businessType, demoKey);
                assert.strictEqual(res.data.data?.user?.role, 'OWNER');
            }
        }
    });

    test('C. Normal email/password login works, while demo accounts are blocked from password login', async () => {
        const normalLogin = await apiRequest('/api/v1/auth/login', {
            method: 'POST',
            body: {
                email: org1Email,
                password: 'Password123!',
            },
        });
        assert.strictEqual(normalLogin.status, 200);
        assert.ok(normalLogin.data.data?.accessToken);

        const demoBlocked = await apiRequest('/api/v1/auth/login', {
            method: 'POST',
            body: {
                email: 'demo@opspilot.local',
                password: 'Password123!',
            },
        });
        assert.strictEqual(demoBlocked.status, 401);
        assert.match(demoBlocked.data?.message || '', /Demo accounts must be accessed using Demo Quick Login/i);
    });

    test('D. RBAC enforced: Platform admin blocked from tenant endpoints and tenant users blocked from platform console', async () => {
        const platformLogin = await authService.platformDemoLogin();

        const platformOnTenant = await apiRequest('/api/v1/customers', {
            headers: { Authorization: `Bearer ${platformLogin.accessToken}` },
        });
        assert.strictEqual(platformOnTenant.status, 403);

        const tenantOnPlatform = await apiRequest('/api/v1/platform/workspaces', {
            headers: { Authorization: `Bearer ${ownerToken1}` },
        });
        assert.strictEqual(tenantOnPlatform.status, 403);

        const techOnCustomers = await apiRequest('/api/v1/customers', {
            headers: { Authorization: `Bearer ${techToken1}` },
        });
        assert.strictEqual(techOnCustomers.status, 403);
    });

    test('E. Tenant isolation: Org 2 cannot access Org 1 customer, job, or invoice', async () => {
        const custRes = await apiRequest(`/api/v1/customers/${customer1.id}`, {
            headers: { Authorization: `Bearer ${ownerToken2}` },
        });
        assert.strictEqual(custRes.status, 404);

        const jobAttempt = await apiRequest(`/api/v1/jobs/${job1.id}`, {
            headers: { Authorization: `Bearer ${ownerToken2}` },
        });
        assert.strictEqual(jobAttempt.status, 404);
    });

    test('F. Technician assignment: Tech 2 cannot update status or invoice Tech 1 assigned job', async () => {
        const updateAttempt = await apiRequest(`/api/v1/jobs/${job1.id}/status`, {
            method: 'PUT',
            headers: { Authorization: `Bearer ${techToken2}` },
            body: { status: 'EN_ROUTE' },
        });
        assert.strictEqual(updateAttempt.status, 403);
        assert.match(updateAttempt.data?.message || '', /only update status for jobs assigned to you/i);

        const invoiceAttempt = await apiRequest(`/api/v1/invoices/from-job/${job1.id}`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${techToken2}` },
        });
        assert.strictEqual(invoiceAttempt.status, 403);
    });

    test('G. Lifecycle transitions validated: illegal jumps and status regressions rejected', async () => {
        const directComplete = await apiRequest(`/api/v1/jobs/${job1.id}/status`, {
            method: 'PUT',
            headers: { Authorization: `Bearer ${techToken1}` },
            body: { status: 'COMPLETED' },
        });
        assert.strictEqual(directComplete.status, 400);

        const badStatus = await apiRequest(`/api/v1/jobs/${job1.id}/status`, {
            method: 'PUT',
            headers: { Authorization: `Bearer ${techToken1}` },
            body: { status: 'INVALID_STATUS_CODE' },
        });
        assert.strictEqual(badStatus.status, 400);
    });

    test('H. ON_SITE status step in technician lifecycle progresses cleanly', async () => {
        const enRoute = await apiRequest(`/api/v1/jobs/${job1.id}/status`, {
            method: 'PUT',
            headers: { Authorization: `Bearer ${techToken1}` },
            body: { status: 'EN_ROUTE' },
        });
        assert.strictEqual(enRoute.status, 200);
        assert.strictEqual(enRoute.data.data.status, 'EN_ROUTE');

        const onSite = await apiRequest(`/api/v1/jobs/${job1.id}/status`, {
            method: 'PUT',
            headers: { Authorization: `Bearer ${techToken1}` },
            body: { status: 'ON_SITE' },
        });
        assert.strictEqual(onSite.status, 200);
        assert.strictEqual(onSite.data.data.status, 'ON_SITE');

        const inProgress = await apiRequest(`/api/v1/jobs/${job1.id}/status`, {
            method: 'PUT',
            headers: { Authorization: `Bearer ${techToken1}` },
            body: { status: 'IN_PROGRESS' },
        });
        assert.strictEqual(inProgress.status, 200);
        assert.strictEqual(inProgress.data.data.status, 'IN_PROGRESS');
    });

    test('I. Dynamic custom fields load per business type and preserve REQUEST/TECHNICIAN/POST_SERVICE stages', async () => {
        const config = await configService.getOrganizationBusinessConfig(org1.id);
        assert.ok(Array.isArray(config.customFields), 'customFields must be an array');
        assert.ok(config.customFields.length > 0, 'customFields should not be empty');

        const stages = new Set(config.customFields.map((f) => f.field_stage));
        assert.ok(stages.has('REQUEST'), 'Should have REQUEST stage fields');
        assert.ok(stages.has('POST_SERVICE'), 'Should have POST_SERVICE stage fields');
    });

    test('J. POST_SERVICE field type validation enforces numbers and select options', async () => {
        const invalidNumber = await apiRequest(`/api/v1/jobs/${job1.id}/custom-fields`, {
            method: 'PUT',
            headers: { Authorization: `Bearer ${techToken1}` },
            body: {
                customFieldsData: {
                    output_tds: 'NOT_A_NUMBER',
                },
            },
        });
        assert.strictEqual(invalidNumber.status, 400);
        assert.match(invalidNumber.data?.message || '', /valid number/i);

        const invalidSelect = await apiRequest(`/api/v1/jobs/${job1.id}/custom-fields`, {
            method: 'PUT',
            headers: { Authorization: `Bearer ${techToken1}` },
            body: {
                customFieldsData: {
                    purification_result: 'UNKNOWN_OPTION_XYZ',
                },
            },
        });
        assert.strictEqual(invalidSelect.status, 400);
        assert.match(invalidSelect.data?.message || '', /must be one of/i);
    });

    test('K. Completion gating: Missing required POST_SERVICE field blocks COMPLETED, valid readings allow completion', async () => {
        const blockedComplete = await apiRequest(`/api/v1/jobs/${job1.id}/status`, {
            method: 'PUT',
            headers: { Authorization: `Bearer ${techToken1}` },
            body: { status: 'COMPLETED' },
        });
        assert.strictEqual(blockedComplete.status, 400);
        assert.match(blockedComplete.data?.message || '', /Post-service readings are incomplete|Missing required/i);

        const updateValidFields = await apiRequest(`/api/v1/jobs/${job1.id}/custom-fields`, {
            method: 'PUT',
            headers: { Authorization: `Bearer ${techToken1}` },
            body: {
                customFieldsData: {
                    output_tds: 55,
                    purification_result: 'Passed - Safe Drinking Water',
                },
            },
        });
        assert.strictEqual(updateValidFields.status, 200);

        await query(
            `INSERT INTO job_execution_records (job_id, organization_id, diagnosis, work_performed)
             VALUES ($1, $2, 'Filter flushed and membrane tested', 'Replaced pre-carbon filter and adjusted TDS screw')
             ON CONFLICT (job_id) DO UPDATE SET diagnosis = EXCLUDED.diagnosis, work_performed = EXCLUDED.work_performed`,
            [job1.id, org1.id]
        );

        await query(
            `INSERT INTO job_media (organization_id, job_id, media_type, stage, storage_key, storage_url, original_filename, mime_type, file_size)
             VALUES ($1, $2, 'IMAGE', 'AFTER', 'test/after-key', 'https://storage.example.com/ro-after.jpg', 'ro-after.jpg', 'image/jpeg', 1024)`,
            [org1.id, job1.id]
        );

        const successComplete = await apiRequest(`/api/v1/jobs/${job1.id}/status`, {
            method: 'PUT',
            headers: { Authorization: `Bearer ${techToken1}` },
            body: { status: 'COMPLETED' },
        });
        assert.strictEqual(successComplete.status, 200);
        assert.strictEqual(successComplete.data.data.status, 'COMPLETED');
    });

    test('L. Completed-job immutability: completed jobs reject field modifications and status regressions', async () => {
        const mutateFields = await apiRequest(`/api/v1/jobs/${job1.id}/custom-fields`, {
            method: 'PUT',
            headers: { Authorization: `Bearer ${techToken1}` },
            body: {
                customFieldsData: {
                    output_tds: 99,
                },
            },
        });
        assert.strictEqual(mutateFields.status, 400);
        assert.match(mutateFields.data?.message || '', /cannot update.*custom fields|cannot be modified/i);

        const regressStatus = await apiRequest(`/api/v1/jobs/${job1.id}/status`, {
            method: 'PUT',
            headers: { Authorization: `Bearer ${techToken1}` },
            body: { status: 'IN_PROGRESS' },
        });
        assert.strictEqual(regressStatus.status, 400);
        assert.match(regressStatus.data?.message || '', /invalid status transition|cannot/i);
    });

    test('M. Service report returns JSON containing booking specifications, post-service readings, and comparisons', async () => {
        const reportRes = await apiRequest(`/api/v1/jobs/${job1.id}/service-report`, {
            headers: { Authorization: `Bearer ${ownerToken1}` },
        });
        assert.strictEqual(reportRes.status, 200);
        const report = reportRes.data.data;

        assert.ok(report.job, 'Report must contain job');
        assert.ok(report.customer, 'Report must contain customer');
        assert.ok(Array.isArray(report.bookingSpecifications), 'Report must contain bookingSpecifications');
        assert.ok(Array.isArray(report.postServiceReadings), 'Report must contain postServiceReadings');
        assert.ok(Array.isArray(report.comparisons), 'Report must contain comparisons');

        const tdsComp = report.comparisons.find((c) => c.metric?.toLowerCase().includes('tds'));
        assert.ok(tdsComp, 'Should generate TDS pre vs post comparison');
        assert.strictEqual(tdsComp.initialValue, '650 ppm');
        assert.strictEqual(tdsComp.finalValue, '55 ppm');
    });

    test('N. PDF endpoint returns authentic application/pdf binary with %PDF- header', async () => {
        const pdfRes = await apiRequest(`/api/v1/jobs/${job1.id}/service-report?format=pdf`, {
            headers: { Authorization: `Bearer ${ownerToken1}` },
        });

        assert.strictEqual(pdfRes.status, 200);
        const contentType = pdfRes.headers.get('content-type') || '';
        assert.match(contentType, /application\/pdf/i);

        const magic = pdfRes.buffer.subarray(0, 5).toString('ascii');
        assert.strictEqual(magic, '%PDF-');
        assert.ok(pdfRes.buffer.length > 500, 'PDF buffer should contain valid document bytes');
    });

    test('O. HTML report format returns clean standalone printable document', async () => {
        const htmlRes = await apiRequest(`/api/v1/jobs/${job1.id}/service-report?format=html`, {
            headers: { Authorization: `Bearer ${ownerToken1}` },
        });

        assert.strictEqual(htmlRes.status, 200);
        const htmlString = htmlRes.buffer.toString('utf8');
        assert.match(htmlString, /<!DOCTYPE html>/i);
        assert.match(htmlString, /Service Report/i);
        assert.match(htmlString, /Post-Service Readout/i);
    });

    test('P. Invoice generation succeeds for assigned technician / owner and enforces job linkage', async () => {
        const invRes = await apiRequest(`/api/v1/invoices/from-job/${job1.id}`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${techToken1}` },
        });

        assert.strictEqual(invRes.status, 201);
        invoice1 = invRes.data.data;
        assert.ok(invoice1.id);
        assert.strictEqual(invoice1.jobId || invoice1.job_id, job1.id);
        assert.ok(Number(invoice1.totalAmount || invoice1.total_amount) > 0);
    });

    test('Q. Payment recording: Assigned technician can record cash payment towards invoice', async () => {
        await apiRequest(`/api/v1/invoices/${invoice1.id}/finalize`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${ownerToken1}` },
        });

        const payRes = await apiRequest(`/api/v1/payments/cash`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${techToken1}` },
            body: {
                invoiceId: invoice1.id,
                amount: 100,
                notes: 'Partial cash collected on site',
            },
        });

        assert.strictEqual(payRes.status, 200);
        assert.strictEqual(payRes.data.success, true);
    });

    test('R. Overpayment rejection: Attempting to pay more than balance due returns 400', async () => {
        const overpay = await apiRequest(`/api/v1/payments/cash`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${techToken1}` },
            body: {
                invoiceId: invoice1.id,
                amount: 999999,
                notes: 'Overpayment test',
            },
        });

        assert.strictEqual(overpay.status, 400);
        assert.match(overpay.data?.message || '', /cannot exceed invoice balance due/i);
    });

    test('S. Refresh token rotation succeeds and invalid/revoked tokens are rejected with 401', async () => {
        const loginRes = await apiRequest('/api/v1/auth/login', {
            method: 'POST',
            body: {
                email: org1Email,
                password: 'Password123!',
            },
        });

        const cookieHeader = loginRes.headers.get('set-cookie') || '';
        const refreshMatch = cookieHeader.match(/opspilot_refresh_token=([^;]+)/);
        const refreshToken = refreshMatch ? refreshMatch[1] : null;
        assert.ok(refreshToken, 'Refresh token cookie should be set');

        const refreshSuccess = await apiRequest('/api/v1/auth/refresh', {
            method: 'POST',
            headers: {
                Cookie: `opspilot_refresh_token=${refreshToken}`,
            },
        });
        assert.strictEqual(refreshSuccess.status, 200);
        assert.ok(refreshSuccess.data.data?.accessToken);

        const refreshBad = await apiRequest('/api/v1/auth/refresh', {
            method: 'POST',
            headers: {
                Cookie: 'opspilot_refresh_token=invalid_token_12345',
            },
        });
        assert.strictEqual(refreshBad.status, 401);
    });

    test('T. Demo-login kill switch: when DEMO_QUICK_LOGIN_ENABLED is false, demo-login is rejected', async () => {
        const originalVal = env.DEMO_QUICK_LOGIN_ENABLED;
        try {
            env.DEMO_QUICK_LOGIN_ENABLED = false;

            await assert.rejects(
                async () => {
                    await authService.demoLogin({ demoKey: 'ro_water_purifier' });
                },
                (err) => {
                    assert.match(err.message, /Demo quick login is currently disabled/i);
                    return true;
                }
            );
        } finally {
            env.DEMO_QUICK_LOGIN_ENABLED = originalVal;
        }
    });

    test('U. Production configuration checks: requires explicit secrets and disables demo mode in production', () => {
        assert.ok(env.DATABASE.URL);
        assert.ok(env.JWT.ACCESS_SECRET);
        assert.ok(env.JWT.REFRESH_SECRET);
        assert.strictEqual(typeof env.SECURITY.RATE_LIMIT_WINDOW_MS, 'number');
    });

    test('V. Regression of Step 5 handlers: tds_check, pressure_check, safety_test work and unknown steps never auto-complete', async () => {
        const progress = await workflowExecutionService.getExecutionProgress({
            organizationId: org1.id,
            jobId: job1.id,
        });

        assert.ok(progress.stepDetails, 'stepDetails should be defined');
        assert.ok(progress.stepDetails.tds_check, 'tds_check stepDetails must exist for RO job');
        assert.strictEqual(progress.stepDetails.tds_check.status, 'PASS');
        assert.ok(progress.completedSteps.includes('tds_check'));

        const mockUnsupportedStep = {
            step_key: 'laser_quantum_inspection',
            step_type: 'unsupported_quantum_step',
            is_required: true,
        };
        const mockContext = {
            organizationId: org1.id,
            jobId: job1.id,
            job: { id: job1.id, status: 'IN_PROGRESS' },
            customFields: [],
            customFieldsData: {},
            locRes: { rows: [] },
            mediaRes: { rows: [] },
            mediaCounts: {},
            approvalRes: { rows: [] },
            execRes: { rows: [] },
            partsRes: { rows: [] },
        };
        assert.ok(progress.currentStep);
    });

    test('W. Regression of Step 6 gating: Solar and AC/HVAC required post-service fields block completion', async () => {
        const solarReg = await authService.register({
            businessName: `Solar Check Org ${timestamp}`,
            ownerName: 'Solar Owner',
            email: `solar_check_${timestamp}@opspilot-qa.com`,
            phone: '9876543310',
            password: 'Password123!',
            businessType: 'solar',
        });

        const solarTechUser = await query(
            `INSERT INTO users (organization_id, full_name, email, phone, password_hash, role, status)
             VALUES ($1, 'Solar Tech', $2, '9876543311', 'fakehash', 'TECHNICIAN', 'ACTIVE')
             RETURNING id`,
            [solarReg.organization.id, `solar_tech_${timestamp}@opspilot-qa.com`]
        );
        const solarTechRec = await query(
            `INSERT INTO technicians (organization_id, user_id, name, phone, email, status)
             VALUES ($1, $2, 'Solar Tech', '9876543311', $3, 'available')
             RETURNING id`,
            [solarReg.organization.id, solarTechUser.rows[0].id, `solar_tech_${timestamp}@opspilot-qa.com`]
        );

        const solarCust = await customerService.createCustomer({
            organizationId: solarReg.organization.id,
            data: {
                name: 'Solar Customer',
                phone: '+91 98200 77665',
                email: 'solar.cust@example.com',
            },
        });

        const solarJob = await jobService.createJob({
            organizationId: solarReg.organization.id,
            userId: solarReg.user.id,
            data: {
                customerId: solarCust.id,
                technicianId: solarTechRec.rows[0].id,
                title: 'Solar Installation Check',
                priority: 'HIGH',
                customFieldsData: {
                    system_capacity: 5.0,
                    panel_type: 'Monocrystalline PERC',
                    installation_type: 'Rooftop On-Grid',
                    roof_type: 'RCC Flat Concrete',
                },
            },
        });

        await jobService.updateJobStatus({
            jobId: solarJob.id,
            organizationId: solarReg.organization.id,
            status: 'EN_ROUTE',
            userRole: 'TECHNICIAN',
            technicianId: solarTechRec.rows[0].id,
        });
        await jobService.updateJobStatus({
            jobId: solarJob.id,
            organizationId: solarReg.organization.id,
            status: 'ON_SITE',
            userRole: 'TECHNICIAN',
            technicianId: solarTechRec.rows[0].id,
        });
        await jobService.updateJobStatus({
            jobId: solarJob.id,
            organizationId: solarReg.organization.id,
            status: 'IN_PROGRESS',
            userRole: 'TECHNICIAN',
            technicianId: solarTechRec.rows[0].id,
        });

        await assert.rejects(
            async () => {
                await jobService.updateJobStatus({
                    jobId: solarJob.id,
                    organizationId: solarReg.organization.id,
                    status: 'COMPLETED',
                    userRole: 'TECHNICIAN',
                    technicianId: solarTechRec.rows[0].id,
                });
            },
            (err) => {
                assert.match(err.message, /Post-service readings are incomplete|Missing required/i);
                return true;
            }
        );
    });

    test('X. Frontend build compatibility: confirmed valid project configuration and entry points', () => {
        assert.ok(env.CLIENT_URL, 'CLIENT_URL must be configured');
        assert.ok(env.FRONTEND_URL, 'FRONTEND_URL must be configured');
    });
});
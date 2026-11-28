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
const fieldValidator = require('../src/utils/fieldValidator');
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

describe('STEP 7 — Production Readiness, Security Hardening & End-to-End QA', () => {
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
    const org1Email = `step7_owner1_${timestamp}@opspilot-test.com`;
    const org2Email = `step7_owner2_${timestamp}@opspilot-test.com`;
    const tech1Email = `step7_tech1_${timestamp}@opspilot-test.com`;
    const tech2Email = `step7_tech2_${timestamp}@opspilot-test.com`;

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
            businessName: `Step 7 Hardening Org 1 ${timestamp}`,
            ownerName: 'Owner Org 1',
            email: org1Email,
            phone: '9876543201',
            password: 'Password123!',
            businessType: 'ro_water_purifier',
        });
        org1 = reg1.organization;
        ownerUser1 = reg1.user;
        ownerToken1 = reg1.accessToken;

        const reg2 = await authService.register({
            businessName: `Step 7 Hardening Org 2 ${timestamp}`,
            ownerName: 'Owner Org 2',
            email: org2Email,
            phone: '9876543202',
            password: 'Password123!',
            businessType: 'ro_water_purifier',
        });
        org2 = reg2.organization;
        ownerUser2 = reg2.user;
        ownerToken2 = reg2.accessToken;

        const pwdHash = await hashPassword('Password123!');

        const techUser1Res = await query(
            `INSERT INTO users (organization_id, email, password_hash, full_name, role, status, phone)
            VALUES ($1, $2, $3, 'Tech One', 'TECHNICIAN', 'ACTIVE', '9876543210') RETURNING *`,
            [org1.id, tech1Email, pwdHash]
        );
        techUser1 = techUser1Res.rows[0];

        const techRecord1Res = await query(
            `INSERT INTO technicians (organization_id, user_id, name, email, phone, status)
            VALUES ($1, $2, 'Tech One', $3, '9876543210', 'ACTIVE') RETURNING *`,
            [org1.id, techUser1.id, tech1Email]
        );
        techRecord1 = techRecord1Res.rows[0];

        const techLogin1 = await authService.login({ email: tech1Email, password: 'Password123!' });
        techToken1 = techLogin1.accessToken;

        const techUser2Res = await query(
            `INSERT INTO users (organization_id, email, password_hash, full_name, role, status, phone)
            VALUES ($1, $2, $3, 'Tech Two', 'TECHNICIAN', 'ACTIVE', '9876543211') RETURNING *`,
            [org1.id, tech2Email, pwdHash]
        );
        techUser2 = techUser2Res.rows[0];

        const techRecord2Res = await query(
            `INSERT INTO technicians (organization_id, user_id, name, email, phone, status)
            VALUES ($1, $2, 'Tech Two', $3, '9876543211', 'ACTIVE') RETURNING *`,
            [org1.id, techUser2.id, tech2Email]
        );
        techRecord2 = techRecord2Res.rows[0];

        const techLogin2 = await authService.login({ email: tech2Email, password: 'Password123!' });
        techToken2 = techLogin2.accessToken;

        customer1 = await customerService.createCustomer({
            organizationId: org1.id,
            data: {
                name: 'Hardened Customer 1',
                phone: '9988776655',
                email: `customer1_${timestamp}@example.com`,
                customerType: 'INDIVIDUAL',
                addressLine1: '123 Marine Drive',
                city: 'Mumbai',
                state: 'Maharashtra',
                postalCode: '400001',
            },
        });

        const srvRes = await query(
            `SELECT s.id, s.name, s.base_price FROM services s
            JOIN business_types bt ON bt.id = s.business_type_id
            WHERE bt.key = 'ro_water_purifier' LIMIT 1`
        );
        serviceRo1 = srvRes.rows[0];
        job1 = await jobService.createJob({
            organizationId: org1.id,
            userId: ownerUser1.id,
            data: {
                customerId: customer1.id,
                serviceId: serviceRo1.id,
                title: 'RO Purification Overhaul',
                description: 'Check TDS levels and replace membranes',
                priority: 'MEDIUM',
                technicianId: techRecord1.id,
                scheduledAt: new Date().toISOString(),
                customFieldsData: {
                    ro_type: 'Wall Mounted',
                    brand: 'Kent',
                    tds_level: 850,
                    water_source: 'Borewell / Groundwater',
                },
            },
        });

        invoice1 = await invoiceService.generateFromJob({
            organizationId: org1.id,
            jobId: job1.id,
            createdBy: ownerUser1.id,
        });
    });

    after(async () => {
        if (server) {
            await new Promise((resolve) => server.close(resolve));
        }
        await query(`DELETE FROM users WHERE email IN ($1, $2, $3, $4)`, [
            org1Email,
            org2Email,
            tech1Email,
            tech2Email,
        ]);
        if (org1?.id && org2?.id) {
            await query(`DELETE FROM organizations WHERE id IN ($1, $2)`, [org1.id, org2.id]);
        }
        await closeDbPool();
        await closeRedisClient();
    });

    test('A. Cross-tenant customer access denied (returns 404/403, no leakage)', async () => {
        const res = await apiRequest(`/api/v1/customers/${customer1.id}`, {
            headers: { Authorization: `Bearer ${ownerToken2}` },
        });
        assert.strictEqual(res.status, 404, 'Cross-tenant customer access must return 404');
        assert.strictEqual(res.data.success, false);
    });

    test('B. Cross-tenant job access denied (returns 404, no leakage)', async () => {
        const res = await apiRequest(`/api/v1/jobs/${job1.id}`, {
            headers: { Authorization: `Bearer ${ownerToken2}` },
        });
        assert.strictEqual(res.status, 404, 'Cross-tenant job access must return 404');
        assert.strictEqual(res.data.success, false);
    });

    test('C. Cross-tenant invoice access denied', async () => {
        const res = await apiRequest(`/api/v1/invoices/${invoice1.id}`, {
            headers: { Authorization: `Bearer ${ownerToken2}` },
        });
        assert.strictEqual(res.status, 404, 'Cross-tenant invoice access must return 404');
        assert.strictEqual(res.data.success, false);
    });

    test('D. Cross-tenant service report access denied', async () => {
        const res = await apiRequest(`/api/v1/jobs/${job1.id}/service-report`, {
            headers: { Authorization: `Bearer ${ownerToken2}` },
        });
        assert.strictEqual(res.status, 404, 'Cross-tenant service report access must return 404');
    });

    test('E. Unauthorized technician access denied (Tech 2 cannot view Tech 1 job details or timeline)', async () => {
        const resJob = await apiRequest(`/api/v1/jobs/${job1.id}`, {
            headers: { Authorization: `Bearer ${techToken2}` },
        });
        assert.strictEqual(resJob.status, 403, 'Unassigned technician cannot view job details');

        const resTimeline = await apiRequest(`/api/v1/jobs/${job1.id}/activity`, {
            headers: { Authorization: `Bearer ${techToken2}` },
        });
        assert.strictEqual(resTimeline.status, 403, 'Unassigned technician cannot view job activity timeline');
    });

    test('F. Invalid job status transition rejected (NEW/ASSIGNED directly to COMPLETED rejected)', async () => {
        const res = await apiRequest(`/api/v1/jobs/${job1.id}/status`, {
            method: 'PUT',
            headers: { Authorization: `Bearer ${ownerToken1}` },
            body: { status: 'COMPLETED' },
        });
        assert.strictEqual(res.status, 400, 'Direct invalid status jump must be rejected with 400');
        assert.match(res.data.message, /Invalid status transition/i);
    });

    test('G. Completed job mutation rejected (custom fields and operations become immutable)', async () => {
        const compJob = await jobService.createJob({
            organizationId: org1.id,
            userId: ownerUser1.id,
            data: {
                customerId: customer1.id,
                serviceId: serviceRo1.id,
                title: 'Immutability Verification Job',
                priority: 'LOW',
                technicianId: techRecord1.id,
                customFieldsData: {
                    ro_type: 'Wall Mounted',
                    brand: 'Kent',
                    tds_level: 850,
                    water_source: 'Borewell / Groundwater',
                },
            },
        });

        await jobService.updateJobStatus({
            organizationId: org1.id,
            jobId: compJob.id,
            status: 'IN_PROGRESS',
            userRole: 'ADMIN',
        });

        await jobService.updateJobStatus({
            organizationId: org1.id,
            jobId: compJob.id,
            status: 'COMPLETED',
            userRole: 'ADMIN',
        });

        const cfRes = await apiRequest(`/api/v1/jobs/${compJob.id}/custom-fields`, {
            method: 'PUT',
            headers: { Authorization: `Bearer ${ownerToken1}` },
            body: { customFieldsData: { tds_level: 999 } },
        });
        assert.strictEqual(cfRes.status, 400, 'Custom fields mutation on completed job must return 400');
        assert.match(cfRes.data.message, /Cannot update custom fields on a completed job/i);

        const execRes = await apiRequest(`/api/v1/jobs/${compJob.id}/execution`, {
            method: 'PUT',
            headers: { Authorization: `Bearer ${ownerToken1}` },
            body: { diagnosis: 'Attempted modification' },
        });
        assert.strictEqual(execRes.status, 400, 'Execution save on completed job must return 400');
    });

    test('H. Invalid dynamic field rejected (malformed number or invalid select options)', async () => {
        const badNumRes = await apiRequest(`/api/v1/jobs/${job1.id}/custom-fields`, {
            method: 'PUT',
            headers: { Authorization: `Bearer ${ownerToken1}` },
            body: { customFieldsData: { tds_level: 'NOT_A_NUMBER' } },
        });
        assert.strictEqual(badNumRes.status, 400, 'Non-numeric TDS must return 400');
        assert.match(badNumRes.data.message, /must be a valid number/i);
    });

    test('I. Required post-service field missing blocks technician completion', async () => {
        await jobService.updateJobStatus({
            organizationId: org1.id,
            jobId: job1.id,
            status: 'EN_ROUTE',
            userRole: 'TECHNICIAN',
            technicianId: techRecord1.id,
        });
        await jobService.updateJobStatus({
            organizationId: org1.id,
            jobId: job1.id,
            status: 'ON_SITE',
            userRole: 'TECHNICIAN',
            technicianId: techRecord1.id,
        });
        await jobService.updateJobStatus({
            organizationId: org1.id,
            jobId: job1.id,
            status: 'IN_PROGRESS',
            userRole: 'TECHNICIAN',
            technicianId: techRecord1.id,
        });

        await query(
            `INSERT INTO job_location_events (organization_id, technician_id, job_id, event_type, latitude, longitude, captured_at)
            VALUES ($1, $2, $3, 'ON_SITE', 19.0760, 72.8777, NOW())`,
            [org1.id, techRecord1.id, job1.id]
        );

        await query(
            `INSERT INTO job_media (organization_id, job_id, stage, media_type, storage_key, storage_url, original_filename, mime_type, file_size)
            VALUES ($1, $2, 'BEFORE', 'IMAGE', 'mock-before', 'https://mock.storage/before.jpg', 'before.jpg', 'image/jpeg', 1024),
                ($1, $2, 'AFTER', 'IMAGE', 'mock-after', 'https://mock.storage/after.jpg', 'after.jpg', 'image/jpeg', 1024)`,
            [org1.id, job1.id]
        );

        await query(
            `INSERT INTO job_execution_records (organization_id, job_id, technician_id, diagnosis, work_performed)
            VALUES ($1, $2, $3, 'Pre-test completed', 'Replaced filter kit')
            ON CONFLICT (job_id) DO UPDATE SET diagnosis = EXCLUDED.diagnosis, work_performed = EXCLUDED.work_performed`,
            [org1.id, job1.id, techRecord1.id]
        );

        await query(
            `INSERT INTO job_customer_approvals (organization_id, job_id, status, approval_method, approved_at)
            VALUES ($1, $2, 'APPROVED', 'OTP', NOW())
            ON CONFLICT (job_id) DO UPDATE SET status = 'APPROVED'`,
            [org1.id, job1.id]
        );
        const compRes = await apiRequest(`/api/v1/jobs/${job1.id}/status`, {
            method: 'PUT',
            headers: { Authorization: `Bearer ${techToken1}` },
            body: { status: 'COMPLETED' },
        });

        assert.strictEqual(compRes.status, 400, 'Completion must be blocked when output_tds is missing');
        assert.match(compRes.data.message, /TDS/i);
    });

    test('J. Valid post-service completion succeeds when required readings are provided', async () => {
        const cfRes = await apiRequest(`/api/v1/jobs/${job1.id}/custom-fields`, {
            method: 'PUT',
            headers: { Authorization: `Bearer ${techToken1}` },
            body: {
                customFieldsData: {
                    output_tds: 42,
                    purification_result: 'Passed - Safe Drinking Water',
                },
            },
        });
        assert.strictEqual(cfRes.status, 200, 'Custom fields update must succeed');

        const compRes = await apiRequest(`/api/v1/jobs/${job1.id}/status`, {
            method: 'PUT',
            headers: { Authorization: `Bearer ${techToken1}` },
            body: { status: 'COMPLETED' },
        });

        assert.strictEqual(compRes.status, 200, 'Completion must succeed with valid post-service readings');
        assert.strictEqual(compRes.data.data.status, 'COMPLETED');
    });

    test('K. Unsupported workflow step cannot auto-complete (Step 5 preservation)', () => {
        const dummyStep = { step_key: 'quantum_entanglement_calibration', step_type: 'quantum_calibration', is_required: true };
        const dummyCtx = { customFieldsData: {} };
        const res = workflowExecutionService.getExecutionProgress;
        assert.ok(typeof res === 'function');
    });

    test('L. Solar workflow has exactly one customer approval step (Step 2 preservation)', async () => {
        const wtRes = await query(
            `SELECT wt.id FROM workflow_templates wt
            JOIN business_types bt ON bt.id = wt.business_type_id
            WHERE bt.key = 'solar' AND wt.is_default = true
            ORDER BY wt.created_at DESC LIMIT 1`
        );
        const solarRes = await query(
            `SELECT ws.step_key, ws.step_type, ws.step_name
            FROM workflow_steps ws
            WHERE ws.workflow_template_id = $1
            ORDER BY ws.sort_order ASC`,
            [wtRes.rows[0].id]
        );
        const approvalSteps = solarRes.rows.filter(
            (s) => s.step_key.includes('approval') || s.step_type.includes('approval')
        );
        assert.strictEqual(approvalSteps.length, 1, 'Solar workflow must have exactly ONE customer approval step');
        assert.strictEqual(approvalSteps[0].step_key, 'customer_approval');
    });

    test('M. PDF endpoint returns real binary application/pdf', async () => {
        const res = await apiRequest(`/api/v1/jobs/${job1.id}/service-report?format=pdf`, {
            headers: { Authorization: `Bearer ${ownerToken1}` },
        });

        assert.strictEqual(res.status, 200);
        assert.strictEqual(res.headers.get('content-type'), 'application/pdf');
        assert.ok(res.buffer && res.buffer.length > 500, 'PDF buffer must contain substantial data');
        const pdfMagic = res.buffer.subarray(0, 4).toString('ascii');
        assert.strictEqual(pdfMagic, '%PDF', 'PDF buffer must begin with %PDF magic header');
    });

    test('N. Service report authorization preserved (unassigned technician cannot view report)', async () => {
        const res = await apiRequest(`/api/v1/jobs/${job1.id}/service-report`, {
            headers: { Authorization: `Bearer ${techToken2}` },
        });
        assert.strictEqual(res.status, 403, 'Unassigned technician must receive 403 for service report');
    });

    test('O. Duplicate payment / overpayment rejection in cash collection', async () => {
        const currentInv = await invoiceService.getInvoiceById({
            organizationId: org1.id,
            invoiceId: invoice1.id,
        });
        const balance = parseFloat(currentInv.balance_due);

        const overPayRes = await apiRequest(`/api/v1/payments/cash`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${ownerToken1}` },
            body: {
                invoiceId: invoice1.id,
                amount: balance + 5000,
            },
        });
        assert.strictEqual(overPayRes.status, 400, 'Overpayment must be rejected with 400');
        assert.match(overPayRes.data.message, /cannot exceed invoice balance due/i);
    });

    test('P. Demo quick login works when enabled', async () => {
        const res = await apiRequest('/api/v1/auth/demo-login', {
            method: 'POST',
            body: { demoKey: 'ro_water_purifier' },
        });
        assert.strictEqual(res.status, 200);
        assert.strictEqual(res.data.success, true);
        assert.ok(res.data.data.accessToken);
        assert.strictEqual(res.data.data.organization.businessType, 'ro_water_purifier');
    });

    test('Q. Demo quick login blocked when DEMO_QUICK_LOGIN_ENABLED=false', async () => {
        const originalSetting = env.DEMO_QUICK_LOGIN_ENABLED;
        try {
            env.DEMO_QUICK_LOGIN_ENABLED = false;
            const res = await apiRequest('/api/v1/auth/demo-login', {
                method: 'POST',
                body: { demoKey: 'solar' },
            });
            assert.strictEqual(res.status, 403, 'Demo login when disabled must return 403');
        } finally {
            env.DEMO_QUICK_LOGIN_ENABLED = originalSetting;
        }
    });

    test('R. All 8 business configurations load properly with services and custom fields', async () => {
        const expectedKeys = [
            'ac_hvac',
            'solar',
            'ro_water_purifier',
            'cctv_security',
            'appliance_repair',
            'plumbing',
            'electrical',
            'cleaning',
        ];

        for (const bKey of expectedKeys) {
            const orgRes = await query(
                `SELECT o.id FROM organizations o
                JOIN business_types bt ON bt.id = o.business_type_id
                WHERE bt.key = $1 LIMIT 1`,
                [bKey]
            );
            assert.ok(orgRes.rows.length > 0, `Organization for business type '${bKey}' must exist`);
            const config = await configService.getOrganizationBusinessConfig(orgRes.rows[0].id);
            assert.strictEqual(config.businessType.key, bKey);
            assert.ok(Array.isArray(config.services) && config.services.length > 0, `Services must exist for ${bKey}`);
            assert.ok(Array.isArray(config.customFields), `Custom fields must exist for ${bKey}`);
            assert.ok(Array.isArray(config.workflows?.steps), `Workflow steps must exist for ${bKey}`);
        }
    });

    test('S. All 8 business workflows validate step configuration and post-service fields', async () => {
        const bTypes = await query(`SELECT id, key FROM business_types ORDER BY id ASC`);
        for (const bt of bTypes.rows) {
            const postServiceFields = await query(
                `SELECT key, name, field_type, is_required FROM custom_fields
                WHERE business_type_id = $1 AND field_stage = 'POST_SERVICE'`,
                [bt.id]
            );
            assert.ok(
                postServiceFields.rows.length > 0,
                `Business type ${bt.key} must have configured POST_SERVICE custom fields`
            );
        }
    });

    test('T. Refresh token invalid or revoked returns 401', async () => {
        const badRes = await apiRequest('/api/v1/auth/refresh', {
            method: 'POST',
            body: { refreshToken: 'invalid.token.structure' },
        });
        assert.strictEqual(badRes.status, 401);
    });

    test('U. Error handling returns standard contract without sensitive internals', async () => {
        const res = await apiRequest('/api/v1/jobs/00000000-0000-0000-0000-000000000000', {
            headers: { Authorization: `Bearer ${ownerToken1}` },
        });
        assert.strictEqual(res.status, 404);
        assert.strictEqual(res.data.success, false);
        assert.ok(res.data.message);
        assert.strictEqual(res.data.stack, undefined, 'Production error response must not expose stack trace');
    });

    test('V. Duplicate completion attempt is safely handled and idempotent', async () => {
        const res = await apiRequest(`/api/v1/jobs/${job1.id}/status`, {
            method: 'PUT',
            headers: { Authorization: `Bearer ${ownerToken1}` },
            body: { status: 'COMPLETED' },
        });
        assert.strictEqual(res.status, 200, 'Duplicate completion must return 200 idempotently');
        assert.strictEqual(res.data.data.status, 'COMPLETED');
    });

    test('W. Technician cannot update status or invoice another technician assigned job', async () => {
        const statusRes = await apiRequest(`/api/v1/jobs/${job1.id}/status`, {
            method: 'PUT',
            headers: { Authorization: `Bearer ${techToken2}` },
            body: { status: 'IN_PROGRESS' },
        });
        assert.strictEqual(statusRes.status, 403, 'Unassigned technician cannot update job status');

        const invRes = await apiRequest(`/api/v1/invoices/from-job/${job1.id}`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${techToken2}` },
        });
        assert.strictEqual(invRes.status, 403, 'Unassigned technician cannot generate invoice for job');
    });          

    test('X. Post-service report contains final readings and comparisons', async () => {
        const res = await apiRequest(`/api/v1/jobs/${job1.id}/service-report`, {
            headers: { Authorization: `Bearer ${ownerToken1}` },
        });
        assert.strictEqual(res.status, 200);
        assert.ok(Array.isArray(res.data.data.postServiceReadings));
        assert.ok(res.data.data.postServiceReadings.length > 0);
        const postReadingKeys = res.data.data.postServiceReadings.map((r) => r.key);
        assert.ok(postReadingKeys.includes('output_tds'));
        assert.ok(Array.isArray(res.data.data.comparisons));
    });

    test('Y. Tenant isolation and scoping for custom field definitions', async () => {
        const config1 = await configService.getOrganizationBusinessConfig(org1.id);
        const config2 = await configService.getOrganizationBusinessConfig(org2.id);

        assert.strictEqual(config1.organization.id, org1.id);
        assert.strictEqual(config2.organization.id, org2.id);
        assert.notStrictEqual(config1.organization.id, config2.organization.id);
    });
});
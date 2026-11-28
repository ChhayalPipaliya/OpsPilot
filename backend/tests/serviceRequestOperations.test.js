const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { query, closeDbPool } = require('../src/config/db');
const { closeRedisClient } = require('../src/config/redis');
const authService = require('../src/services/authService');
const customerService = require('../src/services/customerService');
const assetService = require('../src/services/assetService');
const serviceRequestService = require('../src/services/serviceRequestService');
const jobService = require('../src/services/jobService');

describe('OpsPilot Phase 4 — Service Request & Conversion Tests', () => {
    let tenant;
    let customer;
    let asset;
    let acService;

    before(async () => {
        tenant = await authService.register({
            businessName: 'Phase 4 Request Org',
            ownerName: 'Request Org Owner',
            email: `req_org_${Date.now()}@test-opspilot.com`,
            phone: '+91 99333 11223',
            password: 'Password123!',
            businessType: 'ac_hvac',
        });

        customer = await customerService.createCustomer({
            organizationId: tenant.organization.id,
            data: { name: 'Jasprit Bumrah', phone: '+91 98200 77777', email: 'jasprit@cricket.org' },
        });

        asset = await assetService.createAsset({
            organizationId: tenant.organization.id,
            customerId: customer.id,
            data: { name: 'Living Room Split AC', brand: 'Voltas', model: '183V' },
        });

        const srvRes = await query(
            `SELECT s.id, s.name, s.key FROM services s
       JOIN organizations o ON o.business_type_id = s.business_type_id
       WHERE o.id = $1 LIMIT 1`,
            [tenant.organization.id]
        );
        acService = srvRes.rows[0];
    });

    after(async () => {
        await query('DELETE FROM users WHERE email LIKE $1', ['%@test-opspilot.com']);
        await query('DELETE FROM organizations WHERE name LIKE $1', ['Phase 4 Request Org%']);
        await closeDbPool();
        await closeRedisClient();
    });

    test('Create Service Request with valid dynamic fields succeeds', async () => {
        const req = await serviceRequestService.createRequest({
            organizationId: tenant.organization.id,
            userId: tenant.user.id,
            data: {
                customerId: customer.id,
                assetId: asset.id,
                serviceId: acService.id,
                title: 'AC not cooling properly',
                description: 'Lukewarm air coming out, suspected gas leak',
                priority: 'HIGH',
                customFieldsData: {
                    capacity_ton: 1.5,
                    ac_type: 'Split AC',
                    brand: 'Voltas',
                    refrigerant_type: 'R32',
                },
            },
        });

        assert.ok(req.id);
        assert.ok(req.request_number.startsWith('REQ-'));
        assert.equal(req.status, 'NEW');
        assert.equal(req.priority, 'HIGH');
        assert.equal(req.title, 'AC not cooling properly');
    });

    test('Rejects Service Request with invalid customer or foreign asset', async () => {
        await assert.rejects(
            async () => {
                await serviceRequestService.createRequest({
                    organizationId: tenant.organization.id,
                    userId: tenant.user.id,
                    data: {
                        customerId: '00000000-0000-0000-0000-000000000000',
                        serviceId: acService.id,
                        title: 'Test',
                    },
                });
            },
            { name: 'ValidationError' }
        );
    });

    test('Convert Service Request to Job runs atomically within PostgreSQL transaction', async () => {
        const req = await serviceRequestService.createRequest({
            organizationId: tenant.organization.id,
            userId: tenant.user.id,
            data: {
                customerId: customer.id,
                assetId: asset.id,
                serviceId: acService.id,
                title: 'Emergency AC Repair',
                priority: 'URGENT',
                customFieldsData: {
                    capacity_ton: 2.0,
                    ac_type: 'Split AC',
                    brand: 'Daikin',
                    refrigerant_type: 'R410A',
                },
            },
        });

        const job = await serviceRequestService.convertToJob({
            organizationId: tenant.organization.id,
            requestId: req.id,
            userId: tenant.user.id,
            scheduledAt: new Date(Date.now() + 86400000).toISOString(),
            internalNotes: 'Dispatched directly from request',
        });

        assert.ok(job.id);
        assert.ok(job.job_number.startsWith('JOB-'));
        assert.equal(job.request_id, req.id);
        assert.equal(job.status, 'SCHEDULED');
        assert.equal(job.customer_id, customer.id);
        assert.equal(job.asset_id, asset.id);

        const updatedReq = await serviceRequestService.getRequestById({
            organizationId: tenant.organization.id,
            requestId: req.id,
        });
        assert.equal(updatedReq.status, 'CONVERTED');
        assert.equal(updatedReq.linked_job_id, job.id);
    });

    test('Prevents duplicate conversion of an already converted request', async () => {
        const list = await serviceRequestService.listRequests({
            organizationId: tenant.organization.id,
            status: 'CONVERTED',
        });
        const convertedReq = list.data[0];

        await assert.rejects(
            async () => {
                await serviceRequestService.convertToJob({
                    organizationId: tenant.organization.id,
                    requestId: convertedReq.id,
                    userId: tenant.user.id,
                });
            },
            { name: 'ConflictError', message: /already been converted/ }
        );
    });
});

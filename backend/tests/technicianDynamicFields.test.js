const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const app = require('../src/app');
const { query, closeDbPool } = require('../src/config/db');
const { closeRedisClient } = require('../src/config/redis');
const authService = require('../src/services/authService');
const customerService = require('../src/services/customerService');
const jobService = require('../src/services/jobService');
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

    const data = await response.json().catch(() => ({}));
    return {
        status: response.status,
        headers: response.headers,
        data,
    };
}

describe('OpsPilot Audit Step 3 — Dynamic Custom Fields in Technician Flow', () => {
    let tenantA;
    let tenantB;
    let techUserA;
    let techA;
    let techTokenA;
    let techUserB;
    let techB;
    let techTokenB;
    let customerA;
    let serviceA;
    let jobA;

    before(async () => {
        server = http.createServer(app);
        await new Promise((resolve) => {
            server.listen(0, () => {
                const port = server.address().port;
                baseUrl = `http://localhost:${port}`;
                resolve();
            });
        });

        const timestamp = Date.now();

        tenantA = await authService.register({
            businessName: 'PureFlow Aqua Systems',
            ownerName: 'Aqua Owner',
            email: `owner_ro_${timestamp}@test.local`,
            phone: '+91 98111 22331',
            password: 'Password123!',
            businessType: 'ro_water_purifier',
        });

        tenantB = await authService.register({
            businessName: 'Apex Air Cooling',
            ownerName: 'Air Owner',
            email: `owner_ac_${timestamp}@test.local`,
            phone: '+91 98111 22332',
            password: 'Password123!',
            businessType: 'ac_hvac',
        });

        const pwdHash = await hashPassword('Password123!');
        const { rows: uRowsA } = await query(
            `INSERT INTO users (organization_id, full_name, email, password_hash, phone, role, status)
            VALUES ($1, 'Rohan Tech A', $2, $3, '+91 98700 22221', 'TECHNICIAN', 'ACTIVE')
            RETURNING id`,
            [tenantA.organization.id, `tech_ro_${timestamp}@test.local`, pwdHash]
        );
        techUserA = uRowsA[0];

        const { rows: tRowsA } = await query(
            `INSERT INTO technicians (organization_id, user_id, name, phone, email, status)
            VALUES ($1, $2, 'Rohan Tech A', '+91 98700 22221', $3, 'available')
            RETURNING id`,
            [tenantA.organization.id, techUserA.id, `tech_ro_${timestamp}@test.local`]
        );
        techA = tRowsA[0];

        const loginA = await authService.login({
            email: `tech_ro_${timestamp}@test.local`,
            password: 'Password123!',
        });
        techTokenA = loginA.accessToken;

        const { rows: uRowsB } = await query(
            `INSERT INTO users (organization_id, full_name, email, password_hash, phone, role, status)
            VALUES ($1, 'Amit Tech B', $2, $3, '+91 98700 22222', 'TECHNICIAN', 'ACTIVE')
            RETURNING id`,
            [tenantB.organization.id, `tech_ac_${timestamp}@test.local`, pwdHash]
        );
        techUserB = uRowsB[0];

        const { rows: tRowsB } = await query(
            `INSERT INTO technicians (organization_id, user_id, name, phone, email, status)
            VALUES ($1, $2, 'Amit Tech B', '+91 98700 22222', $3, 'available')
            RETURNING id`,
            [tenantB.organization.id, techUserB.id, `tech_ac_${timestamp}@test.local`]
        );
        techB = tRowsB[0];

        const loginB = await authService.login({
            email: `tech_ac_${timestamp}@test.local`,
            password: 'Password123!',
        });
        techTokenB = loginB.accessToken;

        customerA = await customerService.createCustomer({
            organizationId: tenantA.organization.id,
            data: {
                name: 'Sunita Sharma',
                phone: '+91 98222 33441',
                addressLine1: 'Flat 402, Green Valley Apartments',
                city: 'Pune',
            },
        });

        const srvRes = await query(
            `SELECT s.id, s.name, s.key FROM services s
            JOIN organizations o ON o.business_type_id = s.business_type_id
            WHERE o.id = $1 AND s.key = 'ro_general_service'
            LIMIT 1`,
            [tenantA.organization.id]
        );
        serviceA = srvRes.rows[0];

        jobA = await jobService.createJob({
            organizationId: tenantA.organization.id,
            data: {
                customerId: customerA.id,
                serviceId: serviceA.id,
                technicianId: techA.id,
                title: 'RO Water Purifier Regular Servicing',
                description: 'Filter clean and check water taste',
                scheduledAt: new Date(Date.now() + 3600000).toISOString(),
                customFieldsData: {
                    ro_type: 'Wall Mounted',
                    brand: 'Kent',
                    tds_level: 780,
                    water_source: 'Borewell / Groundwater',
                },
            },
        });
    });

  after(async () => {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await closeDbPool();
    await closeRedisClient();
  });

  test('A. Dynamic fields are returned with technician job details', async () => {
    const res = await apiRequest(`/api/v1/technician/jobs/${jobA.id}`, {
      headers: { Authorization: `Bearer ${techTokenA}` },
    });

    assert.equal(res.status, 200);
    assert.equal(res.data.success, true);
    assert.ok(res.data.data, 'Job data should be present');
    assert.ok(Array.isArray(res.data.data.customFields), 'customFields should be an array');
    assert.ok(res.data.data.customFields.length > 0, 'customFields should not be empty');
    assert.ok(res.data.data.custom_fields_data, 'custom_fields_data should be present');
  });

  test('B. Technician can see the correct fields for the assigned business/service', async () => {
    const res = await apiRequest(`/api/v1/technician/jobs/${jobA.id}`, {
      headers: { Authorization: `Bearer ${techTokenA}` },
    });

    assert.equal(res.status, 200);
    const fields = res.data.data.customFields;
    const fieldKeys = fields.map((f) => f.key);

    assert.ok(fieldKeys.includes('ro_type'), 'Should include ro_type');
    assert.ok(fieldKeys.includes('brand'), 'Should include brand');
    assert.ok(fieldKeys.includes('tds_level'), 'Should include tds_level');
    assert.ok(fieldKeys.includes('output_tds'), 'Should include output_tds readout field');
    assert.ok(fieldKeys.includes('water_source'), 'Should include water_source');
  });

  test('C. Wrong business/service fields are not returned', async () => {
    const res = await apiRequest(`/api/v1/technician/jobs/${jobA.id}`, {
      headers: { Authorization: `Bearer ${techTokenA}` },
    });

    assert.equal(res.status, 200);
    const fieldKeys = res.data.data.customFields.map((f) => f.key);

    assert.ok(!fieldKeys.includes('ac_type'), 'Must not include AC ac_type');
    assert.ok(!fieldKeys.includes('refrigerant_type'), 'Must not include AC refrigerant_type');
    assert.ok(!fieldKeys.includes('system_capacity'), 'Must not include Solar system_capacity');
    assert.ok(!fieldKeys.includes('camera_count'), 'Must not include CCTV camera_count');
  });

  test('D. Existing custom field values are preserved and on-site readings are merged', async () => {
    const updateRes = await apiRequest(`/api/v1/jobs/${jobA.id}/custom-fields`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${techTokenA}` },
      body: {
        customFieldsData: {
          output_tds: 85,
        },
      },
    });

    assert.equal(updateRes.status, 200);
    assert.equal(updateRes.data.success, true);
    const updatedData = updateRes.data.data.custom_fields_data;

    assert.equal(updatedData.output_tds, 85, 'New output_tds should be recorded');
    assert.equal(updatedData.ro_type, 'Wall Mounted', 'Existing ro_type must be preserved');
    assert.equal(updatedData.brand, 'Kent', 'Existing brand must be preserved');
    assert.equal(updatedData.tds_level, 780, 'Existing tds_level must be preserved');
    assert.equal(updatedData.water_source, 'Borewell / Groundwater', 'Existing water_source must be preserved');

    const getRes = await apiRequest(`/api/v1/technician/jobs/${jobA.id}`, {
      headers: { Authorization: `Bearer ${techTokenA}` },
    });
    assert.equal(getRes.data.data.custom_fields_data.output_tds, 85);
  });

  test('E. Multi-tenant isolation: Tech B from Tenant B cannot view or update Job A fields', async () => {
    const viewRes = await apiRequest(`/api/v1/technician/jobs/${jobA.id}`, {
      headers: { Authorization: `Bearer ${techTokenB}` },
    });
    assert.ok(
      viewRes.status === 403 || viewRes.status === 404,
      `Cross-tenant technician access must be rejected. Got status: ${viewRes.status}`
    );

    const updateRes = await apiRequest(`/api/v1/jobs/${jobA.id}/custom-fields`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${techTokenB}` },
      body: {
        customFieldsData: {
          output_tds: 999,
        },
      },
    });
    assert.ok(
      updateRes.status === 403 || updateRes.status === 404,
      `Cross-tenant technician update must be rejected. Got status: ${updateRes.status}`
    );
  });

  test('F. Allowed field validation: invalid field values are rejected with 400', async () => {
    const invalidRes = await apiRequest(`/api/v1/jobs/${jobA.id}/custom-fields`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${techTokenA}` },
      body: {
        customFieldsData: {
          output_tds: 'NOT_A_NUMBER',
        },
      },
    });

    assert.equal(invalidRes.status, 400);
    assert.equal(invalidRes.data.success, false);
  });
});
const { describe, test, before, after } = require('node:test');
const assert = require('node:assert');
const http = require('http');
const app = require('../src/app');
const { query, closeDbPool } = require('../src/config/db');
const { closeRedisClient } = require('../src/config/redis');

let server;
let baseUrl;

async function apiRequest(path, options = {}) {
  const url = `${baseUrl}${path}`;
  const response = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });

  const contentType = response.headers.get('content-type');
  let data = null;
  if (contentType && contentType.includes('application/json')) {
    data = await response.json();
  }

  return {
    status: response.status,
    data,
    headers: response.headers,
  };
}

describe('OpsPilot Phase 3 — Strict Multi-Tenant Isolation Tests', () => {
  let tokenOrgA;
  let tokenOrgB;
  let orgAId;
  let orgBId;

  const timestamp = Date.now();
  const emailOrgA = `tenant_a_${timestamp}@tenant-isolation.test`;
  const emailOrgB = `tenant_b_${timestamp}@tenant-isolation.test`;

  before(async () => {
    server = http.createServer(app);
    await new Promise((resolve) => {
      server.listen(0, () => {
        const port = server.address().port;
        baseUrl = `http://localhost:${port}`;
        resolve();
      });
    });

    await query("DELETE FROM users WHERE email IN ($1, $2)", [emailOrgA, emailOrgB]);
    await query("DELETE FROM organizations WHERE slug LIKE 'isolation-org-%'");

    const resA = await apiRequest('/api/v1/auth/register', {
      method: 'POST',
      body: {
        ownerName: 'Alice Johnson',
        businessName: `Isolation Org A HVAC ${timestamp}`,
        email: emailOrgA,
        phone: '+91 99111 22334',
        businessType: 'ac_hvac',
        password: 'Password123!',
        confirmPassword: 'Password123!',
      },
    });
    assert.strictEqual(resA.status, 201);
    tokenOrgA = resA.data.data.accessToken;
    orgAId = resA.data.data.organization.id;

    const resB = await apiRequest('/api/v1/auth/register', {
      method: 'POST',
      body: {
        ownerName: 'Bob Williams',
        businessName: `Isolation Org B Solar ${timestamp}`,
        email: emailOrgB,
        phone: '+91 99222 33445',
        businessType: 'solar',
        password: 'Password123!',
        confirmPassword: 'Password123!',
      },
    });
    assert.strictEqual(resB.status, 201);
    tokenOrgB = resB.data.data.accessToken;
    orgBId = resB.data.data.organization.id;
  });

  after(async () => {
    await query("DELETE FROM users WHERE email IN ($1, $2)", [emailOrgA, emailOrgB]);
    await query("DELETE FROM organizations WHERE slug LIKE 'isolation-org-%'");
    await new Promise((resolve) => server.close(resolve));
    await closeDbPool();
    await closeRedisClient();
  });

  test('Org A receives AC/HVAC configuration while Org B receives Solar configuration', async () => {
    const resA = await apiRequest('/api/v1/config/business', {
      headers: { Authorization: `Bearer ${tokenOrgA}` },
    });
    const resB = await apiRequest('/api/v1/config/business', {
      headers: { Authorization: `Bearer ${tokenOrgB}` },
    });

    assert.strictEqual(resA.status, 200);
    assert.strictEqual(resB.status, 200);

    assert.strictEqual(resA.data.data.businessType.key, 'ac_hvac');
    assert.strictEqual(resB.data.data.businessType.key, 'solar');

    assert.notStrictEqual(resA.data.data.organization.id, resB.data.data.organization.id);
  });

  test('Org A service price customization is NOT visible to Org B', async () => {
    const svcsRes = await apiRequest('/api/v1/onboarding/services', {
      headers: { Authorization: `Bearer ${tokenOrgA}` },
    });
    const firstSvc = svcsRes.data.data.services[0];

    await apiRequest('/api/v1/onboarding/services', {
      method: 'PUT',
      headers: { Authorization: `Bearer ${tokenOrgA}` },
      body: {
        services: [
          {
            serviceId: firstSvc.service_id,
            isEnabled: true,
            customPrice: 7777.00,
            customName: 'Super Custom Price For Org A Only',
          },
        ],
      },
    });

    const svcsResB = await apiRequest('/api/v1/onboarding/services', {
      headers: { Authorization: `Bearer ${tokenOrgB}` },
    });

    const bHasOrgAName = svcsResB.data.data.services.some(
      (s) => s.name === 'Super Custom Price For Org A Only'
    );
    assert.strictEqual(bHasOrgAName, false);
  });

  test('Attaching foreign organizationId in request body does NOT bypass tenant scoping', async () => {
    const spoofRes = await apiRequest('/api/v1/onboarding/business', {
      method: 'PUT',
      headers: { Authorization: `Bearer ${tokenOrgB}` },
      body: {
        organizationId: orgAId,
        businessName: 'Hacked Org A Name',
      },
    });

    assert.strictEqual(spoofRes.status, 200);

    const { rows } = await query('SELECT name FROM organizations WHERE id = $1', [orgAId]);
    assert.strictEqual(rows[0].name.startsWith('Isolation Org A'), true);
    assert.notStrictEqual(rows[0].name, 'Hacked Org A Name');
  });

  test('Phase 4: Customer created in Org A returns 404 when fetched by Org B', async () => {
    const custResA = await apiRequest('/api/v1/customers', {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenOrgA}` },
      body: {
        name: 'Isolated Org A Customer',
        phone: '+91 99111 55555',
        email: 'isolated_cust_a@test-opspilot.com',
        customerType: 'residential',
      },
    });
    assert.strictEqual(custResA.status, 201);
    const customerA = custResA.data.data;

    const getCustB = await apiRequest(`/api/v1/customers/${customerA.id}`, {
      headers: { Authorization: `Bearer ${tokenOrgB}` },
    });
    assert.strictEqual(getCustB.status, 404);
  });

  test('Phase 4: Asset, Job, and Service Request created in Org A return 404 when fetched by Org B, and dashboard counts are isolated', async () => {
    // 1. Create Customer in Org A
    const custResA = await apiRequest('/api/v1/customers', {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenOrgA}` },
      body: {
        name: 'Resource Test Customer A',
        phone: '+91 99111 66666',
        email: 'resource_cust_a@test-opspilot.com',
        customerType: 'commercial',
      },
    });
    assert.strictEqual(custResA.status, 201);
    const customerA = custResA.data.data;

    // 2. Create Asset in Org A
    const assetResA = await apiRequest(`/api/v1/customers/${customerA.id}/assets`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenOrgA}` },
      body: {
        name: 'Isolated Org A Asset',
        brand: 'Carrier',
        model: 'Infinity-21',
      },
    });
    assert.strictEqual(assetResA.status, 201);
    const assetA = assetResA.data.data;

    // 3. Create Service Request in Org A
    const srvResA = await query(
      `SELECT s.id FROM services s
       JOIN organizations o ON o.business_type_id = s.business_type_id
       WHERE o.id = $1 LIMIT 1`,
      [orgAId]
    );
    const serviceAId = srvResA.rows[0].id;

    const srResA = await apiRequest('/api/v1/service-requests', {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenOrgA}` },
      body: {
        customerId: customerA.id,
        assetId: assetA.id,
        serviceId: serviceAId,
        title: 'Isolated Org A Service Request',
        priority: 'HIGH',
        customFieldsData: {
          capacity_ton: 1.5,
          ac_type: 'Split AC',
          brand: 'Carrier',
          refrigerant_type: 'R32',
        },
      },
    });
    assert.strictEqual(srResA.status, 201);
    const srA = srResA.data.data;

    // 4. Create Job in Org A
    const jobResA = await apiRequest('/api/v1/jobs', {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenOrgA}` },
      body: {
        customerId: customerA.id,
        assetId: assetA.id,
        serviceId: serviceAId,
        title: 'Isolated Org A Job',
        priority: 'HIGH',
        customFieldsData: {
          capacity_ton: 1.5,
          ac_type: 'Split AC',
          brand: 'Carrier',
          refrigerant_type: 'R32',
        },
      },
    });
    assert.strictEqual(jobResA.status, 201);
    const jobA = jobResA.data.data;

    // Assert: Org B receives 404 when attempting to fetch Org A's asset, job, or service request
    const getAssetB = await apiRequest(`/api/v1/assets/${assetA.id}`, {
      headers: { Authorization: `Bearer ${tokenOrgB}` },
    });
    assert.strictEqual(getAssetB.status, 404);

    const getJobB = await apiRequest(`/api/v1/jobs/${jobA.id}`, {
      headers: { Authorization: `Bearer ${tokenOrgB}` },
    });
    assert.strictEqual(getJobB.status, 404);

    const getSrB = await apiRequest(`/api/v1/service-requests/${srA.id}`, {
      headers: { Authorization: `Bearer ${tokenOrgB}` },
    });
    assert.strictEqual(getSrB.status, 404);

    // Assert: Org B's dashboard summary counts do NOT include Org A's records
    const dashResB = await apiRequest('/api/v1/dashboard/summary', {
      headers: { Authorization: `Bearer ${tokenOrgB}` },
    });
    assert.strictEqual(dashResB.status, 200);
    const summaryB = dashResB.data.data;

    assert.strictEqual(summaryB.totalCustomers, 0);
    assert.strictEqual(summaryB.totalAssets, 0);
    assert.strictEqual(summaryB.activeJobs, 0);
    assert.strictEqual(summaryB.openRequests, 0);
  });
});
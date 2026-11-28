const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const app = require('../src/app');
const { query, closeDbPool } = require('../src/config/db');
const { getRedisClient, closeRedisClient } = require('../src/config/redis');
const authService = require('../src/services/authService');
const customerService = require('../src/services/customerService');
const assetService = require('../src/services/assetService');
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

describe('OpsPilot Phase 5 — Technician Mobile Workflow, GPS, Service Proof & Customer OTP Tests', () => {
  let tenantA;
  let tenantB;
  let techUserA;
  let techA;
  let techTokenA;
  let techUserB;
  let techB;
  let techTokenB;
  let customerA;
  let assetA;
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

    // 1. Register Tenant A (AC / HVAC)
    tenantA = await authService.register({
      businessName: 'Phase 5 Cool Air Tech',
      ownerName: 'Cool Air Owner',
      email: `owner_p5_a_${timestamp}@p5tech.local`,
      phone: '+91 99111 22334',
      password: 'Password123!',
      businessType: 'ac_hvac',
    });

    // 2. Register Tenant B (Solar)
    tenantB = await authService.register({
      businessName: 'Phase 5 Solar Systems',
      ownerName: 'Solar Owner',
      email: `owner_p5_b_${timestamp}@p5tech.local`,
      phone: '+91 99111 22335',
      password: 'Password123!',
      businessType: 'solar',
    });

    // 3. Create Technician A in Tenant A
    const techPwdHash = await hashPassword('Password123!');

    const { rows: uRowsA } = await query(
      `INSERT INTO users (organization_id, full_name, email, password_hash, phone, role, status)
       VALUES ($1, 'Ramesh Tech A', $2, $3, '+91 98700 11111', 'TECHNICIAN', 'ACTIVE')
       RETURNING id`,
      [tenantA.organization.id, `tech_a_${timestamp}@p5tech.local`, techPwdHash]
    );
    techUserA = uRowsA[0];

    const { rows: tRowsA } = await query(
      `INSERT INTO technicians (organization_id, user_id, name, phone, email, status)
       VALUES ($1, $2, 'Ramesh Tech A', '+91 98700 11111', $3, 'available')
       RETURNING id`,
      [tenantA.organization.id, techUserA.id, `tech_a_${timestamp}@p5tech.local`]
    );
    techA = tRowsA[0];

    // Login as Tech A to get token
    const loginA = await authService.login({
      email: `tech_a_${timestamp}@p5tech.local`,
      password: 'Password123!',
    });
    techTokenA = loginA.accessToken;

    // 4. Create Technician B in Tenant B
    const { rows: uRowsB } = await query(
      `INSERT INTO users (organization_id, full_name, email, password_hash, phone, role, status)
       VALUES ($1, 'Sunil Tech B', $2, $3, '+91 98700 22222', 'TECHNICIAN', 'ACTIVE')
       RETURNING id`,
      [tenantB.organization.id, `tech_b_${timestamp}@p5tech.local`, techPwdHash]
    );
    techUserB = uRowsB[0];

    const { rows: tRowsB } = await query(
      `INSERT INTO technicians (organization_id, user_id, name, phone, email, status)
       VALUES ($1, $2, 'Sunil Tech B', '+91 98700 22222', $3, 'available')
       RETURNING id`,
      [tenantB.organization.id, techUserB.id, `tech_b_${timestamp}@p5tech.local`]
    );
    techB = tRowsB[0];

    const loginB = await authService.login({
      email: `tech_b_${timestamp}@p5tech.local`,
      password: 'Password123!',
    });
    techTokenB = loginB.accessToken;


    // 5. Create Customer and Asset in Tenant A
    customerA = await customerService.createCustomer({
      organizationId: tenantA.organization.id,
      data: { name: 'Gaurav Sharma', phone: '+91 98200 44444', addressLine1: 'Flat 501, Palm Heights', city: 'Mumbai' },
    });

    assetA = await assetService.createAsset({
      organizationId: tenantA.organization.id,
      customerId: customerA.id,
      data: { name: 'Split AC 1.5 Ton', brand: 'Daikin', model: 'FTKM50', specifications: { capacity_ton: 1.5 } },
    });

    // Fetch AC service in Tenant A
    const { rows: svcRows } = await query(
      `SELECT id FROM services WHERE business_type_id = $1 AND is_active = true LIMIT 1`,
      [tenantA.organization.businessTypeId]
    );
    const serviceId = svcRows[0]?.id;

    // 6. Create and assign Job to Tech A
    jobA = await jobService.createJob({
      organizationId: tenantA.organization.id,
      userId: tenantA.user.id,
      data: {
        customerId: customerA.id,
        assetId: assetA.id,
        serviceId,
        technicianId: techA.id,
        title: 'AC Full Repair & Gas Refill',
        scheduledAt: new Date(Date.now() + 3600 * 1000).toISOString(),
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

  describe('1. Technician Authorization & Job Scoping', () => {
    test('GET /api/v1/technician/jobs - returns assigned jobs for authenticated technician', async () => {
      const res = await apiRequest('/api/v1/technician/jobs', {
        headers: { Authorization: `Bearer ${techTokenA}` },
      });

      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.data.success, true);
      assert.ok(Array.isArray(res.data.data.jobs));
      const found = res.data.data.jobs.find((j) => j.id === jobA.id);
      assert.ok(found, 'Assigned job should be in technician job list');
    });

    test('GET /api/v1/technician/jobs/:id - allows assigned technician', async () => {
      const res = await apiRequest(`/api/v1/technician/jobs/${jobA.id}`, {
        headers: { Authorization: `Bearer ${techTokenA}` },
      });

      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.data.success, true);
      assert.strictEqual(res.data.data.id, jobA.id);
      assert.ok(res.data.data.workflowProgress);
    });

    test('GET /api/v1/technician/jobs/:id - denies technician from another tenant', async () => {
      const res = await apiRequest(`/api/v1/technician/jobs/${jobA.id}`, {
        headers: { Authorization: `Bearer ${techTokenB}` },
      });

      // Cross tenant should return 404
      assert.strictEqual(res.status, 404);
    });
  });

  describe('2. GPS Location Events & Validation', () => {
    test('POST /api/v1/jobs/:id/location-events - records valid arrival location', async () => {
      const res = await apiRequest(`/api/v1/jobs/${jobA.id}/location-events`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${techTokenA}` },
        body: {
          eventType: 'ARRIVAL',
          latitude: 19.076,
          longitude: 72.8777,
          accuracyMeters: 8.5,
        },
      });

      assert.strictEqual(res.status, 201);
      assert.strictEqual(res.data.success, true);
      assert.strictEqual(res.data.data.event_type, 'ARRIVAL');
      assert.strictEqual(parseFloat(res.data.data.latitude), 19.076);
    });

    test('POST /api/v1/jobs/:id/location-events - rejects invalid latitude (>90)', async () => {
      const res = await apiRequest(`/api/v1/jobs/${jobA.id}/location-events`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${techTokenA}` },
        body: {
          eventType: 'ARRIVAL',
          latitude: 195.0,
          longitude: 72.8777,
        },
      });

      assert.strictEqual(res.status, 400);
      assert.strictEqual(res.data.success, false);
    });

    test('POST /api/v1/jobs/:id/location-events - rejects invalid longitude (<-180)', async () => {
      const res = await apiRequest(`/api/v1/jobs/${jobA.id}/location-events`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${techTokenA}` },
        body: {
          eventType: 'ARRIVAL',
          latitude: 19.0,
          longitude: -200.0,
        },
      });

      assert.strictEqual(res.status, 400);
      assert.strictEqual(res.data.success, false);
    });
  });

  describe('3. Diagnosis & Work Execution', () => {
    test('PUT /api/v1/jobs/:id/execution - saves on-site diagnosis and work performed', async () => {
      const res = await apiRequest(`/api/v1/jobs/${jobA.id}/execution`, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${techTokenA}` },
        body: {
          diagnosis: 'Capacitor degraded (measured 18uF), low suction pressure 55 PSI.',
          workPerformed: 'Replaced run capacitor with 45+5 MFD, torqued flare joint, recharged 400g R32.',
          recommendedAction: 'Clean filters every 30 days.',
          customerNotes: 'Cooling restored to 16°C grill temperature.',
        },
      });

      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.data.success, true);
      assert.strictEqual(res.data.data.diagnosis, 'Capacitor degraded (measured 18uF), low suction pressure 55 PSI.');
    });

    test('POST /api/v1/jobs/:id/parts - records parts and consumables used', async () => {
      const res = await apiRequest(`/api/v1/jobs/${jobA.id}/parts`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${techTokenA}` },
        body: {
          partName: '45+5 MFD Run Capacitor',
          partCode: 'CAP-45-5',
          quantity: 1,
          unitCost: 550.0,
          notes: 'Tested and installed',
        },
      });

      assert.strictEqual(res.status, 201);
      assert.strictEqual(res.data.success, true);
      assert.strictEqual(res.data.data.part_name, '45+5 MFD Run Capacitor');
    });
  });

  describe('4. Media Upload & Evidence Security', () => {
    test('POST /api/v1/jobs/:id/media - uploads before evidence photo', async () => {
      // 1x1 transparent PNG as base64
      const dummyBase64 = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

      const res = await apiRequest(`/api/v1/jobs/${jobA.id}/media`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${techTokenA}` },
        body: {
          stage: 'BEFORE',
          base64Data: dummyBase64,
          originalFilename: 'test_before_photo.png',
          mimeType: 'image/png',
        },
      });

      assert.strictEqual(res.status, 201);
      assert.strictEqual(res.data.success, true);
      assert.strictEqual(res.data.data.stage, 'BEFORE');
      assert.ok(res.data.data.storage_url);
    });

    test('POST /api/v1/jobs/:id/media - uploads after evidence photo', async () => {
      const dummyBase64 = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

      const res = await apiRequest(`/api/v1/jobs/${jobA.id}/media`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${techTokenA}` },
        body: {
          stage: 'AFTER',
          base64Data: dummyBase64,
          originalFilename: 'test_after_photo.png',
          mimeType: 'image/png',
        },
      });

      assert.strictEqual(res.status, 201);
      assert.strictEqual(res.data.success, true);
      assert.strictEqual(res.data.data.stage, 'AFTER');
    });

    test('POST /api/v1/jobs/:id/media - rejects unsupported MIME types', async () => {
      const res = await apiRequest(`/api/v1/jobs/${jobA.id}/media`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${techTokenA}` },
        body: {
          stage: 'BEFORE',
          base64Data: 'c29tZSBleGVjdXRhYmxlIGNvZGU=',
          originalFilename: 'script.exe',
          mimeType: 'application/x-msdownload',
        },
      });

      assert.strictEqual(res.status, 400);
      assert.strictEqual(res.data.success, false);
    });
  });

  describe('5. Dynamic Workflow Completion Enforcement (Cannot complete without OTP)', () => {
    test('PUT /api/v1/jobs/:id/status (COMPLETED) - rejects completion when customer approval/OTP is missing', async () => {
      const res = await apiRequest(`/api/v1/jobs/${jobA.id}/status`, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${techTokenA}` },
        body: {
          status: 'COMPLETED',
        },
      });

      assert.strictEqual(res.status, 400);
      assert.strictEqual(res.data.success, false);
      assert.match(res.data.message, /Missing required workflow step/);
    });
  });

  describe('6. Customer Approval & Redis OTP Verification', () => {
    let receivedDevOtp = null;

    test('POST /api/v1/jobs/:id/customer-approval/request - generates 6-digit OTP', async () => {
      const res = await apiRequest(`/api/v1/jobs/${jobA.id}/customer-approval/request`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${techTokenA}` },
      });

      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.data.success, true);
      assert.strictEqual(res.data.data.status, 'PENDING');
      assert.ok(res.data.data.devOtp, 'Development mode should provide test OTP');
      assert.strictEqual(res.data.data.devOtp.length, 6);
      receivedDevOtp = res.data.data.devOtp;
    });

    test('POST /api/v1/jobs/:id/customer-approval/request - enforces 60s resend cooldown', async () => {
      const res = await apiRequest(`/api/v1/jobs/${jobA.id}/customer-approval/request`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${techTokenA}` },
      });

      assert.strictEqual(res.status, 400);
      assert.strictEqual(res.data.success, false);
      assert.match(res.data.message, /wait \d+ seconds/);
    });

    test('POST /api/v1/jobs/:id/customer-approval/verify - rejects incorrect OTP', async () => {
      const res = await apiRequest(`/api/v1/jobs/${jobA.id}/customer-approval/verify`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${techTokenA}` },
        body: {
          otp: '000000',
        },
      });

      assert.strictEqual(res.status, 400);
      assert.strictEqual(res.data.success, false);
      assert.match(res.data.message, /Incorrect verification code/);
    });

    test('POST /api/v1/jobs/:id/customer-approval/verify - successfully verifies valid OTP', async () => {
      const res = await apiRequest(`/api/v1/jobs/${jobA.id}/customer-approval/verify`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${techTokenA}` },
        body: {
          otp: receivedDevOtp,
          notes: 'Customer verified on mobile screen.',
        },
      });

      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.data.success, true);
      assert.strictEqual(res.data.data.status, 'APPROVED');
    });
  });

  describe('7. Job Completion, Digital Service Report & Asset Passport', () => {
    test('PUT /api/v1/jobs/:id/status - completes job now that all required steps are satisfied', async () => {
      const res = await apiRequest(`/api/v1/jobs/${jobA.id}/status`, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${techTokenA}` },
        body: {
          status: 'COMPLETED',
        },
      });

      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.data.success, true);
      assert.strictEqual(res.data.data.status, 'COMPLETED');
      assert.ok(res.data.data.completed_at);
    });

    test('GET /api/v1/jobs/:id/service-report - generates database-backed Digital Service Report', async () => {
      const res = await apiRequest(`/api/v1/jobs/${jobA.id}/service-report`, {
        headers: { Authorization: `Bearer ${techTokenA}` },
      });

      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.data.success, true);
      const report = res.data.data;
      assert.ok(report.reportId);
      assert.strictEqual(report.job.status, 'COMPLETED');
      assert.strictEqual(report.customer.name, 'Gaurav Sharma');
      assert.strictEqual(report.technician.name, 'Ramesh Tech A');
      assert.ok(report.arrival);
      assert.strictEqual(report.evidence.beforePhotos.length, 1);
      assert.strictEqual(report.evidence.afterPhotos.length, 1);
      assert.strictEqual(report.partsUsed.length, 1);
      assert.strictEqual(report.customerApproval.status, 'APPROVED');
      assert.ok(report.timeline.length > 0);
    });

    test('GET /api/v1/assets/:id/passport - returns Asset Service Passport with service event', async () => {
      const res = await apiRequest(`/api/v1/assets/${assetA.id}/passport`, {
        headers: { Authorization: `Bearer ${techTokenA}` },
      });

      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.data.success, true);
      assert.ok(res.data.data.serviceEvents.length > 0);
      const event = res.data.data.serviceEvents[0];
      assert.strictEqual(event.event_type, 'JOB_COMPLETED');
    });
  });
});

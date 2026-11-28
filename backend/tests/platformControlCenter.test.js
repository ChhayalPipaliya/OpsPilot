const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const app = require('../src/app');
const { query, closeDbPool } = require('../src/config/db');
const authService = require('../src/services/authService');
const { closeRedisClient } = require('../src/config/redis');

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
    body: options.body ? (typeof options.body === 'string' ? options.body : JSON.stringify(options.body)) : undefined,
  });

  const data = await response.json().catch(() => ({}));
  return {
    status: response.status,
    headers: response.headers,
    data,
  };
}

describe('OpsPilot — Platform Control Center (Super Admin) Verification', () => {
  let platformAdminToken;
  let tenantOwnerToken;
  let testOrgId;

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

    try {
      const demoRes = await authService.platformDemoLogin();
      platformAdminToken = demoRes.accessToken;
    } catch (_) {
      const loginRes = await authService.login({
        email: 'platform.admin@opspilot.internal',
        password: process.env.PLATFORM_ADMIN_PASSWORD || 'PlatformAdmin2026!',
      });
      platformAdminToken = loginRes.accessToken;
    }

    const tenantRes = await authService.register({
      businessName: `SuperAdmin Test Org ${timestamp}`,
      businessType: 'ac_hvac',
      ownerName: 'Test Tenant Owner',
      email: `tenant.owner.${timestamp}@example.com`,
      phone: '+919876543210',
      password: 'StrongPassword123!',
    });
    tenantOwnerToken = tenantRes.accessToken;
    testOrgId = tenantRes.organization.id;
  });

  after(async () => {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await closeDbPool();
    await closeRedisClient();
  });

  test('1. Unauthenticated requests to /platform/* are rejected with 401', async () => {
    const res = await apiRequest('/api/v1/platform/summary');
    assert.equal(res.status, 401);
  });

  test('2. Tenant OWNER cannot access /platform/* (403 Forbidden)', async () => {
    const res = await apiRequest('/api/v1/platform/summary', {
      headers: { Authorization: `Bearer ${tenantOwnerToken}` },
    });
    assert.equal(res.status, 403);
  });

  test('3. PLATFORM_ADMIN can access /platform/summary and receives system telemetry', async () => {
    const res = await apiRequest('/api/v1/platform/summary', {
      headers: { Authorization: `Bearer ${platformAdminToken}` },
    });
    assert.equal(res.status, 200);
    assert.ok(res.data.success);
    assert.ok(res.data.data.organizations);
    assert.ok(typeof res.data.data.organizations.total === 'number');
    assert.ok(res.data.data.subscriptions);
  });

  test('4. PLATFORM_ADMIN can list organizations with pagination', async () => {
    const res = await apiRequest('/api/v1/platform/organizations?page=1&limit=5', {
      headers: { Authorization: `Bearer ${platformAdminToken}` },
    });
    assert.equal(res.status, 200);
    assert.ok(Array.isArray(res.data.data.organizations));
    assert.ok(res.data.data.organizations.length > 0);
  });

  test('5. PLATFORM_ADMIN can inspect organization detail including subscription and usage', async () => {
    const res = await apiRequest(`/api/v1/platform/organizations/${testOrgId}`, {
      headers: { Authorization: `Bearer ${platformAdminToken}` },
    });
    assert.equal(res.status, 200);
    assert.equal(res.data.data.id, testOrgId);
    assert.ok(res.data.data.subscription !== undefined);
  });

  test('6. PLATFORM_ADMIN can extend trial with a required audit reason', async () => {
    const badRes = await apiRequest(`/api/v1/platform/organizations/${testOrgId}/trial-extension`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${platformAdminToken}` },
      body: { additionalDays: 14 },
    });
    assert.equal(badRes.status, 400);

    const goodRes = await apiRequest(`/api/v1/platform/organizations/${testOrgId}/trial-extension`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${platformAdminToken}` },
      body: { additionalDays: 14, reason: 'Pilot onboarding extension by platform super admin' },
    });
    assert.equal(goodRes.status, 200);
  });

  test('7. Suspending an organization logs to platform_audit_logs', async () => {
    const res = await apiRequest(`/api/v1/platform/organizations/${testOrgId}/suspend`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${platformAdminToken}` },
      body: { reason: 'Policy violation for automated test verification' },
    });
    assert.equal(res.status, 200);

    const auditRes = await apiRequest(`/api/v1/platform/audit-logs?organizationId=${testOrgId}&action=SUSPEND_ORGANIZATION`, {
      headers: { Authorization: `Bearer ${platformAdminToken}` },
    });
    assert.equal(auditRes.status, 200);
    assert.ok(auditRes.data.data.logs.length >= 1);
    assert.equal(auditRes.data.data.logs[0].action, 'SUSPEND_ORGANIZATION');

    const reactivateRes = await apiRequest(`/api/v1/platform/organizations/${testOrgId}/reactivate`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${platformAdminToken}` },
      body: { reason: 'Cleaned up after test' },
    });
    assert.equal(reactivateRes.status, 200);
  });

  test('8. PLATFORM_ADMIN can retrieve platform health vitals', async () => {
    const res = await apiRequest('/api/v1/platform/health', {
      headers: { Authorization: `Bearer ${platformAdminToken}` },
    });
    assert.equal(res.status, 200);
    assert.ok(res.data.data.database);
    assert.ok(res.data.data.database.status);
    assert.ok(res.data.data.nodeVersion);
  });

  test('9. PLATFORM_ADMIN can list demo workspaces and plans', async () => {
    const demoRes = await apiRequest('/api/v1/platform/demo', {
      headers: { Authorization: `Bearer ${platformAdminToken}` },
    });
    assert.equal(demoRes.status, 200);
    assert.ok(Array.isArray(demoRes.data.data));

    const plansRes = await apiRequest('/api/v1/platform/plans', {
      headers: { Authorization: `Bearer ${platformAdminToken}` },
    });
    assert.equal(plansRes.status, 200);
    assert.ok(Array.isArray(plansRes.data.data));
  });
});
const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const app = require('../src/app');
const env = require('../src/config/env');
const { query, closeDbPool } = require('../src/config/db');
const { checkRedisConnection, closeRedisClient } = require('../src/config/redis');
const authService = require('../src/services/authService');
const seedDemoData = require('../src/db/seeds/003_demo_data_seed');

describe('OpsPilot — Production-Safe Demo Quick Login System Verification', () => {
  let server;
  let baseUrl;
  let regularUserEmail;
  let regularUserPassword = 'RegularUser2026!#';

  before(async () => {
    await checkRedisConnection();
    await new Promise((resolve) => {
      server = http.createServer(app);
      server.listen(0, () => {
        const port = server.address().port;
        baseUrl = `http://localhost:${port}`;
        resolve();
      });
    });

    // Register a standard non-demo user for normal login test (L)
    regularUserEmail = `standard_user_${Date.now()}@opspilot.test`;
    await authService.register({
      businessName: 'Standard Operations Ltd',
      ownerName: 'Standard Owner',
      email: regularUserEmail,
      phone: '+91 99887 76655',
      password: regularUserPassword,
      businessType: 'ac_hvac',
    });
  });

  after(async () => {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await query("DELETE FROM users WHERE email = $1", [regularUserEmail]);
    await query("DELETE FROM organizations WHERE slug LIKE 'standard-operations%'");
    await closeDbPool();
    await closeRedisClient();
  });

  const apiRequest = async (endpoint, options = {}) => {
    const url = `${baseUrl}${endpoint}`;
    const headers = { 'Content-Type': 'application/json', ...options.headers };
    const res = await fetch(url, {
      ...options,
      headers,
      body: options.body ? JSON.stringify(options.body) : undefined,
    });
    const contentType = res.headers.get('content-type') || '';
    let data;
    if (contentType.includes('application/json')) {
      data = await res.json().catch(() => ({}));
    } else {
      data = await res.text().catch(() => '');
    }
    return { status: res.status, data, headers: res.headers };
  };

  // Requirement A: AC demo login works
  test('A. AC demo login works', async () => {
    const res = await apiRequest('/api/v1/auth/demo-login', {
      method: 'POST',
      body: { demoKey: 'ac_hvac' },
    });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.data.success, true);
    assert.strictEqual(res.data.data.organization.businessType, 'ac_hvac');
    assert.strictEqual(res.data.data.user.role, 'OWNER');
    assert.strictEqual(res.data.data.user.isDemo, true);
    assert.ok(res.data.data.accessToken);
  });

  // Requirement B: Solar demo login works
  test('B. Solar demo login works', async () => {
    const res = await apiRequest('/api/v1/auth/demo-login', {
      method: 'POST',
      body: { demoKey: 'solar' },
    });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.data.success, true);
    assert.strictEqual(res.data.data.organization.businessType, 'solar');
    assert.strictEqual(res.data.data.user.role, 'OWNER');
    assert.ok(res.data.data.accessToken);
  });

  // Requirement C: RO demo login works
  test('C. RO demo login works', async () => {
    const res = await apiRequest('/api/v1/auth/demo-login', {
      method: 'POST',
      body: { demoKey: 'ro_water_purifier' },
    });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.data.success, true);
    assert.strictEqual(res.data.data.organization.businessType, 'ro_water_purifier');
    assert.strictEqual(res.data.data.user.role, 'OWNER');
    assert.ok(res.data.data.accessToken);
  });

  // Requirement D: CCTV demo login works
  test('D. CCTV demo login works', async () => {
    const res = await apiRequest('/api/v1/auth/demo-login', {
      method: 'POST',
      body: { demoKey: 'cctv_security' },
    });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.data.success, true);
    assert.strictEqual(res.data.data.organization.businessType, 'cctv_security');
    assert.strictEqual(res.data.data.user.role, 'OWNER');
    assert.ok(res.data.data.accessToken);
  });

  // Requirement E: Appliance demo login works
  test('E. Appliance demo login works', async () => {
    const res = await apiRequest('/api/v1/auth/demo-login', {
      method: 'POST',
      body: { demoKey: 'appliance_repair' },
    });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.data.success, true);
    assert.strictEqual(res.data.data.organization.businessType, 'appliance_repair');
    assert.strictEqual(res.data.data.user.role, 'OWNER');
    assert.ok(res.data.data.accessToken);
  });

  // Requirement F: Plumbing demo login works
  test('F. Plumbing demo login works', async () => {
    const res = await apiRequest('/api/v1/auth/demo-login', {
      method: 'POST',
      body: { demoKey: 'plumbing' },
    });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.data.success, true);
    assert.strictEqual(res.data.data.organization.businessType, 'plumbing');
    assert.strictEqual(res.data.data.user.role, 'OWNER');
    assert.ok(res.data.data.accessToken);
  });

  // Requirement G: Electrical demo login works
  test('G. Electrical demo login works', async () => {
    const res = await apiRequest('/api/v1/auth/demo-login', {
      method: 'POST',
      body: { demoKey: 'electrical' },
    });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.data.success, true);
    assert.strictEqual(res.data.data.organization.businessType, 'electrical');
    assert.strictEqual(res.data.data.user.role, 'OWNER');
    assert.ok(res.data.data.accessToken);
  });

  // Requirement H: Cleaning demo login works
  test('H. Cleaning demo login works', async () => {
    const res = await apiRequest('/api/v1/auth/demo-login', {
      method: 'POST',
      body: { demoKey: 'cleaning' },
    });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.data.success, true);
    assert.strictEqual(res.data.data.organization.businessType, 'cleaning');
    assert.strictEqual(res.data.data.user.role, 'OWNER');
    assert.ok(res.data.data.accessToken);
  });

  // Requirement I: Super Admin demo login works
  test('I. Super Admin demo login works', async () => {
    const res = await apiRequest('/api/v1/auth/demo-login', {
      method: 'POST',
      body: { demoKey: 'platform_admin' },
    });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.data.success, true);
    assert.strictEqual(res.data.data.user.role, 'PLATFORM_ADMIN');
    assert.strictEqual(res.data.data.user.isPlatformAdmin, true);
    assert.strictEqual(res.data.data.organization, null);
    assert.ok(res.data.data.accessToken);
  });

  // Requirement J: Invalid demoKey is rejected
  test('J. Invalid demoKey is rejected', async () => {
    const res = await apiRequest('/api/v1/auth/demo-login', {
      method: 'POST',
      body: { demoKey: 'invalid_super_fake_trade' },
    });
    assert.strictEqual(res.status, 400);
    assert.strictEqual(res.data.success, false);
  });

  // Requirement K: Demo login disabled when DEMO_QUICK_LOGIN_ENABLED=false
  test('K. Demo login disabled when DEMO_QUICK_LOGIN_ENABLED=false', async () => {
    const originalSetting = env.DEMO_QUICK_LOGIN_ENABLED;
    try {
      env.DEMO_QUICK_LOGIN_ENABLED = false;

      const res = await apiRequest('/api/v1/auth/demo-login', {
        method: 'POST',
        body: { demoKey: 'solar' },
      });

      assert.strictEqual(res.status, 403);
      assert.strictEqual(res.data.code, 'DEMO_MODE_DISABLED');
      assert.match(res.data.message, /disabled/i);

      // Verify public config endpoint returns false
      const cfgRes = await apiRequest('/api/v1/auth/demo-config');
      assert.strictEqual(cfgRes.status, 200);
      assert.strictEqual(cfgRes.data.data.enabled, false);
    } finally {
      env.DEMO_QUICK_LOGIN_ENABLED = originalSetting;
    }
  });

  // Requirement L: Normal email/password login still works
  test('L. Normal email/password login still works for non-demo accounts', async () => {
    const res = await apiRequest('/api/v1/auth/login', {
      method: 'POST',
      body: {
        email: regularUserEmail,
        password: regularUserPassword,
      },
    });

    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.data.success, true);
    assert.strictEqual(res.data.data.user.email, regularUserEmail);
    assert.ok(res.data.data.accessToken);
  });

  // Requirement M: Demo account cannot login through normal email/password login
  test('M. Demo account cannot login through normal email/password login', async () => {
    const demoEmails = [
      'demo@opspilot.local',
      'demo.solar@opspilot.local',
      'demo.ro@opspilot.local',
      'admin@opspilot.local',
    ];

    for (const email of demoEmails) {
      const res = await apiRequest('/api/v1/auth/login', {
        method: 'POST',
        body: {
          email,
          password: 'Password123!',
        },
      });

      assert.strictEqual(res.status, 401);
      assert.strictEqual(res.data.success, false);
      assert.strictEqual(res.data.message, 'Demo accounts must be accessed using Demo Quick Login.');
    }
  });

  // Requirement N & O: Each demo key maps to correct organization and business type
  test('N & O. Each demo key maps to the correct organization and business type', async () => {
    const expectedMappings = [
      { key: 'ac_hvac', expectedOrg: 'AC / HVAC Demo', expectedType: 'ac_hvac' },
      { key: 'solar', expectedOrg: 'Solar Demo', expectedType: 'solar' },
      { key: 'ro_water_purifier', expectedOrg: 'RO / Water Purifier Demo', expectedType: 'ro_water_purifier' },
      { key: 'cctv_security', expectedOrg: 'CCTV / Security Demo', expectedType: 'cctv_security' },
      { key: 'appliance_repair', expectedOrg: 'Appliance Repair Demo', expectedType: 'appliance_repair' },
      { key: 'plumbing', expectedOrg: 'Plumbing Demo', expectedType: 'plumbing' },
      { key: 'electrical', expectedOrg: 'Electrical Demo', expectedType: 'electrical' },
      { key: 'cleaning', expectedOrg: 'Cleaning Demo', expectedType: 'cleaning' },
    ];

    for (const m of expectedMappings) {
      const res = await apiRequest('/api/v1/auth/demo-login', {
        method: 'POST',
        body: { demoKey: m.key },
      });

      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.data.data.organization.name, m.expectedOrg);
      assert.strictEqual(res.data.data.organization.businessType, m.expectedType);
    }
  });

  // Requirement P: Tenant isolation remains intact
  test('P. Tenant isolation remains intact between demo organizations', async () => {
    const loginSolar = await apiRequest('/api/v1/auth/demo-login', {
      method: 'POST',
      body: { demoKey: 'solar' },
    });
    const solarToken = loginSolar.data.data.accessToken;

    const loginAC = await apiRequest('/api/v1/auth/demo-login', {
      method: 'POST',
      body: { demoKey: 'ac_hvac' },
    });
    const acToken = loginAC.data.data.accessToken;

    // Fetch customers using Solar token
    const solarCusts = await apiRequest('/api/v1/customers', {
      headers: { Authorization: `Bearer ${solarToken}` },
    });
    assert.strictEqual(solarCusts.status, 200);
    const solarCustList = solarCusts.data.data?.items || solarCusts.data.data?.data || solarCusts.data.data?.customers || [];
    const solarCustNames = solarCustList.map((c) => c.name);

    // Fetch customers using AC token
    const acCusts = await apiRequest('/api/v1/customers', {
      headers: { Authorization: `Bearer ${acToken}` },
    });
    assert.strictEqual(acCusts.status, 200);
    const acCustList = acCusts.data.data?.items || acCusts.data.data?.data || acCusts.data.data?.customers || [];
    const acCustNames = acCustList.map((c) => c.name);

    // Verify disjoint datasets
    assert.ok(solarCustNames.includes('Shree Residency'));
    assert.ok(!solarCustNames.includes('Mehul Shah'));
    assert.ok(acCustNames.includes('Mehul Shah'));
  });

  // Requirement Q: OWNER cannot access PLATFORM_ADMIN APIs
  test('Q. OWNER cannot access PLATFORM_ADMIN APIs (403 Forbidden)', async () => {
    const loginSolar = await apiRequest('/api/v1/auth/demo-login', {
      method: 'POST',
      body: { demoKey: 'solar' },
    });
    const solarToken = loginSolar.data.data.accessToken;

    const platformRes = await apiRequest('/api/v1/platform/organizations', {
      headers: { Authorization: `Bearer ${solarToken}` },
    });

    assert.strictEqual(platformRes.status, 403);
    assert.strictEqual(platformRes.data.success, false);
  });

  // Requirement R: PLATFORM_ADMIN can access platform APIs
  test('R. PLATFORM_ADMIN can access platform APIs', async () => {
    const loginAdmin = await apiRequest('/api/v1/auth/demo-login', {
      method: 'POST',
      body: { demoKey: 'platform_admin' },
    });
    const adminToken = loginAdmin.data.data.accessToken;

    const platformRes = await apiRequest('/api/v1/platform/organizations', {
      headers: { Authorization: `Bearer ${adminToken}` },
    });

    assert.strictEqual(platformRes.status, 200);
    assert.strictEqual(platformRes.data.success, true);
    assert.ok(Array.isArray(platformRes.data.data.organizations || platformRes.data.data));
  });

  // Requirement S: Demo seed is idempotent
  test('S. Demo seed is idempotent (can execute multiple times safely)', async () => {
    // Run seed twice to confirm no unique constraint errors or duplicate records
    await seedDemoData();
    await seedDemoData();

    const { rows: orgs } = await query("SELECT count(*) as count FROM organizations WHERE is_demo = true");
    assert.strictEqual(parseInt(orgs[0].count, 10), 8);
  });

  // Requirement T: Demo jobs contain valid custom_fields_data
  test('T. Demo jobs contain valid custom_fields_data', async () => {
    const { rows: jobs } = await query(
      `SELECT j.job_number, j.status, j.custom_fields_data, bt.key as trade
       FROM jobs j
       JOIN organizations o ON o.id = j.organization_id
       JOIN business_types bt ON bt.id = o.business_type_id
       WHERE o.is_demo = true AND j.status = 'COMPLETED'
       LIMIT 10`
    );

    assert.ok(jobs.length >= 8, 'Expected at least 8 completed demo jobs across demo orgs');
    for (const job of jobs) {
      assert.ok(job.custom_fields_data && typeof job.custom_fields_data === 'object');
      assert.ok(Object.keys(job.custom_fields_data).length > 0, `Job ${job.job_number} should have custom_fields_data`);
    }
  });

  // Requirement U & V: Completed demo jobs generate Service Reports with dynamic custom fields
  test('U & V. Completed demo jobs can generate Service Reports with dynamic custom fields', async () => {
    const loginAC = await apiRequest('/api/v1/auth/demo-login', {
      method: 'POST',
      body: { demoKey: 'ac_hvac' },
    });
    const acToken = loginAC.data.data.accessToken;

    // Get jobs
    const jobsRes = await apiRequest('/api/v1/jobs', {
      headers: { Authorization: `Bearer ${acToken}` },
    });
    assert.strictEqual(jobsRes.status, 200);
    const completedJob = (jobsRes.data.data?.jobs || jobsRes.data.data || []).find((j) => j.status === 'COMPLETED');
    assert.ok(completedJob, 'Expected a completed job in AC Demo');

    // Fetch JSON Service Report
    const reportRes = await apiRequest(`/api/v1/jobs/${completedJob.id}/service-report`, {
      headers: { Authorization: `Bearer ${acToken}` },
    });
    assert.strictEqual(reportRes.status, 200);
    assert.strictEqual(reportRes.data.success, true);
    assert.ok(reportRes.data.data.customFields, 'Service Report must contain customFields');
    assert.ok(
      (reportRes.data.data.customFields?.all?.length > 0) || 
      (Object.keys(reportRes.data.data.customFieldsData || {}).length > 0),
      'Service report must have populated dynamic fields'
    );

    // Fetch HTML Service Report (print/PDF)
    const reportHtmlRes = await apiRequest(`/api/v1/jobs/${completedJob.id}/service-report?format=html`, {
      headers: { Authorization: `Bearer ${acToken}`, Accept: 'text/html' },
    });
    assert.strictEqual(reportHtmlRes.status, 200);
    assert.ok(typeof reportHtmlRes.data === 'string' && reportHtmlRes.data.includes('<!DOCTYPE html>'));
  });

  // Requirement W: Demo account credentials are not exposed by frontend
  test('W. Demo account credentials are not exposed in frontend bundle or components', () => {
    const loginJsx = fs.readFileSync(
      path.resolve(__dirname, '../../frontend/src/pages/Auth/Login.jsx'),
      'utf8'
    );

    assert.strictEqual(loginJsx.includes('Password123!'), false, 'Frontend Login.jsx must not contain demo passwords');
    assert.strictEqual(loginJsx.includes('demo@opspilot.local'), false, 'Frontend Login.jsx must not contain demo emails');
    assert.strictEqual(loginJsx.includes('admin@opspilot.local'), false, 'Frontend Login.jsx must not contain super admin email');
  });
});

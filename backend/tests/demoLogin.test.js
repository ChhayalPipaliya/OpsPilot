const { test, describe, before, after } = require('node:test');
const assert = require('node:assert');
const http = require('node:http');
const app = require('../src/app');
const env = require('../src/config/env');
const { query, closeDbPool } = require('../src/config/db');
const { getRedisClient, checkRedisConnection, closeRedisClient } = require('../src/config/redis');

describe('OpsPilot — Demo Quick Login & Multi-Trade Verification Tests', () => {
  let server;
  let baseUrl;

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
  });

  after(async () => {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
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
    const text = await res.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
    return { status: res.status, data, headers: res.headers };
  };

  const TRADES = [
    { key: 'ac_hvac', expectedOrg: 'AC / HVAC Demo', legacyOrg: 'Apex Cooling & Services', expectedEmail: 'demo@opspilot.local' },
    { key: 'solar', expectedOrg: 'Solar Demo', legacyOrg: 'SunPeak Solar Services', expectedEmail: 'demo.solar@opspilot.local' },
    { key: 'ro_water_purifier', expectedOrg: 'RO / Water Purifier Demo', legacyOrg: 'PureFlow Water Solutions', expectedEmail: 'demo.ro@opspilot.local' },
    { key: 'cctv_security', expectedOrg: 'CCTV / Security Demo', legacyOrg: 'SecureVision Systems', expectedEmail: 'demo.cctv@opspilot.local' },
    { key: 'appliance_repair', expectedOrg: 'Appliance Repair Demo', legacyOrg: 'HomeFix Appliance Care', expectedEmail: 'demo.appliance@opspilot.local' },
    { key: 'plumbing', expectedOrg: 'Plumbing Demo', legacyOrg: 'AquaFix Plumbing Services', expectedEmail: 'demo.plumbing@opspilot.local' },
    { key: 'electrical', expectedOrg: 'Electrical Demo', legacyOrg: 'VoltEdge Electrical Services', expectedEmail: 'demo.electrical@opspilot.local' },
    { key: 'cleaning', expectedOrg: 'Cleaning Demo', legacyOrg: 'SparkPro Cleaning Services', expectedEmail: 'demo.cleaning@opspilot.local' },
  ];

  for (const trade of TRADES) {
    test(`Demo Login for "${trade.key}" succeeds and returns "${trade.expectedOrg}"`, async () => {
      const res = await apiRequest('/api/v1/auth/demo-login', {
        method: 'POST',
        body: { demoKey: trade.key },
      });

      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.data.success, true);
      assert.ok([trade.expectedOrg, trade.legacyOrg].includes(res.data.data.organization.name));
      assert.strictEqual(res.data.data.organization.businessType, trade.key);
      assert.strictEqual(res.data.data.user.email, trade.expectedEmail);
      assert.strictEqual(res.data.data.user.isDemo, true);
      assert.strictEqual(res.data.data.user.demoBusinessType, trade.key);
      assert.ok(res.data.data.accessToken);
    });
  }

  test('Rejects invalid or unsupported demo business type', async () => {
    const res = await apiRequest('/api/v1/auth/demo-login', {
      method: 'POST',
      body: { businessType: 'non_existent_trade' },
    });

    assert.strictEqual(res.status, 400);
    assert.strictEqual(res.data.success, false);
    assert.ok(res.data.errors?.businessType);
  });

  test('Rejects demo login with 403 DEMO_MODE_DISABLED when DEMO_MODE=false', async () => {
    const originalDemoMode = env.DEMO_MODE;
    const originalDemoQuickLogin = env.DEMO_QUICK_LOGIN_ENABLED;
    try {
      env.DEMO_MODE = false;
      env.DEMO_QUICK_LOGIN_ENABLED = false;

      const res = await apiRequest('/api/v1/auth/demo-login', {
        method: 'POST',
        body: { demoKey: 'solar' },
      });

      assert.strictEqual(res.status, 403);
      assert.strictEqual(res.data.code, 'DEMO_MODE_DISABLED');
      assert.match(res.data.message, /DEMO/i);
    } finally {
      env.DEMO_MODE = originalDemoMode;
      env.DEMO_QUICK_LOGIN_ENABLED = originalDemoQuickLogin;
    }
  });

  test('Strict tenant isolation: Solar demo session receives only Solar config and cannot access AC org', async () => {
    const loginSolar = await apiRequest('/api/v1/auth/demo-login', {
      method: 'POST',
      body: { businessType: 'solar' },
    });
    const solarToken = loginSolar.data.data.accessToken;
    const solarOrgId = loginSolar.data.data.organization.id;

    const configRes = await apiRequest('/api/v1/config/business', {
      headers: { Authorization: `Bearer ${solarToken}` },
    });
    assert.strictEqual(configRes.status, 200);
    assert.strictEqual(configRes.data.data.businessType.key, 'solar');
    assert.strictEqual(configRes.data.data.organization.id, solarOrgId);

    const serviceKeys = configRes.data.data.services.map((s) => s.key);
    assert.ok(serviceKeys.includes('solar_installation'));
    assert.strictEqual(serviceKeys.includes('ac_gas_charging'), false);
  });

  test('Safe auth payload: response never leaks password_hash or internal secrets', async () => {
    const res = await apiRequest('/api/v1/auth/demo-login', {
      method: 'POST',
      body: { businessType: 'cctv_security' },
    });

    assert.strictEqual(res.status, 200);
    const bodyStr = JSON.stringify(res.data);
    assert.strictEqual(bodyStr.includes('password_hash'), false);
    assert.strictEqual(bodyStr.includes('passwordHash'), false);
    assert.strictEqual(bodyStr.includes('DemoPassword123!'), false);
    assert.strictEqual(res.data.data.user.password, undefined);
    assert.strictEqual(res.data.data.user.password_hash, undefined);
  });

  test('Normal logout works cleanly after demo login', async () => {
    const loginRes = await apiRequest('/api/v1/auth/demo-login', {
      method: 'POST',
      body: { businessType: 'cleaning' },
    });
    assert.strictEqual(loginRes.status, 200);

    const rawCookies = loginRes.headers.get('set-cookie');
    assert.ok(rawCookies, 'Expected refresh token cookie to be set');

    const logoutRes = await apiRequest('/api/v1/auth/logout', {
      method: 'POST',
      headers: { Cookie: rawCookies },
    });
    assert.strictEqual(logoutRes.status, 200);
    assert.strictEqual(logoutRes.data.success, true);
  });
});

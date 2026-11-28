const { describe, test, before, after } = require('node:test');
const assert = require('node:assert');
const http = require('http');
const app = require('../src/app');
const { query, closeDbPool } = require('../src/config/db');
const { getRedisClient, checkRedisConnection, closeRedisClient } = require('../src/config/redis');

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

describe('OpsPilot Phase 3 — Configurable Business Engine & Redis Cache Tests', () => {
  let demoToken;
  let demoOrgId;

  before(async () => {
    await checkRedisConnection();

    server = http.createServer(app);
    await new Promise((resolve) => {
      server.listen(0, () => {
        const port = server.address().port;
        baseUrl = `http://localhost:${port}`;
        resolve();
      });
    });

    const loginRes = await apiRequest('/api/v1/auth/demo-login', {
      method: 'POST',
      body: {
        businessType: 'ac_hvac',
      },
    });

    assert.strictEqual(loginRes.status, 200);
    demoToken = loginRes.data.data.accessToken;
    demoOrgId = loginRes.data.data.organization.id;
  });

  after(async () => {
    await new Promise((resolve) => server.close(resolve));
    await closeDbPool();
    await closeRedisClient();
  });

  test('GET /api/v1/config/business - returns dynamic configuration for AC/HVAC', async () => {
    const res = await apiRequest('/api/v1/config/business', {
      headers: { Authorization: `Bearer ${demoToken}` },
    });

    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.data.success, true);
    const data = res.data.data;

    assert.strictEqual(data.businessType.key, 'ac_hvac');
    assert.strictEqual(data.businessType.name, 'AC / HVAC');

    assert.ok(Array.isArray(data.categories));
    assert.ok(data.categories.length >= 4);

    assert.ok(Array.isArray(data.services));
    assert.ok(data.services.length >= 5);
    const hasGasCharging = data.services.some((s) => s.key === 'ac_gas_charging');
    assert.ok(hasGasCharging);

    assert.ok(Array.isArray(data.customFields));
    assert.ok(data.customFields.length >= 7);
    const acTypeField = data.customFields.find((f) => f.key === 'ac_type');
    assert.ok(acTypeField);
    assert.strictEqual(acTypeField.field_type, 'select');
    assert.ok(Array.isArray(acTypeField.options));
    assert.ok(acTypeField.options.includes('Split AC'));

    assert.ok(data.workflows);
    assert.ok(Array.isArray(data.workflows.steps));
    assert.ok(data.workflows.steps.length >= 8);
    assert.strictEqual(data.workflows.steps[0].stepType, 'request');
  });

  test('Redis Cache - verifies cache storage and subsequent cache hit', async () => {
    const redis = getRedisClient();
    const cacheKey = `opspilot:org-config:${demoOrgId}`;

    const cached = await redis.get(cacheKey);
    assert.ok(cached, 'Expected config to be cached in Redis');
    const parsed = JSON.parse(cached);
    assert.strictEqual(parsed.businessType.key, 'ac_hvac');

    const secondRes = await apiRequest('/api/v1/config/business', {
      headers: { Authorization: `Bearer ${demoToken}` },
    });
    assert.strictEqual(secondRes.status, 200);
    assert.strictEqual(secondRes.data.data.businessType.key, 'ac_hvac');
  });

  test('GET /api/v1/config/services/:serviceKey - retrieves single service with custom fields', async () => {
    const res = await apiRequest('/api/v1/config/services/ac_gas_charging', {
      headers: { Authorization: `Bearer ${demoToken}` },
    });

    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.data.data.key, 'ac_gas_charging');
    assert.ok(Array.isArray(res.data.data.customFields));
    assert.ok(res.data.data.workflow);
  });

  test('GET /api/v1/config/services/:serviceKey - returns 404 for unknown service', async () => {
    const res = await apiRequest('/api/v1/config/services/non_existent_service', {
      headers: { Authorization: `Bearer ${demoToken}` },
    });

    assert.strictEqual(res.status, 404);
  });
});
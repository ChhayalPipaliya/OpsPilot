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

describe('OpsPilot Phase 3 — Organization Onboarding Wizard Tests', () => {
  let ownerToken;
  let ownerEmail = 'onboarding_owner@test-opspilot.com';

  before(async () => {
    server = http.createServer(app);
    await new Promise((resolve) => {
      server.listen(0, () => {
        const port = server.address().port;
        baseUrl = `http://localhost:${port}`;
        resolve();
      });
    });

    await query("DELETE FROM users WHERE email = $1", [ownerEmail]);
    await query("DELETE FROM organizations WHERE slug LIKE 'onboard-test-%'");

    const res = await apiRequest('/api/v1/auth/register', {
      method: 'POST',
      body: {
        ownerName: 'Pooja Verma',
        businessName: 'Onboard Test AC Tech',
        email: ownerEmail,
        phone: '+91 99887 76655',
        businessType: 'ac_hvac',
        password: 'Password123!',
        confirmPassword: 'Password123!',
      },
    });

    assert.strictEqual(res.status, 201);
    ownerToken = res.data.data.accessToken;
  });

  after(async () => {
    await query("DELETE FROM users WHERE email = $1", [ownerEmail]);
    await query("DELETE FROM organizations WHERE slug LIKE 'onboard-test-%'");
    await new Promise((resolve) => server.close(resolve));
    await closeDbPool();
    await closeRedisClient();
  });

  test('GET /api/v1/onboarding - rejects unauthenticated access', async () => {
    const res = await apiRequest('/api/v1/onboarding');
    assert.strictEqual(res.status, 401);
  });

  test('GET /api/v1/onboarding - returns initial onboarding state for owner', async () => {
    const res = await apiRequest('/api/v1/onboarding', {
      headers: { Authorization: `Bearer ${ownerToken}` },
    });

    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.data.success, true);
    assert.strictEqual(res.data.data.organization.onboardingCompleted, false);
    assert.strictEqual(res.data.data.businessType.key, 'ac_hvac');
    assert.strictEqual(res.data.data.owner.email, ownerEmail);
  });

  test('PUT /api/v1/onboarding/business - updates business profile (Step 1)', async () => {
    const res = await apiRequest('/api/v1/onboarding/business', {
      method: 'PUT',
      headers: { Authorization: `Bearer ${ownerToken}` },
      body: {
        businessName: 'Apex Precision Climate Works',
        ownerName: 'Pooja S. Verma',
        phone: '+91 99887 76600',
        address: 'Suite 102, Commercial Plaza, Ahmedabad, Gujarat',
      },
    });

    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.data.data.organization.businessName, 'Apex Precision Climate Works');
    assert.strictEqual(res.data.data.organization.onboardingStep, 'business_type');
  });

  test('PUT /api/v1/onboarding/business-type - allows switching industry prior to completion (Step 2)', async () => {
    const res = await apiRequest('/api/v1/onboarding/business-type', {
      method: 'PUT',
      headers: { Authorization: `Bearer ${ownerToken}` },
      body: {
        businessType: 'solar',
      },
    });

    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.data.data.businessType.key, 'solar');
    assert.strictEqual(res.data.data.organization.onboardingStep, 'services');
  });

  test('GET /api/v1/onboarding/services - returns default services for newly selected trade (Step 3)', async () => {
    const res = await apiRequest('/api/v1/onboarding/services', {
      headers: { Authorization: `Bearer ${ownerToken}` },
    });

    assert.strictEqual(res.status, 200);
    const services = res.data.data.services;
    assert.ok(Array.isArray(services));
    assert.ok(services.length >= 5);
    const hasSolarInstall = services.some((s) => s.key === 'solar_installation');
    assert.ok(hasSolarInstall);
  });

  test('PUT /api/v1/onboarding/services - customizes enabled services and pricing', async () => {
    const listRes = await apiRequest('/api/v1/onboarding/services', {
      headers: { Authorization: `Bearer ${ownerToken}` },
    });
    const services = listRes.data.data.services;

    const customizationPayload = services.map((s, index) => ({
      serviceId: s.service_id,
      isEnabled: index !== 0,
      customPrice: 19999.00,
      customName: `${s.default_name} (Premium)`,
    }));

    const res = await apiRequest('/api/v1/onboarding/services', {
      method: 'PUT',
      headers: { Authorization: `Bearer ${ownerToken}` },
      body: { services: customizationPayload },
    });

    assert.strictEqual(res.status, 200);
    const updated = res.data.data.services;
    assert.strictEqual(updated[0].is_enabled, false);
    assert.strictEqual(updated[1].is_enabled, true);
    assert.strictEqual(parseFloat(updated[1].price), 19999.00);
  });

  test('PUT /api/v1/onboarding/settings - configures timezone and currency (Step 4)', async () => {
    const res = await apiRequest('/api/v1/onboarding/settings', {
      method: 'PUT',
      headers: { Authorization: `Bearer ${ownerToken}` },
      body: {
        currency: 'INR',
        timezone: 'Asia/Kolkata',
        businessEmail: 'billing@apexsolar.in',
        businessPhone: '+91 99887 76600',
        city: 'Ahmedabad',
        state: 'Gujarat',
      },
    });

    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.data.data.settings.currency, 'INR');
    assert.strictEqual(res.data.data.settings.timezone, 'Asia/Kolkata');
    assert.strictEqual(res.data.data.organization.onboardingStep, 'completion');
  });

  test('POST /api/v1/onboarding/complete - marks onboarding finished (Step 5)', async () => {
    const res = await apiRequest('/api/v1/onboarding/complete', {
      method: 'POST',
      headers: { Authorization: `Bearer ${ownerToken}` },
    });

    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.data.success, true);
    assert.strictEqual(res.data.data.organization.onboarding_completed, true);
    assert.strictEqual(res.data.data.organization.onboarding_step, 'completed');
  });

  test('PUT /api/v1/onboarding/business-type - rejects trade change AFTER completion', async () => {
    const res = await apiRequest('/api/v1/onboarding/business-type', {
      method: 'PUT',
      headers: { Authorization: `Bearer ${ownerToken}` },
      body: {
        businessType: 'cctv_security',
      },
    });

    assert.strictEqual(res.status, 400);
    assert.match(res.data.message, /cannot be modified once organization onboarding is completed/i);
  });
});
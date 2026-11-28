const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const app = require('../src/app');
const { query, closeDbPool } = require('../src/config/db');
const { getRedisClient, closeRedisClient } = require('../src/config/redis');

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

describe('OpsPilot Phase 2 Authentication & Multi-Tenant Tests', () => {
  before(async () => {
    server = http.createServer(app);
    await new Promise((resolve) => {
      server.listen(0, () => {
        const port = server.address().port;
        baseUrl = `http://localhost:${port}`;
        resolve();
      });
    });

    await query("DELETE FROM users WHERE email LIKE '%@auth-isolated.test' OR email IN ('alice@test-opspilot.com', 'bob@test-opspilot.com')");
    await query("DELETE FROM organizations WHERE slug LIKE 'test-%' OR slug IN ('alpha-solar-grid', 'beta-cctv-systems')");
    try {
      const redis = getRedisClient();
      await redis.del('opspilot:password-reset:cooldown:owner1@auth-isolated.test');
      await redis.del('opspilot:password-reset-cooldown:owner1@auth-isolated.test');
      await redis.del('opspilot:password-reset:owner1@auth-isolated.test');
    } catch (e) {}
  });

  after(async () => {
    await query("DELETE FROM users WHERE email LIKE '%@auth-isolated.test' OR email IN ('alice@test-opspilot.com', 'bob@test-opspilot.com')");
    await query("DELETE FROM organizations WHERE slug LIKE 'test-%' OR slug IN ('alpha-solar-grid', 'beta-cctv-systems')");
    await new Promise((resolve) => server.close(resolve));
    await closeDbPool();
    await closeRedisClient();
  });

  test('GET /health - reports healthy services', async () => {
    const res = await apiRequest('/health');
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.data.status, 'healthy');
    assert.strictEqual(res.data.services.database, 'connected');
    assert.strictEqual(res.data.services.redis, 'connected');
  });

  describe('User & Organization Registration', () => {
    const testOrgPayload = {
      ownerName: 'Test Owner',
      businessName: 'Test Climate Solutions',
      email: 'owner1@auth-isolated.test',
      phone: '+91 9876543210',
      businessType: 'ac_hvac',
      password: 'StrongPassword123!',
      confirmPassword: 'StrongPassword123!',
    };

    test('POST /api/v1/auth/register - registers new organization and owner', async () => {
      const res = await apiRequest('/api/v1/auth/register', {
        method: 'POST',
        body: testOrgPayload,
      });

      assert.strictEqual(res.status, 201);
      assert.strictEqual(res.data.success, true);
      assert.strictEqual(res.data.data.user.email, 'owner1@auth-isolated.test');
      assert.ok(res.data.data.accessToken || res.data.data.tokens?.accessToken);
    });

    test('POST /api/v1/auth/register - rejects duplicate email with 409 Conflict', async () => {
      const res = await apiRequest('/api/v1/auth/register', {
        method: 'POST',
        body: testOrgPayload,
      });

      assert.strictEqual(res.status, 409);
      assert.strictEqual(res.data.success, false);
      assert.strictEqual(res.data.code, 'CONFLICT');
    });

    test('POST /api/v1/auth/register - rejects invalid business type', async () => {
      const res = await apiRequest('/api/v1/auth/register', {
        method: 'POST',
        body: {
          ...testOrgPayload,
          email: 'invalid_trade@auth-isolated.test',
          businessType: 'spaceship_repair',
        },
      });

      assert.strictEqual(res.status, 400);
      assert.strictEqual(res.data.success, false);
    });

    test('POST /api/v1/auth/register - rejects password missing special character', async () => {
      const res = await apiRequest('/api/v1/auth/register', {
        method: 'POST',
        body: {
          ...testOrgPayload,
          email: 'weak_pwd@auth-isolated.test',
          password: 'Password123',
          confirmPassword: 'Password123',
        },
      });

      assert.strictEqual(res.status, 400);
      assert.strictEqual(res.data.success, false);
    });

    test('Organization slug uniqueness check (collision resolution)', async () => {
      const res = await apiRequest('/api/v1/auth/register', {
        method: 'POST',
        body: {
          ...testOrgPayload,
          email: 'owner2@auth-isolated.test',
        },
      });

      assert.strictEqual(res.status, 201);
      assert.strictEqual(res.data.success, true);
      assert.strictEqual(res.data.data.organization.slug, 'test-climate-solutions-2');
    });
  });

  describe('User Login & Verification', () => {
    test('POST /api/v1/auth/login - succeeds with correct credentials', async () => {
      const res = await apiRequest('/api/v1/auth/login', {
        method: 'POST',
        body: {
          email: 'owner1@auth-isolated.test',
          password: 'StrongPassword123!',
        },
      });

      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.data.success, true);
      assert.strictEqual(res.data.data.user.email, 'owner1@auth-isolated.test');
      assert.ok(res.data.data.accessToken || res.data.data.tokens?.accessToken);
    });

    test('POST /api/v1/auth/login - fails with incorrect password', async () => {
      const res = await apiRequest('/api/v1/auth/login', {
        method: 'POST',
        body: {
          email: 'owner1@auth-isolated.test',
          password: 'WrongPassword!',
        },
      });

      assert.strictEqual(res.status, 401);
      assert.strictEqual(res.data.success, false);
    });

    test('POST /api/v1/auth/login - fails with non-existent email', async () => {
      const res = await apiRequest('/api/v1/auth/login', {
        method: 'POST',
        body: {
          email: 'nobody@auth-isolated.test',
          password: 'SomePassword123!',
        },
      });

      assert.strictEqual(res.status, 401);
      assert.strictEqual(res.data.success, false);
    });
  });

  describe('Token Refresh Flow', () => {
    test('POST /api/v1/auth/refresh - rejects request without cookie', async () => {
      const res = await apiRequest('/api/v1/auth/refresh', {
        method: 'POST',
      });
      assert.strictEqual(res.status, 401);
      assert.strictEqual(res.data.success, false);
      assert.match(res.data.message, /No refresh token provided/);
    });

    test('POST /api/v1/auth/refresh - rejects request with invalid refresh token', async () => {
      const res = await apiRequest('/api/v1/auth/refresh', {
        method: 'POST',
        headers: {
          Cookie: 'opspilot_refresh_token=invalid_token_12345',
        },
      });
      assert.strictEqual(res.status, 401);
      assert.strictEqual(res.data.success, false);
      assert.match(res.data.message, /Invalid or expired refresh token/);
    });

    test('POST /api/v1/auth/refresh - succeeds with valid refresh token cookie', async () => {
      const loginRes = await apiRequest('/api/v1/auth/login', {
        method: 'POST',
        body: {
          email: 'owner1@auth-isolated.test',
          password: 'StrongPassword123!',
        },
      });
      assert.strictEqual(loginRes.status, 200);
      const setCookie = loginRes.headers.get('set-cookie');
      assert.ok(setCookie, 'Expected set-cookie header');
      const match = setCookie.match(/opspilot_refresh_token=([^;]+)/);
      assert.ok(match, 'Expected opspilot_refresh_token in cookie');

      const refreshRes = await apiRequest('/api/v1/auth/refresh', {
        method: 'POST',
        headers: {
          Cookie: `opspilot_refresh_token=${match[1]}`,
        },
      });

      assert.strictEqual(refreshRes.status, 200);
      assert.strictEqual(refreshRes.data.success, true);
      assert.ok(refreshRes.data.data.accessToken);

      const meRes = await apiRequest('/api/v1/auth/me', {
        headers: {
          Authorization: `Bearer ${refreshRes.data.data.accessToken}`,
        },
      });
      assert.strictEqual(meRes.status, 200);
      assert.strictEqual(meRes.data.data.user.email, 'owner1@auth-isolated.test');
    });
  });

  describe('Forgot Password & Redis OTP Flow', () => {
    let generatedOtp = null;

    before(async () => {
      try {
        const redis = getRedisClient();
        await redis.del('opspilot:password-reset:cooldown:owner1@auth-isolated.test');
        await redis.del('opspilot:password-reset-cooldown:owner1@auth-isolated.test');
        await redis.del('opspilot:password-reset:owner1@auth-isolated.test');
      } catch (e) {}
    });

    test('POST /api/v1/auth/forgot-password - generates OTP in Redis', async () => {
      const res = await apiRequest('/api/v1/auth/forgot-password', {
        method: 'POST',
        body: {
          email: 'owner1@auth-isolated.test',
        },
      });

      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.data.success, true);
      assert.ok(res.data.data.devOtp);
      generatedOtp = res.data.data.devOtp;

      const redis = getRedisClient();
      const redisData = await redis.get('opspilot:password-reset:owner1@auth-isolated.test');
      assert.ok(redisData);
      const parsed = JSON.parse(redisData);
      assert.strictEqual(parsed.attempts, 0);

      const ttl = await redis.ttl('opspilot:password-reset:owner1@auth-isolated.test');
      assert.ok(ttl > 0 && ttl <= 600);
    });

    test('POST /api/v1/auth/forgot-password - enforces 60s cooldown on duplicate request', async () => {
      const res = await apiRequest('/api/v1/auth/forgot-password', {
        method: 'POST',
        body: {
          email: 'owner1@auth-isolated.test',
        },
      });

      assert.strictEqual(res.status, 429);
      assert.strictEqual(res.data.success, false);
    });

    test('POST /api/v1/auth/reset-password - rejects invalid OTP and counts attempts', async () => {
      const res = await apiRequest('/api/v1/auth/reset-password', {
        method: 'POST',
        body: {
          email: 'owner1@auth-isolated.test',
          otp: '000000',
          newPassword: 'BrandNewPassword123!',
          confirmPassword: 'BrandNewPassword123!',
        },
      });

      assert.strictEqual(res.status, 400);
      assert.strictEqual(res.data.success, false);
      assert.match(res.data.message, /Invalid verification code/);

      const redis = getRedisClient();
      const redisData = await redis.get('opspilot:password-reset:owner1@auth-isolated.test');
      const parsed = JSON.parse(redisData);
      assert.strictEqual(parsed.attempts, 1);
    });

    test('POST /api/v1/auth/reset-password - successfully resets password with valid OTP', async () => {
      const res = await apiRequest('/api/v1/auth/reset-password', {
        method: 'POST',
        body: {
          email: 'owner1@auth-isolated.test',
          otp: generatedOtp,
          newPassword: 'BrandNewPassword123!',
          confirmPassword: 'BrandNewPassword123!',
        },
      });

      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.data.success, true);

      const redis = getRedisClient();
      const redisData = await redis.get('opspilot:password-reset:owner1@auth-isolated.test');
      assert.strictEqual(redisData, null);

      const loginOld = await apiRequest('/api/v1/auth/login', {
        method: 'POST',
        body: {
          email: 'owner1@auth-isolated.test',
          password: 'StrongPassword123!',
        },
      });
      assert.strictEqual(loginOld.status, 401);

      const loginNew = await apiRequest('/api/v1/auth/login', {
        method: 'POST',
        body: {
          email: 'owner1@auth-isolated.test',
          password: 'BrandNewPassword123!',
        },
      });
      assert.strictEqual(loginNew.status, 200);
      assert.strictEqual(loginNew.data.success, true);
      assert.ok(loginNew.data.data.accessToken || loginNew.data.data.tokens?.accessToken);
    });
  });

  describe('Multi-Tenant Data Isolation', () => {
    let tokenOrgA;
    let tokenOrgB;

    before(async () => {
      const resA = await apiRequest('/api/v1/auth/register', {
        method: 'POST',
        body: {
          ownerName: 'Alice Alpha',
          businessName: 'Alpha Solar Grid',
          email: 'alice@test-opspilot.com',
          phone: '+91 9111111111',
          businessType: 'solar',
          password: 'StrongPassword123!',
          confirmPassword: 'StrongPassword123!',
        },
      });
      tokenOrgA = resA.data.data.accessToken;

      const resB = await apiRequest('/api/v1/auth/register', {
        method: 'POST',
        body: {
          ownerName: 'Bob Beta',
          businessName: 'Beta CCTV Systems',
          email: 'bob@test-opspilot.com',
          phone: '+91 9222222222',
          businessType: 'cctv_security',
          password: 'StrongPassword123!',
          confirmPassword: 'StrongPassword123!',
        },
      });
      tokenOrgB = resB.data.data.accessToken;
    });

    test('GET /api/v1/auth/me - correctly establishes tenant context for Org A', async () => {
      const res = await apiRequest('/api/v1/auth/me', {
        headers: { Authorization: `Bearer ${tokenOrgA}` },
      });

      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.data.data.user.email, 'alice@test-opspilot.com');
      assert.ok(res.data.data.user.organizationId);

      const orgAId = res.data.data.user.organizationId;

      const resB = await apiRequest('/api/v1/auth/me', {
        headers: { Authorization: `Bearer ${tokenOrgB}` },
      });
      assert.strictEqual(resB.status, 200);
      assert.strictEqual(resB.data.data.user.email, 'bob@test-opspilot.com');
      const orgBId = resB.data.data.user.organizationId;

      assert.notStrictEqual(orgAId, orgBId);
    });

    test('GET /api/v1/auth/me - rejects unauthenticated requests', async () => {
      const res = await apiRequest('/api/v1/auth/me');
      assert.strictEqual(res.status, 401);
      assert.strictEqual(res.data.code, 'AUTHENTICATION_FAILED');
    });

    test('GET /api/v1/auth/me - rejects tampered JWT signature', async () => {
      const tamperedToken = tokenOrgA.slice(0, -5) + 'xxxxx';
      const res = await apiRequest('/api/v1/auth/me', {
        headers: { Authorization: `Bearer ${tamperedToken}` },
      });
      assert.strictEqual(res.status, 401);
    });
  });

  describe('Actual Customer Portal Login & Password Reset', () => {
    const custEmail = 'real.customer@auth-isolated.test';
    const inactiveCustEmail = 'inactive.customer@auth-isolated.test';
    let custOrgId;
    let custAccountId;
    let inactiveCustAccountId;

    before(async () => {
      const orgRes = await query(
        "SELECT id FROM organizations WHERE slug = 'alpha-solar-grid' LIMIT 1"
      );
      custOrgId = orgRes.rows[0].id;

      const { hashPassword } = require('../src/utils/password');
      const passHash = await hashPassword('CustomerPass@123');

      const c1 = await query(
        `INSERT INTO customers (organization_id, name, email, phone, customer_type)
         VALUES ($1, 'Real Customer', $2, '+91 9800011111', 'residential')
         RETURNING id`,
        [custOrgId, custEmail]
      );
      const a1 = await query(
        `INSERT INTO customer_portal_accounts (organization_id, customer_id, email, phone, password_hash, status)
         VALUES ($1, $2, $3, '+91 9800011111', $4, 'ACTIVE')
         RETURNING id`,
        [custOrgId, c1.rows[0].id, custEmail, passHash]
      );
      custAccountId = a1.rows[0].id;

      const c2 = await query(
        `INSERT INTO customers (organization_id, name, email, phone, customer_type)
         VALUES ($1, 'Inactive Customer', $2, '+91 9800022222', 'residential')
         RETURNING id`,
        [custOrgId, inactiveCustEmail]
      );
      const a2 = await query(
        `INSERT INTO customer_portal_accounts (organization_id, customer_id, email, phone, password_hash, status)
         VALUES ($1, $2, $3, '+91 9800022222', $4, 'INACTIVE')
         RETURNING id`,
        [custOrgId, c2.rows[0].id, inactiveCustEmail, passHash]
      );
      inactiveCustAccountId = a2.rows[0].id;

      try {
        const redis = getRedisClient();
        await redis.del(`opspilot:password-reset:cooldown:${custEmail}`);
        await redis.del(`opspilot:password-reset:${custEmail}`);
      } catch (e) {}
    });

    after(async () => {
      await query('DELETE FROM customer_portal_accounts WHERE id = ANY($1::uuid[])', [[custAccountId, inactiveCustAccountId]]);
      await query('DELETE FROM customers WHERE email = ANY($1::text[])', [[custEmail, inactiveCustEmail]]);
    });

    test('POST /api/v1/auth/login - authenticates real customer account with valid credentials', async () => {
      const res = await apiRequest('/api/v1/auth/login', {
        method: 'POST',
        body: { email: custEmail, password: 'CustomerPass@123' },
      });
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.data.data.user.role, 'CUSTOMER');
      assert.ok(res.data.data.accessToken);
    });

    test('POST /api/v1/auth/login - rejects wrong password for real customer', async () => {
      const res = await apiRequest('/api/v1/auth/login', {
        method: 'POST',
        body: { email: custEmail, password: 'WrongPassword@123' },
      });
      assert.strictEqual(res.status, 401);
    });

    test('POST /api/v1/auth/login - rejects inactive customer portal account', async () => {
      const res = await apiRequest('/api/v1/auth/login', {
        method: 'POST',
        body: { email: inactiveCustEmail, password: 'CustomerPass@123' },
      });
      assert.strictEqual(res.status, 401);
    });

    test('POST /api/v1/auth/forgot-password & reset-password - resets customer portal password and revokes tokens', async () => {
      const forgotRes = await apiRequest('/api/v1/auth/forgot-password', {
        method: 'POST',
        body: { email: custEmail },
      });
      assert.strictEqual(forgotRes.status, 200);
      const otp = forgotRes.data.data.devOtp;
      assert.ok(otp, 'devOtp should be returned in non-production');

      const resetRes = await apiRequest('/api/v1/auth/reset-password', {
        method: 'POST',
        body: {
          email: custEmail,
          otp,
          newPassword: 'NewCustomerPass@456',
          confirmPassword: 'NewCustomerPass@456',
        },
      });
      assert.strictEqual(resetRes.status, 200);

      const oldLoginRes = await apiRequest('/api/v1/auth/login', {
        method: 'POST',
        body: { email: custEmail, password: 'CustomerPass@123' },
      });
      assert.strictEqual(oldLoginRes.status, 401);

      const newLoginRes = await apiRequest('/api/v1/auth/login', {
        method: 'POST',
        body: { email: custEmail, password: 'NewCustomerPass@456' },
      });
      assert.strictEqual(newLoginRes.status, 200);
      assert.strictEqual(newLoginRes.data.data.user.role, 'CUSTOMER');
    });
  });
});
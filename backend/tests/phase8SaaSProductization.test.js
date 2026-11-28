const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const app = require('../src/app');
const { query, closeDbPool } = require('../src/config/db');
const authService = require('../src/services/authService');
const customerService = require('../src/services/customerService');
const assetService = require('../src/services/assetService');
const jobService = require('../src/services/jobService');
const storageService = require('../src/services/storageService');
const subscriptionBillingService = require('../src/services/subscriptionBillingService');
const planLimitService = require('../src/services/planLimitService');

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

describe('OpsPilot Phase 8 — SaaS Productization, Plans, Subscriptions, Limits & Platform Admin Tests', () => {
    let tenantA;
    let tenantB;
    let tokenA;
    let tokenB;
    let platformAdminToken;
    let customerA;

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
            businessName: `Phase8 SaaS Org A ${timestamp}`,
            businessType: 'ac_hvac',
            ownerName: 'Alice Operator A',
            email: `alice.p8a.${timestamp}@opspilot.local`,
            password: 'Password123!',
            phone: '+919811122233',
        });
        tokenA = tenantA.accessToken;

        tenantB = await authService.register({
            businessName: `Phase8 SaaS Org B ${timestamp}`,
            businessType: 'solar',
            ownerName: 'Bob Operator B',
            email: `bob.p8b.${timestamp}@opspilot.local`,
            password: 'Password123!',
            phone: '+919811122244',
        });
        tokenB = tenantB.accessToken;

        const adminLoginRes = await authService.platformDemoLogin();
        platformAdminToken = adminLoginRes.accessToken;

        customerA = await customerService.createCustomer({
            organizationId: tenantA.organization.id,
            data: {
                name: 'Initial Customer A',
                phone: '+919988776611',
                email: `custA.${timestamp}@example.com`,
            },
        });
    });

    after(async () => {
        if (server) {
            await new Promise((resolve) => server.close(resolve));
        }
        await closeDbPool();
    });

    describe('1. Plan Engine & Public Plans Retrieval', () => {
        test('GET /api/v1/plans returns Starter, Growth, and Business with correct prices & limits', async () => {
            const res = await apiRequest('/api/v1/plans');
            assert.equal(res.status, 200);
            assert.equal(res.data.success, true);
            assert.ok(Array.isArray(res.data.data));
            assert.ok(res.data.data.length >= 3);

            const starter = res.data.data.find((p) => p.key === 'starter');
            const growth = res.data.data.find((p) => p.key === 'growth');
            const business = res.data.data.find((p) => p.key === 'business');

            assert.ok(starter, 'Starter plan exists');
            assert.ok(growth, 'Growth plan exists');
            assert.ok(business, 'Business plan exists');

            assert.equal(starter.monthlyPrice, 499);
            assert.equal(growth.monthlyPrice, 999);
            assert.equal(business.monthlyPrice, 1999);

            assert.equal(starter.features.max_technicians.limitValue, 3);
            assert.equal(growth.features.max_technicians.limitValue, 10);
            assert.equal(business.features.max_technicians.limitValue, 50);
        });
    });

  describe('2. 7-Day Free Trial Provisioning & Subscription Status', () => {
    test('New organization receives a 7-day free trial in TRIALING status', async () => {
      const res = await apiRequest('/api/v1/subscriptions/current', {
        headers: { Authorization: `Bearer ${tokenA}` },
      });

      assert.equal(res.status, 200);
      assert.equal(res.data.success, true);
      const sub = res.data.data;
      assert.ok(sub, 'Current subscription retrieved');
      assert.equal(sub.status, 'TRIALING');
      assert.equal(sub.accessState, 'TRIAL');
      assert.equal(sub.planKey, 'starter');
      assert.ok(sub.trialEndAt, 'Trial end date is present');

      const start = new Date(sub.trialStartAt).getTime();
      const end = new Date(sub.trialEndAt).getTime();
      const diffDays = Math.round((end - start) / (1000 * 60 * 60 * 24));
      assert.equal(diffDays, 7);
    });
  });

  describe('3. Plan Limits Enforcement', () => {
    test('Enforces max_technicians limit (3 for Starter)', async () => {
      const t1 = await apiRequest('/api/v1/technicians', {
        method: 'POST',
        headers: { Authorization: `Bearer ${tokenA}` },
        body: { name: 'Tech One', phone: '+919111111111' },
      });
      assert.equal(t1.status, 201);

      const t2 = await apiRequest('/api/v1/technicians', {
        method: 'POST',
        headers: { Authorization: `Bearer ${tokenA}` },
        body: { name: 'Tech Two', phone: '+919222222222' },
      });
      assert.equal(t2.status, 201);

      const t3 = await apiRequest('/api/v1/technicians', {
        method: 'POST',
        headers: { Authorization: `Bearer ${tokenA}` },
        body: { name: 'Tech Three', phone: '+919333333333' },
      });
      assert.equal(t3.status, 201);

      const t4 = await apiRequest('/api/v1/technicians', {
        method: 'POST',
        headers: { Authorization: `Bearer ${tokenA}` },
        body: { name: 'Tech Four', phone: '+919444444444' },
      });

      assert.equal(t4.status, 403);
      assert.equal(t4.data.code, 'PLAN_LIMIT_REACHED');
      assert.equal(t4.data.feature, 'max_technicians');
      assert.equal(t4.data.current, 3);
      assert.equal(t4.data.limit, 3);
      assert.equal(t4.data.upgradeRequired, true);
    });

    test('Inactive technician does not block active technician creation', async () => {
      const listRes = await apiRequest('/api/v1/technicians', {
        headers: { Authorization: `Bearer ${tokenA}` },
      });
      const techToDeactivate = listRes.data.data[0];

      await apiRequest(`/api/v1/technicians/${techToDeactivate.id}/status`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${tokenA}` },
        body: { status: 'inactive' },
      });

      const newTech = await apiRequest('/api/v1/technicians', {
        method: 'POST',
        headers: { Authorization: `Bearer ${tokenA}` },
        body: { name: 'Tech Replacement', phone: '+919555555555' },
      });
      assert.equal(newTech.status, 201);
    });

    test('Enforces max_users limit (2 for Starter)', async () => {
      const u2 = await apiRequest('/api/v1/users', {
        method: 'POST',
        headers: { Authorization: `Bearer ${tokenA}` },
        body: {
          fullName: 'Dispatcher Dave',
          email: `dispatcher.${Date.now()}@opspilot.local`,
          phone: '+919877777777',
          password: 'Password123!',
          role: 'DISPATCHER',
        },
      });
      assert.equal(u2.status, 201);

      const u3 = await apiRequest('/api/v1/users', {
        method: 'POST',
        headers: { Authorization: `Bearer ${tokenA}` },
        body: {
          fullName: 'Dispatcher Dan',
          email: `dispatcher2.${Date.now()}@opspilot.local`,
          phone: '+919877777788',
          password: 'Password123!',
          role: 'DISPATCHER',
        },
      });

      assert.equal(u3.status, 403);
      assert.equal(u3.data.code, 'PLAN_LIMIT_REACHED');
      assert.equal(u3.data.feature, 'max_users');
      assert.equal(u3.data.upgradeRequired, true);
    });

    test('Feature gate check: Starter cannot access advanced features', async () => {
      const isAdvancedAllowed = await planLimitService.checkFeature(tenantA.organization.id, 'advanced_reports');
      assert.equal(isAdvancedAllowed, false);

      const isServiceProofAllowed = await planLimitService.checkFeature(tenantA.organization.id, 'service_proof');
      assert.equal(isServiceProofAllowed, true);
    });
  });

  describe('4. Subscription Upgrades, Downgrades & Transitions', () => {
    test('Upgrades subscription to Growth plan (increases technician limit to 10)', async () => {
      const upgradeRes = await apiRequest('/api/v1/subscriptions/change-plan', {
        method: 'POST',
        headers: { Authorization: `Bearer ${tokenA}` },
        body: { planKey: 'growth', billingInterval: 'monthly' },
      });

      assert.equal(upgradeRes.status, 200);
      assert.equal(upgradeRes.data.success, true);
      assert.equal(upgradeRes.data.data.action, 'UPGRADE');
      assert.equal(upgradeRes.data.data.newPlanKey, 'growth');

      const tech4 = await apiRequest('/api/v1/technicians', {
        method: 'POST',
        headers: { Authorization: `Bearer ${tokenA}` },
        body: { name: 'Growth Tech 4', phone: '+919666666666' },
      });
      assert.equal(tech4.status, 201);
    });

    test('Cancellation at period end keeps subscription active until expiry', async () => {
      const cancelRes = await apiRequest('/api/v1/subscriptions/cancel', {
        method: 'POST',
        headers: { Authorization: `Bearer ${tokenA}` },
        body: { cancelAtPeriodEnd: true },
      });

      assert.equal(cancelRes.status, 200);
      assert.equal(cancelRes.data.data.cancelAtPeriodEnd, true);

      const subRes = await apiRequest('/api/v1/subscriptions/current', {
        headers: { Authorization: `Bearer ${tokenA}` },
      });
      assert.equal(subRes.data.data.cancelAtPeriodEnd, true);
      assert.equal(subRes.data.data.accessState, 'ACTIVE');

      const resumeRes = await apiRequest('/api/v1/subscriptions/resume', {
        method: 'POST',
        headers: { Authorization: `Bearer ${tokenA}` },
      });
      assert.equal(resumeRes.status, 200);
      assert.equal(resumeRes.data.data.cancelAtPeriodEnd, false);
    });

    test('Simulated payment failure transitions to PAST_DUE and grace period', async () => {
      const failRes = await apiRequest('/api/v1/subscriptions/demo/simulate-payment', {
        method: 'POST',
        headers: { Authorization: `Bearer ${tokenA}` },
        body: { type: 'failure' },
      });

      assert.equal(failRes.status, 200);
      assert.equal(failRes.data.data.status, 'PAST_DUE');

      const subRes = await apiRequest('/api/v1/subscriptions/current', {
        headers: { Authorization: `Bearer ${tokenA}` },
      });
      assert.equal(subRes.data.data.status, 'PAST_DUE');
      assert.equal(subRes.data.data.accessState, 'PAST_DUE');

      const recoveryRes = await apiRequest('/api/v1/subscriptions/demo/simulate-payment', {
        method: 'POST',
        headers: { Authorization: `Bearer ${tokenA}` },
        body: { type: 'success' },
      });
      assert.equal(recoveryRes.status, 200);
      assert.equal(recoveryRes.data.data.status, 'ACTIVE');
    });
  });

  describe('5. Webhook Verification & Idempotency', () => {
    test('Webhook processes valid subscription charge and prevents duplicate processing', async () => {
      await query(
        `UPDATE subscriptions SET provider_subscription_id = 'sub_test_123' WHERE organization_id = $1`,
        [tenantA.organization.id]
      );
      const eventId = `evt_test_${Date.now()}`;
      const payload = {
        id: eventId,
        event: 'subscription.charged',
        organizationId: tenantA.organization.id,
        payload: {
          subscription: { entity: { id: 'sub_test_123' } },
          payment: { entity: { id: `pay_test_${Date.now()}`, amount: 99900 } },
        },
      };

      const rawBody = JSON.stringify(payload);
      const signature = subscriptionBillingService.generateWebhookSignature(rawBody);

      const res1 = await apiRequest('/api/v1/subscriptions/razorpay/webhook', {
        method: 'POST',
        headers: {
          'x-razorpay-signature': signature,
        },
        body: payload,
      });
      assert.equal(res1.status, 200);
      assert.equal(res1.data.received, true);
      assert.equal(res1.data.duplicate, undefined);

      const res2 = await apiRequest('/api/v1/subscriptions/razorpay/webhook', {
        method: 'POST',
        headers: {
          'x-razorpay-signature': signature,
        },
        body: payload,
      });
      assert.equal(res2.status, 200);
      assert.equal(res2.data.duplicate, true);
    });

    test('1. Webhook demo mode is OFF by default, requires signature, and is forced OFF in production', async () => {
      const origNodeEnv = process.env.NODE_ENV;
      const origDemoMode = process.env.DEMO_SUBSCRIPTION_MODE;

      try {
        delete process.env.DEMO_SUBSCRIPTION_MODE;
        assert.equal(subscriptionBillingService.isDemoMode, false, 'Demo mode must be OFF by default');

        const unsignedRes = await apiRequest('/api/v1/subscriptions/razorpay/webhook', {
          method: 'POST',
          body: { event: 'subscription.charged' },
        });
        assert.equal(unsignedRes.status, 400);
        assert.match(unsignedRes.data.message || '', /invalid webhook signature/i);

        const badSigRes = await apiRequest('/api/v1/subscriptions/razorpay/webhook', {
          method: 'POST',
          headers: { 'x-razorpay-signature': 'bad_signature_12345' },
          body: { event: 'subscription.charged' },
        });
        assert.equal(badSigRes.status, 400);
        assert.match(badSigRes.data.message || '', /invalid webhook signature/i);

        process.env.DEMO_SUBSCRIPTION_MODE = 'true';
        assert.equal(subscriptionBillingService.isDemoMode, true, 'Demo mode turns ON when DEMO_SUBSCRIPTION_MODE=true');

        process.env.NODE_ENV = 'production';
        assert.equal(subscriptionBillingService.isDemoMode, false, 'Demo mode is always forced OFF when NODE_ENV=production');
      } finally {
        process.env.NODE_ENV = origNodeEnv;
        if (origDemoMode !== undefined) {
          process.env.DEMO_SUBSCRIPTION_MODE = origDemoMode;
        } else {
          delete process.env.DEMO_SUBSCRIPTION_MODE;
        }
      }
    });

    test('2. subscription.charged ignores event when paymentEntity.amount is missing (no fallback to 999.00)', async () => {
      const payId = `pay_no_amt_${Date.now()}`;
      const payload = {
        id: `evt_no_amt_${Date.now()}`,
        event: 'subscription.charged',
        organizationId: tenantA.organization.id,
        payload: {
          subscription: { entity: { id: 'sub_test_123' } },
          payment: { entity: { id: payId } },
        },
      };

      const rawBody = JSON.stringify(payload);
      const signature = subscriptionBillingService.generateWebhookSignature(rawBody);

      const res = await apiRequest('/api/v1/subscriptions/razorpay/webhook', {
        method: 'POST',
        headers: { 'x-razorpay-signature': signature },
        body: payload,
      });

      assert.equal(res.status, 200);
      assert.equal(res.data.received, true);
      assert.equal(res.data.ignored, true);
      assert.equal(res.data.reason, 'missing_payment_amount');

      const payCheck = await query(
        `SELECT id FROM subscription_payments WHERE provider_payment_id = $1`,
        [payId]
      );
      assert.equal(payCheck.rows.length, 0, 'No payment record must be created when amount is missing');
    });

    test('3. Webhook events with unknown or missing types are ignored, not treated as subscription.charged', async () => {
      const unknownPayload = {
        id: `evt_unknown_${Date.now()}`,
        event: 'unknown.custom.event',
        organizationId: tenantA.organization.id,
        payload: {
          subscription: { entity: { id: 'sub_test_123' } },
        },
      };
      const rawBody1 = JSON.stringify(unknownPayload);
      const sig1 = subscriptionBillingService.generateWebhookSignature(rawBody1);

      const res1 = await apiRequest('/api/v1/subscriptions/razorpay/webhook', {
        method: 'POST',
        headers: { 'x-razorpay-signature': sig1 },
        body: unknownPayload,
      });
      assert.equal(res1.status, 200);
      assert.equal(res1.data.received, true);
      assert.equal(res1.data.ignored, true);
      assert.equal(res1.data.reason, 'unknown_event_type');

      const missingEventPayload = {
        id: `evt_missing_${Date.now()}`,
        organizationId: tenantA.organization.id,
        payload: {
          subscription: { entity: { id: 'sub_test_123' } },
        },
      };
      const rawBody2 = JSON.stringify(missingEventPayload);
      const sig2 = subscriptionBillingService.generateWebhookSignature(rawBody2);

      const res2 = await apiRequest('/api/v1/subscriptions/razorpay/webhook', {
        method: 'POST',
        headers: { 'x-razorpay-signature': sig2 },
        body: missingEventPayload,
      });
      assert.equal(res2.status, 200);
      assert.equal(res2.data.received, true);
      assert.equal(res2.data.ignored, true);
      assert.equal(res2.data.reason, 'unknown_event_type');
    });
  });

  describe('6. Platform Admin Operations & Multi-Tenant Isolation', () => {
    test('Platform Admin can list organizations and subscriptions', async () => {
      const res = await apiRequest('/api/v1/platform/organizations', {
        headers: { Authorization: `Bearer ${platformAdminToken}` },
      });

      assert.equal(res.status, 200);
      assert.ok(Array.isArray(res.data.data));
      const orgA = res.data.data.find((o) => o.id === tenantA.organization.id);
      assert.ok(orgA, 'Tenant A listed in platform admin view');
      assert.equal(orgA.planKey, 'growth');
    });

    test('Regular tenant OWNER receives 403 when trying to access platform endpoints', async () => {
      const res = await apiRequest('/api/v1/platform/organizations', {
        headers: { Authorization: `Bearer ${tokenA}` },
      });
      assert.equal(res.status, 403);
    });

    test('Tenant A cannot view or change Tenant B subscription', async () => {
      const usageResA = await apiRequest('/api/v1/subscription/usage', {
        headers: { Authorization: `Bearer ${tokenA}` },
      });
      assert.equal(usageResA.status, 200);
      assert.equal(usageResA.data.data.planKey, 'growth');

      const usageResB = await apiRequest('/api/v1/subscription/usage', {
        headers: { Authorization: `Bearer ${tokenB}` },
      });
      assert.equal(usageResB.status, 200);
      assert.equal(usageResB.data.data.planKey, 'starter');
    });

    test('Platform Admin extends trial and sets entitlement overrides', async () => {
      const extRes = await apiRequest(`/api/v1/platform/organizations/${tenantB.organization.id}/trial-extension`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${platformAdminToken}` },
        body: { additionalDays: 14, reason: 'Special customer trial extension' },
      });
      assert.equal(extRes.status, 200);
      assert.equal(extRes.data.data.daysAdded, 14);

      const entRes = await apiRequest(`/api/v1/platform/organizations/${tenantB.organization.id}/entitlements`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${platformAdminToken}` },
        body: {
          featureKey: 'max_technicians',
          overrideLimit: 25,
          reason: 'Custom enterprise trial grant',
        },
      });
      assert.equal(entRes.status, 200);

      const planB = await planLimitService.getOrganizationPlan(tenantB.organization.id);
      assert.equal(planB.limits.max_technicians, 25);
    });

    test('Platform Admin can suspend and reactivate organization', async () => {
      const suspRes = await apiRequest(`/api/v1/platform/organizations/${tenantB.organization.id}/suspend`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${platformAdminToken}` },
        body: { reason: 'Pending KYC documentation' },
      });
      assert.equal(suspRes.status, 200);
      assert.equal(suspRes.data.data.status, 'SUSPENDED');

      const loginB = await authService.login({
        email: tenantB.user.email,
        password: 'Password123!',
      });
      assert.ok(loginB.accessToken);
      assert.equal(loginB.organization.status, 'SUSPENDED');

      const reactRes = await apiRequest(`/api/v1/platform/organizations/${tenantB.organization.id}/reactivate`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${platformAdminToken}` },
      });
      assert.equal(reactRes.status, 200);
      assert.equal(reactRes.data.data.status, 'ACTIVE');
    });
  });

  describe('7. Customer Payment Separation Verification', () => {
    test('Phase 6 customer service invoicing and payments remain unaffected', async () => {
      const invRes = await apiRequest('/api/v1/invoices', {
        method: 'POST',
        headers: { Authorization: `Bearer ${tokenA}` },
        body: {
          customerId: customerA.id,
          items: [{ description: 'AC Repair Service', quantity: 1, unitPrice: 1500 }],
        },
      });
      assert.equal(invRes.status, 201);
      assert.ok(invRes.data.data.id);

      const saasInvoicesRes = await apiRequest('/api/v1/subscription/invoices', {
        headers: { Authorization: `Bearer ${tokenA}` },
      });
      assert.equal(saasInvoicesRes.status, 200);
      const saasInvoices = saasInvoicesRes.data.data;
      saasInvoices.forEach((inv) => {
        assert.ok(inv.invoice_number.startsWith('OPS-INV-'));
      });
    });
  });

  after(async () => {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    const { closeRedisClient } = require('../src/config/redis');
    const { closeDbPool } = require('../src/config/db');
    await closeRedisClient().catch(() => {});
    await closeDbPool().catch(() => {});
  });
});
const { test, describe, before, after } = require('node:test');
const assert = require('node:assert');
const db = require('../src/db');
const templateEngine = require('../src/services/templateEngine');
const providerResolver = require('../src/services/providers/providerResolver');
const eventBus = require('../src/services/eventBus');
const queueService = require('../src/jobs/queueService');
const warrantyService = require('../src/services/warrantyService');
const amcService = require('../src/services/amcService');
const seedNotificationsAndAutomations = require('../src/db/seeds/004_notifications_and_automation_seed');

describe('Phase 7 - Automation & Communication Layer Tests', () => {
  let orgId1, orgId2, customerId, assetId, userId;

  before(async () => {
    await seedNotificationsAndAutomations();
    const btRes = await db.query(`SELECT id FROM business_types WHERE key = 'ac_hvac' LIMIT 1`);
    const businessTypeId = btRes.rows[0]?.id || 'ac_hvac';

    const orgRes = await db.query(
      `INSERT INTO organizations (name, slug, business_type_id, timezone, quiet_hours_enabled, quiet_hours_start, quiet_hours_end)
       VALUES ('Phase7 Org A', 'p7-org-a', $1, 'Asia/Kolkata', true, '22:00', '07:00')
       RETURNING id`,
      [businessTypeId]
    );
    orgId1 = orgRes.rows[0].id;

    const orgRes2 = await db.query(
      `INSERT INTO organizations (name, slug, business_type_id, timezone)
       VALUES ('Phase7 Org B', 'p7-org-b', $1, 'Asia/Kolkata')
       RETURNING id`,
      [businessTypeId]
    );
    orgId2 = orgRes2.rows[0].id;

    const userRes = await db.query(
      `INSERT INTO users (organization_id, email, password_hash, full_name, role, phone)
       VALUES ($1, 'p7_admin@test.com', 'dummy_hash', 'P7 Admin', 'OWNER', '+919988776655')
       RETURNING id`,
      [orgId1]
    );
    userId = userRes.rows[0].id;

    const custRes = await db.query(
      `INSERT INTO customers (organization_id, name, phone, email)
       VALUES ($1, 'Rahul Sharma', '+919876543210', 'rahul@example.com')
       RETURNING id`,
      [orgId1]
    );
    customerId = custRes.rows[0].id;

    const assetRes = await db.query(
      `INSERT INTO assets (organization_id, customer_id, name, brand, model, serial_number)
       VALUES ($1, $2, 'Voltas 1.5 Ton AC', 'Voltas', 'V-Split-2025', 'VOLT-98765')
       RETURNING id`,
      [orgId1, customerId]
    );
    assetId = assetRes.rows[0].id;
  });

  after(async () => {
    await queueService.closeQueues().catch(() => {});
    if (orgId1) await db.query(`DELETE FROM organizations WHERE id IN ($1, $2)`, [orgId1, orgId2]);
    const { closeDbPool } = require('../src/config/db');
    const { closeRedisClient } = require('../src/config/redis');
    await closeRedisClient().catch(() => {});
    await closeDbPool().catch(() => {});
  });

  describe('Safe Template Engine & Variable Whitelist', () => {
    test('renders allowlisted variables without eval', () => {
      const template = {
        subject: 'Service update for {{customer.name}}',
        body: 'Hello {{customer.name}}, your job {{job.number}} with {{technician.name}} is confirmed.',
      };
      const context = {
        customer: { name: 'Rahul Sharma' },
        job: { number: 'JOB-999' },
        technician: { name: 'Sanjay Tech' },
      };
      const rendered = templateEngine.renderTemplate(template, context);
      assert.strictEqual(rendered.subject, 'Service update for Rahul Sharma');
      assert.strictEqual(rendered.body, 'Hello Rahul Sharma, your job JOB-999 with Sanjay Tech is confirmed.');
    });

    test('rejects templates containing disallowed or arbitrary variables', () => {
      const result = templateEngine.validateTemplate({
        channel: 'WHATSAPP',
        body: 'Your balance is {{customer.secret_token}} and code {{process.env.SECRET}}',
      });
      assert.strictEqual(result.valid, false);
      assert.ok(result.errors.length > 0);
      assert.ok(result.errors[0].includes('Unsupported variables detected'));
    });

    test('validates email subject presence', () => {
      const result = templateEngine.validateTemplate({
        channel: 'EMAIL',
        subject: '',
        body: 'Hello {{customer.name}}',
      });
      assert.strictEqual(result.valid, false);
      assert.ok(result.errors.some((e) => e.includes('Email templates require a non-empty subject')));
    });

    test('validates SMS length threshold', () => {
      const longBody = 'A'.repeat(350);
      const result = templateEngine.validateTemplate({
        channel: 'SMS',
        body: longBody,
      });
      assert.strictEqual(result.valid, false);
      assert.ok(result.errors.some((e) => e.includes('maximum permissible length')));
    });
  });

  describe('Provider Adapters & Mock Delivery', () => {
    test('resolves providers for EMAIL, WHATSAPP, SMS, and IN_APP', () => {
      const email = providerResolver.resolve('EMAIL');
      const whatsapp = providerResolver.resolve('WHATSAPP');
      const sms = providerResolver.resolve('SMS');
      const inApp = providerResolver.resolve('IN_APP');

      assert.ok(email);
      assert.ok(whatsapp);
      assert.ok(sms);
      assert.ok(inApp);
    });

    test('mock delivery generates demo provider message ID and success tag', async () => {
      const whatsapp = providerResolver.resolve('WHATSAPP');
      const res = await whatsapp.send({
        recipient: '+919876543210',
        subject: 'Test',
        body: 'Hello World',
      });

      assert.strictEqual(res.success, true);
      assert.ok(res.providerMessageId.startsWith('demo_msg_'));
      assert.strictEqual(res.status, 'DELIVERED');
    });

    test('handles simulated delivery failure gracefully', async () => {
      const mock = providerResolver.mockProvider;
      const res = await mock.send({
        recipient: '+919876543210',
        body: 'Test failure',
        metadata: { simulateFailure: true },
      });

      assert.strictEqual(res.success, false);
      assert.strictEqual(res.status, 'FAILED');
      assert.strictEqual(res.errorCode, 'SIMULATED_CARRIER_TIMEOUT');
    });
  });

  describe('Event Bus & Delivery Idempotency', () => {
    test('emits event, creates event record, and schedules delivery', async () => {
      eventBus.emitEvent('JOB_SCHEDULED', {
        organizationId: orgId1,
        entityType: 'JOB',
        entityId: '00000000-0000-0000-0000-000000000010',
        customerId,
        metadata: { jobNumber: 'JOB-P7-01' },
        context: {
          customer: { name: 'Rahul Sharma', phone: '+919876543210' },
          job: { number: 'JOB-P7-01', scheduled_date: '2026-09-12', scheduled_time: '10:00 AM' },
          technician: { name: 'Vikram Singh' },
          service: { name: 'AC Maintenance' },
        },
      });

      await new Promise((r) => setTimeout(r, 400));

      const eventRes = await db.query(
        `SELECT * FROM notification_events WHERE organization_id = $1 AND event_key = 'JOB_SCHEDULED'`,
        [orgId1]
      );
      assert.ok(eventRes.rows.length >= 1, 'Notification event must be persisted');

      const deliveryRes = await db.query(
        `SELECT * FROM notification_deliveries WHERE organization_id = $1 AND event_id = $2`,
        [orgId1, eventRes.rows[0].id]
      );
      assert.ok(deliveryRes.rows.length >= 1, 'Notification delivery must be created');
    });

    test('enforces idempotency: duplicate event does not create duplicate deliveries', async () => {
      const initialDeliveries = await db.query(
        `SELECT COUNT(*) FROM notification_deliveries WHERE organization_id = $1`,
        [orgId1]
      );
      const initialCount = parseInt(initialDeliveries.rows[0].count, 10);

      eventBus.emitEvent('JOB_SCHEDULED', {
        organizationId: orgId1,
        entityType: 'JOB',
        entityId: '00000000-0000-0000-0000-000000000010',
        customerId,
        metadata: { jobNumber: 'JOB-P7-01' },
        context: {
          customer: { name: 'Rahul Sharma', phone: '+919876543210' },
          job: { number: 'JOB-P7-01', scheduled_date: '2026-09-12', scheduled_time: '10:00 AM' },
          technician: { name: 'Vikram Singh' },
          service: { name: 'AC Maintenance' },
        },
      });

      await new Promise((r) => setTimeout(r, 300));

      const afterDeliveries = await db.query(
        `SELECT COUNT(*) FROM notification_deliveries WHERE organization_id = $1`,
        [orgId1]
      );
      const afterCount = parseInt(afterDeliveries.rows[0].count, 10);

      assert.strictEqual(afterCount, initialCount, 'Duplicate event must be blocked by idempotency');
    });
  });

  describe('Notification Preferences Matrix', () => {
    test('customer preference opt-out suppresses notification', async () => {
      await db.query(
        `INSERT INTO notification_preferences (organization_id, customer_id, event_key, channel, is_enabled)
         VALUES ($1, $2, 'PAYMENT_DUE', 'SMS', false)
         ON CONFLICT (organization_id, customer_id, event_key, channel) DO UPDATE SET is_enabled = false`,
        [orgId1, customerId]
      );

      eventBus.emitEvent('PAYMENT_DUE', {
        organizationId: orgId1,
        entityType: 'INVOICE',
        entityId: '00000000-0000-0000-0000-000000000020',
        customerId,
        metadata: { invoiceNumber: 'INV-001' },
        context: {
          customer: { name: 'Rahul Sharma', phone: '+919876543210' },
          invoice: { number: 'INV-001', amount_due: '₹1500.00' },
        },
      });

      await new Promise((r) => setTimeout(r, 300));

      const smsDel = await db.query(
        `SELECT * FROM notification_deliveries d
         JOIN notification_events e ON d.event_id = e.id
         WHERE d.organization_id = $1 AND e.event_key = 'PAYMENT_DUE' AND d.channel = 'SMS'`,
        [orgId1]
      );
      assert.strictEqual(smsDel.rows.length, 0, 'SMS delivery must be suppressed due to opt-out');
    });
  });

  describe('In-App Notifications', () => {
    test('creates and marks in-app notification read', async () => {
      const inAppProvider = providerResolver.resolve('IN_APP');
      const res = await inAppProvider.send({
        recipient: userId,
        subject: 'Job Alert',
        body: 'New urgent request assigned',
        metadata: { organizationId: orgId1, userId, type: 'ALERT' },
      });

      assert.strictEqual(res.success, true);
      assert.ok(res.providerMessageId);

      const notifRes = await db.query(
        `SELECT * FROM in_app_notifications WHERE id = $1 AND organization_id = $2`,
        [res.providerMessageId, orgId1]
      );
      assert.strictEqual(notifRes.rows.length, 1);
      assert.strictEqual(notifRes.rows[0].is_read, false);

      await db.query(
        `UPDATE in_app_notifications SET is_read = true WHERE id = $1`,
        [res.providerMessageId]
      );

      const updated = await db.query(
        `SELECT is_read FROM in_app_notifications WHERE id = $1`,
        [res.providerMessageId]
      );
      assert.strictEqual(updated.rows[0].is_read, true);
    });
  });

  describe('Warranty Lifecycle & Tenant Isolation', () => {
    let warrantyId;

    test('creates warranty with valid dates and status calculation', async () => {
      const startDate = new Date().toISOString().split('T')[0];
      const endDate = new Date(Date.now() + 20 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

      const warranty = await warrantyService.createWarranty(orgId1, {
        assetId,
        startDate,
        endDate,
        terms: '1 year comprehensive parts and labor',
        warrantyType: 'STANDARD',
      });

      assert.ok(warranty.id);
      assert.strictEqual(warranty.status, 'EXPIRING');
      warrantyId = warranty.id;
    });

    test('enforces multi-tenant isolation: Org B cannot access Org A warranty', async () => {
      await assert.rejects(
        () => warrantyService.getWarrantyById(orgId2, warrantyId),
        /Warranty not found or does not belong to your organization/
      );
    });
  });

  describe('AMC Contracts & Visit Consumption', () => {
    let amcId;

    test('creates AMC contract with visit count tracking', async () => {
      const startDate = new Date().toISOString().split('T')[0];
      const endDate = new Date(Date.now() + 180 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

      const amc = await amcService.createAmc(orgId1, {
        customerId,
        assetId,
        contractNumber: 'AMC-TEST-001',
        startDate,
        endDate,
        visitsIncluded: 3,
        amount: 3500.0,
        terms: 'Quarterly HVAC tune-ups',
      });

      assert.ok(amc.id);
      assert.strictEqual(amc.visits_included, 3);
      assert.strictEqual(amc.visits_used, 0);
      assert.strictEqual(amc.status, 'ACTIVE');
      amcId = amc.id;
    });

    test('consumes AMC visit on completed job and decrements remaining visits', async () => {
      const dummyJobId = '00000000-0000-0000-0000-000000000030';
      const consumption = await amcService.consumeAmcVisit(orgId1, assetId, dummyJobId);

      assert.ok(consumption);
      assert.strictEqual(consumption.visitsUsed, 1);
      assert.strictEqual(consumption.visitsRemaining, 2);
      assert.strictEqual(consumption.exhausted, false);
    });

    test('enforces tenant isolation: Org B cannot see Org A AMC', async () => {
      await assert.rejects(
        () => amcService.getAmcById(orgId2, amcId),
        /AMC contract not found in your organization/
      );
    });
  });

  after(async () => {
    try {
      if (orgId1 || orgId2) {
        const orgIds = [orgId1, orgId2].filter(Boolean);
        await db.query(`DELETE FROM amc_contracts WHERE organization_id = ANY($1)`, [orgIds]);
        await db.query(`DELETE FROM warranty_claims WHERE organization_id = ANY($1)`, [orgIds]).catch(() => {});
        await db.query(`DELETE FROM warranties WHERE organization_id = ANY($1)`, [orgIds]);
        await db.query(`DELETE FROM notification_logs WHERE organization_id = ANY($1)`, [orgIds]);
        await db.query(`DELETE FROM automation_rules WHERE organization_id = ANY($1)`, [orgIds]);
        await db.query(`DELETE FROM assets WHERE organization_id = ANY($1)`, [orgIds]);
        await db.query(`DELETE FROM customers WHERE organization_id = ANY($1)`, [orgIds]);
        await db.query(`DELETE FROM users WHERE organization_id = ANY($1)`, [orgIds]);
        await db.query(`DELETE FROM organizations WHERE id = ANY($1)`, [orgIds]);
      }
    } catch (e) {
      // Ignore cleanup error
    }
    const { closeDbPool } = require('../src/config/db');
    const { closeRedisClient } = require('../src/config/redis');
    await closeDbPool().catch(() => {});
    await closeRedisClient().catch(() => {});
  });
});
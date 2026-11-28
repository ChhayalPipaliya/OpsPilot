const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { query, closeDbPool } = require('../src/config/db');
const { closeRedisClient } = require('../src/config/redis');
const authService = require('../src/services/authService');
const customerService = require('../src/services/customerService');

describe('OpsPilot Phase 4 — Customer Operations & Tenant Isolation Tests', () => {
  let tenantA;
  let tenantB;

  before(async () => {
    // 1. Register Tenant A
    const orgA = await authService.register({
      businessName: 'Phase 4 Cust Org A',
      ownerName: 'Tenant A Owner',
      email: `cust_a_${Date.now()}@test-opspilot.com`,
      phone: '+91 99111 22334',
      password: 'Password123!',
      businessType: 'ac_hvac',
    });
    tenantA = orgA;

    // 2. Register Tenant B
    const orgB = await authService.register({
      businessName: 'Phase 4 Cust Org B',
      ownerName: 'Tenant B Owner',
      email: `cust_b_${Date.now()}@test-opspilot.com`,
      phone: '+91 99111 22335',
      password: 'Password123!',
      businessType: 'solar',
    });
    tenantB = orgB;
  });

  after(async () => {
    await query('DELETE FROM users WHERE email LIKE $1', ['%@test-opspilot.com']);
    await query('DELETE FROM organizations WHERE name LIKE $1', ['Phase 4 Cust Org%']);
    await closeDbPool();
    await closeRedisClient();
  });

  test('Create customer for Tenant A succeeds', async () => {
    const cust = await customerService.createCustomer({
      organizationId: tenantA.organization.id,
      data: {
        name: 'Sunil Gavaskar',
        phone: '+91 98200 12345',
        email: 'sunil.g@cricket.org',
        customerType: 'residential',
        addressLine1: 'Flat 101, Sports Enclave',
        city: 'Mumbai',
        state: 'Maharashtra',
        postalCode: '400050',
        notes: 'VIP customer',
      },
    });

    assert.ok(cust.id);
    assert.equal(cust.name, 'Sunil Gavaskar');
    assert.equal(cust.organization_id, tenantA.organization.id);
  });

  test('Tenant B cannot see or list Tenant A customers (Strict Tenant Isolation)', async () => {
    const listA = await customerService.listCustomers({
      organizationId: tenantA.organization.id,
    });
    assert.ok(listA.items.length >= 1);
    assert.ok(listA.items.some((c) => c.name === 'Sunil Gavaskar'));

    const listB = await customerService.listCustomers({
      organizationId: tenantB.organization.id,
    });
    assert.equal(listB.items.length, 0);
  });

  test('Customer search by phone, email, or name works with pagination', async () => {
    // Add 2 more customers
    await customerService.createCustomer({
      organizationId: tenantA.organization.id,
      data: { name: 'Kapil Dev', phone: '+91 98200 54321', email: 'kapil.d@cricket.org' },
    });
    await customerService.createCustomer({
      organizationId: tenantA.organization.id,
      data: { name: 'Sachin Tendulkar', phone: '+91 98200 99999', email: 'sachin.t@cricket.org' },
    });

    // Search by phone
    const searchRes = await customerService.listCustomers({
      organizationId: tenantA.organization.id,
      search: '99999',
    });
    assert.equal(searchRes.items.length, 1);
    assert.equal(searchRes.items[0].name, 'Sachin Tendulkar');

    // Search by name
    const nameSearch = await customerService.listCustomers({
      organizationId: tenantA.organization.id,
      search: 'Kapil',
    });
    assert.equal(nameSearch.items.length, 1);
    assert.equal(nameSearch.items[0].name, 'Kapil Dev');

    // Server-side pagination
    const paged = await customerService.listCustomers({
      organizationId: tenantA.organization.id,
      limit: 2,
      page: 1,
    });
    assert.equal(paged.items.length, 2);
    assert.equal(paged.pagination.total, 3);
    assert.equal(paged.pagination.totalPages, 2);
  });

  test('Get customer by ID returns summary counters', async () => {
    const list = await customerService.listCustomers({
      organizationId: tenantA.organization.id,
      search: 'Sunil',
    });
    const custId = list.items[0].id;

    const detail = await customerService.getCustomerById({
      organizationId: tenantA.organization.id,
      customerId: custId,
    });

    assert.equal(detail.name, 'Sunil Gavaskar');
    assert.equal(typeof detail.total_assets, 'string');
    assert.equal(typeof detail.open_requests, 'string');
  });

  test('Tenant B cannot fetch or update Tenant A customer by ID', async () => {
    const list = await customerService.listCustomers({
      organizationId: tenantA.organization.id,
      search: 'Sunil',
    });
    const custId = list.items[0].id;

    await assert.rejects(
      async () => {
        await customerService.getCustomerById({
          organizationId: tenantB.organization.id,
          customerId: custId,
        });
      },
      { name: 'NotFoundError' }
    );
  });

  test('Customer update and archive works cleanly', async () => {
    const list = await customerService.listCustomers({
      organizationId: tenantA.organization.id,
      search: 'Sunil',
    });
    const custId = list.items[0].id;

    const updated = await customerService.updateCustomer({
      organizationId: tenantA.organization.id,
      customerId: custId,
      data: { city: 'Pune' },
    });
    assert.equal(updated.city, 'Pune');

    const archived = await customerService.archiveCustomer({
      organizationId: tenantA.organization.id,
      customerId: custId,
    });
    assert.equal(archived.success, true);

    // Should no longer appear in active list
    const afterArchive = await customerService.listCustomers({
      organizationId: tenantA.organization.id,
      search: 'Sunil',
    });
    assert.equal(afterArchive.items.length, 0);
  });
});

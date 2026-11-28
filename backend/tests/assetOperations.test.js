const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { query, closeDbPool } = require('../src/config/db');
const { closeRedisClient } = require('../src/config/redis');
const authService = require('../src/services/authService');
const customerService = require('../src/services/customerService');
const assetService = require('../src/services/assetService');

describe('OpsPilot Phase 4 — Asset Management & Customer Equipment Tests', () => {
  let tenantA;
  let tenantB;
  let customerA;

  before(async () => {
    // 1. Register Tenant A
    tenantA = await authService.register({
      businessName: 'Phase 4 Asset Org A',
      ownerName: 'Asset Org Owner',
      email: `asset_a_${Date.now()}@test-opspilot.com`,
      phone: '+91 99222 11223',
      password: 'Password123!',
      businessType: 'ac_hvac',
    });

    // 2. Register Tenant B
    tenantB = await authService.register({
      businessName: 'Phase 4 Asset Org B',
      ownerName: 'Asset Org B Owner',
      email: `asset_b_${Date.now()}@test-opspilot.com`,
      phone: '+91 99222 11224',
      password: 'Password123!',
      businessType: 'solar',
    });

    // 3. Create customer for Tenant A
    customerA = await customerService.createCustomer({
      organizationId: tenantA.organization.id,
      data: { name: 'Rohit Sharma', phone: '+91 98200 45678', email: 'rohit@cricket.org' },
    });
  });

  after(async () => {
    await query('DELETE FROM users WHERE email LIKE $1', ['%@test-opspilot.com']);
    await query('DELETE FROM organizations WHERE name LIKE $1', ['Phase 4 Asset Org%']);
    await closeDbPool();
    await closeRedisClient();
  });

  test('Create asset with dynamic JSONB specifications for customer succeeds', async () => {
    const asset = await assetService.createAsset({
      organizationId: tenantA.organization.id,
      customerId: customerA.id,
      data: {
        name: 'Master Bedroom AC',
        brand: 'Daikin',
        model: 'FTKM50TV16U',
        serialNumber: 'DAI-2024-9981',
        assetType: 'Split AC',
        specifications: {
          capacity_ton: 1.5,
          refrigerant: 'R32',
          star_rating: 5,
          inverter: true,
        },
        installationDate: '2024-03-15',
      },
    });

    assert.ok(asset.id);
    assert.equal(asset.name, 'Master Bedroom AC');
    assert.equal(asset.specifications.capacity_ton, 1.5);
    assert.equal(asset.specifications.inverter, true);
  });

  test('List assets returns all equipment for the customer', async () => {
    // Add second asset
    await assetService.createAsset({
      organizationId: tenantA.organization.id,
      customerId: customerA.id,
      data: {
        name: 'Dining Room AC',
        brand: 'Voltas',
        model: '183V Vectra',
        assetType: 'Split AC',
        specifications: { capacity_ton: 1.0 },
      },
    });

    const assets = await assetService.listCustomerAssets({
      organizationId: tenantA.organization.id,
      customerId: customerA.id,
    });

    assert.equal(assets.length, 2);
    assert.ok(assets.some((a) => a.name === 'Master Bedroom AC'));
    assert.ok(assets.some((a) => a.name === 'Dining Room AC'));
  });

  test('Tenant B cannot create or access assets for Tenant A customer (Tenant Isolation)', async () => {
    await assert.rejects(
      async () => {
        await assetService.createAsset({
          organizationId: tenantB.organization.id, // Foreign tenant!
          customerId: customerA.id,
          data: { name: 'Hacked Asset' },
        });
      },
      { name: 'NotFoundError' }
    );

    await assert.rejects(
      async () => {
        await assetService.listCustomerAssets({
          organizationId: tenantB.organization.id,
          customerId: customerA.id,
        });
      },
      { name: 'NotFoundError' }
    );
  });

  test('Update and archive asset works cleanly', async () => {
    const assets = await assetService.listCustomerAssets({
      organizationId: tenantA.organization.id,
      customerId: customerA.id,
    });
    const assetId = assets[0].id;

    const updated = await assetService.updateAsset({
      organizationId: tenantA.organization.id,
      assetId,
      data: { model: 'FTKM50TV16U-PRO' },
    });
    assert.equal(updated.model, 'FTKM50TV16U-PRO');

    const archived = await assetService.archiveAsset({
      organizationId: tenantA.organization.id,
      assetId,
    });
    assert.equal(archived.success, true);
  });
});

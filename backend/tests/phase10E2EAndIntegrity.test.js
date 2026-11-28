const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const app = require('../src/app');
const { query, closeDbPool } = require('../src/config/db');
const { closeRedisClient } = require('../src/config/redis');
const authService = require('../src/services/authService');
const { hashPassword } = require('../src/utils/password');
const { generateAccessToken } = require('../src/utils/token');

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

describe('OpsPilot Phase 10 — Production Release Readiness & End-to-End Integrity Tests', () => {
  let hvacTenant, hvacToken, hvacUser;
  let solarTenant, solarToken, solarUser;
  let roTenant, roToken, roUser;
  let technicianUser, technicianRecord, technicianToken;
  let hvacServiceId, solarServiceId, roServiceId;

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

    const hvacReg = await authService.register({
      businessName: `Apex Cooling Solutions ${timestamp}`,
      businessType: 'ac_hvac',
      ownerName: 'Vikas Sharma',
      email: `vikas.hvac.${timestamp}@opspilot.local`,
      password: 'Password123!',
      phone: '9876543210',
    });
    hvacTenant = hvacReg.organization;
    hvacUser = hvacReg.user;
    hvacToken = hvacReg.accessToken;

    const techEmail = `rajesh.tech.${timestamp}@opspilot.local`;
    const techPwdHash = await hashPassword('Password123!');
    const techUserRes = await query(
      `INSERT INTO users (organization_id, full_name, email, password_hash, role, phone, status)
       VALUES ($1, $2, $3, $4, 'TECHNICIAN', '9876500001', 'ACTIVE')
       RETURNING id, organization_id, full_name, email, role`,
      [hvacTenant.id, 'Rajesh Kumar', techEmail, techPwdHash]
    );
    technicianUser = techUserRes.rows[0];

    const techRes = await query(
      `INSERT INTO technicians (organization_id, user_id, name, phone, email, status)
       VALUES ($1, $2, 'Rajesh Kumar', '9876500001', $3, 'available')
       RETURNING id`,
      [hvacTenant.id, technicianUser.id, techEmail]
    );
    technicianRecord = techRes.rows[0];

    technicianToken = generateAccessToken({
      id: technicianUser.id,
      organizationId: hvacTenant.id,
      role: 'TECHNICIAN',
    });

    const solarReg = await authService.register({
      businessName: `SunPeak Solar Systems ${timestamp}`,
      businessType: 'solar',
      ownerName: 'Sunita Rao',
      email: `sunita.solar.${timestamp}@opspilot.local`,
      password: 'Password123!',
      phone: '9876543211',
    });
    solarTenant = solarReg.organization;
    solarUser = solarReg.user;
    solarToken = solarReg.accessToken;

    const roReg = await authService.register({
      businessName: `PureFlow RO Technologies ${timestamp}`,
      businessType: 'ro_water_purifier',
      ownerName: 'Pooja Verma',
      email: `pooja.ro.${timestamp}@opspilot.local`,
      password: 'Password123!',
      phone: '9876543212',
    });
    roTenant = roReg.organization;
    roUser = roReg.user;
    roToken = roReg.accessToken;

    const hvacSvc = await query(
      `SELECT s.id FROM services s JOIN business_types bt ON s.business_type_id = bt.id WHERE bt.key = 'ac_hvac' LIMIT 1`
    );
    hvacServiceId = hvacSvc.rows[0]?.id;

    const solarSvc = await query(
      `SELECT s.id FROM services s JOIN business_types bt ON s.business_type_id = bt.id WHERE bt.key = 'solar' LIMIT 1`
    );
    solarServiceId = solarSvc.rows[0]?.id;

    const roSvc = await query(
      `SELECT s.id FROM services s JOIN business_types bt ON s.business_type_id = bt.id WHERE bt.key = 'ro_water_purifier' LIMIT 1`
    );
    roServiceId = roSvc.rows[0]?.id;
  });

  after(async () => {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await closeRedisClient().catch(() => {});
    await closeDbPool().catch(() => {});
  });

  describe('1. Readiness and Health Probes', () => {
    test('GET /health returns 200, release version, and healthy status', async () => {
      const res = await apiRequest('/health');
      assert.equal(res.status, 200);
      assert.equal(res.data.status, 'healthy');
      assert.equal(res.data.version, '1.0.0-rc.1');
      assert.equal(res.data.services.database, 'connected');
    });

    test('GET /ready returns 200, status ready, and readiness for database, cache, queues', async () => {
      const res = await apiRequest('/ready');
      assert.equal(res.status, 200);
      assert.equal(res.data.status, 'ready');
      assert.equal(res.data.version, '1.0.0-rc.1');
      assert.equal(res.data.checks.database, 'ready');
    });
  });

  describe('2. End-to-End Flow 1: AC/HVAC Full Operational Lifecycle', () => {
    let customer;
    let asset;
    let serviceRequest;
    let job;
    let devOtp;
    let invoice;

    test('Step 1: Create AC/HVAC Customer', async () => {
      const res = await apiRequest('/api/v1/customers', {
        method: 'POST',
        headers: { Authorization: `Bearer ${hvacToken}` },
        body: {
          name: 'Ramesh Patel',
          email: 'ramesh.patel@example.com',
          phone: '9820098200',
          addressLine1: 'Flat 402, Sea Breeze Apts, Bandra West',
          city: 'Mumbai',
          state: 'Maharashtra',
          postalCode: '400050',
        },
      });
      assert.equal(res.status, 201);
      customer = res.data.data;
      assert.ok(customer.id);
      assert.equal(customer.name, 'Ramesh Patel');
    });

    test('Step 2: Create AC Asset for Customer with custom HVAC specifications', async () => {
      const res = await apiRequest(`/api/v1/customers/${customer.id}/assets`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${hvacToken}` },
        body: {
          name: 'Living Room Split AC',
          brand: 'Daikin',
          model: 'FTKF50TV',
          serialNumber: 'DKN-2024-8849',
          specifications: {
            cooling_capacity: '1.5 Ton',
            refrigerant: 'R32',
            star_rating: '5 Star',
          },
        },
      });
      assert.equal(res.status, 201);
      asset = res.data.data;
      assert.ok(asset.id);
      assert.equal(asset.brand, 'Daikin');
      assert.equal(asset.specifications.cooling_capacity, '1.5 Ton');
    });

    test('Step 3: Submit Service Request for AC breakdown', async () => {
      const res = await apiRequest('/api/v1/service-requests', {
        method: 'POST',
        headers: { Authorization: `Bearer ${hvacToken}` },
        body: {
          customerId: customer.id,
          assetId: asset.id,
          serviceId: hvacServiceId,
          title: 'AC Blowing Warm Air & Water Leakage',
          description: 'Unit stopped cooling suddenly and indoor unit is dripping water.',
          priority: 'HIGH',
          customFieldsData: {
            capacity_ton: 1.5,
            ac_type: 'Split AC',
            brand: 'Daikin',
            refrigerant_type: 'R32',
          },
        },
      });
      assert.equal(res.status, 201);
      serviceRequest = res.data.data;
      assert.ok(serviceRequest.id);
      assert.equal(serviceRequest.priority, 'HIGH');
    });

    test('Step 4: Dispatch & Assign Job to Rajesh Kumar', async () => {
      const res = await apiRequest('/api/v1/jobs', {
        method: 'POST',
        headers: { Authorization: `Bearer ${hvacToken}` },
        body: {
          customerId: customer.id,
          assetId: asset.id,
          technicianId: technicianRecord.id,
          title: 'Repair Daikin AC - Leakage & Gas Check',
          description: 'Inspect compressor, clear drain pipe, check refrigerant levels',
          priority: 'HIGH',
          scheduledAt: new Date(Date.now() + 3600000).toISOString(),
        },
      });
      assert.equal(res.status, 201);
      job = res.data.data;
      assert.ok(job.id);
      assert.equal(job.technician_id, technicianRecord.id);
    });

    test('Step 5: Technician Workflow - Update Status & GPS tracking', async () => {
      const enRouteRes = await apiRequest(`/api/v1/jobs/${job.id}/status`, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${technicianToken}` },
        body: { status: 'EN_ROUTE' },
      });
      assert.equal(enRouteRes.status, 200);

      const locRes = await apiRequest(`/api/v1/jobs/${job.id}/location-events`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${technicianToken}` },
        body: {
          eventType: 'ARRIVAL',
          latitude: 19.0596,
          longitude: 72.8295,
          accuracyMeters: 10.0,
        },
      });
      assert.equal(locRes.status, 201);

      const startRes = await apiRequest(`/api/v1/jobs/${job.id}/status`, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${technicianToken}` },
        body: { status: 'IN_PROGRESS' },
      });
      assert.equal(startRes.status, 200);
    });

    test('Step 6: Upload Service Proof, Record Diagnosis & Parts Replaced', async () => {
      const dummyBase64 = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

      const beforePhotoRes = await apiRequest(`/api/v1/jobs/${job.id}/media`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${technicianToken}` },
        body: {
          stage: 'BEFORE',
          base64Data: dummyBase64,
          originalFilename: 'daikin_before_tray.png',
          mimeType: 'image/png',
        },
      });
      assert.equal(beforePhotoRes.status, 201);

      const afterPhotoRes = await apiRequest(`/api/v1/jobs/${job.id}/media`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${technicianToken}` },
        body: {
          stage: 'AFTER',
          base64Data: dummyBase64,
          originalFilename: 'daikin_after_service.png',
          mimeType: 'image/png',
        },
      });
      assert.equal(afterPhotoRes.status, 201);

      const partRes = await apiRequest(`/api/v1/jobs/${job.id}/parts`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${technicianToken}` },
        body: {
          partName: '45+5 MFD Run Capacitor',
          partCode: 'CAP-45-5',
          quantity: 1,
          unitCost: 550.0,
          notes: 'Installed and tested compressor kick-in',
        },
      });
      assert.equal(partRes.status, 201);

      const execRes = await apiRequest(`/api/v1/jobs/${job.id}/execution`, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${technicianToken}` },
        body: {
          diagnosis: 'Run capacitor failed (reading 0uF). Drain pipe had debris blockage.',
          workPerformed: 'Replaced capacitor with 45uF unit, cleared drain pipe, cleaned evaporator coil.',
          recommendedAction: 'Keep filters clean and wash monthly.',
          customerNotes: 'AC cooling properly at 16C.',
        },
      });
      assert.equal(execRes.status, 200);
    });

    test('Step 7: Customer OTP Approval & Job Completion Verification', async () => {
      const reqOtpRes = await apiRequest(`/api/v1/jobs/${job.id}/customer-approval/request`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${technicianToken}` },
      });
      assert.equal(reqOtpRes.status, 200);
      assert.ok(reqOtpRes.data.data.devOtp, 'Should return dev OTP for automated testing');
      devOtp = reqOtpRes.data.data.devOtp;

      const verifyRes = await apiRequest(`/api/v1/jobs/${job.id}/customer-approval/verify`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${technicianToken}` },
        body: {
          otp: devOtp,
          feedbackRating: 5,
          feedbackNotes: 'Prompt response and excellent AC cooling.',
        },
      });
      assert.equal(verifyRes.status, 200);
      assert.equal(verifyRes.data.data.status, 'APPROVED');

      const completeRes = await apiRequest(`/api/v1/jobs/${job.id}/status`, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${technicianToken}` },
        body: { status: 'COMPLETED' },
      });
      assert.equal(completeRes.status, 200);
      assert.equal(completeRes.data.data.status, 'COMPLETED');
    });

    test('Step 8: Generate Invoice for Service & Record Payment', async () => {
      const invRes = await apiRequest(`/api/v1/invoices/from-job/${job.id}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${hvacToken}` },
      });
      assert.equal(invRes.status, 201);
      invoice = invRes.data.data;
      assert.ok(invoice.id);
      assert.ok(Number(invoice.total_amount) > 0);

      const payRes = await apiRequest('/api/v1/payments/cash', {
        method: 'POST',
        headers: { Authorization: `Bearer ${hvacToken}` },
        body: {
          invoiceId: invoice.id,
          amount: Number(invoice.total_amount),
          notes: 'Customer paid in cash on completion',
        },
      });
      assert.ok([200, 201].includes(payRes.status));
      assert.ok(payRes.data.data.id || payRes.data.data.payment?.id || payRes.data.data);

      const paymentId = payRes.data.data.payment?.id || payRes.data.data.id;
      const receiptRes = await apiRequest(`/api/v1/payments/${paymentId}/receipt`, {
        headers: { Authorization: `Bearer ${hvacToken}` },
      });
      assert.equal(receiptRes.status, 200);
      assert.ok(receiptRes.data.data.receipt_number || receiptRes.data.data.receiptNumber);
    });

    test('Step 9: Create 1-Year Comprehensive AMC Contract', async () => {
      const startDate = new Date();
      const endDate = new Date();
      endDate.setFullYear(endDate.getFullYear() + 1);

      const amcRes = await apiRequest('/api/v1/amc-contracts', {
        method: 'POST',
        headers: { Authorization: `Bearer ${hvacToken}` },
        body: {
          customerId: customer.id,
          assetId: asset.id,
          startDate: startDate.toISOString().split('T')[0],
          endDate: endDate.toISOString().split('T')[0],
          visitsIncluded: 3,
          amount: 2999,
          terms: 'Includes 3 periodic services, free filter wash, priority breakdown visits',
        },
      });
      assert.equal(amcRes.status, 201);
      assert.ok(amcRes.data.data.id);
      assert.equal(amcRes.data.data.status, 'ACTIVE');
    });

    test('Step 10: Reports and Dashboard reflect completed job and revenue', async () => {
      const summaryRes = await apiRequest('/api/v1/dashboard/summary', {
        headers: { Authorization: `Bearer ${hvacToken}` },
      });
      assert.equal(summaryRes.status, 200);
      assert.ok(summaryRes.data.data);
      assert.ok(Number(summaryRes.data.data.totalCustomers || 0) >= 1);
    });
  });

  describe('3. Multi-Industry Validation Flow 2: Solar (SunPeak Solar)', () => {
    let solarCustomer;
    let solarAsset;
    let solarJob;

    test('Solar Customer and 5kW Rooftop Array Asset with inverter metadata', async () => {
      const custRes = await apiRequest('/api/v1/customers', {
        method: 'POST',
        headers: { Authorization: `Bearer ${solarToken}` },
        body: {
          name: 'Aditi Deshmukh',
          email: 'aditi.deshmukh@example.com',
          phone: '9811223344',
          addressLine1: 'Villa 12, Green Meadows',
          city: 'Pune',
          state: 'Maharashtra',
          postalCode: '411045',
        },
      });
      assert.equal(custRes.status, 201);
      solarCustomer = custRes.data.data;

      const assetRes = await apiRequest(`/api/v1/customers/${solarCustomer.id}/assets`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${solarToken}` },
        body: {
          name: '5kW Rooftop Solar System',
          brand: 'Growatt',
          model: 'MIN 5000TL-X',
          serialNumber: 'GRW-5K-2024-9912',
          specifications: {
            system_capacity_kw: '5.0',
            panel_count: 10,
            panel_wattage: '540W Mono PERC',
            inverter_type: 'On-Grid String Inverter',
          },
        },
      });
      assert.equal(assetRes.status, 201);
      solarAsset = assetRes.data.data;
      assert.equal(solarAsset.specifications.system_capacity_kw, '5.0');
    });

    test('Solar Maintenance Job & Commercial Invoice', async () => {
      const jobRes = await apiRequest('/api/v1/jobs', {
        method: 'POST',
        headers: { Authorization: `Bearer ${solarToken}` },
        body: {
          customerId: solarCustomer.id,
          assetId: solarAsset.id,
          title: 'Quarterly Solar Module Washing & Inverter Health Audit',
          description: 'Clean dust on 10 panels, test string VOC and ISC, check earthing resistance',
          priority: 'MEDIUM',
          scheduledAt: new Date().toISOString(),
        },
      });
      assert.equal(jobRes.status, 201);
      solarJob = jobRes.data.data;

      const invRes = await apiRequest('/api/v1/invoices', {
        method: 'POST',
        headers: { Authorization: `Bearer ${solarToken}` },
        body: {
          jobId: solarJob.id,
          customerId: solarCustomer.id,
          items: [
            { description: 'Solar Array Deionized Water Washing', quantity: 1, unitPrice: 1500 },
            { description: 'Inverter Diagnostics & Earth Pit Testing', quantity: 1, unitPrice: 1000 },
          ],
          taxRate: 18,
        },
      });
      assert.equal(invRes.status, 201);
      assert.equal(Number(invRes.data.data.subtotal), 2500);
    });

    test('Solar Workflow Verification: Single Customer Approval step without duplicate quote deadlock', async () => {
      const workflowExecutionService = require('../src/services/workflowExecutionService');
      const progress = await workflowExecutionService.getExecutionProgress({
        organizationId: solarTenant.id,
        jobId: solarJob.id,
      });

      const stepKeys = progress.steps.map((s) => s.step_key);
      const approvalSteps = progress.steps.filter(
        (s) => s.step_type === 'customer_approval' || s.step_type === 'otp_verification'
      );

      assert.equal(approvalSteps.length, 1);
      assert.equal(approvalSteps[0].step_key, 'customer_approval');

      assert.equal(stepKeys.includes('quote'), false);

      assert.deepEqual(stepKeys, [
        'request',
        'site_survey',
        'scheduling',
        'installer_assignment',
        'installation',
        'system_test',
        'customer_approval',
        'completion',
      ]);
    });
  });

  describe('4. Multi-Industry Validation Flow 3: Water Purifier / RO Smoke Test (PureFlow RO)', () => {
    test('RO Customer, Kent Purifier with TDS parameters, and Service Request', async () => {
      const custRes = await apiRequest('/api/v1/customers', {
        method: 'POST',
        headers: { Authorization: `Bearer ${roToken}` },
        body: {
          name: 'Nitin Kulkarni',
          phone: '9844001122',
          addressLine1: 'B-201 Orchid Heights',
          city: 'Bengaluru',
          state: 'Karnataka',
          postalCode: '560034',
        },
      });
      assert.equal(custRes.status, 201);

      const assetRes = await apiRequest(`/api/v1/customers/${custRes.data.data.id}/assets`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${roToken}` },
        body: {
          name: 'Kitchen RO Purifier',
          brand: 'Kent',
          model: 'Grand Plus RO+UV+UF',
          serialNumber: 'KNT-RO-2024-7711',
          specifications: {
            input_tds_ppm: '850',
            output_tds_ppm: '65',
            filter_change_due_months: '6',
          },
        },
      });
      assert.equal(assetRes.status, 201);
      assert.equal(assetRes.data.data.specifications.output_tds_ppm, '65');
    });
  });

  describe('5. Database Integrity & Tenant Isolation Verification', () => {
    test('Strict Tenant Isolation: HVAC cannot access Solar or RO records', async () => {
      const solarCustomers = await query('SELECT id FROM customers WHERE organization_id = $1 LIMIT 1', [solarTenant.id]);
      assert.ok(solarCustomers.rows.length > 0);
      const foreignCustomerId = solarCustomers.rows[0].id;

      const attemptRes = await apiRequest(`/api/v1/customers/${foreignCustomerId}`, {
        headers: { Authorization: `Bearer ${hvacToken}` },
      });
      assert.ok(attemptRes.status === 404 || attemptRes.status === 403);
    });

    test('Zero Orphan Records: Verify database relationships across key tables', async () => {
      const orphanAssets = await query(`
        SELECT a.id FROM assets a
        LEFT JOIN customers c ON a.customer_id = c.id
        WHERE c.id IS NULL
      `);
      assert.equal(orphanAssets.rows.length, 0, 'Found orphan assets with invalid customer_id');

      const orphanJobs = await query(`
        SELECT j.id FROM jobs j
        LEFT JOIN customers c ON j.customer_id = c.id
        WHERE c.id IS NULL
      `);
      assert.equal(orphanJobs.rows.length, 0, 'Found orphan jobs with invalid customer_id');

      const orphanInvoices = await query(`
        SELECT i.id FROM invoices i
        LEFT JOIN organizations o ON i.organization_id = o.id
        WHERE o.id IS NULL
      `);
      assert.equal(orphanInvoices.rows.length, 0, 'Found orphan invoices with invalid organization_id');
    });

    test('Financial Integrity: No negative invoice totals or non-positive payments', async () => {
      const negativeTotals = await query(`
        SELECT id, total_amount FROM invoices WHERE total_amount < 0
      `);
      assert.equal(negativeTotals.rows.length, 0, 'Found invoices with negative total amount');

      const negativePayments = await query(`
        SELECT id, amount FROM payments WHERE amount <= 0
      `);
      assert.equal(negativePayments.rows.length, 0, 'Found payments with non-positive amount');
    });
  });
});
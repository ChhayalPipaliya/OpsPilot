const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const app = require('../src/app');
const { query, closeDbPool } = require('../src/config/db');
const { closeRedisClient } = require('../src/config/redis');
const authService = require('../src/services/authService');
const customerService = require('../src/services/customerService');
const jobService = require('../src/services/jobService');
const serviceReportService = require('../src/services/serviceReportService');
const { normalizeCustomFieldsForReport, formatFieldValue } = require('../src/utils/customFieldsReportHelper');
const { hashPassword } = require('../src/utils/password');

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

  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    const data = await response.json().catch(() => ({}));
    return { status: response.status, headers: response.headers, data };
  } else {
    const text = await response.text().catch(() => '');
    return { status: response.status, headers: response.headers, text };
  }
}

describe('OpsPilot Audit Step 4 — Dynamic Custom Fields in Service Report / PDF', () => {
  let tenantA;
  let tenantB;
  let tenantC;
  let techUserA;
  let techA;
  let techTokenA;
  let otherTechUserA;
  let otherTechA;
  let otherTechTokenA;
  let techUserB;
  let techB;
  let techTokenB;
  let customerA;
  let customerB;
  let customerC;
  let serviceA;
  let serviceB;
  let serviceC;
  let jobA;
  let jobB;
  let jobC;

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
    const pwdHash = await hashPassword('Password123!');

    tenantA = await authService.register({
      businessName: 'PureWater Solutions',
      ownerName: 'Aqua Owner',
      email: `owner_rpt_ro_${timestamp}@test.local`,
      phone: '+91 98111 55111',
      password: 'Password123!',
      businessType: 'ro_water_purifier',
    });

    tenantB = await authService.register({
      businessName: 'CoolBreeze Air Services',
      ownerName: 'Cool Owner',
      email: `owner_rpt_ac_${timestamp}@test.local`,
      phone: '+91 98111 55222',
      password: 'Password123!',
      businessType: 'ac_hvac',
    });

    tenantC = await authService.register({
      businessName: 'SunPower Solar EPC',
      ownerName: 'Solar Owner',
      email: `owner_rpt_sol_${timestamp}@test.local`,
      phone: '+91 98111 55333',
      password: 'Password123!',
      businessType: 'solar',
    });

    const { rows: uA1 } = await query(
      `INSERT INTO users (organization_id, full_name, email, password_hash, phone, role, status)
       VALUES ($1, 'Rohan Tech A1', $2, $3, '+91 98711 00001', 'TECHNICIAN', 'ACTIVE') RETURNING id`,
      [tenantA.organization.id, `tech_ro_assigned_${timestamp}@test.local`, pwdHash]
    );
    techUserA = uA1[0];

    const { rows: tA1 } = await query(
      `INSERT INTO technicians (organization_id, user_id, name, phone, email, status)
       VALUES ($1, $2, 'Rohan Tech A1', '+91 98711 00001', $3, 'available') RETURNING id`,
      [tenantA.organization.id, techUserA.id, `tech_ro_assigned_${timestamp}@test.local`]
    );
    techA = tA1[0];

    const loginA = await authService.login({
      email: `tech_ro_assigned_${timestamp}@test.local`,
      password: 'Password123!',
    });
    techTokenA = loginA.accessToken;

    const { rows: uA2 } = await query(
      `INSERT INTO users (organization_id, full_name, email, password_hash, phone, role, status)
       VALUES ($1, 'Sunil Tech A2', $2, $3, '+91 98711 00002', 'TECHNICIAN', 'ACTIVE') RETURNING id`,
      [tenantA.organization.id, `tech_ro_other_${timestamp}@test.local`, pwdHash]
    );
    otherTechUserA = uA2[0];

    const { rows: tA2 } = await query(
      `INSERT INTO technicians (organization_id, user_id, name, phone, email, status)
       VALUES ($1, $2, 'Sunil Tech A2', '+91 98711 00002', $3, 'available') RETURNING id`,
      [tenantA.organization.id, otherTechUserA.id, `tech_ro_other_${timestamp}@test.local`]
    );
    otherTechA = tA2[0];

    const loginOtherA = await authService.login({
      email: `tech_ro_other_${timestamp}@test.local`,
      password: 'Password123!',
    });
    otherTechTokenA = loginOtherA.accessToken;

    const { rows: uB } = await query(
      `INSERT INTO users (organization_id, full_name, email, password_hash, phone, role, status)
       VALUES ($1, 'Vikram Tech B', $2, $3, '+91 98711 00003', 'TECHNICIAN', 'ACTIVE') RETURNING id`,
      [tenantB.organization.id, `tech_ac_assigned_${timestamp}@test.local`, pwdHash]
    );
    techUserB = uB[0];

    const { rows: tB } = await query(
      `INSERT INTO technicians (organization_id, user_id, name, phone, email, status)
       VALUES ($1, $2, 'Vikram Tech B', '+91 98711 00003', $3, 'available') RETURNING id`,
      [tenantB.organization.id, techUserB.id, `tech_ac_assigned_${timestamp}@test.local`]
    );
    techB = tB[0];

    const loginB = await authService.login({
      email: `tech_ac_assigned_${timestamp}@test.local`,
      password: 'Password123!',
    });
    techTokenB = loginB.accessToken;

    customerA = await customerService.createCustomer({
      organizationId: tenantA.organization.id,
      data: { name: 'Pooja Verma', phone: '+91 98222 77001', addressLine1: 'Villa 12, Palm Meadows', city: 'Bangalore' },
    });

    customerB = await customerService.createCustomer({
      organizationId: tenantB.organization.id,
      data: { name: 'Rajesh Nair', phone: '+91 98222 77002', addressLine1: 'B-201, Orchid Towers', city: 'Mumbai' },
    });

    customerC = await customerService.createCustomer({
      organizationId: tenantC.organization.id,
      data: { name: 'Kavita Iyer', phone: '+91 98222 77003', addressLine1: 'Plot 45, Green Acres', city: 'Hyderabad' },
    });

    const { rows: sRowsA } = await query(
      `SELECT s.id, s.name, s.key FROM services s
       JOIN organizations o ON o.business_type_id = s.business_type_id
       WHERE o.id = $1 AND s.key = 'ro_general_service' LIMIT 1`,
      [tenantA.organization.id]
    );
    serviceA = sRowsA[0];

    const { rows: sRowsB } = await query(
      `SELECT s.id, s.name, s.key FROM services s
       JOIN organizations o ON o.business_type_id = s.business_type_id
       WHERE o.id = $1 AND s.key = 'ac_general_service' LIMIT 1`,
      [tenantB.organization.id]
    );
    serviceB = sRowsB[0];

    const { rows: sRowsC } = await query(
      `SELECT s.id, s.name, s.key FROM services s
       JOIN organizations o ON o.business_type_id = s.business_type_id
       WHERE o.id = $1 AND s.key = 'solar_installation' LIMIT 1`,
      [tenantC.organization.id]
    );
    serviceC = sRowsC[0];

    jobA = await jobService.createJob({
      organizationId: tenantA.organization.id,
      data: {
        customerId: customerA.id,
        serviceId: serviceA.id,
        technicianId: techA.id,
        title: 'RO Water Purifier Deep Servicing',
        description: 'Periodic membrane and TDS tuning',
        scheduledAt: new Date(Date.now() + 3600000).toISOString(),
        customFieldsData: {
          ro_type: 'Wall Mounted',
          brand: 'Kent',
          tds_level: 820,
          water_source: 'Borewell / Groundwater',
        },
      },
    });

    await jobService.updateJobCustomFields({
      organizationId: tenantA.organization.id,
      jobId: jobA.id,
      customFieldsData: {
        output_tds: 85,
      },
      userRole: 'TECHNICIAN',
      technicianId: techA.id,
    });

    jobB = await jobService.createJob({
      organizationId: tenantB.organization.id,
      data: {
        customerId: customerB.id,
        serviceId: serviceB.id,
        technicianId: techB.id,
        title: 'Split AC Gas Charging & Pressure Check',
        description: 'Low cooling diagnostic',
        scheduledAt: new Date(Date.now() + 3600000).toISOString(),
        customFieldsData: {
          ac_type: 'Split AC',
          brand: 'Daikin',
          capacity_ton: 1.5,
          refrigerant_type: 'R32',
        },
      },
    });

    await jobService.updateJobCustomFields({
      organizationId: tenantB.organization.id,
      jobId: jobB.id,
      customFieldsData: {
        current_pressure: 60,
        required_pressure: 125,
      },
      userRole: 'TECHNICIAN',
      technicianId: techB.id,
    });

    jobC = await jobService.createJob({
      organizationId: tenantC.organization.id,
      data: {
        customerId: customerC.id,
        serviceId: serviceC.id,
        title: 'Rooftop Solar 5kW Installation',
        description: 'Complete on-grid solar plant setup',
        scheduledAt: new Date(Date.now() + 3600000).toISOString(),
        customFieldsData: {
          system_capacity: 5.0,
          panel_type: 'Monocrystalline PERC',
          panel_count: 12,
          inverter_brand: 'Growatt',
          installation_type: 'Rooftop On-Grid',
          roof_type: 'RCC Flat Concrete',
        },
      },
    });
  });

  after(async () => {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await closeDbPool();
    await closeRedisClient();
  });

  test('A. Service Report receives dynamic custom field definitions', async () => {
    const res = await apiRequest(`/api/v1/jobs/${jobA.id}/service-report`, {
      headers: { Authorization: `Bearer ${techTokenA}` },
    });

    assert.equal(res.status, 200);
    assert.equal(res.data.success, true);
    const report = res.data.data;

    assert.ok(report.customFields, 'Report should contain customFields object');
    assert.ok(Array.isArray(report.customFields.all), 'customFields.all should be an array');
    assert.ok(report.customFields.all.length > 0, 'customFields.all should not be empty');
    assert.ok(Array.isArray(report.bookingSpecifications), 'bookingSpecifications should be an array');
    assert.ok(Array.isArray(report.technicalMeasurements), 'technicalMeasurements should be an array');
  });

  test('B. Service Report receives actual custom field values', async () => {
    const res = await apiRequest(`/api/v1/jobs/${jobA.id}/service-report`, {
      headers: { Authorization: `Bearer ${techTokenA}` },
    });

    assert.equal(res.status, 200);
    const report = res.data.data;

    const roTypeField = report.bookingSpecifications.find((f) => f.key === 'ro_type');
    assert.ok(roTypeField, 'ro_type field must be present in bookingSpecifications');
    assert.equal(roTypeField.formattedValue, 'Wall Mounted');

    const brandField = report.bookingSpecifications.find((f) => f.key === 'brand');
    assert.ok(brandField, 'brand field must be present in bookingSpecifications');
    assert.equal(brandField.formattedValue, 'Kent');
  });

  test('C. Booking-time values are preserved', async () => {
    const res = await apiRequest(`/api/v1/jobs/${jobA.id}/service-report`, {
      headers: { Authorization: `Bearer ${techTokenA}` },
    });

    assert.equal(res.status, 200);
    const report = res.data.data;

    const tdsLevelField = report.bookingSpecifications.find((f) => f.key === 'tds_level');
    assert.ok(tdsLevelField, 'Input TDS field must be present');
    assert.equal(tdsLevelField.formattedValue, '820');

    const waterSource = report.bookingSpecifications.find((f) => f.key === 'water_source');
    assert.ok(waterSource, 'water_source must be present');
    assert.equal(waterSource.formattedValue, 'Borewell / Groundwater');
  });

  test('D. Technician completion values are preserved', async () => {
    const res = await apiRequest(`/api/v1/jobs/${jobA.id}/service-report`, {
      headers: { Authorization: `Bearer ${techTokenA}` },
    });

    assert.equal(res.status, 200);
    const report = res.data.data;

    const outputTdsField = report.technicalMeasurements.find((f) => f.key === 'output_tds');
    assert.ok(outputTdsField, 'output_tds must be in technicalMeasurements');
    assert.equal(outputTdsField.formattedValue, '85');
    assert.equal(outputTdsField.rawValue, 85);
  });

  test('E. Technician values override/update the intended same field value correctly', async () => {
    const res = await apiRequest(`/api/v1/jobs/${jobA.id}/service-report`, {
      headers: { Authorization: `Bearer ${techTokenA}` },
    });

    assert.equal(res.status, 200);
    const report = res.data.data;

    assert.equal(report.customFields.values.output_tds, 85);
    const outputTds = report.customFields.all.find((f) => f.key === 'output_tds');
    assert.equal(outputTds.formattedValue, '85');
    assert.equal(outputTds.label, 'Purified Water TDS (ppm)');
  });

  test('F. Wrong business/service fields are not included', async () => {
    const res = await apiRequest(`/api/v1/jobs/${jobA.id}/service-report`, {
      headers: { Authorization: `Bearer ${techTokenA}` },
    });

    assert.equal(res.status, 200);
    const allKeys = res.data.data.customFields.all.map((f) => f.key);

    assert.ok(!allKeys.includes('ac_type'), 'Must not include ac_type in RO report');
    assert.ok(!allKeys.includes('refrigerant_type'), 'Must not include refrigerant_type in RO report');
    assert.ok(!allKeys.includes('system_capacity'), 'Must not include system_capacity in RO report');
    assert.ok(!allKeys.includes('panel_count'), 'Must not include panel_count in RO report');
    assert.ok(!allKeys.includes('camera_count'), 'Must not include camera_count in RO report');
  });

  test('G. Empty/null fields do not produce undefined/null output', async () => {
    const res = await apiRequest(`/api/v1/jobs/${jobA.id}/service-report`, {
      headers: { Authorization: `Bearer ${techTokenA}` },
    });

    assert.equal(res.status, 200);
    const report = res.data.data;

    for (const field of report.customFields.all) {
      assert.notEqual(field.formattedValue, 'null', `Field ${field.key} formattedValue must not be 'null'`);
      assert.notEqual(field.formattedValue, 'undefined', `Field ${field.key} formattedValue must not be 'undefined'`);
      assert.ok(field.formattedValue, `Field ${field.key} must have non-empty formattedValue`);
    }
  });

  test('H. Select/multi-select fields render human-readable labels', async () => {
    const res = await apiRequest(`/api/v1/jobs/${jobB.id}/service-report`, {
      headers: { Authorization: `Bearer ${techTokenB}` },
    });

    assert.equal(res.status, 200);
    const report = res.data.data;

    const acTypeField = report.bookingSpecifications.find((f) => f.key === 'ac_type');
    assert.ok(acTypeField);
    assert.equal(acTypeField.formattedValue, 'Split AC');

    const brandField = report.bookingSpecifications.find((f) => f.key === 'brand');
    assert.ok(brandField);
    assert.equal(brandField.formattedValue, 'Daikin');
  });

  test('I. Boolean fields render correctly as Yes/No', async () => {
    const helperResultTrue = formatFieldValue(true, { field_type: 'boolean' });
    assert.equal(helperResultTrue, 'Yes');

    const helperResultFalse = formatFieldValue(false, { field_type: 'boolean' });
    assert.equal(helperResultFalse, 'No');

    const helperResultStringTrue = formatFieldValue('true', { field_type: 'boolean' });
    assert.equal(helperResultStringTrue, 'Yes');
  });

  test('J. Multi-tenant isolation: Tech B cannot access Tenant A Service Report', async () => {
    const res = await apiRequest(`/api/v1/jobs/${jobA.id}/service-report`, {
      headers: { Authorization: `Bearer ${techTokenB}` },
    });

    assert.ok(
      res.status === 403 || res.status === 404,
      `Cross-tenant report access must be rejected. Got status: ${res.status}`
    );
  });

  test('K. Unauthorized unassigned technician cannot access another technician’s report', async () => {
    const res = await apiRequest(`/api/v1/jobs/${jobA.id}/service-report`, {
      headers: { Authorization: `Bearer ${otherTechTokenA}` },
    });

    assert.equal(res.status, 403, 'Unassigned technician must be rejected with 403 Forbidden');
  });

  test('L. Generated PDF/HTML contains the dynamic custom field values', async () => {
    const res = await apiRequest(`/api/v1/jobs/${jobA.id}/service-report?format=html`, {
      headers: { Authorization: `Bearer ${techTokenA}` },
    });

    assert.equal(res.status, 200);
    assert.ok(res.headers.get('content-type').includes('text/html'), 'Content-Type should be text/html');
    const html = res.text;

    assert.ok(html.includes('Booked Service &amp; Equipment Specifications') || html.includes('Booked Service & Equipment Specifications'));
    assert.ok(html.includes('On-Site Technical Readings &amp; Verification') || html.includes('On-Site Technical Readings & Verification'));
    assert.ok(html.includes('Purified Water TDS (ppm)'), 'Must contain label: Purified Water TDS (ppm)');
    assert.ok(html.includes('85'), 'Must contain technician reading: 85');
    assert.ok(html.includes('Wall Mounted'), 'Must contain booking value: Wall Mounted');
    assert.ok(html.includes('Kent'), 'Must contain booking brand: Kent');
    assert.ok(html.includes('820'), 'Must contain input TDS: 820');
  });

  test('M. Business-specific verification for AC/HVAC, Solar, and RO', async () => {
    const resAc = await apiRequest(`/api/v1/jobs/${jobB.id}/service-report`, {
      headers: { Authorization: `Bearer ${techTokenB}` },
    });
    assert.equal(resAc.status, 200);
    const acReport = resAc.data.data;
    const acLabels = acReport.customFields.all.map((f) => f.label);
    assert.ok(acLabels.includes('AC Type'));
    assert.ok(acLabels.includes('Brand'));
    assert.ok(acLabels.includes('Capacity (Ton)'));
    assert.ok(acLabels.includes('Refrigerant Type'));
    assert.ok(acLabels.includes('Current Standing Pressure (PSI)'));
    assert.ok(acLabels.includes('Target Running Pressure (PSI)'));

    const solarReport = await serviceReportService.generateReport({
      organizationId: tenantC.organization.id,
      jobId: jobC.id,
    });
    const solarLabels = solarReport.customFields.all.map((f) => f.label);
    assert.ok(solarLabels.includes('System Capacity (kW)'));
    assert.ok(solarLabels.includes('Panel Type'));
    assert.ok(solarLabels.includes('Panel Count'));
    assert.ok(solarLabels.includes('Inverter Brand'));
    assert.ok(solarLabels.includes('Installation Type'));
    assert.ok(solarLabels.includes('Roof Construction'));

    const capacityField = solarReport.bookingSpecifications.find((f) => f.key === 'system_capacity');
    assert.equal(capacityField.formattedValue, '5');
    const panelTypeField = solarReport.bookingSpecifications.find((f) => f.key === 'panel_type');
    assert.equal(panelTypeField.formattedValue, 'Monocrystalline PERC');
  });

  test('N. Step 4.1: HTML report returns full print document, not SPA landing page', async () => {
    const res = await apiRequest(`/api/v1/jobs/${jobA.id}/service-report?format=html`, {
      headers: { Authorization: `Bearer ${techTokenA}` },
    });

    assert.equal(res.status, 200);
    assert.ok(res.headers.get('content-type').includes('text/html'), 'Content-Type should be text/html');
    const html = res.text;

    assert.ok(html.includes('Service Report - RPT-'), 'Must contain report title');
    assert.ok(html.includes('Client Information'), 'Must contain Client Information');
    assert.ok(html.includes('Field Technician'), 'Must contain Field Technician');
    assert.ok(html.includes('Booked Service &amp; Equipment Specifications') || html.includes('Booked Service & Equipment Specifications'));
    assert.ok(html.includes('On-Site Technical Readings &amp; Verification') || html.includes('On-Site Technical Readings & Verification'));
    assert.ok(html.includes('Verified Customer Approval &amp; Handover Certificate') || html.includes('Verified Customer Approval & Handover Certificate'));
    assert.ok(html.includes('Print / Save as PDF'), 'Must contain print button');
    assert.ok(html.includes('window.print()'), 'Must contain print trigger');

    assert.ok(!html.includes('<div id="root"></div>'), 'Must not return SPA root container');
    assert.ok(!html.includes('/src/main.jsx'), 'Must not return Vite main.jsx SPA entry');
  });

  test('O. Step 4.1: HTML report route rejects unauthenticated requests with 401', async () => {
    const res = await apiRequest(`/api/v1/jobs/${jobA.id}/service-report?format=html`);
    assert.equal(res.status, 401, 'Unauthenticated request must return 401');
    assert.equal(res.data.success, false);
  });

  test('P. Step 4.1: HTML report route enforces tenant isolation and technician assignment', async () => {
    const resCrossTenant = await apiRequest(`/api/v1/jobs/${jobA.id}/service-report?format=html`, {
      headers: { Authorization: `Bearer ${techTokenB}` },
    });
    assert.equal(resCrossTenant.status, 404, 'Cross-tenant request must return 404');

    const resUnassigned = await apiRequest(`/api/v1/jobs/${jobA.id}/service-report?format=html`, {
      headers: { Authorization: `Bearer ${otherTechTokenA}` },
    });
    assert.equal(resUnassigned.status, 403, 'Unassigned technician request must return 403');
  });
});
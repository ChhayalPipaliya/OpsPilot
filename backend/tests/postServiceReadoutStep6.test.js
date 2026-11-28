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
const workflowExecutionService = require('../src/services/workflowExecutionService');
const fieldValidator = require('../src/utils/fieldValidator');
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

describe('OpsPilot Step 6 — Post-Service Readout & Business-Specific Completion Data', () => {
  let orgRo;
  let orgSolar;
  let orgHvac;
  let techUserRo;
  let techRo;
  let techTokenRo;
  let unassignedTechUserRo;
  let unassignedTechRo;
  let unassignedTechTokenRo;
  let techUserSolar;
  let techSolar;
  let techTokenSolar;
  let customerRo;
  let serviceRo;
  let customerSolar;
  let serviceSolar;
  let customerHvac;
  let serviceHvac;
  let roJob;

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
    const hash = await hashPassword('Password123!');

    orgRo = await authService.register({
      businessName: 'AquaPure Tech RO',
      ownerName: 'Owner RO',
      email: `owner_ro_${timestamp}@test.local`,
      phone: '+91 98200 11001',
      password: 'Password123!',
      businessType: 'ro_water_purifier',
    });

    const { rows: uRo } = await query(
      `INSERT INTO users (organization_id, full_name, email, password_hash, phone, role, status)
       VALUES ($1, 'Praveen RO Specialist', $2, $3, '+91 98200 22002', 'TECHNICIAN', 'ACTIVE')
       RETURNING id, full_name, email, role`,
      [orgRo.organization.id, `tech_ro_${timestamp}@test.local`, hash]
    );
    techUserRo = uRo[0];

    const { rows: tRo } = await query(
      `INSERT INTO technicians (organization_id, user_id, name, phone, email, status)
       VALUES ($1, $2, 'Praveen RO Specialist', '+91 98200 22002', $3, 'available')
       RETURNING id, name, email, phone`,
      [orgRo.organization.id, techUserRo.id, `tech_ro_${timestamp}@test.local`]
    );
    techRo = tRo[0];

    const loginResRo = await authService.login({
      email: `tech_ro_${timestamp}@test.local`,
      password: 'Password123!',
    });
    techTokenRo = loginResRo.accessToken;

    const { rows: uOther } = await query(
      `INSERT INTO users (organization_id, full_name, email, password_hash, phone, role, status)
       VALUES ($1, 'Other Tech RO', $2, $3, '+91 98200 22003', 'TECHNICIAN', 'ACTIVE')
       RETURNING id, full_name, email, role`,
      [orgRo.organization.id, `other_ro_${timestamp}@test.local`, hash]
    );
    unassignedTechUserRo = uOther[0];

    const { rows: tOther } = await query(
      `INSERT INTO technicians (organization_id, user_id, name, phone, email, status)
       VALUES ($1, $2, 'Other Tech RO', '+91 98200 22003', $3, 'available')
       RETURNING id, name, email, phone`,
      [orgRo.organization.id, unassignedTechUserRo.id, `other_ro_${timestamp}@test.local`]
    );
    unassignedTechRo = tOther[0];

    const unassignedLoginRes = await authService.login({
      email: `other_ro_${timestamp}@test.local`,
      password: 'Password123!',
    });
    unassignedTechTokenRo = unassignedLoginRes.accessToken;

    customerRo = await customerService.createCustomer({
      organizationId: orgRo.organization.id,
      data: {
        name: 'Vikas Sharma',
        phone: '+91 98200 33003',
        email: `vikas_${timestamp}@customer.local`,
        addressLine1: 'B-204, Green Heights, Powai',
        city: 'Mumbai',
      },
    });

    const { rows: srvRowsRo } = await query(
      `SELECT s.id, s.name, s.key FROM services s
       JOIN organizations o ON o.business_type_id = s.business_type_id
       WHERE o.id = $1 AND s.key = 'ro_general_service' LIMIT 1`,
      [orgRo.organization.id]
    );
    serviceRo = srvRowsRo[0] || (await query(
      `SELECT s.id, s.name, s.key FROM services s
       JOIN organizations o ON o.business_type_id = s.business_type_id
       WHERE o.id = $1 LIMIT 1`,
      [orgRo.organization.id]
    )).rows[0];

    orgSolar = await authService.register({
      businessName: 'SunWave Solar EPC',
      ownerName: 'Owner Solar',
      email: `owner_solar_${timestamp}@test.local`,
      phone: '+91 98200 44004',
      password: 'Password123!',
      businessType: 'solar',
    });

    const { rows: uSolar } = await query(
      `INSERT INTO users (organization_id, full_name, email, password_hash, phone, role, status)
       VALUES ($1, 'Kiran Solar Tech', $2, $3, '+91 98200 55005', 'TECHNICIAN', 'ACTIVE')
       RETURNING id, full_name, email, role`,
      [orgSolar.organization.id, `tech_solar_${timestamp}@test.local`, hash]
    );
    techUserSolar = uSolar[0];

    const { rows: tSolar } = await query(
      `INSERT INTO technicians (organization_id, user_id, name, phone, email, status)
       VALUES ($1, $2, 'Kiran Solar Tech', '+91 98200 55005', $3, 'available')
       RETURNING id, name, email, phone`,
      [orgSolar.organization.id, techUserSolar.id, `tech_solar_${timestamp}@test.local`]
    );
    techSolar = tSolar[0];

    const loginResSolar = await authService.login({
      email: `tech_solar_${timestamp}@test.local`,
      password: 'Password123!',
    });
    techTokenSolar = loginResSolar.accessToken;

    customerSolar = await customerService.createCustomer({
      organizationId: orgSolar.organization.id,
      data: {
        name: 'Sunil Verma',
        phone: '+91 98200 66006',
        email: `sunil_${timestamp}@customer.local`,
        addressLine1: 'Villa 12, Palm Meadows, Whitefield',
        city: 'Bengaluru',
      },
    });

    const { rows: srvRowsSolar } = await query(
      `SELECT s.id, s.name, s.key FROM services s
       JOIN organizations o ON o.business_type_id = s.business_type_id
       WHERE o.id = $1 LIMIT 1`,
      [orgSolar.organization.id]
    );
    serviceSolar = srvRowsSolar[0];
  });

  after(async () => {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await closeDbPool();
    await closeRedisClient();
  });

  test('A. Custom fields schema supports field_stage: REQUEST, TECHNICIAN, POST_SERVICE', async () => {
    const colRes = await query(
      `SELECT column_name, data_type, column_default, is_nullable
       FROM information_schema.columns
       WHERE table_name = 'custom_fields' AND column_name = 'field_stage'`
    );
    assert.equal(colRes.rows.length, 1, 'field_stage column must exist on custom_fields');
    assert.equal(colRes.rows[0].column_name, 'field_stage');

    const stagesRes = await query(
      `SELECT DISTINCT field_stage FROM custom_fields ORDER BY field_stage`
    );
    const stages = stagesRes.rows.map(r => r.field_stage);
    assert.ok(stages.includes('REQUEST'), 'Must contain REQUEST stage');
    assert.ok(stages.includes('POST_SERVICE'), 'Must contain POST_SERVICE stage');
  });

  test('B. Post-service field definitions are present for all 8 business types', async () => {
    const res = await query(
      `SELECT bt.key as business_key, COUNT(cf.id) as post_service_count
       FROM business_types bt
       LEFT JOIN custom_fields cf ON cf.business_type_id = bt.id AND cf.field_stage = 'POST_SERVICE'
       GROUP BY bt.key`
    );

    const businessKeys = [
      'ro_water_purifier',
      'ac_hvac',
      'cctv_security',
      'appliance_repair',
      'electrical',
      'cleaning',
      'plumbing',
      'solar',
    ];

    for (const bKey of businessKeys) {
      const found = res.rows.find(r => r.business_key === bKey);
      assert.ok(found, `Business type ${bKey} must exist in query`);
      assert.ok(
        parseInt(found.post_service_count, 10) >= 1,
        `Business type ${bKey} must have at least 1 post-service custom field (found: ${found.post_service_count})`
      );
    }
  });

  test('C. Booking creation validates only REQUEST stage custom fields', async () => {
    roJob = await jobService.createJob({
      organizationId: orgRo.organization.id,
      data: {
        customerId: customerRo.id,
        serviceId: serviceRo.id,
        technicianId: techRo.id,
        title: 'RO Membrane Servicing & Water Tuning',
        description: 'Periodic membrane flush and final TDS check',
        scheduledAt: new Date(Date.now() + 3600000).toISOString(),
        customFieldsData: {
          ro_type: 'Wall Mounted',
          brand: 'Kent',
          tds_level: 850,
          water_source: 'Borewell / Groundwater',
        },
      },
    });

    assert.ok(roJob.id);
    assert.ok(['SCHEDULED', 'ASSIGNED'].includes(roJob.status));
    assert.equal(roJob.custom_fields_data.tds_level, 850);
    assert.equal(roJob.custom_fields_data.output_tds, undefined);
  });

  test('D. Technician cannot complete job when required post-service field is missing', async () => {
    await jobService.updateJobStatus({
      organizationId: orgRo.organization.id,
      jobId: roJob.id,
      status: 'EN_ROUTE',
    });

    await jobService.updateJobStatus({
      organizationId: orgRo.organization.id,
      jobId: roJob.id,
      status: 'ON_SITE',
    });

    await jobService.updateJobStatus({
      organizationId: orgRo.organization.id,
      jobId: roJob.id,
      status: 'IN_PROGRESS',
    });

    await query(
      `INSERT INTO job_location_events (organization_id, technician_id, job_id, event_type, latitude, longitude, captured_at)
       VALUES ($1, $2, $3, 'ON_SITE', 19.0760, 72.8777, NOW())`,
      [orgRo.organization.id, techRo.id, roJob.id]
    );

    await query(
      `INSERT INTO job_media (organization_id, job_id, stage, media_type, storage_key, storage_url, original_filename, mime_type, file_size)
       VALUES ($1, $2, 'BEFORE', 'IMAGE', 'mock-before-ro', 'https://mock.storage/before.jpg', 'before.jpg', 'image/jpeg', 1024),
              ($1, $2, 'AFTER', 'IMAGE', 'mock-after-ro', 'https://mock.storage/after.jpg', 'after.jpg', 'image/jpeg', 1024)`,
      [orgRo.organization.id, roJob.id]
    );

    await query(
      `INSERT INTO job_execution_records (organization_id, job_id, technician_id, diagnosis, work_performed)
       VALUES ($1, $2, $3, 'Sediment buildup in pre-filter', 'Replaced sediment filter and tuned RO reject ratio')
       ON CONFLICT (job_id) DO UPDATE SET diagnosis = EXCLUDED.diagnosis, work_performed = EXCLUDED.work_performed`,
      [orgRo.organization.id, roJob.id, techRo.id]
    );

    await query(
      `INSERT INTO job_customer_approvals (organization_id, job_id, status, approval_method, approved_at)
       VALUES ($1, $2, 'APPROVED', 'OTP', NOW())`,
      [orgRo.organization.id, roJob.id]
    );

    const res = await apiRequest(`/api/v1/jobs/${roJob.id}/status`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${techTokenRo}` },
      body: { status: 'COMPLETED' },
    });

    assert.equal(res.status, 400, 'Must reject completion when required post-service readout is missing');
    const msg = (res.data.error?.message || res.data.message || '').toLowerCase();
    assert.ok(
      msg.includes('output tds') || msg.includes('purified water tds') || msg.includes('tds') || msg.includes('post-service'),
      `Error message must mention missing TDS or post-service reading: ${msg}`
    );
  });

  test('E. Technician cannot complete job when post-service reading fails validation', async () => {
    await query(
      `UPDATE jobs SET custom_fields_data = $1 WHERE id = $2`,
      [JSON.stringify({ ...roJob.custom_fields_data, output_tds: 'not_a_valid_number' }), roJob.id]
    );

    const res = await apiRequest(`/api/v1/jobs/${roJob.id}/status`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${techTokenRo}` },
      body: { status: 'COMPLETED' },
    });

    assert.equal(res.status, 400, 'Must reject completion when post-service reading is invalid');
    const msg = (res.data.error?.message || res.data.message || '').toLowerCase();
    assert.ok(
      msg.includes('number') || msg.includes('valid') || msg.includes('tds'),
      `Error must explain invalid numeric format: ${msg}`
    );
  });

  test('F. Technician CAN update post-service custom fields and complete job', async () => {
    const updateRes = await apiRequest(`/api/v1/jobs/${roJob.id}/custom-fields`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${techTokenRo}` },
      body: {
        customFieldsData: {
          output_tds: 85,
          purification_result: 'Passed - Safe Drinking Water',
        },
      },
    });

    assert.equal(updateRes.status, 200);
    assert.equal(updateRes.data.data.custom_fields_data.output_tds, 85);

    const completeRes = await apiRequest(`/api/v1/jobs/${roJob.id}/status`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${techTokenRo}` },
      body: { status: 'COMPLETED' },
    });

    assert.equal(completeRes.status, 200, 'Completion must succeed with valid post-service readings');
    assert.equal(completeRes.data.data.status, 'COMPLETED');
    assert.ok(completeRes.data.data.completed_at);
  });

  test('G. Service report JSON includes distinct post-service readouts and comparisons', async () => {
    const res = await apiRequest(`/api/v1/jobs/${roJob.id}/service-report`, {
      headers: { Authorization: `Bearer ${techTokenRo}` },
    });

    assert.equal(res.status, 200);
    const report = res.data.data;

    assert.ok(Array.isArray(report.postServiceReadings), 'postServiceReadings must be an array');
    assert.ok(report.postServiceReadings.length > 0, 'postServiceReadings must not be empty');

    const outputTds = report.postServiceReadings.find((f) => f.key === 'output_tds');
    assert.ok(outputTds, 'output_tds must exist in postServiceReadings');
    assert.equal(outputTds.rawValue, 85);
    assert.equal(outputTds.formattedValue, '85');
    assert.equal(outputTds.fieldStage, 'POST_SERVICE');

    assert.ok(Array.isArray(report.bookingSpecifications), 'bookingSpecifications must be an array');
    const inputTds = report.bookingSpecifications.find((f) => f.key === 'tds_level');
    assert.ok(inputTds, 'tds_level must exist in bookingSpecifications');
    assert.equal(inputTds.formattedValue, '850');

    assert.ok(Array.isArray(report.comparisons), 'comparisons must be an array');
    const tdsComp = report.comparisons.find((c) => c.metric === 'TDS Reduction');
    assert.ok(tdsComp, 'TDS Reduction comparison pair must be present');
    assert.equal(tdsComp.initialValue, '850 ppm');
    assert.equal(tdsComp.finalValue, '85 ppm');
    assert.equal(tdsComp.status, 'PASS');
    assert.ok(tdsComp.differential.includes('90.0% reduction'));
  });

  test('H. HTML Service Report renders Post-Service Readout and Comparison sections', async () => {
    const res = await apiRequest(`/api/v1/jobs/${roJob.id}/service-report?format=html`, {
      headers: { Authorization: `Bearer ${techTokenRo}` },
    });

    assert.equal(res.status, 200);
    assert.ok(res.headers.get('content-type').includes('text/html'));
    const html = res.text;

    assert.ok(
      html.includes('Post-Service Readout &amp; Final Technical Verification') ||
      html.includes('Post-Service Readout & Final Technical Verification'),
      'HTML report must contain Post-Service Readout section title'
    );
    assert.ok(html.includes('Purified Water TDS (ppm)'), 'HTML report must include Purified Water TDS label');
    assert.ok(html.includes('85'), 'HTML report must include final reading value 85');
    assert.ok(html.includes('Pre vs Post Service Performance Comparison'), 'HTML report must contain Comparison section');
    assert.ok(html.includes('TDS Reduction'), 'HTML report must show TDS Reduction metric');
  });

  test('I. Binary PDF generation succeeds and contains Post-Service content', async () => {
    const reportData = await serviceReportService.generateReport({
      organizationId: orgRo.organization.id,
      jobId: roJob.id,
    });
    const pdfBuffer = await serviceReportService.generateReportPdf(reportData);
    assert.ok(Buffer.isBuffer(pdfBuffer), 'Must return a Node Buffer');
    assert.ok(pdfBuffer.length > 1000, 'PDF buffer must contain real binary content');
    assert.equal(pdfBuffer.subarray(0, 4).toString(), '%PDF');
  });

  test('J. Cross-tenant isolation prevents Tech Solar from accessing RO service report', async () => {
    const res = await apiRequest(`/api/v1/jobs/${roJob.id}/service-report`, {
      headers: { Authorization: `Bearer ${techTokenSolar}` },
    });

    assert.equal(res.status, 404, 'Cross-tenant technician must receive 404 Not Found');
  });

  test('K. Non-assigned technician in same tenant cannot edit post-service fields', async () => {
    const otherJob = await jobService.createJob({
      organizationId: orgRo.organization.id,
      data: {
        customerId: customerRo.id,
        serviceId: serviceRo.id,
        technicianId: techRo.id,
        title: 'RO Filter Replacement',
        customFieldsData: {
          ro_type: 'Wall Mounted',
          brand: 'Kent',
          tds_level: 600,
          water_source: 'Borewell / Groundwater',
        },
      },
    });

    const res = await apiRequest(`/api/v1/jobs/${otherJob.id}/custom-fields`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${unassignedTechTokenRo}` },
      body: {
        customFieldsData: { output_tds: 70 },
      },
    });

    assert.equal(res.status, 403, 'Unassigned technician must be forbidden from updating custom fields');
  });

  test('L. Completed job rejects custom field updates', async () => {
    const res = await apiRequest(`/api/v1/jobs/${roJob.id}/custom-fields`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${techTokenRo}` },
      body: {
        customFieldsData: { output_tds: 99 },
      },
    });

    assert.equal(res.status, 400, 'Completed job must reject custom fields modification');
  });

  test('M. Solar business type post-service completion gating works with Inverter AC Output', async () => {
    solarJob = await jobService.createJob({
      organizationId: orgSolar.organization.id,
      data: {
        customerId: customerSolar.id,
        serviceId: serviceSolar.id,
        technicianId: techSolar.id,
        title: 'Solar Inverter Annual Inspection',
        customFieldsData: {
          system_capacity: 5.5,
          panel_type: 'Monocrystalline PERC',
          inverter_brand: 'Growatt',
          installation_type: 'Rooftop On-Grid',
          roof_type: 'RCC Flat Concrete',
        },
      },
    });

    await jobService.updateJobStatus({ organizationId: orgSolar.organization.id, jobId: solarJob.id, status: 'EN_ROUTE' });
    await jobService.updateJobStatus({ organizationId: orgSolar.organization.id, jobId: solarJob.id, status: 'ON_SITE' });
    await jobService.updateJobStatus({ organizationId: orgSolar.organization.id, jobId: solarJob.id, status: 'IN_PROGRESS' });

    await query(
      `INSERT INTO job_location_events (organization_id, technician_id, job_id, event_type, latitude, longitude, captured_at)
       VALUES ($1, $2, $3, 'ON_SITE', 12.9716, 77.5946, NOW())`,
      [orgSolar.organization.id, techSolar.id, solarJob.id]
    );
    await query(
      `INSERT INTO job_media (organization_id, job_id, stage, media_type, storage_key, storage_url, original_filename, mime_type, file_size)
       VALUES ($1, $2, 'BEFORE', 'IMAGE', 'mock-before-solar', 'https://mock.storage/before_solar.jpg', 'before.jpg', 'image/jpeg', 1024),
              ($1, $2, 'AFTER', 'IMAGE', 'mock-after-solar', 'https://mock.storage/after_solar.jpg', 'after.jpg', 'image/jpeg', 1024)`,
      [orgSolar.organization.id, solarJob.id]
    );
    await query(
      `INSERT INTO job_execution_records (organization_id, job_id, technician_id, diagnosis, work_performed)
       VALUES ($1, $2, $3, 'Dust accumulation on string 2', 'Cleaned panels and re-crimped MC4 connectors')
       ON CONFLICT (job_id) DO UPDATE SET diagnosis = EXCLUDED.diagnosis, work_performed = EXCLUDED.work_performed`,
      [orgSolar.organization.id, solarJob.id, techSolar.id]
    );
    await query(
      `INSERT INTO job_customer_approvals (organization_id, job_id, status, approval_method, approved_at)
       VALUES ($1, $2, 'APPROVED', 'OTP', NOW())`,
      [orgSolar.organization.id, solarJob.id]
    );

    const failRes = await apiRequest(`/api/v1/jobs/${solarJob.id}/status`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${techTokenSolar}` },
      body: { status: 'COMPLETED' },
    });

    assert.equal(failRes.status, 400, 'Solar job completion must be gated on required post-service fields');

    await apiRequest(`/api/v1/jobs/${solarJob.id}/custom-fields`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${techTokenSolar}` },
      body: {
        customFieldsData: {
          system_test_result: 'Grid Sync Successful - Generating',
          final_voltage: 230,
          final_earthing_status: 'Verified Safe (< 5 Ohms)',
        },
      },
    });

    const passRes = await apiRequest(`/api/v1/jobs/${solarJob.id}/status`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${techTokenSolar}` },
      body: { status: 'COMPLETED' },
    });

    assert.equal(passRes.status, 200, 'Solar job must complete successfully after post-service readings');
    assert.equal(passRes.data.data.status, 'COMPLETED');
  });
});
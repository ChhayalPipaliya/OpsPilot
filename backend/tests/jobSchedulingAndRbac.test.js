const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const app = require('../src/app');
const { query, closeDbPool } = require('../src/config/db');
const { closeRedisClient } = require('../src/config/redis');
const authService = require('../src/services/authService');
const customerService = require('../src/services/customerService');
const jobService = require('../src/services/jobService');
const dashboardService = require('../src/services/dashboardService');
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

  const data = await response.json().catch(() => ({}));
  return {
    status: response.status,
    headers: response.headers,
    data,
  };
}

describe('OpsPilot Phase 4 — Job Scheduling, Conflict Detection & Dashboard Metrics Tests', () => {
  let tenant;
  let customer;
  let technician;
  let jobA;
  let jobB;

  before(async () => {
    server = http.createServer(app);
    await new Promise((resolve) => {
      server.listen(0, () => {
        const port = server.address().port;
        baseUrl = `http://localhost:${port}`;
        resolve();
      });
    });

    // Register organization
    tenant = await authService.register({
      businessName: 'Phase 4 Sched Org',
      ownerName: 'Sched Org Owner',
      email: `sched_org_${Date.now()}@test-opspilot.com`,
      phone: '+91 99444 11223',
      password: 'Password123!',
      businessType: 'ac_hvac',
    });

    // Create customer
    customer = await customerService.createCustomer({
      organizationId: tenant.organization.id,
      data: { name: 'Hardik Pandya', phone: '+91 98200 33333' },
    });

    // Create technician
    const techRes = await query(
      `INSERT INTO technicians (organization_id, name, phone, email, status)
       VALUES ($1, 'Mohammad Shami', '+91 98200 44444', 'shami@tech.local', 'available')
       RETURNING *`,
      [tenant.organization.id]
    );
    technician = techRes.rows[0];

    // Create 2 jobs
    jobA = await jobService.createJob({
      organizationId: tenant.organization.id,
      userId: tenant.user.id,
      data: {
        customerId: customer.id,
        title: 'Morning Routine Service',
        priority: 'MEDIUM',
      },
    });

    jobB = await jobService.createJob({
      organizationId: tenant.organization.id,
      userId: tenant.user.id,
      data: {
        customerId: customer.id,
        title: 'Emergency Breakdown',
        priority: 'HIGH',
      },
    });
  });

  after(async () => {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await query('DELETE FROM users WHERE email LIKE $1', ['%@test-opspilot.com']);
    await query('DELETE FROM organizations WHERE name LIKE $1', ['Phase 4 Sched Org%']);
    await query('DELETE FROM organizations WHERE name LIKE $1', ['Phase 4 Tech Org%']);
    await closeDbPool();
    await closeRedisClient();
  });

  test('Schedule job A with technician succeeds', async () => {
    const scheduledTime = new Date('2026-10-15T10:00:00.000Z').toISOString();

    const scheduled = await jobService.scheduleJob({
      organizationId: tenant.organization.id,
      jobId: jobA.id,
      scheduledAt: scheduledTime,
      technicianId: technician.id,
    });

    assert.equal(scheduled.status, 'SCHEDULED');
    assert.equal(scheduled.technician_id, technician.id);
  });

  test('Scheduling job B for same technician with overlapping time raises 409 Conflict', async () => {
    // 30 minutes after Job A (within 2-hour conflict window)
    const conflictingTime = new Date('2026-10-15T10:30:00.000Z').toISOString();

    await assert.rejects(
      async () => {
        await jobService.scheduleJob({
          organizationId: tenant.organization.id,
          jobId: jobB.id,
          scheduledAt: conflictingTime,
          technicianId: technician.id,
        });
      },
      { name: 'ConflictError', message: /already has job.*scheduled near this time/ }
    );
  });

  test('Schedule job B at non-conflicting time succeeds', async () => {
    // 4 hours later (outside 2-hour window)
    const nonConflictingTime = new Date('2026-10-15T14:30:00.000Z').toISOString();

    const scheduled = await jobService.scheduleJob({
      organizationId: tenant.organization.id,
      jobId: jobB.id,
      scheduledAt: nonConflictingTime,
      technicianId: technician.id,
    });

    assert.equal(scheduled.status, 'SCHEDULED');
    assert.equal(scheduled.technician_id, technician.id);
  });

  test('Status transition rules enforced: COMPLETED cannot become NEW', async () => {
    // Transition jobA: SCHEDULED -> EN_ROUTE -> ON_SITE -> IN_PROGRESS -> COMPLETED
    await jobService.updateJobStatus({
      organizationId: tenant.organization.id,
      jobId: jobA.id,
      status: 'IN_PROGRESS',
    });

    const completed = await jobService.updateJobStatus({
      organizationId: tenant.organization.id,
      jobId: jobA.id,
      status: 'COMPLETED',
    });
    assert.equal(completed.status, 'COMPLETED');
    assert.ok(completed.completed_at);

    // Attempt invalid transition back to NEW
    await assert.rejects(
      async () => {
        await jobService.updateJobStatus({
          organizationId: tenant.organization.id,
          jobId: jobA.id,
          status: 'NEW',
        });
      },
      { name: 'ValidationError', message: /Invalid status transition/ }
    );
  });

  test('Dashboard summary metrics calculates real database metrics with Redis caching', async () => {
    const summary = await dashboardService.getSummaryMetrics(tenant.organization.id);

    assert.ok(typeof summary.todayJobs === 'number');
    assert.ok(typeof summary.activeJobs === 'number');
    assert.ok(typeof summary.activeTechnicians === 'number');
    assert.equal(summary.activeTechnicians, 1);
    assert.equal(summary.totalCustomers, 1);

    // Second call should hit Redis cache cleanly
    const cachedSummary = await dashboardService.getSummaryMetrics(tenant.organization.id);
    assert.deepEqual(cachedSummary, summary);
  });

  test('HTTP-level technician job access: technician sees own job (200) and gets 403 on other technician job', async () => {
    // 1. Create org
    const techOrg = await authService.register({
      businessName: 'Phase 4 Tech Org',
      ownerName: 'Tech Org Owner',
      email: `tech_org_owner_${Date.now()}@test-opspilot.com`,
      phone: '+91 99444 88888',
      password: 'Password123!',
      businessType: 'ac_hvac',
    });

    // 2. Create customer in this org
    const techCustomer = await customerService.createCustomer({
      organizationId: techOrg.organization.id,
      data: { name: 'Customer For Tech', phone: '+91 98200 77777' },
    });

    // 3. Create a TECHNICIAN user
    const techEmail = `technician_${Date.now()}@test-opspilot.com`;
    const techPassword = 'Technician123!';
    const passwordHash = await hashPassword(techPassword);

    const userRes = await query(
      `INSERT INTO users (organization_id, full_name, email, phone, password_hash, role, status)
       VALUES ($1, 'Assigned Technician', $2, '+91 98200 99991', $3, 'TECHNICIAN', 'ACTIVE')
       RETURNING *`,
      [techOrg.organization.id, techEmail, passwordHash]
    );
    const techUser = userRes.rows[0];

    // 4. Create linked technician row (user_id = techUser.id)
    const linkedTechRes = await query(
      `INSERT INTO technicians (organization_id, user_id, name, phone, email, status)
       VALUES ($1, $2, 'Assigned Technician', '+91 98200 99991', $3, 'available')
       RETURNING *`,
      [techOrg.organization.id, techUser.id, techEmail]
    );
    const linkedTech = linkedTechRes.rows[0];

    // 5. Create another technician in same org
    const otherTechRes = await query(
      `INSERT INTO technicians (organization_id, name, phone, email, status)
       VALUES ($1, 'Other Technician', '+91 98200 99992', 'other_tech@test-opspilot.com', 'available')
       RETURNING *`,
      [techOrg.organization.id]
    );
    const otherTech = otherTechRes.rows[0];

    // 6. Create two jobs
    const ownJob = await jobService.createJob({
      organizationId: techOrg.organization.id,
      userId: techOrg.user.id,
      data: {
        customerId: techCustomer.id,
        title: 'Assigned Job for Linked Tech',
        priority: 'MEDIUM',
      },
    });

    const otherJob = await jobService.createJob({
      organizationId: techOrg.organization.id,
      userId: techOrg.user.id,
      data: {
        customerId: techCustomer.id,
        title: 'Job for Other Tech',
        priority: 'HIGH',
      },
    });

    // Assign jobs to respective technicians
    await jobService.scheduleJob({
      organizationId: techOrg.organization.id,
      jobId: ownJob.id,
      scheduledAt: new Date('2026-11-01T10:00:00.000Z').toISOString(),
      technicianId: linkedTech.id,
    });

    await jobService.scheduleJob({
      organizationId: techOrg.organization.id,
      jobId: otherJob.id,
      scheduledAt: new Date('2026-11-01T14:00:00.000Z').toISOString(),
      technicianId: otherTech.id,
    });

    // 7. Log in as the technician via the actual /api/v1/auth/login endpoint
    const loginRes = await apiRequest('/api/v1/auth/login', {
      method: 'POST',
      body: {
        email: techEmail,
        password: techPassword,
      },
    });

    assert.equal(loginRes.status, 200, `Login failed: ${JSON.stringify(loginRes.data)}`);
    const accessToken = loginRes.data.data.accessToken;
    assert.ok(accessToken, 'Access token should be returned');

    // 8. Call GET /api/v1/jobs through HTTP layer
    const listRes = await apiRequest('/api/v1/jobs', {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });

    assert.equal(listRes.status, 200);
    const jobsList = listRes.data.data.jobs;
    assert.ok(Array.isArray(jobsList));
    // The technician sees their own assigned job in the list
    assert.ok(jobsList.some((j) => j.id === ownJob.id), 'Technician should see their own job');
    // Does NOT see other technician's job
    assert.ok(!jobsList.some((j) => j.id === otherJob.id), 'Technician should not see other job');

    // 9. Call GET /api/v1/jobs/:id for own job (200)
    const getOwnRes = await apiRequest(`/api/v1/jobs/${ownJob.id}`, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });
    assert.equal(getOwnRes.status, 200);
    assert.equal(getOwnRes.data.data.id, ownJob.id);

    // 10. Call GET /api/v1/jobs/:id for other technician's job (403)
    const getOtherRes = await apiRequest(`/api/v1/jobs/${otherJob.id}`, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });
    assert.equal(getOtherRes.status, 403);
    assert.equal(getOtherRes.data.message, 'Access denied. You can only view jobs assigned to you.');
  });
});

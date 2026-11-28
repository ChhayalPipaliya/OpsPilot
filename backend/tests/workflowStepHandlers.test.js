const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const app = require('../src/app');
const { query, closeDbPool } = require('../src/config/db');
const { closeRedisClient } = require('../src/config/redis');
const workflowExecutionService = require('../src/services/workflowExecutionService');
const jobService = require('../src/services/jobService');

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

    const contentType = response.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
        const data = await response.json().catch(() => ({}));
        return { status: response.status, headers: response.headers, data };
    } else {
        const text = await response.text().catch(() => '');
        return { status: response.status, headers: response.headers, text };
    }
}

describe('Step 5 — Granular Industry Workflow Step Handlers & Unsupported Step Protection', () => {
    let roToken;
    let roOrgId;
    let electricalToken;
    let electricalOrgId;
    let plumbingToken;
    let plumbingOrgId;
    let solarToken;
    let solarOrgId;

    let roCompletedJobId;
    let electricalJobId;
    let plumbingJobId;
    let solarJobId;

    before(async () => {
        server = http.createServer(app);
        await new Promise((resolve) => {
            server.listen(0, () => {
                const port = server.address().port;
                baseUrl = `http://localhost:${port}`;
                resolve();
            });
        });

        const roLogin = await apiRequest('/api/v1/auth/demo-login', {
            method: 'POST',
            body: { businessType: 'ro_water_purifier' },
        });
        assert.equal(roLogin.status, 200);
        roToken = roLogin.data.data.accessToken;
        roOrgId = roLogin.data.data.organization.id;

        const elLogin = await apiRequest('/api/v1/auth/demo-login', {
            method: 'POST',
            body: { businessType: 'electrical' },
        });
        assert.equal(elLogin.status, 200);
        electricalToken = elLogin.data.data.accessToken;
        electricalOrgId = elLogin.data.data.organization.id;

        const plLogin = await apiRequest('/api/v1/auth/demo-login', {
            method: 'POST',
            body: { businessType: 'plumbing' },
        });
        assert.equal(plLogin.status, 200);
        plumbingToken = plLogin.data.data.accessToken;
        plumbingOrgId = plLogin.data.data.organization.id;

        const solLogin = await apiRequest('/api/v1/auth/demo-login', {
            method: 'POST',
            body: { businessType: 'solar' },
        });
        assert.equal(solLogin.status, 200);
        solarToken = solLogin.data.data.accessToken;
        solarOrgId = solLogin.data.data.organization.id;

        const roJobsRes = await apiRequest('/api/v1/jobs', {
            headers: { Authorization: `Bearer ${roToken}` },
        });
        assert.equal(roJobsRes.status, 200);
        roCompletedJobId = roJobsRes.data.data.jobs.find(j => j.status === 'COMPLETED')?.id || roJobsRes.data.data.jobs[0].id;

        const elJobsRes = await apiRequest('/api/v1/jobs', {
            headers: { Authorization: `Bearer ${electricalToken}` },
        });
        assert.equal(elJobsRes.status, 200);
        electricalJobId = elJobsRes.data.data.jobs[0].id;

        const plJobsRes = await apiRequest('/api/v1/jobs', {
            headers: { Authorization: `Bearer ${plumbingToken}` },
        });
        assert.equal(plJobsRes.status, 200);
        plumbingJobId = plJobsRes.data.data.jobs[0].id;

        const solJobsRes = await apiRequest('/api/v1/jobs', {
            headers: { Authorization: `Bearer ${solarToken}` },
        });
        assert.equal(solJobsRes.status, 200);
        solarJobId = solJobsRes.data.data.jobs[0].id;
    });

    after(async () => {
        if (server) {
            await new Promise((resolve) => server.close(resolve));
        }
        await closeDbPool();
        await closeRedisClient();
    });

    test('A. tds_check with valid input -> PASS', async () => {
        await query(
            `UPDATE jobs SET custom_fields_data = $1 WHERE id = $2`,
            [JSON.stringify({ tds_level: 420, output_tds: 85 }), roCompletedJobId]
        );

        const progress = await workflowExecutionService.getExecutionProgress({
            organizationId: roOrgId,
            jobId: roCompletedJobId,
        });

        assert.ok(progress.stepDetails.tds_check, 'tds_check stepDetails must exist');
        assert.equal(progress.stepDetails.tds_check.status, 'PASS');
        assert.ok(progress.completedSteps.includes('tds_check'), 'tds_check must be in completedSteps');
    });

    test('B. tds_check with missing required input -> INCOMPLETE', async () => {
        await query(
            `UPDATE jobs SET custom_fields_data = $1 WHERE id = $2`,
            [JSON.stringify({ ro_type: 'Wall Mounted', brand: 'Kent' }), roCompletedJobId]
        );

        const progress = await workflowExecutionService.getExecutionProgress({
            organizationId: roOrgId,
            jobId: roCompletedJobId,
        });

        assert.ok(progress.stepDetails.tds_check);
        assert.equal(progress.stepDetails.tds_check.status, 'INCOMPLETE');
        assert.equal(progress.completedSteps.includes('tds_check'), false);
        assert.ok(progress.missingRequiredSteps.includes('tds_check'), 'tds_check must be in missingRequiredSteps');
    });

    test('C. tds_check with invalid numeric input -> FAIL', async () => {
        await query(
            `UPDATE jobs SET custom_fields_data = $1 WHERE id = $2`,
            [JSON.stringify({ tds_level: 'not_a_valid_number', output_tds: 85 }), roCompletedJobId]
        );

        const progress = await workflowExecutionService.getExecutionProgress({
            organizationId: roOrgId,
            jobId: roCompletedJobId,
        });

        assert.ok(progress.stepDetails.tds_check);
        assert.equal(progress.stepDetails.tds_check.status, 'FAIL');
        assert.equal(progress.completedSteps.includes('tds_check'), false);
        assert.ok(progress.missingRequiredSteps.includes('tds_check'));
    });

    test('D. pressure_check with valid reading -> PASS', async () => {
        await query(
            `UPDATE jobs SET custom_fields_data = $1 WHERE id = $2`,
            [JSON.stringify({ current_pressure: 65, required_pressure: 120 }), plumbingJobId]
        );

        const progress = await workflowExecutionService.getExecutionProgress({
            organizationId: plumbingOrgId,
            jobId: plumbingJobId,
        });

        assert.ok(progress.stepDetails.pressure_check, 'pressure_check stepDetails must exist');
        assert.equal(progress.stepDetails.pressure_check.status, 'PASS');
        assert.ok(progress.completedSteps.includes('pressure_check'));
    });

    test('E. pressure_check with missing reading -> INCOMPLETE', async () => {
        await query(
            `UPDATE jobs SET custom_fields_data = $1 WHERE id = $2`,
            [JSON.stringify({ pipe_material: 'CPVC' }), plumbingJobId]
        );

        const progress = await workflowExecutionService.getExecutionProgress({
            organizationId: plumbingOrgId,
            jobId: plumbingJobId,
        });

        assert.ok(progress.stepDetails.pressure_check);
        assert.equal(progress.stepDetails.pressure_check.status, 'INCOMPLETE');
        assert.equal(progress.completedSteps.includes('pressure_check'), false);
        assert.ok(progress.missingRequiredSteps.includes('pressure_check'));
    });

    test('F. pressure_check with invalid reading -> FAIL', async () => {
        await query(
            `UPDATE jobs SET custom_fields_data = $1 WHERE id = $2`,
            [JSON.stringify({ current_pressure: 'invalid_psi_value' }), plumbingJobId]
        );

        const progress = await workflowExecutionService.getExecutionProgress({
            organizationId: plumbingOrgId,
            jobId: plumbingJobId,
        });

        assert.ok(progress.stepDetails.pressure_check);
        assert.equal(progress.stepDetails.pressure_check.status, 'FAIL');
        assert.equal(progress.completedSteps.includes('pressure_check'), false);
        assert.ok(progress.missingRequiredSteps.includes('pressure_check'));
    });

    test('G. safety_test with valid safety result -> PASS', async () => {
        await query(
            `UPDATE jobs SET custom_fields_data = $1 WHERE id = $2`,
            [JSON.stringify({ safety_status: 'PASS', earth_resistance: 1.2, voltage: 'Single Phase 230V' }), electricalJobId]
        );

        const progress = await workflowExecutionService.getExecutionProgress({
            organizationId: electricalOrgId,
            jobId: electricalJobId,
        });

        assert.ok(progress.stepDetails.safety_test, 'safety_test stepDetails must exist');
        assert.equal(progress.stepDetails.safety_test.status, 'PASS');
        assert.ok(progress.completedSteps.includes('safety_test'));
    });

    test('H. safety_test with missing required safety input -> INCOMPLETE', async () => {
        await query(
            `UPDATE jobs SET custom_fields_data = $1 WHERE id = $2`,
            [JSON.stringify({ premises_type: 'Residential' }), electricalJobId]
        );

        const progress = await workflowExecutionService.getExecutionProgress({
            organizationId: electricalOrgId,
            jobId: electricalJobId,
        });

        assert.ok(progress.stepDetails.safety_test);
        assert.equal(progress.stepDetails.safety_test.status, 'INCOMPLETE');
        assert.equal(progress.completedSteps.includes('safety_test'), false);
        assert.ok(progress.missingRequiredSteps.includes('safety_test'));
    });

    test('I. safety_test with explicit failed safety result -> FAIL/BLOCKED', async () => {
        await query(
            `UPDATE jobs SET custom_fields_data = $1 WHERE id = $2`,
            [JSON.stringify({ safety_status: 'FAILED', earth_resistance: 18.5 }), electricalJobId]
        );

        const progress = await workflowExecutionService.getExecutionProgress({
            organizationId: electricalOrgId,
            jobId: electricalJobId,
        });

        assert.ok(progress.stepDetails.safety_test);
        assert.equal(progress.stepDetails.safety_test.status, 'FAIL');
        assert.equal(progress.completedSteps.includes('safety_test'), false);
        assert.ok(progress.missingRequiredSteps.includes('safety_test'));
    });

    test('J. unknown/unsupported step type -> MUST NOT auto-complete', async () => {
        const tplRes = await query(
            `INSERT INTO workflow_templates (business_type_id, name, description, is_default, is_active)
             SELECT business_type_id, 'Test Unsupported Template', 'Testing quarantine of unknown steps', false, true
             FROM organizations WHERE id = $1 RETURNING id`,
            [roOrgId]
        );
        const templateId = tplRes.rows[0].id;

        await query(
            `INSERT INTO workflow_steps (workflow_template_id, step_key, step_name, step_type, sort_order, is_required)
             VALUES ($1, 'unknown_ai_step', 'AI Quantum Optical Analysis', 'ai_quantum_sensor_v2', 1, true)`,
            [templateId]
        );

        const custRes = await query(`SELECT id FROM customers WHERE organization_id = $1 LIMIT 1`, [roOrgId]);
        const custId = custRes.rows[0].id;

        const jobRes = await query(
            `INSERT INTO jobs (organization_id, customer_id, job_number, title, description, status)
             VALUES ($1, $2, 'JOB-UNSUPPORTED-TEST', 'Unsupported Step Test Job', 'Testing quarantine', 'IN_PROGRESS')
             RETURNING id`,
            [roOrgId, custId]
        );
        const testJobId = jobRes.rows[0].id;

        const srvRes = await query(
            `SELECT s.id FROM services s JOIN organizations o ON o.business_type_id = s.business_type_id WHERE o.id = $1 LIMIT 1`,
            [roOrgId]
        );
        const srvId = srvRes.rows[0].id;
        await query(`UPDATE workflow_templates SET service_id = $1 WHERE id = $2`, [srvId, templateId]);
        await query(`UPDATE jobs SET service_id = $1 WHERE id = $2`, [srvId, testJobId]);

        const progress = await workflowExecutionService.getExecutionProgress({
            organizationId: roOrgId,
            jobId: testJobId,
        });

        assert.ok(progress.stepDetails.unknown_ai_step, 'unknown step details must exist');
        assert.equal(progress.stepDetails.unknown_ai_step.status, 'UNSUPPORTED_STEP');
        assert.equal(progress.stepDetails.unknown_ai_step.unsupported, true);
        assert.equal(progress.completedSteps.includes('unknown_ai_step'), false, 'Unsupported step must NOT be completed');
        assert.ok(progress.missingRequiredSteps.includes('unknown_ai_step'), 'Unsupported required step must block completion');
        assert.equal(progress.canComplete, false);

        await query(`DELETE FROM jobs WHERE id = $1`, [testJobId]);
        await query(`DELETE FROM workflow_steps WHERE workflow_template_id = $1`, [templateId]);
        await query(`DELETE FROM workflow_templates WHERE id = $1`, [templateId]);
    });

    test('K. normal supported workflow step -> existing behavior remains unchanged', async () => {
        const progress = await workflowExecutionService.getExecutionProgress({
            organizationId: solarOrgId,
            jobId: solarJobId,
        });

        assert.ok(progress.steps.length > 0);
        assert.ok(progress.completedSteps.includes('request'), 'request step should be completed');
        assert.ok(progress.completedSteps.includes('scheduling'), 'scheduling step should be completed');
    });

    test('L. workflow cannot advance when required inspection step is incomplete', async () => {
        await query(
            `UPDATE jobs SET custom_fields_data = $1 WHERE id = $2`,
            [JSON.stringify({}), roCompletedJobId]
        );

        await assert.rejects(
            async () => {
                await workflowExecutionService.validateCompletion({
                    organizationId: roOrgId,
                    jobId: roCompletedJobId,
                });
            },
            /Missing required workflow step/
        );
    });

    test('M. workflow can advance after valid inspection result', async () => {
        await query(
            `UPDATE jobs SET custom_fields_data = $1 WHERE id = $2`,
            [JSON.stringify({ tds_level: 450, output_tds: 75 }), roCompletedJobId]
        );

        const progress = await workflowExecutionService.getExecutionProgress({
            organizationId: roOrgId,
            jobId: roCompletedJobId,
        });

        assert.ok(progress.completedSteps.includes('tds_check'), 'tds_check must now be completed');
    });

    test('N. tenant isolation remains enforced', async () => {
        await assert.rejects(
            async () => {
                await workflowExecutionService.getExecutionProgress({
                    organizationId: electricalOrgId,
                    jobId: roCompletedJobId,
                });
            },
            /Job not found/
        );
    });

    test('O. technician assignment authorization remains enforced', async () => {
        const techRes = await query(
            `SELECT id, user_id FROM technicians WHERE organization_id = $1 LIMIT 1`,
            [roOrgId]
        );
        if (techRes.rows.length > 0) {
            const tech = techRes.rows[0];
            const custRes = await query(`SELECT id FROM customers WHERE organization_id = $1 LIMIT 1`, [roOrgId]);
            const custId = custRes.rows[0].id;
            const tempJobNumber = `JOB-UNASSIGNED-${Date.now()}`;
            const otherJobRes = await query(
                `INSERT INTO jobs (organization_id, customer_id, job_number, title, description, status)
                 VALUES ($1, $2, $3, 'Unassigned Test', 'Desc', 'IN_PROGRESS')
                 RETURNING id`,
                [roOrgId, custId, tempJobNumber]
            );
            const otherJobId = otherJobRes.rows[0].id;

            try {
                const technicianJobService = require('../src/services/technicianJobService');
                await assert.rejects(
                    async () => {
                        await technicianJobService.getAssignedJobById({
                            organizationId: roOrgId,
                            jobId: otherJobId,
                            technicianId: tech.id,
                        });
                    },
                    /Access denied/
                );
            } finally {
                await query(`DELETE FROM jobs WHERE id = $1`, [otherJobId]);
            }
        }
    });

    test('P. Solar customer approval remains exactly one approval step', async () => {
        const progress = await workflowExecutionService.getExecutionProgress({
            organizationId: solarOrgId,
            jobId: solarJobId,
        });

        const approvalSteps = progress.steps.filter(
            (s) => s.step_type === 'customer_approval' || s.step_type === 'otp_verification'
        );
        assert.equal(approvalSteps.length, 1, 'Solar must have exactly 1 customer approval step');
        assert.equal(approvalSteps[0].step_key, 'customer_approval');

        const stepKeys = progress.steps.map((s) => s.step_key);
        assert.equal(stepKeys.includes('quote'), false, 'Solar must not have a separate quote step');
    });

    test('Q. Existing Step 1 status flow remains valid: ASSIGNED -> EN_ROUTE -> ON_SITE -> IN_PROGRESS -> COMPLETED', async () => {
        const acLogin = await apiRequest('/api/v1/auth/demo-login', {
            method: 'POST',
            body: { businessType: 'ac_hvac' },
        });
        const acToken = acLogin.data.data.accessToken;
        const acOrgId = acLogin.data.data.organization.id;

        const custRes = await query(`SELECT id FROM customers WHERE organization_id = $1 LIMIT 1`, [acOrgId]);
        const srvRes = await query(
            `SELECT s.id FROM services s JOIN organizations o ON o.business_type_id = s.business_type_id WHERE o.id = $1 LIMIT 1`,
            [acOrgId]
        );
        const techRes = await query(`SELECT id FROM technicians WHERE organization_id = $1 LIMIT 1`, [acOrgId]);

        const newJob = await jobService.createJob({
            organizationId: acOrgId,
            data: {
                customerId: custRes.rows[0].id,
                serviceId: srvRes.rows[0].id,
                title: 'Step 1 Status Flow Verification Job',
                priority: 'MEDIUM',
                status: 'ASSIGNED',
                technicianId: techRes.rows[0].id,
                customFieldsData: {
                    capacity_ton: 1.5,
                    ac_type: 'Split AC',
                    brand: 'Daikin',
                    refrigerant_type: 'R32',
                },
            },
        });
        assert.equal(newJob.status, 'ASSIGNED');

        const s1 = await jobService.updateJobStatus({
            organizationId: acOrgId,
            jobId: newJob.id,
            status: 'EN_ROUTE',
        });
        assert.equal(s1.status, 'EN_ROUTE');

        const s2 = await jobService.updateJobStatus({
            organizationId: acOrgId,
            jobId: newJob.id,
            status: 'ON_SITE',
        });
        assert.equal(s2.status, 'ON_SITE');

        const s3 = await jobService.updateJobStatus({
            organizationId: acOrgId,
            jobId: newJob.id,
            status: 'IN_PROGRESS',
        });
        assert.equal(s3.status, 'IN_PROGRESS');

        const s4 = await jobService.updateJobStatus({
            organizationId: acOrgId,
            jobId: newJob.id,
            status: 'COMPLETED',
        });
        assert.equal(s4.status, 'COMPLETED');
        assert.ok(s4.completed_at);

        await query(`DELETE FROM jobs WHERE id = $1`, [newJob.id]);
    });
});
const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const app = require('../src/app');
const { closeDbPool } = require('../src/config/db');
const { closeRedisClient } = require('../src/config/redis');

let server;
let baseUrl;

async function apiRequest(path, options = {}) {
    const url = `${baseUrl}${path}`;
    const response = await fetch(url, {
        method: options.method || 'GET',
        headers: {
            ...(options.headers || {}),
        },
        body: options.body ? (typeof options.body === 'string' ? options.body : JSON.stringify(options.body)) : undefined,
    });

    const contentType = response.headers.get('content-type') || '';
    if (contentType.includes('application/pdf')) {
        const arrayBuf = await response.arrayBuffer();
        const buffer = Buffer.from(arrayBuf);
        return { status: response.status, headers: response.headers, buffer };
    } else if (contentType.includes('application/json')) {
        const data = await response.json().catch(() => ({}));
        return { status: response.status, headers: response.headers, data };
    } else {
        const text = await response.text().catch(() => '');
        return { status: response.status, headers: response.headers, text };
    }
}

describe('Service Report PDF Download Feature', () => {
    let acToken;
    let solarToken;
    let cctvToken;
    let acCompletedJobId;
    let acCompletedJobNumber;

    before(async () => {
        server = http.createServer(app);
        await new Promise((resolve) => {
            server.listen(0, () => {
                const port = server.address().port;
                baseUrl = `http://localhost:${port}`;
                resolve();
            });
        });

        const acRes = await apiRequest('/api/v1/auth/demo-login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: { businessType: 'ac_hvac' },
        });
        assert.equal(acRes.status, 200);
        acToken = acRes.data.data.accessToken;

        const solarRes = await apiRequest('/api/v1/auth/demo-login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: { businessType: 'solar' },
        });
        assert.equal(solarRes.status, 200);
        solarToken = solarRes.data.data.accessToken;

        const cctvRes = await apiRequest('/api/v1/auth/demo-login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: { businessType: 'cctv_security' },
        });
        assert.equal(cctvRes.status, 200);
        cctvToken = cctvRes.data.data.accessToken;

        const jobsRes = await apiRequest('/api/v1/jobs?status=COMPLETED', {
            headers: { 'Authorization': `Bearer ${acToken}` },
        });
        assert.equal(jobsRes.status, 200);
        assert.ok(jobsRes.data.data.jobs.length > 0, 'Should have completed AC/HVAC jobs');
        const acJob = jobsRes.data.data.jobs.find((j) => j.job_number === 'JOB-AC-101') || jobsRes.data.data.jobs[0];
        acCompletedJobId = acJob.id;
        acCompletedJobNumber = acJob.job_number;
    });

    after(async () => {
        if (server) {
            await new Promise((resolve) => server.close(resolve));
        }
        await closeDbPool();
        await closeRedisClient();
    });

    test('1. Rejects unauthenticated requests with 401', async () => {
        const res = await apiRequest(`/api/v1/jobs/${acCompletedJobId}/service-report?format=pdf`);
        assert.equal(res.status, 401);
    });

    test('2. Enforces cross-tenant isolation (Solar user cannot access AC/HVAC report)', async () => {
        const res = await apiRequest(`/api/v1/jobs/${acCompletedJobId}/service-report?format=pdf`, {
            headers: { 'Authorization': `Bearer ${solarToken}` },
        });
        assert.equal(res.status, 404);
    });

    test('3. Returns authentic binary PDF with correct headers for completed job', async () => {
        const res = await apiRequest(`/api/v1/jobs/${acCompletedJobId}/service-report?format=pdf`, {
            headers: { 'Authorization': `Bearer ${acToken}` },
        });

        assert.equal(res.status, 200);
        const contentType = res.headers.get('content-type');
        const contentDisposition = res.headers.get('content-disposition');

        assert.ok(contentType.includes('application/pdf'), `Expected application/pdf, got ${contentType}`);
        assert.ok(contentDisposition.includes('attachment;'), `Expected attachment disposition, got ${contentDisposition}`);
        assert.ok(contentDisposition.includes('.pdf'), `Expected .pdf filename, got ${contentDisposition}`);

        assert.ok(Buffer.isBuffer(res.buffer), 'Response should be a Buffer');
        assert.ok(res.buffer.length > 1000, `PDF size should be > 1000 bytes, got ${res.buffer.length}`);

        const magicBytes = res.buffer.slice(0, 4).toString('utf-8');
        assert.equal(magicBytes, '%PDF', `File must start with %PDF magic bytes, got ${magicBytes}`);
    });

    test('4. format=html still returns clean HTML document', async () => {
        const res = await apiRequest(`/api/v1/jobs/${acCompletedJobId}/service-report?format=html`, {
            headers: { 'Authorization': `Bearer ${acToken}` },
        });

        assert.equal(res.status, 200);
        const contentType = res.headers.get('content-type');
        assert.ok(contentType.includes('text/html'));
        assert.ok(res.text.includes('<!DOCTYPE html>'));
        assert.ok(res.text.includes('Service Report'));
        assert.ok(res.text.includes(`RPT-${acCompletedJobNumber}`));
    });

    test('5. Default request (no format) returns JSON service report data', async () => {
        const res = await apiRequest(`/api/v1/jobs/${acCompletedJobId}/service-report`, {
            headers: { 'Authorization': `Bearer ${acToken}` },
        });

        assert.equal(res.status, 200);
        assert.equal(res.data.success, true);
        assert.ok(res.data.data.reportNumber);
        assert.ok(res.data.data.job);
    });

    test('6. Multi-trade PDF generation across Solar and CCTV completed jobs', async () => {
        const solarJobsRes = await apiRequest('/api/v1/jobs?status=COMPLETED', {
            headers: { 'Authorization': `Bearer ${solarToken}` },
        });
        assert.equal(solarJobsRes.status, 200);
        if (solarJobsRes.data.data.jobs.length > 0) {
            const solarJobId = solarJobsRes.data.data.jobs[0].id;
            const solarPdfRes = await apiRequest(`/api/v1/jobs/${solarJobId}/service-report?format=pdf`, {
                headers: { 'Authorization': `Bearer ${solarToken}` },
            });
            assert.equal(solarPdfRes.status, 200);
            assert.ok(solarPdfRes.headers.get('content-type').includes('application/pdf'));
            assert.equal(solarPdfRes.buffer.slice(0, 4).toString('utf-8'), '%PDF');
        }

        const cctvJobsRes = await apiRequest('/api/v1/jobs?status=COMPLETED', {
            headers: { 'Authorization': `Bearer ${cctvToken}` },
        });
        assert.equal(cctvJobsRes.status, 200);
        if (cctvJobsRes.data.data.jobs.length > 0) {
            const cctvJobId = cctvJobsRes.data.data.jobs[0].id;
            const cctvPdfRes = await apiRequest(`/api/v1/jobs/${cctvJobId}/service-report?format=pdf`, {
                headers: { 'Authorization': `Bearer ${cctvToken}` },
            });
            assert.equal(cctvPdfRes.status, 200);
            assert.ok(cctvPdfRes.headers.get('content-type').includes('application/pdf'));
            assert.equal(cctvPdfRes.buffer.slice(0, 4).toString('utf-8'), '%PDF');
        }
    });
});
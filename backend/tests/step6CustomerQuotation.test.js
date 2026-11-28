const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const app = require('../src/app');
const { query, closeDbPool } = require('../src/config/db');
const { closeRedisClient } = require('../src/config/redis');
const authService = require('../src/services/authService');
const customerService = require('../src/services/customerService');
const customerPortalService = require('../src/services/customerPortalService');
const quotationService = require('../src/services/quotationService');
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

describe('STEP 6 — CUSTOMER QUOTATION & APPROVAL', () => {
    let org1;
    let org2;
    let ownerToken1;
    let ownerUser1Id;
    let ownerToken2;
    let adminToken1;
    let techToken1;
    let techUser1;
    let customer1;
    let customer1Token;
    let customer1b;
    let customer1bToken;
    let customer2;
    let customer2Token;
    let quoteSent1;
    let quoteSent2;
    let quoteForReject;
    let quoteCustomer1b;
    let quoteOrg2;

    const ts = Date.now();

    before(async () => {
        server = http.createServer(app);
        await new Promise((resolve) => server.listen(0, resolve));
        const port = server.address().port;
        baseUrl = `http://localhost:${port}`;

        const reg1 = await authService.register({
            businessName: `Apex Cooling Step6 ${ts}`,
            ownerName: 'Apex Owner',
            email: `apex_owner_${ts}@step6test.com`,
            phone: '+91 98200 60001',
            password: 'Password123!',
            businessType: 'ac_hvac',
        });
        org1 = reg1.organization;
        ownerToken1 = reg1.accessToken;
        ownerUser1Id = reg1.user.id;

        const adminPw = await hashPassword('Password123!');
        const adminEmail = `apex_admin_${ts}@step6test.com`;
        await query(
            `INSERT INTO users (organization_id, full_name, email, phone, password_hash, role, status)
             VALUES ($1, 'Apex Admin', $2, '+91 98200 60002', $3, 'ADMIN', 'ACTIVE')`,
            [org1.id, adminEmail, adminPw]
        );
        const adminLogin = await authService.login({ email: adminEmail, password: 'Password123!' });
        adminToken1 = adminLogin.accessToken;

        const techEmail = `apex_tech_${ts}@step6test.com`;
        const techUserRes = await query(
            `INSERT INTO users (organization_id, email, password_hash, full_name, role, status, phone)
             VALUES ($1, $2, $3, 'Ramesh Tech', 'TECHNICIAN', 'ACTIVE', '9820060003') RETURNING *`,
            [org1.id, techEmail, adminPw]
        );
        techUser1 = techUserRes.rows[0];
        await query(
            `INSERT INTO technicians (organization_id, user_id, name, email, phone, status)
             VALUES ($1, $2, 'Ramesh Tech', $3, '9820060003', 'available')`,
            [org1.id, techUser1.id, techEmail]
        );
        const techLogin = await authService.login({ email: techEmail, password: 'Password123!' });
        techToken1 = techLogin.accessToken;

        customer1 = await customerService.createCustomer({
            organizationId: org1.id,
            data: { name: 'Customer One', email: `cust1_${ts}@step6test.com`, phone: '+91 98200 60011' },
        });
        await customerPortalService.createPortalAccount({
            organizationId: org1.id,
            customerId: customer1.id,
            email: `cust1_${ts}@step6test.com`,
            phone: '+91 98200 60011',
            password: 'PasswordCust123!',
        });
        const c1Login = await customerPortalService.login({
            email: `cust1_${ts}@step6test.com`,
            password: 'PasswordCust123!',
            organizationId: org1.id,
        });
        customer1Token = c1Login.accessToken;

        customer1b = await customerService.createCustomer({
            organizationId: org1.id,
            data: { name: 'Customer One B', email: `cust1b_${ts}@step6test.com`, phone: '+91 98200 60012' },
        });
        await customerPortalService.createPortalAccount({
            organizationId: org1.id,
            customerId: customer1b.id,
            email: `cust1b_${ts}@step6test.com`,
            phone: '+91 98200 60012',
            password: 'PasswordCust123!',
        });
        const c1bLogin = await customerPortalService.login({
            email: `cust1b_${ts}@step6test.com`,
            password: 'PasswordCust123!',
            organizationId: org1.id,
        });
        customer1bToken = c1bLogin.accessToken;

        const reg2 = await authService.register({
            businessName: `Blue Flow Plumbing ${ts}`,
            ownerName: 'Plumbing Owner',
            email: `plumb_owner_${ts}@step6test.com`,
            phone: '+91 98200 60021',
            password: 'Password123!',
            businessType: 'plumbing',
        });
        org2 = reg2.organization;
        ownerToken2 = reg2.accessToken;

        customer2 = await customerService.createCustomer({
            organizationId: org2.id,
            data: { name: 'Customer Two', email: `cust2_${ts}@step6test.com`, phone: '+91 98200 60022' },
        });
        await customerPortalService.createPortalAccount({
            organizationId: org2.id,
            customerId: customer2.id,
            email: `cust2_${ts}@step6test.com`,
            phone: '+91 98200 60022',
            password: 'PasswordCust123!',
        });
        const c2Login = await customerPortalService.login({
            email: `cust2_${ts}@step6test.com`,
            password: 'PasswordCust123!',
            organizationId: org2.id,
        });
        customer2Token = c2Login.accessToken;

        quoteSent1 = await quotationService.createQuotation({
            organizationId: org1.id,
            userId: reg1.user.id,
            data: {
                customerId: customer1.id,
                items: [
                    { itemType: 'LABOR', description: 'AC Compressor Diagnosis', quantity: 1, unitPrice: 850 },
                    { itemType: 'PART', description: 'Capacitor 45uF', quantity: 2, unitPrice: 450 },
                ],
                discountAmount: 100,
                taxPercent: 18,
                notes: 'Diagnostic quote for Customer 1',
                terms: 'Valid for 15 days',
            },
        });
        quoteSent1 = await quotationService.sendQuotation({
            organizationId: org1.id,
            quotationId: quoteSent1.id,
            userId: reg1.user.id,
        });

        quoteSent2 = await quotationService.createQuotation({
            organizationId: org1.id,
            userId: reg1.user.id,
            data: {
                customerId: customer1.id,
                items: [
                    { itemType: 'SERVICE', description: 'AC Coil Deep Clean', quantity: 1, unitPrice: 1200 },
                ],
                taxPercent: 18,
            },
        });
        quoteSent2 = await quotationService.sendQuotation({
            organizationId: org1.id,
            quotationId: quoteSent2.id,
            userId: reg1.user.id,
        });

        quoteForReject = await quotationService.createQuotation({
            organizationId: org1.id,
            userId: reg1.user.id,
            data: {
                customerId: customer1.id,
                items: [
                    { itemType: 'PART', description: 'Fan Motor Replacement', quantity: 1, unitPrice: 3200 },
                ],
            },
        });
        quoteForReject = await quotationService.sendQuotation({
            organizationId: org1.id,
            quotationId: quoteForReject.id,
            userId: reg1.user.id,
        });

        quoteCustomer1b = await quotationService.createQuotation({
            organizationId: org1.id,
            userId: reg1.user.id,
            data: {
                customerId: customer1b.id,
                items: [
                    { itemType: 'LABOR', description: 'Duct Inspection', quantity: 1, unitPrice: 500 },
                ],
            },
        });
        quoteCustomer1b = await quotationService.sendQuotation({
            organizationId: org1.id,
            quotationId: quoteCustomer1b.id,
            userId: reg1.user.id,
        });

        quoteOrg2 = await quotationService.createQuotation({
            organizationId: org2.id,
            userId: reg2.user.id,
            data: {
                customerId: customer2.id,
                items: [
                    { itemType: 'SERVICE', description: 'Pipe Leak Repair', quantity: 1, unitPrice: 1500 },
                ],
            },
        });
        quoteOrg2 = await quotationService.sendQuotation({
            organizationId: org2.id,
            quotationId: quoteOrg2.id,
            userId: reg2.user.id,
        });
    });

    after(async () => {
        if (server) {
            await new Promise((resolve) => server.close(resolve));
        }
        await closeDbPool();
        await closeRedisClient();
    });

    test('1. Customer can list own quotations', async () => {
        const res = await apiRequest('/api/v1/customer/quotations', {
            headers: { Authorization: `Bearer ${customer1Token}` },
        });

        assert.equal(res.status, 200);
        assert.ok(Array.isArray(res.data.data.items));
        assert.ok(res.data.data.items.length >= 3);
        for (const item of res.data.data.items) {
            assert.equal(item.customer_id, customer1.id);
            assert.ok(item.estimate_number);
            assert.ok(item.status);
            assert.ok(item.total !== undefined);
        }
    });

    test("2. Customer cannot list another customer's quotations", async () => {
        const res = await apiRequest('/api/v1/customer/quotations', {
            headers: { Authorization: `Bearer ${customer1Token}` },
        });

        assert.equal(res.status, 200);
        const ids = res.data.data.items.map((q) => q.id);
        assert.ok(!ids.includes(quoteCustomer1b.id), 'Customer 1 must not see Customer 1b quote');
        assert.ok(!ids.includes(quoteOrg2.id), 'Customer 1 must not see Org 2 quote');
    });

    test("3. Customer cannot access another customer's quotation details (404)", async () => {
        const res = await apiRequest(`/api/v1/customer/quotations/${quoteCustomer1b.id}`, {
            headers: { Authorization: `Bearer ${customer1Token}` },
        });

        assert.equal(res.status, 404, 'Accessing another customer quotation details must return 404');
    });

    test('4. Cross-tenant quotation access returns 404', async () => {
        const res1 = await apiRequest(`/api/v1/customer/quotations/${quoteOrg2.id}`, {
            headers: { Authorization: `Bearer ${customer1Token}` },
        });
        assert.equal(res1.status, 404);

        const res2 = await apiRequest(`/api/v1/customer/quotations/${quoteSent1.id}`, {
            headers: { Authorization: `Bearer ${customer2Token}` },
        });
        assert.equal(res2.status, 404);
    });

    test('5. Customer can view SENT quotation', async () => {
        const res = await apiRequest(`/api/v1/customer/quotations/${quoteSent1.id}`, {
            headers: { Authorization: `Bearer ${customer1Token}` },
        });

        assert.equal(res.status, 200);
        const quote = res.data.data;
        assert.equal(quote.id, quoteSent1.id);
        assert.equal(quote.status, 'SENT');
        assert.equal(quote.customer_id, customer1.id);
        assert.ok(Array.isArray(quote.items));
        assert.equal(quote.items.length, 2);
        assert.equal(quote.items[0].description, 'AC Compressor Diagnosis');
        assert.equal(quote.notes, 'Diagnostic quote for Customer 1');
    });

    test('6. Customer can accept SENT quotation', async () => {
        const res = await apiRequest(`/api/v1/customer/quotations/${quoteSent2.id}/accept`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${customer1Token}` },
            body: { notes: 'Approved, please proceed asap' },
        });

        assert.equal(res.status, 200);
        assert.equal(res.data.data.status, 'ACCEPTED');
        assert.ok(res.data.data.accepted_at);

        const dbCheck = await query('SELECT status, accepted_at FROM quotations WHERE id = $1', [quoteSent2.id]);
        assert.equal(dbCheck.rows[0].status, 'ACCEPTED');
        assert.ok(dbCheck.rows[0].accepted_at);
    });

    test('7. Customer cannot accept already accepted quotation', async () => {
        const res = await apiRequest(`/api/v1/customer/quotations/${quoteSent2.id}/accept`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${customer1Token}` },
        });

        assert.equal(res.status, 400);
        assert.ok(res.data.message.toLowerCase().includes('accepted') || res.data.message.toLowerCase().includes('sent'));
    });

    test('8. Customer cannot accept rejected quotation', async () => {
        await apiRequest(`/api/v1/customer/quotations/${quoteForReject.id}/reject`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${customer1Token}` },
            body: { reason: 'Price is too high for this fan motor' },
        });

        const res = await apiRequest(`/api/v1/customer/quotations/${quoteForReject.id}/accept`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${customer1Token}` },
        });

        assert.equal(res.status, 400);
    });

    test('9. Customer can reject SENT quotation', async () => {
        let newQuote = await quotationService.createQuotation({
            organizationId: org1.id,
            userId: ownerUser1Id,
            data: {
                customerId: customer1.id,
                items: [{ itemType: 'LABOR', description: 'Emergency Callout', quantity: 1, unitPrice: 900 }],
            },
        });
        newQuote = await quotationService.sendQuotation({
            organizationId: org1.id,
            quotationId: newQuote.id,
            userId: ownerUser1Id,
        });

        const res = await apiRequest(`/api/v1/customer/quotations/${newQuote.id}/reject`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${customer1Token}` },
            body: { reason: 'Decided to postpone repairs until next month' },
        });

        assert.equal(res.status, 200);
        assert.equal(res.data.data.status, 'REJECTED');
        assert.equal(res.data.data.rejection_reason, 'Decided to postpone repairs until next month');
        assert.ok(res.data.data.rejected_at);
    });

    test('10. Rejection reason is required', async () => {
        let newQuote = await quotationService.createQuotation({
            organizationId: org1.id,
            userId: ownerUser1Id,
            data: {
                customerId: customer1.id,
                items: [{ itemType: 'PART', description: 'Filter Mesh', quantity: 2, unitPrice: 200 }],
            },
        });
        newQuote = await quotationService.sendQuotation({
            organizationId: org1.id,
            quotationId: newQuote.id,
            userId: ownerUser1Id,
        });

        const res1 = await apiRequest(`/api/v1/customer/quotations/${newQuote.id}/reject`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${customer1Token}` },
            body: { reason: '' },
        });
        assert.equal(res1.status, 400);

        const res2 = await apiRequest(`/api/v1/customer/quotations/${newQuote.id}/reject`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${customer1Token}` },
            body: { reason: '   ' },
        });
        assert.equal(res2.status, 400);

        const res3 = await apiRequest(`/api/v1/customer/quotations/${newQuote.id}/reject`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${customer1Token}` },
            body: {},
        });
        assert.equal(res3.status, 400);
    });

    test('11. Rejection reason is stored', async () => {
        const dbCheck = await query('SELECT rejection_reason, rejected_at FROM quotations WHERE id = $1', [quoteForReject.id]);
        assert.equal(dbCheck.rows[0].rejection_reason, 'Price is too high for this fan motor');
        assert.ok(dbCheck.rows[0].rejected_at);
    });

    test('12. Customer cannot reject already accepted quotation', async () => {
        const res = await apiRequest(`/api/v1/customer/quotations/${quoteSent2.id}/reject`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${customer1Token}` },
            body: { reason: 'Changed my mind' },
        });

        assert.equal(res.status, 400);
    });

    test('13. Customer cannot modify quotation financial values (server-authoritative)', async () => {
        const original = await query('SELECT subtotal, discount_amount, tax_amount, total_amount FROM quotations WHERE id = $1', [quoteSent1.id]);

        const res = await apiRequest(`/api/v1/customer/quotations/${quoteSent1.id}/accept`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${customer1Token}` },
            body: {
                total: 10,
                subtotal: 10,
                discount: 1000,
                tax: 0,
            },
        });
        assert.equal(res.status, 200);

        const updated = await query('SELECT subtotal, discount_amount, tax_amount, total_amount FROM quotations WHERE id = $1', [quoteSent1.id]);
        assert.equal(Number(updated.rows[0].subtotal), Number(original.rows[0].subtotal));
        assert.equal(Number(updated.rows[0].discount_amount), Number(original.rows[0].discount_amount));
        assert.equal(Number(updated.rows[0].tax_amount), Number(original.rows[0].tax_amount));
        assert.equal(Number(updated.rows[0].total_amount), Number(original.rows[0].total_amount));
    });

    test('14. Customer cannot create quotation (403 or 404)', async () => {
        const res = await apiRequest('/api/v1/quotations', {
            method: 'POST',
            headers: { Authorization: `Bearer ${customer1Token}` },
            body: { customerId: customer1.id, items: [] },
        });

        assert.equal(res.status, 403);
    });

    test('15. Customer cannot convert quotation to job directly', async () => {
        const res = await apiRequest(`/api/v1/quotations/${quoteSent1.id}/convert-to-job`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${customer1Token}` },
        });

        assert.equal(res.status, 403);
    });

    test('16. Accepted quotation remains compatible with existing Step 9A conversion', async () => {
        const res = await apiRequest(`/api/v1/quotations/${quoteSent1.id}/convert-to-job`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${ownerToken1}` },
        });

        assert.ok([200, 201].includes(res.status), `Expected 200 or 201, got ${res.status}`);
        const convertedJobId = res.data.data.id || res.data.data.jobId;
        const convertedJobNumber = res.data.data.job_number || res.data.data.jobNumber;
        assert.ok(convertedJobId);
        assert.ok(convertedJobNumber);

        const dbCheck = await query('SELECT converted_to_job_id, status FROM quotations WHERE id = $1', [quoteSent1.id]);
        assert.equal(dbCheck.rows[0].converted_to_job_id, convertedJobId);
        assert.equal(dbCheck.rows[0].status, 'ACCEPTED');
    });

    test('17. Converted quotation links to the existing job', async () => {
        const dbCheck = await query('SELECT converted_to_job_id FROM quotations WHERE id = $1', [quoteSent1.id]);
        const jobId = dbCheck.rows[0].converted_to_job_id;
        assert.ok(jobId);

        const jobDb = await query('SELECT id, job_number, quotation_id FROM jobs WHERE id = $1', [jobId]);
        assert.equal(jobDb.rows.length, 1);
        assert.equal(jobDb.rows[0].quotation_id, quoteSent1.id);
    });

    test('18. Customer can see converted job linkage', async () => {
        const res = await apiRequest(`/api/v1/customer/quotations/${quoteSent1.id}`, {
            headers: { Authorization: `Bearer ${customer1Token}` },
        });

        assert.equal(res.status, 200);
        assert.ok(res.data.data.converted_to_job_id || res.data.data.linked_job_id);
        assert.ok(res.data.data.linked_job_number);
    });

    test('19. Customer cannot access another organization quotation', async () => {
        const res = await apiRequest(`/api/v1/customer/quotations/${quoteOrg2.id}`, {
            headers: { Authorization: `Bearer ${customer1Token}` },
        });

        assert.equal(res.status, 404);
    });

    test('20. Spoofed customerId is ignored', async () => {
        const res1 = await apiRequest(`/api/v1/customer/quotations?customerId=${customer1b.id}`, {
            headers: { Authorization: `Bearer ${customer1Token}` },
        });
        assert.equal(res1.status, 200);
        for (const item of res1.data.data.items) {
            assert.equal(item.customer_id, customer1.id, 'Must only return authenticated customerId');
        }

        let freshQuote = await quotationService.createQuotation({
            organizationId: org1.id,
            userId: ownerUser1Id,
            data: {
                customerId: customer1b.id,
                items: [{ itemType: 'LABOUR', description: 'Inspection', quantity: 1, unitPrice: 300 }],
            },
        });
        freshQuote = await quotationService.sendQuotation({
            organizationId: org1.id,
            quotationId: freshQuote.id,
            userId: ownerUser1Id,
        });

        const res2 = await apiRequest(`/api/v1/customer/quotations/${freshQuote.id}/accept`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${customer1Token}` },
            body: { customerId: customer1b.id },
        });
        assert.equal(res2.status, 404);
    });

    test('21. Spoofed organizationId is ignored', async () => {
        const res = await apiRequest(`/api/v1/customer/quotations?organizationId=${org2.id}`, {
            headers: { Authorization: `Bearer ${customer1Token}` },
        });
        assert.equal(res.status, 200);
        for (const item of res.data.data.items) {
            assert.equal(item.organization_id, org1.id, 'Must only return authenticated organizationId');
        }
    });

    test('22. OWNER/ADMIN existing quotation permissions remain intact', async () => {
        const resOwner = await apiRequest('/api/v1/quotations', {
            headers: { Authorization: `Bearer ${ownerToken1}` },
        });
        assert.equal(resOwner.status, 200);

        const resAdmin = await apiRequest('/api/v1/quotations', {
            headers: { Authorization: `Bearer ${adminToken1}` },
        });
        assert.equal(resAdmin.status, 200);
    });

    test('23. TECHNICIAN existing quotation permissions remain intact', async () => {
        const resPortal = await apiRequest('/api/v1/customer/quotations', {
            headers: { Authorization: `Bearer ${techToken1}` },
        });
        assert.equal(resPortal.status, 403);

        const resList = await apiRequest('/api/v1/quotations', {
            headers: { Authorization: `Bearer ${techToken1}` },
        });
        assert.equal(resList.status, 403);

        const resUnassigned = await apiRequest(`/api/v1/quotations/${quoteSent1.id}`, {
            headers: { Authorization: `Bearer ${techToken1}` },
        });
        assert.equal(resUnassigned.status, 404);
    });

    test('24. All 8 business types are supported', async () => {
        const businessTypes = [ 'ac_hvac', 'solar', 'ro_water_purifier', 'cctv_security', 'appliance_repair', 'plumbing', 'electrical', 'cleaning' ];

        for (const bType of businessTypes) {
            const orgTs = `${ts}_${bType}`;
            const reg = await authService.register({
                businessName: `Org ${bType} Test`,
                ownerName: `Owner ${bType}`,
                email: `owner_${orgTs}@test.com`,
                phone: '+91 98000 00000',
                password: 'Password123!',
                businessType: bType,
            });

            const cust = await customerService.createCustomer({
                organizationId: reg.organization.id,
                data: { name: `Customer ${bType}`, email: `cust_${orgTs}@test.com`, phone: '+91 98000 00001' },
            });

            await customerPortalService.createPortalAccount({
                organizationId: reg.organization.id,
                customerId: cust.id,
                email: `cust_${orgTs}@test.com`,
                phone: '+91 98000 00001',
                password: 'PasswordCust123!',
            });

            const cLogin = await customerPortalService.login({
                email: `cust_${orgTs}@test.com`,
                password: 'PasswordCust123!',
                organizationId: reg.organization.id,
            });

            let q = await quotationService.createQuotation({
                organizationId: reg.organization.id,
                userId: reg.user.id,
                data: {
                    customerId: cust.id,
                    items: [{ itemType: 'SERVICE', description: `Standard ${bType} Service`, quantity: 1, unitPrice: 1000 }],
                },
            });
            q = await quotationService.sendQuotation({
                organizationId: reg.organization.id,
                quotationId: q.id,
                userId: reg.user.id,
            });

            const listRes = await apiRequest('/api/v1/customer/quotations', {
                headers: { Authorization: `Bearer ${cLogin.accessToken}` },
            });
            assert.equal(listRes.status, 200);
            assert.equal(listRes.data.data.items.length, 1);

            const acceptRes = await apiRequest(`/api/v1/customer/quotations/${q.id}/accept`, {
                method: 'POST',
                headers: { Authorization: `Bearer ${cLogin.accessToken}` },
            });
            assert.equal(acceptRes.status, 200);
            assert.equal(acceptRes.data.data.status, 'ACCEPTED');
        }
    });

    test('25. Concurrent accept/reject race is safely handled', async () => {
        let raceQuote = await quotationService.createQuotation({
            organizationId: org1.id,
            userId: ownerUser1Id,
            data: {
                customerId: customer1.id,
                items: [{ itemType: 'LABOUR', description: 'Race Condition Test', quantity: 1, unitPrice: 999 }],
            },
        });
        raceQuote = await quotationService.sendQuotation({
            organizationId: org1.id,
            quotationId: raceQuote.id,
            userId: ownerUser1Id,
        });

        const [acceptRes, rejectRes] = await Promise.all([
            apiRequest(`/api/v1/customer/quotations/${raceQuote.id}/accept`, {
                method: 'POST',
                headers: { Authorization: `Bearer ${customer1Token}` },
            }),
            apiRequest(`/api/v1/customer/quotations/${raceQuote.id}/reject`, {
                method: 'POST',
                headers: { Authorization: `Bearer ${customer1Token}` },
                body: { reason: 'Concurrent rejection test' },
            }),
        ]);

        const statuses = [acceptRes.status, rejectRes.status];
        assert.ok(statuses.includes(200), 'One request must succeed with 200');
        assert.ok(statuses.includes(400), 'The competing request must fail with 400');
    });
});
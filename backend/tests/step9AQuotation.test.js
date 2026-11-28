const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const app = require('../src/app');
const { query, closeDbPool } = require('../src/config/db');
const { closeRedisClient } = require('../src/config/redis');
const authService = require('../src/services/authService');
const customerService = require('../src/services/customerService');
const quotationService = require('../src/services/quotationService');
const workflowExecutionService = require('../src/services/workflowExecutionService');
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

describe('STEP 9A — Quotation / Estimate Module Completeness & End-to-End Workflow', () => {
    let org1;
    let org2;
    let ownerToken1;
    let ownerToken2;
    let techToken1;
    let techUser1;
    let customer1;
    let customer2;
    let acService1;
    let serviceRequest1;
    let quotation1Id;

    before(async () => {
        server = http.createServer(app);
        await new Promise((resolve) => server.listen(0, resolve));
        const port = server.address().port;
        baseUrl = `http://localhost:${port}`;

        const timestamp = Date.now();
        const reg1 = await authService.register({
            businessName: `Apex Cooling 9A ${timestamp}`,
            ownerName: 'Apex Owner',
            email: `apex_owner_${timestamp}@test-opspilot.com`,
            phone: '+91 98200 11111',
            password: 'Password123!',
            businessType: 'ac_hvac',
        });
        org1 = reg1.organization;
        ownerToken1 = reg1.accessToken;

        const pwdHash = await hashPassword('Password123!');
        const techEmail = `ramesh_tech_${timestamp}@test-opspilot.com`;
        const techUserRes = await query(
            `INSERT INTO users (organization_id, email, password_hash, full_name, role, status, phone)
            VALUES ($1, $2, $3, 'Ramesh Tech', 'TECHNICIAN', 'ACTIVE', '9820011112') RETURNING *`,
            [org1.id, techEmail, pwdHash]
        );
        const techDbUser = techUserRes.rows[0];

        const techRecRes = await query(
            `INSERT INTO technicians (organization_id, user_id, name, email, phone, status)
            VALUES ($1, $2, 'Ramesh Tech', $3, '9820011112', 'active') RETURNING *`,
            [org1.id, techDbUser.id, techEmail]
        );
        techUser1 = techRecRes.rows[0];

        const techLogin = await authService.login({
            email: techEmail,
            password: 'Password123!',
        });
        techToken1 = techLogin.accessToken;

        customer1 = await customerService.createCustomer({
            organizationId: org1.id,
            data: { name: 'Rohit Sharma', phone: '+91 98200 22222', email: `rohit_${timestamp}@test.com` },
        });

        const srvRes1 = await query(
            `SELECT s.id, s.name FROM services s
            JOIN organizations o ON o.business_type_id = s.business_type_id
            WHERE o.id = $1 LIMIT 1`,
            [org1.id]
        );
        acService1 = srvRes1.rows[0];

        const srRes = await apiRequest('/api/v1/service-requests', {
            method: 'POST',
            headers: { Authorization: `Bearer ${ownerToken1}` },
            body: {
                customerId: customer1.id,
                serviceId: acService1.id,
                title: 'AC Gas Leakage and Cooling Failure',
                description: 'AC unit blowing warm air, needs full inspection and quote.',
                priority: 'HIGH',
                customFieldsData: {
                    capacity_ton: 1.5,
                    ac_type: 'Split AC',
                    brand: 'Voltas',
                    refrigerant_type: 'R32',
                },
            },
        });
        serviceRequest1 = srRes.data.data;

        const reg2 = await authService.register({
            businessName: `PureFlow RO 9A ${timestamp}`,
            ownerName: 'PureFlow Owner',
            email: `pureflow_owner_${timestamp}@test-opspilot.com`,
            phone: '+91 98200 33333',
            password: 'Password123!',
            businessType: 'ro_water_purifier',
        });
        org2 = reg2.organization;
        ownerToken2 = reg2.accessToken;

        customer2 = await customerService.createCustomer({
            organizationId: org2.id,
            data: { name: 'Virat Kohli', phone: '+91 98200 44444', email: `virat_${timestamp}@test.com` },
        });
    });

    after(async () => {
        await query('DELETE FROM users WHERE email LIKE $1', ['%@test-opspilot.com']);
        await query('DELETE FROM organizations WHERE name LIKE $1', ['%9A%']);
        if (server) await new Promise((resolve) => server.close(resolve));
        await closeDbPool();
        await closeRedisClient();
    });

    test('A. Quotation creation with valid items and request linkage succeeds', async () => {
        const res = await apiRequest('/api/v1/quotations', {
            method: 'POST',
            headers: { Authorization: `Bearer ${ownerToken1}` },
            body: {
                customerId: customer1.id,
                requestId: serviceRequest1.id,
                title: 'AC Overhaul & Gas Refill Estimate',
                notes: 'Includes 6 months warranty on refrigerant and spare parts.',
                items: [
                    { itemType: 'SERVICE', description: 'Comprehensive AC Service & Coil Cleaning', quantity: 1, unitPrice: 799.0 },
                    { itemType: 'PART', description: 'Refrigerant R32 Top-up (1.2 kg)', quantity: 1.2, unitPrice: 1200.0 },
                    { itemType: 'LABOUR', description: 'Leakage brazing and pressure testing', quantity: 1, unitPrice: 500.0 },
                ],
                discountType: 'FIXED',
                discountValue: 100.0,
                taxRate: 18.0,
                status: 'DRAFT',
            },
        });

        assert.equal(res.status, 201, `Expected 201 but got ${res.status}: ${JSON.stringify(res.data)}`);
        assert.ok(res.data.data.id, 'Quotation ID must exist');
        assert.ok(res.data.data.quotation_number.startsWith('EST-'), 'Quotation number must start with EST-');
        assert.equal(res.data.data.status, 'DRAFT');
        assert.equal(res.data.data.items.length, 3, 'Must save 3 quotation items');
        quotation1Id = res.data.data.id;

        const srCheck = await apiRequest(`/api/v1/service-requests/${serviceRequest1.id}`, {
            headers: { Authorization: `Bearer ${ownerToken1}` },
        });
        assert.equal(srCheck.data.data.status, 'QUOTATION_REQUIRED');
    });

    test('B. Quotation line items calculate quantity * unitPrice accurately', async () => {
        const res = await apiRequest(`/api/v1/quotations/${quotation1Id}`, {
            headers: { Authorization: `Bearer ${ownerToken1}` },
        });

        const items = res.data.data.items;
        assert.equal(parseFloat(items[0].total_price), 799.0);
        assert.equal(parseFloat(items[1].total_price), 1440.0);
        assert.equal(parseFloat(items[2].total_price), 500.0);
    });

    test('C. Server-side total calculation: subtotal, discount, tax, grand total', async () => {
        const res = await apiRequest(`/api/v1/quotations/${quotation1Id}`, {
            headers: { Authorization: `Bearer ${ownerToken1}` },
        });

        const q = res.data.data;
        assert.equal(parseFloat(q.subtotal), 2739.0);
        assert.equal(parseFloat(q.discount_amount), 100.0);
        assert.equal(parseFloat(q.tax_amount), 475.02);
        assert.equal(parseFloat(q.total_amount), 3114.02);
    });

    test('D. Discount validation: fixed bounds & percentage calculations', async () => {
        const overDiscountRes = await apiRequest('/api/v1/quotations', {
            method: 'POST',
            headers: { Authorization: `Bearer ${ownerToken1}` },
            body: {
                customerId: customer1.id,
                title: 'Invalid Discount Quote',
                items: [{ itemType: 'SERVICE', description: 'Basic check', quantity: 1, unitPrice: 200 }],
                discountType: 'FIXED',
                discountValue: 500,
            },
        });
        assert.equal(overDiscountRes.status, 400);
        assert.match(overDiscountRes.data.message, /cannot exceed subtotal/i);

        const negDiscountRes = await apiRequest('/api/v1/quotations', {
            method: 'POST',
            headers: { Authorization: `Bearer ${ownerToken1}` },
            body: {
                customerId: customer1.id,
                title: 'Negative Discount Quote',
                items: [{ itemType: 'SERVICE', description: 'Basic check', quantity: 1, unitPrice: 200 }],
                discountType: 'FIXED',
                discountValue: -50,
            },
        });
        assert.equal(negDiscountRes.status, 400);

        const overPercentRes = await apiRequest('/api/v1/quotations', {
            method: 'POST',
            headers: { Authorization: `Bearer ${ownerToken1}` },
            body: {
                customerId: customer1.id,
                title: 'Over 100% Discount Quote',
                items: [{ itemType: 'SERVICE', description: 'Basic check', quantity: 1, unitPrice: 200 }],
                discountType: 'PERCENTAGE',
                discountValue: 150,
            },
        });
        assert.equal(overPercentRes.status, 400);

        const validPercentRes = await apiRequest('/api/v1/quotations', {
            method: 'POST',
            headers: { Authorization: `Bearer ${ownerToken1}` },
            body: {
                customerId: customer1.id,
                title: '10% Off Promo Quote',
                items: [{ itemType: 'SERVICE', description: 'AC Tuneup', quantity: 1, unitPrice: 1000 }],
                discountType: 'PERCENTAGE',
                discountValue: 10,
                taxRate: 18,
            },
        });
        assert.equal(validPercentRes.status, 201);
        const data = validPercentRes.data.data;
        assert.equal(parseFloat(data.subtotal), 1000.0);
        assert.equal(parseFloat(data.discount_amount), 100.0);
        assert.equal(parseFloat(data.tax_amount), 162.0);
        assert.equal(parseFloat(data.total_amount), 1062.0);
    });

    test('E. Tax validation: negative rate and > 100% rejected', async () => {
        const negTax = await apiRequest('/api/v1/quotations', {
            method: 'POST',
            headers: { Authorization: `Bearer ${ownerToken1}` },
            body: {
                customerId: customer1.id,
                title: 'Negative Tax Quote',
                items: [{ itemType: 'SERVICE', description: 'Check', quantity: 1, unitPrice: 100 }],
                taxRate: -5,
            },
        });
        assert.equal(negTax.status, 400);

        const overTax = await apiRequest('/api/v1/quotations', {
            method: 'POST',
            headers: { Authorization: `Bearer ${ownerToken1}` },
            body: {
                customerId: customer1.id,
                title: 'Over Tax Quote',
                items: [{ itemType: 'SERVICE', description: 'Check', quantity: 1, unitPrice: 100 }],
                taxRate: 105,
            },
        });
        assert.equal(overTax.status, 400);
    });

    test('F. Invalid status transitions are prevented', async () => {
        const draftConvertRes = await apiRequest(`/api/v1/quotations/${quotation1Id}/convert-to-job`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${ownerToken1}` },
            body: {},
        });
        assert.equal(draftConvertRes.status, 400);
        assert.match(draftConvertRes.data.message, /only accepted quotations/i);

        const sendRes = await apiRequest(`/api/v1/quotations/${quotation1Id}/send`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${ownerToken1}` },
        });
        assert.equal(sendRes.status, 200);
        assert.equal(sendRes.data.data.status, 'SENT');

        const updateNonDraft = await apiRequest(`/api/v1/quotations/${quotation1Id}`, {
            method: 'PUT',
            headers: { Authorization: `Bearer ${ownerToken1}` },
            body: { title: 'Modified after sending' },
        });
        assert.equal(updateNonDraft.status, 400);
        assert.match(updateNonDraft.data.message, /only draft quotations can be edited/i);
    });

    test('G. Customer approval: accepting quotation sets ACCEPTED and updates request to APPROVED', async () => {
        const acceptRes = await apiRequest(`/api/v1/quotations/${quotation1Id}/accept`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${ownerToken1}` },
            body: { notes: 'Customer agreed via call, approved estimate.' },
        });

        assert.equal(acceptRes.status, 200);
        assert.equal(acceptRes.data.data.status, 'ACCEPTED');
        assert.ok(acceptRes.data.data.accepted_at, 'accepted_at timestamp must be set');

        const srCheck = await apiRequest(`/api/v1/service-requests/${serviceRequest1.id}`, {
            headers: { Authorization: `Bearer ${ownerToken1}` },
        });
        assert.equal(srCheck.data.data.status, 'APPROVED');

        const rejectAccepted = await apiRequest(`/api/v1/quotations/${quotation1Id}/reject`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${ownerToken1}` },
            body: { reason: 'Changed mind' },
        });
        assert.equal(rejectAccepted.status, 400);
        assert.match(rejectAccepted.data.message, /cannot reject an already accepted/i);
    });

    test('H. Rejected quotation records rejection timestamp and reason', async () => {
        const qRes = await apiRequest('/api/v1/quotations', {
            method: 'POST',
            headers: { Authorization: `Bearer ${ownerToken1}` },
            body: {
                customerId: customer1.id,
                title: 'Quote to be rejected',
                items: [{ itemType: 'SERVICE', description: 'Inspection', quantity: 1, unitPrice: 500 }],
                status: 'SENT',
            },
        });
        const qId = qRes.data.data.id;

        const rejRes = await apiRequest(`/api/v1/quotations/${qId}/reject`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${ownerToken1}` },
            body: { reason: 'Customer found third-party technician cheaper' },
        });
        assert.equal(rejRes.status, 200);
        assert.equal(rejRes.data.data.status, 'REJECTED');
        assert.ok(rejRes.data.data.rejected_at);
        assert.equal(rejRes.data.data.rejection_reason, 'Customer found third-party technician cheaper');

        const acceptRej = await apiRequest(`/api/v1/quotations/${qId}/accept`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${ownerToken1}` },
        });
        assert.equal(acceptRej.status, 400);
        assert.match(acceptRej.data.message, /cannot accept a rejected quotation/i);
    });

    test('I. Expired quotation blocks acceptance', async () => {
        const yesterday = new Date();
        yesterday.setDate(yesterday.getDate() - 2);

        const expRes = await apiRequest('/api/v1/quotations', {
            method: 'POST',
            headers: { Authorization: `Bearer ${ownerToken1}` },
            body: {
                customerId: customer1.id,
                title: 'Past Expiry Quote',
                expiryDate: yesterday.toISOString().split('T')[0],
                items: [{ itemType: 'SERVICE', description: 'Inspection', quantity: 1, unitPrice: 500 }],
                status: 'SENT',
            },
        });
        const expQuoteId = expRes.data.data.id;

        const acceptExp = await apiRequest(`/api/v1/quotations/${expQuoteId}/accept`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${ownerToken1}` },
        });
        assert.equal(acceptExp.status, 400);
        assert.match(acceptExp.data.message, /expired/i);
    });

    let generatedJobId;
    test('J. Accepted quotation converts into dispatched job cleanly', async () => {
        const scheduleTime = new Date(Date.now() + 86400000).toISOString();
        const convRes = await apiRequest(`/api/v1/quotations/${quotation1Id}/convert-to-job`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${ownerToken1}` },
            body: {
                technicianId: techUser1.id,
                scheduledAt: scheduleTime,
                internalNotes: 'Customer requested afternoon visit, carry R32 canister.',
            },
        });

        assert.equal(convRes.status, 201);
        const job = convRes.data.data;
        assert.ok(job.id);
        assert.equal(job.status, 'SCHEDULED');
        assert.equal(job.customer_id, customer1.id);
        assert.equal(job.technician_id, techUser1.id);
        assert.equal(job.quotation_id, quotation1Id);
        generatedJobId = job.id;

        const quoteCheck = await apiRequest(`/api/v1/quotations/${quotation1Id}`, {
            headers: { Authorization: `Bearer ${ownerToken1}` },
        });
        assert.equal(quoteCheck.data.data.converted_to_job_id, job.id);

        const srCheck = await apiRequest(`/api/v1/service-requests/${serviceRequest1.id}`, {
            headers: { Authorization: `Bearer ${ownerToken1}` },
        });
        assert.equal(srCheck.data.data.status, 'CONVERTED');
    });

    let generatedInvoiceId;
    test('K. Accepted quotation converts to invoice inheriting items, tax, and discount', async () => {
        const invRes = await apiRequest(`/api/v1/invoices/from-quotation/${quotation1Id}`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${ownerToken1}` },
        });

        assert.equal(invRes.status, 201);
        const inv = invRes.data.data;
        assert.ok(inv.id);
        assert.equal(inv.customer_id, customer1.id);
        assert.equal(inv.quotation_id, quotation1Id);
        assert.equal(parseFloat(inv.subtotal), 2739.0);
        assert.equal(parseFloat(inv.discount_amount), 100.0);
        assert.equal(parseFloat(inv.tax_amount), 475.02);
        assert.equal(parseFloat(inv.total_amount), 3114.02);
        assert.equal(parseFloat(inv.balance_due), 3114.02);
        assert.equal(inv.items.length, 3, 'Must inherit all 3 line items');
        generatedInvoiceId = inv.id;
    });

    test('L. Duplicate conversion protection: cannot convert twice to job', async () => {
        const secondJobConv = await apiRequest(`/api/v1/quotations/${quotation1Id}/convert-to-job`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${ownerToken1}` },
            body: {},
        });
        assert.equal(secondJobConv.status, 409);
        assert.match(secondJobConv.data.message, /already been converted to a job/i);

        const secondInvConv = await apiRequest(`/api/v1/invoices/from-quotation/${quotation1Id}`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${ownerToken1}` },
        });
        assert.equal(secondInvConv.status, 201);
        assert.equal(secondInvConv.data.data.id, generatedInvoiceId);
    });

    test('M. RBAC: Technicians cannot create or convert quotations', async () => {
        const techCreate = await apiRequest('/api/v1/quotations', {
            method: 'POST',
            headers: { Authorization: `Bearer ${techToken1}` },
            body: {
                customerId: customer1.id,
                title: 'Tech Quote',
                items: [{ itemType: 'SERVICE', description: 'Test', quantity: 1, unitPrice: 100 }],
            },
        });
        assert.equal(techCreate.status, 403);

        const techInv = await apiRequest(`/api/v1/invoices/from-quotation/${quotation1Id}`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${techToken1}` },
        });
        assert.equal(techInv.status, 403);
    });

    test('N. Technician authorization: can only view quotation linked to their assigned job', async () => {
        const techViewAssigned = await apiRequest(`/api/v1/quotations/${quotation1Id}`, {
            headers: { Authorization: `Bearer ${techToken1}` },
        });
        assert.equal(techViewAssigned.status, 200);
        assert.equal(techViewAssigned.data.data.id, quotation1Id);

        const unassignedQ = await apiRequest('/api/v1/quotations', {
            method: 'POST',
            headers: { Authorization: `Bearer ${ownerToken1}` },
            body: {
                customerId: customer1.id,
                title: 'Unassigned Quote',
                items: [{ itemType: 'SERVICE', description: 'Inspection', quantity: 1, unitPrice: 300 }],
            },
        });
        const unassignedQId = unassignedQ.data.data.id;

        const techViewUnassigned = await apiRequest(`/api/v1/quotations/${unassignedQId}`, {
            headers: { Authorization: `Bearer ${techToken1}` },
        });
        assert.equal(techViewUnassigned.status, 404);
    });

    test('O. Cross-tenant isolation: Org 2 cannot view or mutate Org 1 quotation', async () => {
        const crossGet = await apiRequest(`/api/v1/quotations/${quotation1Id}`, {
            headers: { Authorization: `Bearer ${ownerToken2}` },
        });
        assert.equal(crossGet.status, 404);

        const crossAccept = await apiRequest(`/api/v1/quotations/${quotation1Id}/accept`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${ownerToken2}` },
        });
        assert.equal(crossAccept.status, 404);

        const crossConvert = await apiRequest(`/api/v1/quotations/${quotation1Id}/convert-to-job`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${ownerToken2}` },
        });
        assert.equal(crossConvert.status, 404);
    });

    test('P. All 8 business types support realistic quotation creation & calculations', async () => {
        const timestamp = Date.now();
        const businessTypes = [
            {
                type: 'ac_hvac',
                title: 'HVAC Seasonal Maintenance & Filter Change',
                items: [
                    { itemType: 'SERVICE', description: 'Dual Unit Deep Chemical Wash', quantity: 2, unitPrice: 1200 },
                    { itemType: 'PART', description: 'Antibacterial Air Filters', quantity: 2, unitPrice: 450 },
                    { itemType: 'LABOUR', description: 'Outdoor Condenser Descaling', quantity: 1, unitPrice: 600 },
                ],
            },
            {
                type: 'solar',
                title: '5kW Rooftop Solar Installation & Commissioning',
                items: [
                    { itemType: 'PART', description: '540W Mono PERC Solar Panels', quantity: 10, unitPrice: 8500 },
                    { itemType: 'PART', description: '5kW Grid-Tie Inverter with Wi-Fi Kit', quantity: 1, unitPrice: 45000 },
                    { itemType: 'LABOUR', description: 'Aluminium Mounting Structure & Electrical Wiring', quantity: 1, unitPrice: 22000 },
                ],
            },
            {
                type: 'ro_water_purifier',
                title: 'Commercial RO Membrane & Multi-Stage Filter Replacement',
                items: [
                    { itemType: 'PART', description: 'Dow Filmtec 75 GPD RO Membrane', quantity: 1, unitPrice: 1800 },
                    { itemType: 'PART', description: 'Sediment + Pre-Carbon Filter Set', quantity: 1, unitPrice: 950 },
                    { itemType: 'LABOUR', description: 'System Sanitization & TDS Calibration', quantity: 1, unitPrice: 450 },
                ],
            },
            {
                type: 'cctv_security',
                title: '8-Camera IP Surveillance System for Warehouse',
                items: [
                    { itemType: 'PART', description: '4MP Night Vision IP Dome Cameras', quantity: 8, unitPrice: 2400 },
                    { itemType: 'PART', description: '8-Channel 4K NVR with 2TB HDD', quantity: 1, unitPrice: 14500 },
                    { itemType: 'SERVICE', description: 'Cat6 Structured Cabling & Conduit Routing', quantity: 1, unitPrice: 8000 },
                ],
            },
            {
                type: 'appliance_repair',
                title: 'Front-Load Washing Machine Motor & Bearing Overhaul',
                items: [
                    { itemType: 'PART', description: 'Direct Drive Inverter Motor Sensor', quantity: 1, unitPrice: 1650 },
                    { itemType: 'PART', description: 'Heavy-Duty Drum Bearings & Seal Kit', quantity: 1, unitPrice: 1250 },
                    { itemType: 'LABOUR', description: 'Disassembly, Replacement & Spin Calibration', quantity: 1, unitPrice: 1100 },
                ],
            },
            {
                type: 'plumbing',
                title: 'Bathroom CPVC Pipeline Retrofitting & Fixture Installation',
                items: [
                    { itemType: 'PART', description: 'Astral CPVC Pipes, Elbows & Brass Tees', quantity: 1, unitPrice: 3400 },
                    { itemType: 'PART', description: 'Concealed Diverter Valve', quantity: 1, unitPrice: 2800 },
                    { itemType: 'LABOUR', description: 'Masonry Chipping, Fitting & Pressure Testing', quantity: 1, unitPrice: 2500 },
                ],
            },
            {
                type: 'electrical',
                title: 'Main Distribution Panel Upgradation & Earthing Pit Setup',
                items: [
                    { itemType: 'PART', description: 'Schneider 8-Way Double Door MCB Enclosure', quantity: 1, unitPrice: 2900 },
                    { itemType: 'PART', description: 'Chemical Earthing Electrode with Compound', quantity: 1, unitPrice: 4200 },
                    { itemType: 'LABOUR', description: 'Excavation, Connection & Megger Testing', quantity: 1, unitPrice: 3000 },
                ],
            },
            {
                type: 'cleaning',
                title: 'Post-Construction Deep Sanitization & Floor Buffing',
                items: [
                    { itemType: 'SERVICE', description: 'Full Villa Deep Sanitization (3BHK)', quantity: 1, unitPrice: 5500 },
                    { itemType: 'SERVICE', description: 'Italian Marble Diamond Polishing & Buffing', quantity: 1, unitPrice: 4000 },
                    { itemType: 'PART', description: 'Eco-Friendly Industrial Degreaser & Chemicals', quantity: 1, unitPrice: 1200 },
                ],
            },
        ];

        for (const biz of businessTypes) {
            const bizEmail = `quote_${biz.type}_${timestamp}@test-opspilot.com`;
            const reg = await authService.register({
                businessName: `${biz.type.toUpperCase()} Operations 9A`,
                ownerName: `${biz.type} Owner`,
                email: bizEmail,
                phone: '+91 99000 55555',
                password: 'Password123!',
                businessType: biz.type,
            });

            const cust = await customerService.createCustomer({
                organizationId: reg.organization.id,
                data: { name: `Customer for ${biz.type}`, phone: '+91 98000 12345', email: `cust_${biz.type}@test.com` },
            });

            const qRes = await apiRequest('/api/v1/quotations', {
                method: 'POST',
                headers: { Authorization: `Bearer ${reg.accessToken}` },
                body: {
                    customerId: cust.id,
                    title: biz.title,
                    items: biz.items,
                    discountType: 'PERCENTAGE',
                    discountValue: 5,
                    taxRate: 18,
                    status: 'SENT',
                },
            });

            assert.equal(qRes.status, 201, `Failed to create quotation for business type ${biz.type}`);
            const q = qRes.data.data;
            assert.ok(q.total_amount > 0, `Total amount for ${biz.type} must be greater than 0`);
            assert.equal(q.items.length, biz.items.length);

            const acceptRes = await apiRequest(`/api/v1/quotations/${q.id}/accept`, {
                method: 'POST',
                headers: { Authorization: `Bearer ${reg.accessToken}` },
            });
            assert.equal(acceptRes.status, 200);

            const jobRes = await apiRequest(`/api/v1/quotations/${q.id}/convert-to-job`, {
                method: 'POST',
                headers: { Authorization: `Bearer ${reg.accessToken}` },
                body: { internalNotes: `Converted for ${biz.type}` },
            });
            assert.equal(jobRes.status, 201);
            const job = jobRes.data.data;
            assert.ok(job.id);
            assert.equal(job.quotation_id, q.id);

            if (biz.type === 'solar') {
                const progress = await workflowExecutionService.getExecutionProgress({
                    organizationId: reg.organization.id,
                    jobId: job.id,
                });
                const approvalSteps = progress.steps.filter(
                    (s) => s.step_type === 'customer_approval' || s.step_type === 'otp_verification'
                );
                assert.equal(approvalSteps.length, 1, 'Solar must retain exactly 1 customer approval step');
                assert.equal(approvalSteps[0].step_key, 'customer_approval');
            }
        }
    });

    test('Q. Financial calculations handle rounding edge cases without precision drift', () => {
        const items = [
            { quantity: 3, unitPrice: 33.33 },
            { quantity: 0.33, unitPrice: 100 },
            { quantity: 1, unitPrice: 0.01 },
        ];

        const result = quotationService.calculateTotals(items, 'FIXED', 10, 18);
        assert.equal(result.subtotal, 133.0);
        assert.equal(result.discountAmount, 10.0);
        assert.equal(result.taxAmount, 22.14);
        assert.equal(result.totalAmount, 145.14);
    });

    test('R. Empty quotation protection: sending an empty quotation is rejected', async () => {
        const emptyDraft = await apiRequest('/api/v1/quotations', {
            method: 'POST',
            headers: { Authorization: `Bearer ${ownerToken1}` },
            body: {
                customerId: customer1.id,
                title: 'Empty Draft',
                items: [],
                status: 'DRAFT',
            },
        });
        assert.equal(emptyDraft.status, 201);
        const emptyQuoteId = emptyDraft.data.data.id;

        const sendEmpty = await apiRequest(`/api/v1/quotations/${emptyQuoteId}/send`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${ownerToken1}` },
        });
        assert.equal(sendEmpty.status, 400);
        assert.match(sendEmpty.data.message, /empty quotation/i);
    });

    test('S. Idempotency: accepting an already accepted quotation succeeds idempotently', async () => {
        const acceptAgain = await apiRequest(`/api/v1/quotations/${quotation1Id}/accept`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${ownerToken1}` },
        });
        assert.equal(acceptAgain.status, 200);
        assert.equal(acceptAgain.data.data.status, 'ACCEPTED');
    });
});
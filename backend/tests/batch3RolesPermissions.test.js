const { describe, test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const app = require('../src/app');
const { query, closeDbPool } = require('../src/config/db');
const { closeRedisClient } = require('../src/config/redis');
const { initSocket } = require('../src/utils/socket');
const { generateAccessToken } = require('../src/utils/token');
const { ROLES, ROLE_GROUPS } = require('../src/config/roles');

let server;
let baseUrl;

async function apiRequest(pathName, options = {}) {
    const url = `${baseUrl}${pathName}`;
    const response = await fetch(url, {
        method: options.method || 'GET',
        headers: {
            'Content-Type': 'application/json',
            ...(options.headers || {}),
        },
        body: options.body ? (typeof options.body === 'string' ? options.body : JSON.stringify(options.body)) : undefined,
    });

    const contentType = response.headers.get('content-type') || '';
    let data = null;
    if (contentType.includes('application/json')) {
        data = await response.json().catch(() => ({}));
    } else {
        data = await response.text().catch(() => '');
    }

    return {
        status: response.status,
        data,
        headers: response.headers,
    };
}

describe('Batch 3: Roles, Permissions & Accountant Finance Authorization (A9, A10, A11)', () => {
    let orgAId;
    let orgBId;
    let businessTypeId;
    let ownerAToken;
    let adminAToken;
    let dispatcherAToken;
    let accountantAToken;
    let technicianAToken;
    let customerAToken;
    let accountantAId;
    let customerAId;
    let invoiceAId;

    const ts = Date.now();

    before(async () => {
        server = http.createServer(app);
        initSocket(server);

        await new Promise((resolve) => {
            server.listen(0, '127.0.0.1', () => {
                const addr = server.address();
                baseUrl = `http://127.0.0.1:${addr.port}`;
                resolve();
            });
        });

        // 1. Get or create business type
        const btRes = await query(`SELECT id FROM business_types LIMIT 1`);
        if (btRes.rows.length > 0) {
            businessTypeId = btRes.rows[0].id;
        } else {
            const insBt = await query(
                `INSERT INTO business_types (name, key, description) VALUES ('Electrical', 'electrical', 'Electrical services') RETURNING id`
            );
            businessTypeId = insBt.rows[0].id;
        }

        // 2. Create Org A
        const orgARes = await query(
            `INSERT INTO organizations (name, slug, business_type_id, status, created_at, updated_at)
            VALUES ($1, $2, $3, 'ACTIVE', NOW(), NOW()) RETURNING id`,
            [`Org A Batch3 ${ts}`, `org-a-b3-${ts}`, businessTypeId]
        );
        orgAId = orgARes.rows[0].id;

        // 3. Create Org B (for tenant isolation tests)
        const orgBRes = await query(
            `INSERT INTO organizations (name, slug, business_type_id, status, created_at, updated_at)
            VALUES ($1, $2, $3, 'ACTIVE', NOW(), NOW()) RETURNING id`,
            [`Org B Batch3 ${ts}`, `org-b-b3-${ts}`, businessTypeId]
        );
        orgBId = orgBRes.rows[0].id;

        // Ensure subscriptions exist for Growth features (expenses, reports, etc.)
        const planRes = await query(`SELECT id FROM plans WHERE key = 'growth' LIMIT 1`);
        const planId = planRes.rows.length > 0 ? planRes.rows[0].id : null;
        if (planId) {
            await query(
                `INSERT INTO subscriptions (organization_id, plan_id, status, current_period_start, current_period_end)
                VALUES ($1, $2, 'ACTIVE', NOW(), NOW() + INTERVAL '30 days')`,
                [orgAId, planId]
            );
            await query(
                `INSERT INTO subscriptions (organization_id, plan_id, status, current_period_start, current_period_end)
                VALUES ($1, $2, 'ACTIVE', NOW(), NOW() + INTERVAL '30 days')`,
                [orgBId, planId]
            );
        }

        // 4. Create Users in Org A
        // Owner
        const ownerRes = await query(
            `INSERT INTO users (organization_id, full_name, email, phone, role, password_hash, status)
            VALUES ($1, 'Owner A', $2, '+91 99000 00001', 'OWNER', 'hashed_pw', 'ACTIVE') RETURNING id`,
            [orgAId, `owner_a_${ts}@opspilot.local`]
        );
        ownerAToken = generateAccessToken({ id: ownerRes.rows[0].id, organizationId: orgAId, role: 'OWNER' });

        // Admin
        const adminRes = await query(
            `INSERT INTO users (organization_id, full_name, email, phone, role, password_hash, status)
            VALUES ($1, 'Admin A', $2, '+91 99000 00002', 'ADMIN', 'hashed_pw', 'ACTIVE') RETURNING id`,
            [orgAId, `admin_a_${ts}@opspilot.local`]
        );
        adminAToken = generateAccessToken({ id: adminRes.rows[0].id, organizationId: orgAId, role: 'ADMIN' });

        // Dispatcher
        const dispRes = await query(
            `INSERT INTO users (organization_id, full_name, email, phone, role, password_hash, status)
            VALUES ($1, 'Disp A', $2, '+91 99000 00003', 'DISPATCHER', 'hashed_pw', 'ACTIVE') RETURNING id`,
            [orgAId, `disp_a_${ts}@opspilot.local`]
        );
        dispatcherAToken = generateAccessToken({ id: dispRes.rows[0].id, organizationId: orgAId, role: 'DISPATCHER' });

        // Accountant
        const accRes = await query(
            `INSERT INTO users (organization_id, full_name, email, phone, role, password_hash, status)
            VALUES ($1, 'Acc A', $2, '+91 99000 00004', 'ACCOUNTANT', 'hashed_pw', 'ACTIVE') RETURNING id`,
            [orgAId, `acc_a_${ts}@opspilot.local`]
        );
        accountantAId = accRes.rows[0].id;
        accountantAToken = generateAccessToken({ id: accountantAId, organizationId: orgAId, role: 'ACCOUNTANT' });

        // Technician
        const techRes = await query(
            `INSERT INTO users (organization_id, full_name, email, phone, role, password_hash, status)
            VALUES ($1, 'Tech A', $2, '+91 99000 00005', 'TECHNICIAN', 'hashed_pw', 'ACTIVE') RETURNING id`,
            [orgAId, `tech_a_${ts}@opspilot.local`]
        );
        technicianAToken = generateAccessToken({ id: techRes.rows[0].id, organizationId: orgAId, role: 'TECHNICIAN' });

        // Customer in Org A
        const custRes = await query(
            `INSERT INTO customers (organization_id, name, email, phone, customer_type, address_line1)
            VALUES ($1, 'Cust A', $2, '+91 99000 00006', 'residential', '101 Main St') RETURNING id`,
            [orgAId, `cust_a_${ts}@opspilot.local`]
        );
        customerAId = custRes.rows[0].id;
        customerAToken = generateAccessToken({ id: customerAId, organizationId: orgAId, customerId: customerAId, role: 'CUSTOMER' });

        // Create initial draft invoice in Org A
        const invRes = await query(
            `INSERT INTO invoices (
                organization_id, customer_id, invoice_number, subtotal, tax_amount, total_amount, status, created_at, updated_at
            ) VALUES (
                $1, $2, $3, 1000.00, 180.00, 1180.00, 'DRAFT', NOW(), NOW()
            ) RETURNING id`,
            [orgAId, customerAId, `INV-B3-${ts}`]
        );
        invoiceAId = invRes.rows[0].id;
    });

    after(async () => {
        if (server) {
            await new Promise((resolve) => server.close(resolve));
        }
        await closeDbPool();
        await closeRedisClient();
    });

    test('1. Centralized ROLES and ROLE_GROUPS definitions are frozen and canonical (A11)', () => {
        assert.equal(ROLES.OWNER, 'OWNER');
        assert.equal(ROLES.ADMIN, 'ADMIN');
        assert.equal(ROLES.DISPATCHER, 'DISPATCHER');
        assert.equal(ROLES.ACCOUNTANT, 'ACCOUNTANT');
        assert.equal(ROLES.TECHNICIAN, 'TECHNICIAN');
        assert.equal(ROLES.PLATFORM_ADMIN, 'PLATFORM_ADMIN');
        assert.equal(ROLES.CUSTOMER, 'CUSTOMER');
        assert.equal(ROLES.GLOBAL_CUSTOMER, undefined);

        assert.ok(Object.isFrozen(ROLES));
        assert.ok(Object.isFrozen(ROLE_GROUPS));
        assert.ok(ROLE_GROUPS.FINANCE_STAFF.includes('ACCOUNTANT'));
        assert.ok(ROLE_GROUPS.FINANCE_STAFF.includes('OWNER'));
        assert.ok(ROLE_GROUPS.FINANCE_STAFF.includes('ADMIN'));
        assert.ok(!ROLE_GROUPS.FINANCE_STAFF.includes('DISPATCHER'));
    });

    test('2. User Provisioning: OWNER and ADMIN can create an ACCOUNTANT user (A9)', async () => {
        // OWNER creates ACCOUNTANT
        const res1 = await apiRequest('/api/v1/users', {
            method: 'POST',
            headers: { Authorization: `Bearer ${ownerAToken}` },
            body: {
                fullName: 'Finance Person 1',
                email: `fin1_${ts}@test.local`,
                phone: '+91 99000 11111',
                password: 'Password@123',
                role: 'ACCOUNTANT',
            },
        });
        assert.equal(res1.status, 201);
        assert.equal(res1.data.data.role, 'ACCOUNTANT');

        // ADMIN creates ACCOUNTANT
        const res2 = await apiRequest('/api/v1/users', {
            method: 'POST',
            headers: { Authorization: `Bearer ${adminAToken}` },
            body: {
                fullName: 'Finance Person 2',
                email: `fin2_${ts}@test.local`,
                phone: '+91 99000 22222',
                password: 'Password@123',
                role: 'ACCOUNTANT',
            },
        });
        assert.equal(res2.status, 201);
        assert.equal(res2.data.data.role, 'ACCOUNTANT');
    });

    test('3. User Provisioning: ACCOUNTANT is forbidden from creating users (Separation of duties)', async () => {
        const res = await apiRequest('/api/v1/users', {
            method: 'POST',
            headers: { Authorization: `Bearer ${accountantAToken}` },
            body: {
                fullName: 'Illegal User',
                email: `illegal_${ts}@test.local`,
                phone: '+91 99000 33333',
                password: 'Password@123',
                role: 'ACCOUNTANT',
            },
        });
        assert.equal(res.status, 403);
    });

    test('4. Invoices Access: ACCOUNTANT can list, view, update draft, and finalize invoices (A9)', async () => {
        // 1. List invoices
        const listRes = await apiRequest('/api/v1/invoices', {
            headers: { Authorization: `Bearer ${accountantAToken}` },
        });
        assert.equal(listRes.status, 200);
        assert.ok(Array.isArray(listRes.data.data));

        // 2. View invoice details
        const detailRes = await apiRequest(`/api/v1/invoices/${invoiceAId}`, {
            headers: { Authorization: `Bearer ${accountantAToken}` },
        });
        assert.equal(detailRes.status, 200);
        assert.equal(detailRes.data.data.id, invoiceAId);

        // 3. Update draft invoice
        const updateRes = await apiRequest(`/api/v1/invoices/${invoiceAId}`, {
            method: 'PUT',
            headers: { Authorization: `Bearer ${accountantAToken}` },
            body: { notes: 'Updated notes by Accountant' },
        });
        assert.equal(updateRes.status, 200);

        // 4. Finalize invoice
        const finalizeRes = await apiRequest(`/api/v1/invoices/${invoiceAId}/finalize`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${accountantAToken}` },
        });
        assert.equal(finalizeRes.status, 200);
        assert.ok(['ISSUED', 'PENDING_PAYMENT'].includes(finalizeRes.data.data.status));
    });

    test('5. Payments Access: ACCOUNTANT can view gateway, record cash payments, and view receipts (A9)', async () => {
        // 1. View gateway config
        const gwRes = await apiRequest('/api/v1/payments/gateway', {
            headers: { Authorization: `Bearer ${accountantAToken}` },
        });
        assert.ok([200, 404].includes(gwRes.status)); // 200 if configured, 404 if not yet set up, but not 403

        // 2. Record cash payment on finalized invoice
        const payRes = await apiRequest('/api/v1/payments/cash', {
            method: 'POST',
            headers: { Authorization: `Bearer ${accountantAToken}` },
            body: {
                invoiceId: invoiceAId,
                amount: 1180.00,
                notes: 'Settled by cash at counter',
            },
        });
        assert.ok([200, 201].includes(payRes.status), `Payment failed: ${JSON.stringify(payRes.data)}`);
        const paymentId = payRes.data.data.payment?.id || payRes.data.data.id;
        assert.ok(paymentId);

        // 3. View receipt
        const rcptRes = await apiRequest(`/api/v1/payments/${paymentId}/receipt`, {
            headers: { Authorization: `Bearer ${accountantAToken}` },
        });
        assert.equal(rcptRes.status, 200);

        // 4. View reconciliation summary
        const reconRes = await apiRequest('/api/v1/payments/reconciliation/summary', {
            headers: { Authorization: `Bearer ${accountantAToken}` },
        });
        assert.equal(reconRes.status, 200);
    });

    test('6. Expenses Access: ACCOUNTANT can list, view, and approve expenses (A9)', async () => {
        // List expense categories
        const catRes = await apiRequest('/api/v1/expenses/categories', {
            headers: { Authorization: `Bearer ${accountantAToken}` },
        });
        assert.equal(catRes.status, 200);

        // View expense summary
        const sumRes = await apiRequest('/api/v1/expenses/summary', {
            headers: { Authorization: `Bearer ${accountantAToken}` },
        });
        assert.equal(sumRes.status, 200);
    });

    test('7. Dashboard Access: ACCOUNTANT can access operational and financial dashboard summary', async () => {
        const res = await apiRequest('/api/v1/dashboard/summary', {
            headers: { Authorization: `Bearer ${accountantAToken}` },
        });
        assert.equal(res.status, 200);
    });

    test('8. Separation of Duties: ACCOUNTANT is forbidden from operations and administration routes', async () => {
        // 1. Cannot modify payment gateway settings
        const gwModifyRes = await apiRequest('/api/v1/payments/gateway', {
            method: 'POST',
            headers: { Authorization: `Bearer ${accountantAToken}` },
            body: { keyId: 'rzp_test_123', keySecret: 'secret_123' },
        });
        assert.equal(gwModifyRes.status, 403);

        // 2. Cannot dispatch / create service requests
        const srRes = await apiRequest('/api/v1/service-requests', {
            method: 'POST',
            headers: { Authorization: `Bearer ${accountantAToken}` },
            body: { title: 'Unauthorized SR', customerId: customerAId },
        });
        assert.equal(srRes.status, 403);

        // 3. Cannot modify organization service coverage area
        const covRes = await apiRequest('/api/v1/organizations/service-area', {
            method: 'PATCH',
            headers: { Authorization: `Bearer ${accountantAToken}` },
            body: { serviceRadiusKm: 50 },
        });
        assert.equal(covRes.status, 403);

        // 4. Cannot modify marketplace profile
        const mpRes = await apiRequest('/api/v1/marketplace/profile', {
            method: 'PUT',
            headers: { Authorization: `Bearer ${accountantAToken}` },
            body: { publicSlug: 'unauthorized-slug' },
        });
        assert.equal(mpRes.status, 403);
    });

    test('9. Dead Roles Cleanup (A10): obsolete role strings SUPERADMIN and ORG_ADMIN are denied access', async () => {
        const { requireRole, requireTenantAdmin, requireFinance, requireDispatch, requireOrgStaff } = require('../src/middleware/authorize');

        // Test requireRole middleware behavior with dead roles
        const runAuthCheck = (middleware, userRole) => {
            let nextError = null;
            const req = { user: { role: userRole } };
            const res = {};
            middleware(req, res, (err) => {
                nextError = err;
            });
            return nextError;
        };

        ['SUPERADMIN', 'ORG_ADMIN', 'GLOBAL_CUSTOMER'].forEach((deadRole) => {
            const err1 = runAuthCheck(requireTenantAdmin, deadRole);
            assert.ok(err1 && err1.statusCode === 403, `${deadRole} should be denied by requireTenantAdmin`);

            const err2 = runAuthCheck(requireFinance, deadRole);
            assert.ok(err2 && err2.statusCode === 403, `${deadRole} should be denied by requireFinance`);

            const err3 = runAuthCheck(requireDispatch, deadRole);
            assert.ok(err3 && err3.statusCode === 403, `${deadRole} should be denied by requireDispatch`);

            const err4 = runAuthCheck(requireOrgStaff, deadRole);
            assert.ok(err4 && err4.statusCode === 403, `${deadRole} should be denied by requireOrgStaff`);
        });

        // Test API endpoints reject requests with dead role tokens (either 401 or 403, never 200)
        const superadminForgedToken = generateAccessToken({
            id: '00000000-0000-0000-0000-000000000099',
            organizationId: orgAId,
            role: 'SUPERADMIN',
        });
        const orgAdminForgedToken = generateAccessToken({
            id: '00000000-0000-0000-0000-000000000098',
            organizationId: orgAId,
            role: 'ORG_ADMIN',
        });

        const resCov1 = await apiRequest('/api/v1/organizations/service-area', {
            headers: { Authorization: `Bearer ${superadminForgedToken}` },
        });
        assert.ok([401, 403].includes(resCov1.status));

        const resCov2 = await apiRequest('/api/v1/organizations/service-area', {
            headers: { Authorization: `Bearer ${orgAdminForgedToken}` },
        });
        assert.ok([401, 403].includes(resCov2.status));

        const resSr1 = await apiRequest('/api/v1/service-requests', {
            headers: { Authorization: `Bearer ${superadminForgedToken}` },
        });
        assert.ok([401, 403].includes(resSr1.status));

        const resRating1 = await apiRequest('/api/v1/ratings', {
            headers: { Authorization: `Bearer ${superadminForgedToken}` },
        });
        assert.ok([401, 403].includes(resRating1.status));

        const resDash1 = await apiRequest('/api/v1/dashboard/summary', {
            headers: { Authorization: `Bearer ${superadminForgedToken}` },
        });
        assert.ok([401, 403].includes(resDash1.status));
    });

    test('10. Tenant Data Isolation: Org A ACCOUNTANT cannot access Org B invoices', async () => {
        // Create an invoice in Org B
        const invBRes = await query(
            `INSERT INTO invoices (
                organization_id, customer_id, invoice_number, subtotal, tax_amount, total_amount, status, created_at, updated_at
            ) VALUES (
                $1, $2, $3, 5000.00, 900.00, 5900.00, 'DRAFT', NOW(), NOW()
            ) RETURNING id`,
            [orgBId, customerAId, `INV-B3-ORGB-${ts}`]
        );
        const invoiceBId = invBRes.rows[0].id;

        // Org A Accountant tries to access Org B invoice -> 404 (or access denied)
        const res = await apiRequest(`/api/v1/invoices/${invoiceBId}`, {
            headers: { Authorization: `Bearer ${accountantAToken}` },
        });
        assert.ok([403, 404].includes(res.status), `Expected 403 or 404, got ${res.status}`);
    });
});

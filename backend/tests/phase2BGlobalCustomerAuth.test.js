const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const app = require('../src/app');
const { query, closeDbPool } = require('../src/config/db');
const { closeRedisClient } = require('../src/config/redis');
const authService = require('../src/services/authService');
const customerService = require('../src/services/customerService');
const customerPortalService = require('../src/services/customerPortalService');
const { hashPassword, verifyPassword } = require('../src/utils/password');
const { verifyAccessToken } = require('../src/utils/token');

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

describe('PHASE 2B — GLOBAL CUSTOMER IDENTITY & AUTHENTICATION', () => {
    let orgA;
    let orgB;
    let customerA;
    let customerB;
    let legacyPortalEmailA;
    let legacyPortalPasswordA;
    let legacyPortalAccountA;
    let legacyPortalEmailB;
    let legacyPortalPasswordB;
    let legacyPortalAccountB;
    let globalEmail1;
    let globalPassword1;
    let globalUser1;
    let globalToken1;

    before(async () => {
        server = http.createServer(app);
        await new Promise((resolve) => server.listen(0, resolve));
        const port = server.address().port;
        baseUrl = `http://127.0.0.1:${port}`;

        const ts = Date.now();

        // 1. Setup Organization A
        const ownerEmailA = `owner_a_${ts}@phase2b.local`;
        const regA = await authService.register({
            businessName: `Phase2B Services Alpha ${ts}`,
            ownerName: 'Owner Alpha',
            email: ownerEmailA,
            password: 'Password123!',
            phone: '9876543210',
            businessType: 'ac_hvac',
        });
        orgA = { id: regA.organization.id, name: regA.organization.name, slug: regA.organization.slug };

        // 2. Setup Organization B
        const ownerEmailB = `owner_b_${ts}@phase2b.local`;
        const regB = await authService.register({
            businessName: `Phase2B Services Beta ${ts}`,
            ownerName: 'Owner Beta',
            email: ownerEmailB,
            password: 'Password123!',
            phone: '9876543211',
            businessType: 'plumbing',
        });
        orgB = { id: regB.organization.id, name: regB.organization.name, slug: regB.organization.slug };

        // 3. Create local customer in Org A
        customerA = await customerService.createCustomer({
            organizationId: orgA.id,
            data: {
                name: 'Aarav Patel',
                email: `aarav_org_a_${ts}@customer.local`,
                phone: '9811111111',
                addressLine1: '101 Marine Drive, Mumbai',
            },
        });

        // 4. Create local customer in Org B
        customerB = await customerService.createCustomer({
            organizationId: orgB.id,
            data: {
                name: 'Pooja Sharma',
                email: `pooja_org_b_${ts}@customer.local`,
                phone: '9822222222',
                addressLine1: '202 Park Street, Kolkata',
            },
        });

        // 5. Create legacy customer portal account for Customer A
        legacyPortalEmailA = `aarav_portal_${ts}@legacy.local`;
        legacyPortalPasswordA = 'LegacySecret123!';
        legacyPortalAccountA = await customerPortalService.createPortalAccount({
            organizationId: orgA.id,
            customerId: customerA.id,
            email: legacyPortalEmailA,
            password: legacyPortalPasswordA,
        });

        // 6. Create legacy customer portal account for Customer B
        legacyPortalEmailB = `pooja_portal_${ts}@legacy.local`;
        legacyPortalPasswordB = 'LegacySecret456!';
        legacyPortalAccountB = await customerPortalService.createPortalAccount({
            organizationId: orgB.id,
            customerId: customerB.id,
            email: legacyPortalEmailB,
            password: legacyPortalPasswordB,
        });

        globalEmail1 = `global_customer_${ts}@marketplace.local`;
        globalPassword1 = 'GlobalPass2026!';
    });

    after(async () => {
        try {
            if (globalUser1?.id) {
                await query('DELETE FROM global_customers WHERE id = $1', [globalUser1.id]);
            }
            if (orgA?.id) {
                await query('DELETE FROM organizations WHERE id = $1', [orgA.id]);
            }
            if (orgB?.id) {
                await query('DELETE FROM organizations WHERE id = $1', [orgB.id]);
            }
        } catch (e) {
            // ignore cleanup errors
        }
        if (server) {
            await new Promise((resolve) => server.close(resolve));
        }
        await closeDbPool();
        await closeRedisClient();
    });

    test('1. Global customer registration succeeds with safe response and valid JWT', async () => {
        const res = await apiRequest('/api/v1/marketplace/auth/register', {
            method: 'POST',
            body: {
                fullName: 'Global User One',
                email: globalEmail1,
                password: globalPassword1,
                phone: '+919988776655',
            },
        });

        assert.equal(res.status, 201);
        assert.equal(res.data.success, true);
        assert.ok(res.data.data.accessToken, 'Must return accessToken');
        assert.ok(res.data.data.customer, 'Must return customer');
        assert.equal(res.data.data.customer.email, globalEmail1.toLowerCase());
        assert.equal(res.data.data.customer.fullName, 'Global User One');
        assert.equal(res.data.data.customer.status, 'ACTIVE');

        // Security check: Never return password or password hash
        assert.equal(res.data.data.customer.password_hash, undefined);
        assert.equal(res.data.data.customer.password, undefined);

        globalUser1 = res.data.data.customer;
        globalToken1 = res.data.data.accessToken;

        // Verify JWT claims
        const decoded = verifyAccessToken(globalToken1);
        assert.ok(decoded);
        assert.equal(decoded.id, globalUser1.id);
        assert.equal(decoded.role, 'GLOBAL_CUSTOMER');
        assert.equal(decoded.isGlobalCustomer, true);
        assert.equal(decoded.organizationId, undefined, 'Global token must not be bound to an organizationId');
    });

    test('2. Global registration normalizes email and prevents case-insensitive duplicates (409)', async () => {
        const upperEmail = globalEmail1.toUpperCase();
        const res = await apiRequest('/api/v1/marketplace/auth/register', {
            method: 'POST',
            body: {
                fullName: 'Duplicate User Attempt',
                email: upperEmail,
                password: 'OtherPassword123!',
            },
        });

        assert.equal(res.status, 409);
        assert.equal(res.data.success, false);
    });

    test('3. Global registration validates password requirements and rejects weak passwords', async () => {
        const ts = Date.now();
        const res = await apiRequest('/api/v1/marketplace/auth/register', {
            method: 'POST',
            body: {
                fullName: 'Weak Password User',
                email: `weak_${ts}@test.local`,
                password: 'weak',
            },
        });

        assert.equal(res.status, 400);
        assert.equal(res.data.success, false);
    });

    test('4. Global customer login succeeds, updates last_login_at, and returns global token', async () => {
        const res = await apiRequest('/api/v1/marketplace/auth/login', {
            method: 'POST',
            body: {
                email: globalEmail1.toUpperCase(), // case-insensitive check
                password: globalPassword1,
            },
        });

        assert.equal(res.status, 200);
        assert.equal(res.data.success, true);
        assert.ok(res.data.data.accessToken);
        assert.equal(res.data.data.customer.id, globalUser1.id);
        assert.equal(res.data.data.customer.password_hash, undefined);

        const decoded = verifyAccessToken(res.data.data.accessToken);
        assert.equal(decoded.role, 'GLOBAL_CUSTOMER');
        assert.equal(decoded.id, globalUser1.id);

        // Verify last_login_at updated in database
        const dbRes = await query('SELECT last_login_at FROM global_customers WHERE id = $1', [globalUser1.id]);
        assert.ok(dbRes.rows[0].last_login_at, 'last_login_at must be populated');
    });

    test('5. Global login rejects wrong password or non-existent email with generic safe 401', async () => {
        const badPassRes = await apiRequest('/api/v1/marketplace/auth/login', {
            method: 'POST',
            body: {
                email: globalEmail1,
                password: 'WrongPassword123!',
            },
        });
        assert.equal(badPassRes.status, 401);

        const badEmailRes = await apiRequest('/api/v1/marketplace/auth/login', {
            method: 'POST',
            body: {
                email: 'nonexistent_account_xyz@nowhere.local',
                password: 'Password123!',
            },
        });
        assert.equal(badEmailRes.status, 401);
    });

    test('6. Global login rejects inactive or suspended accounts', async () => {
        await query("UPDATE global_customers SET status = 'SUSPENDED' WHERE id = $1", [globalUser1.id]);

        const res = await apiRequest('/api/v1/marketplace/auth/login', {
            method: 'POST',
            body: {
                email: globalEmail1,
                password: globalPassword1,
            },
        });
        assert.equal(res.status, 401);

        // Restore active status
        await query("UPDATE global_customers SET status = 'ACTIVE' WHERE id = $1", [globalUser1.id]);
    });

    test('7. Global customer token is rejected by tenant-scoped customer endpoints (403 Forbidden)', async () => {
        // A global token alone must NOT be authorized to access /api/v1/customer/*
        const res = await apiRequest('/api/v1/customer/me', {
            headers: { Authorization: `Bearer ${globalToken1}` },
        });

        assert.equal(res.status, 403, 'Global customer token must not be authorized for tenant portal');
    });

    test('8. Proof-of-control: Account linking rejects invalid credentials or non-existent account', async () => {
        // Wrong password for legacy account
        const wrongPassRes = await apiRequest('/api/v1/marketplace/auth/link-account', {
            method: 'POST',
            headers: { Authorization: `Bearer ${globalToken1}` },
            body: {
                organizationId: orgA.id,
                email: legacyPortalEmailA,
                password: 'WrongPassword123!',
            },
        });
        assert.equal(wrongPassRes.status, 401);

        // Non-existent email in Org A
        const noAccountRes = await apiRequest('/api/v1/marketplace/auth/link-account', {
            method: 'POST',
            headers: { Authorization: `Bearer ${globalToken1}` },
            body: {
                organizationId: orgA.id,
                email: 'nonexistent@legacy.local',
                password: 'SomePassword123!',
            },
        });
        assert.equal(noAccountRes.status, 401);
    });

    test('9. Proof-of-control: Account linking rejects cross-tenant account mismatch', async () => {
        // Try linking Org A with Org B's email and password
        const crossTenantRes = await apiRequest('/api/v1/marketplace/auth/link-account', {
            method: 'POST',
            headers: { Authorization: `Bearer ${globalToken1}` },
            body: {
                organizationId: orgA.id,
                email: legacyPortalEmailB,
                password: legacyPortalPasswordB,
            },
        });
        assert.equal(crossTenantRes.status, 401);
    });

    test('10. Successful account linking creates verified membership and returns link details', async () => {
        const linkRes = await apiRequest('/api/v1/marketplace/auth/link-account', {
            method: 'POST',
            headers: { Authorization: `Bearer ${globalToken1}` },
            body: {
                organizationId: orgA.id,
                email: legacyPortalEmailA,
                password: legacyPortalPasswordA,
            },
        });

        assert.equal(linkRes.status, 200);
        assert.equal(linkRes.data.success, true);
        assert.ok(linkRes.data.data.membershipId);
        assert.equal(linkRes.data.data.organizationId, orgA.id);
        assert.equal(linkRes.data.data.customerId, customerA.id);

        // Verify membership in database
        const dbRes = await query(
            'SELECT * FROM global_customer_memberships WHERE global_customer_id = $1 AND organization_id = $2',
            [globalUser1.id, orgA.id]
        );
        assert.equal(dbRes.rows.length, 1);
        assert.equal(dbRes.rows[0].customer_id, customerA.id);
    });

    test('11. Account linking rejects duplicate linking of same organization (409 Conflict)', async () => {
        const dupRes = await apiRequest('/api/v1/marketplace/auth/link-account', {
            method: 'POST',
            headers: { Authorization: `Bearer ${globalToken1}` },
            body: {
                organizationId: orgA.id,
                email: legacyPortalEmailA,
                password: legacyPortalPasswordA,
            },
        });

        assert.equal(dupRes.status, 409);
        assert.equal(dupRes.data.success, false);
    });

    test('12. Account linking rejects linking an already linked local customer to another global user (409 Conflict)', async () => {
        // Register a second global user
        const ts = Date.now();
        const reg2 = await apiRequest('/api/v1/marketplace/auth/register', {
            method: 'POST',
            body: {
                fullName: 'Second Global User',
                email: `global2_${ts}@marketplace.local`,
                password: 'GlobalPass2026!',
            },
        });
        assert.equal(reg2.status, 201);
        const token2 = reg2.data.data.accessToken;

        // Attempt to link customerA to this second global user
        const linkAttempt2 = await apiRequest('/api/v1/marketplace/auth/link-account', {
            method: 'POST',
            headers: { Authorization: `Bearer ${token2}` },
            body: {
                organizationId: orgA.id,
                email: legacyPortalEmailA,
                password: legacyPortalPasswordA,
            },
        });

        assert.equal(linkAttempt2.status, 409);
        assert.equal(linkAttempt2.data.success, false);

        // Cleanup second global user
        await query('DELETE FROM global_customers WHERE id = $1', [reg2.data.data.customer.id]);
    });

    test('13. GET /api/v1/marketplace/auth/memberships lists linked memberships', async () => {
        const res = await apiRequest('/api/v1/marketplace/auth/memberships', {
            headers: { Authorization: `Bearer ${globalToken1}` },
        });

        assert.equal(res.status, 200);
        assert.equal(res.data.success, true);
        assert.ok(Array.isArray(res.data.data));
        assert.equal(res.data.data.length, 1);
        assert.equal(res.data.data[0].organizationId, orgA.id);
        assert.equal(res.data.data[0].customerId, customerA.id);
        assert.equal(res.data.data[0].organizationName, orgA.name);
    });

    test('14. Tenant switching (switch-tenant) with valid membership issues valid tenant-scoped customer token', async () => {
        const switchRes = await apiRequest('/api/v1/marketplace/auth/switch-tenant', {
            method: 'POST',
            headers: { Authorization: `Bearer ${globalToken1}` },
            body: {
                organizationId: orgA.id,
            },
        });

        assert.equal(switchRes.status, 200);
        assert.equal(switchRes.data.success, true);
        assert.ok(switchRes.data.data.accessToken);
        assert.equal(switchRes.data.data.tenant.organizationId, orgA.id);
        assert.equal(switchRes.data.data.tenant.customerId, customerA.id);

        const tenantToken = switchRes.data.data.accessToken;
        const decoded = verifyAccessToken(tenantToken);
        assert.equal(decoded.role, 'CUSTOMER');
        assert.equal(decoded.organizationId, orgA.id);
        assert.equal(decoded.customerId, customerA.id);
        assert.equal(decoded.globalCustomerId, globalUser1.id);

        // 15. The tenant token successfully authorizes customer portal endpoints
        const portalMeRes = await apiRequest('/api/v1/customer/me', {
            headers: { Authorization: `Bearer ${tenantToken}` },
        });

        assert.equal(portalMeRes.status, 200);
        assert.equal(portalMeRes.data.success, true);
        assert.equal(portalMeRes.data.data.customer.organization.id, orgA.id);
        assert.equal(portalMeRes.data.data.customer.customerId, customerA.id);
    });

    test('16. Tenant switching rejects switching to an unlinked organization (Org B)', async () => {
        const res = await apiRequest('/api/v1/marketplace/auth/switch-tenant', {
            method: 'POST',
            headers: { Authorization: `Bearer ${globalToken1}` },
            body: {
                organizationId: orgB.id,
            },
        });

        assert.equal(res.status, 403);
        assert.equal(res.data.success, false);
    });

    test('17. Tenant switching rejects forged customer IDs or roles in request body', async () => {
        // Client tries to forge customerId or role in the body
        const res = await apiRequest('/api/v1/marketplace/auth/switch-tenant', {
            method: 'POST',
            headers: { Authorization: `Bearer ${globalToken1}` },
            body: {
                organizationId: orgA.id,
                customerId: customerB.id, // Attempted forgery
                role: 'PLATFORM_ADMIN',   // Attempted forgery
            },
        });

        assert.equal(res.status, 200);
        const decoded = verifyAccessToken(res.data.data.accessToken);
        // Must resolve ONLY to customerA.id and role 'CUSTOMER'
        assert.equal(decoded.customerId, customerA.id);
        assert.equal(decoded.role, 'CUSTOMER');
        assert.notEqual(decoded.customerId, customerB.id);
    });

    test('18. Existing legacy customer portal direct login remains 100% compatible', async () => {
        const res = await apiRequest('/api/v1/customer/login', {
            method: 'POST',
            body: {
                email: legacyPortalEmailA,
                password: legacyPortalPasswordA,
            },
        });

        assert.equal(res.status, 200);
        assert.equal(res.data.success, true);
        assert.ok(res.data.data.accessToken);
        assert.equal(res.data.data.user.role, 'CUSTOMER');
        assert.equal(res.data.data.user.customerId, customerA.id);
        assert.equal(res.data.data.organization.id, orgA.id);

        // Verify the direct token also works on /api/v1/customer/me
        const meRes = await apiRequest('/api/v1/customer/me', {
            headers: { Authorization: `Bearer ${res.data.data.accessToken}` },
        });
        assert.equal(meRes.status, 200);
    });
});

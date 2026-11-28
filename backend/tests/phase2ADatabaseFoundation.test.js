const { describe, test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const app = require('../src/app');
const { query, closeDbPool } = require('../src/config/db');
const { closeRedisClient } = require('../src/config/redis');

let server;
let baseUrl;

async function apiRequest(path, options = {}) {
    const url = `${baseUrl}${path}`;
    const response = await fetch(url, {
        ...options,
        headers: {
            'Content-Type': 'application/json',
            ...options.headers,
        },
        body: options.body ? JSON.stringify(options.body) : undefined,
    });

    const contentType = response.headers.get('content-type');
    let data = null;
    if (contentType && contentType.includes('application/json')) {
        data = await response.json();
    }

    return {
        status: response.status,
        data,
        headers: response.headers,
    };
}

describe('OpsPilot Phase 2A — Database Foundation & Schema Integrity Tests', () => {
    let orgAId;
    let orgBId;
    let custAId;
    let custBId;
    let globalCustId;
    let crossOrgGlobalCustId;
    const testTag = Date.now();

    before(async () => {
        server = http.createServer(app);
        await new Promise((resolve) => {
            server.listen(0, () => {
                const port = server.address().port;
                baseUrl = `http://localhost:${port}`;
                resolve();
            });
        });

        // Fetch two distinct organizations for isolated testing
        const orgRes = await query(`SELECT id FROM organizations WHERE status = 'ACTIVE' LIMIT 2`);
        assert.ok(orgRes.rows.length >= 2, 'Must have at least two organizations for multi-org tests');
        orgAId = orgRes.rows[0].id;
        orgBId = orgRes.rows[1].id;

        // Create isolated test customers in Org A and Org B
        const custARes = await query(
            `INSERT INTO customers (organization_id, name, email, phone, customer_type)
             VALUES ($1, $2, $3, $4, 'residential')
             RETURNING id`,
            [orgAId, `Customer A ${testTag}`, `cust_a_${testTag}@example.com`, '+91 98000 00001']
        );
        custAId = custARes.rows[0].id;

        const custBRes = await query(
            `INSERT INTO customers (organization_id, name, email, phone, customer_type)
             VALUES ($1, $2, $3, $4, 'commercial')
             RETURNING id`,
            [orgBId, `Customer B ${testTag}`, `cust_b_${testTag}@example.com`, '+91 98000 00002']
        );
        custBId = custBRes.rows[0].id;
    });

    after(async () => {
        // Clean up test records created during suite
        if (globalCustId) {
            await query(`DELETE FROM global_customers WHERE id = $1`, [globalCustId]);
        }
        if (crossOrgGlobalCustId) {
            await query(`DELETE FROM global_customers WHERE id = $1`, [crossOrgGlobalCustId]);
        }
        await query(`DELETE FROM customers WHERE id IN ($1, $2)`, [custAId, custBId]);
        await query(`DELETE FROM organization_marketplace_profiles WHERE public_slug LIKE $1`, [`test-slug-${testTag}%`]);
        await query(`DELETE FROM organization_payment_gateways WHERE key_id LIKE $1`, [`rzp_test_${testTag}%`]);

        await new Promise((resolve) => server.close(resolve));
        await closeDbPool();
        await closeRedisClient();
    });

    test('1. Migration creates all expected tables, columns, indexes, and constraints', async () => {
        // Tables exist
        const tablesRes = await query(
            `SELECT table_name FROM information_schema.tables 
             WHERE table_schema = 'public' 
               AND table_name IN ('global_customers', 'global_customer_memberships', 'organization_marketplace_profiles', 'organization_payment_gateways')
             ORDER BY table_name`
        );
        assert.strictEqual(tablesRes.rows.length, 4, 'All 4 Phase 2A tables must exist');

        // Column global_customer_id in service_requests exists
        const srColRes = await query(
            `SELECT column_name FROM information_schema.columns 
             WHERE table_name = 'service_requests' AND column_name = 'global_customer_id'`
        );
        assert.strictEqual(srColRes.rows.length, 1, 'service_requests must contain global_customer_id');

        // Verify composite unique constraint on customers (organization_id, id)
        const custConstraintRes = await query(
            `SELECT conname FROM pg_constraint WHERE conname = 'uq_customers_org_id'`
        );
        assert.strictEqual(custConstraintRes.rows.length, 1, 'customers must have uq_customers_org_id constraint');

        // Verify composite foreign key in global_customer_memberships
        const fkRes = await query(
            `SELECT conname FROM pg_constraint WHERE conname = 'fk_gcm_org_customer'`
        );
        assert.strictEqual(fkRes.rows.length, 1, 'global_customer_memberships must enforce fk_gcm_org_customer');
    });

    test('2. One global identity can link to customer records belonging to multiple organizations', async () => {
        const globalRes = await query(
            `INSERT INTO global_customers (email, full_name, phone, password_hash, status)
             VALUES ($1, $2, $3, $4, 'ACTIVE')
             RETURNING id`,
            [`global_${testTag}@opspilot-test.local`, 'Global Test Customer', '+91 99999 88888', '$2b$10$dummyHashForGlobalAuthTesting']
        );
        globalCustId = globalRes.rows[0].id;
        assert.ok(globalCustId);

        // Link to Customer in Org A
        const linkARes = await query(
            `INSERT INTO global_customer_memberships (global_customer_id, organization_id, customer_id)
             VALUES ($1, $2, $3)
             RETURNING id`,
            [globalCustId, orgAId, custAId]
        );
        assert.ok(linkARes.rows[0].id);

        // Link to Customer in Org B
        const linkBRes = await query(
            `INSERT INTO global_customer_memberships (global_customer_id, organization_id, customer_id)
             VALUES ($1, $2, $3)
             RETURNING id`,
            [globalCustId, orgBId, custBId]
        );
        assert.ok(linkBRes.rows[0].id);

        // Query both links
        const checkRes = await query(
            `SELECT organization_id, customer_id FROM global_customer_memberships 
             WHERE global_customer_id = $1 
             ORDER BY organization_id`,
            [globalCustId]
        );
        assert.strictEqual(checkRes.rows.length, 2);
    });

    test('3. Cross-organization customer membership links are rejected by composite integrity constraint', async () => {
        // Create fresh global customer identity
        const freshGlobal = await query(
            `INSERT INTO global_customers (email, full_name, password_hash)
             VALUES ($1, 'Cross Org Tester', '$2b$10$dummyHash')
             RETURNING id`,
            [`cross_org_${testTag}@example.local`]
        );
        crossOrgGlobalCustId = freshGlobal.rows[0].id;

        // Create an unlinked customer in Org B
        const unlinkedCustB = await query(
            `INSERT INTO customers (organization_id, name, email, phone)
             VALUES ($1, 'Unlinked Org B Customer', $2, '+91 98000 00099')
             RETURNING id`,
            [orgBId, `unlinked_b_${testTag}@example.local`]
        );
        const unlinkedCustBId = unlinkedCustB.rows[0].id;

        try {
            // Attempting to link Org B's customer (unlinkedCustBId) claiming it belongs to Org A (orgAId)
            await assert.rejects(
                async () => {
                    await query(
                        `INSERT INTO global_customer_memberships (global_customer_id, organization_id, customer_id)
                         VALUES ($1, $2, $3)`,
                        [crossOrgGlobalCustId, orgAId, unlinkedCustBId]
                    );
                },
                (err) => {
                    // Must violate composite foreign key constraint fk_gcm_org_customer
                    assert.match(err.message, /violates foreign key constraint "fk_gcm_org_customer"/i);
                    return true;
                }
            );
        } finally {
            await query(`DELETE FROM customers WHERE id = $1`, [unlinkedCustBId]);
        }
    });

    test('4. Duplicate membership links are rejected', async () => {
        // Attempting to link the same global customer to Org A again
        await assert.rejects(
            async () => {
                await query(
                    `INSERT INTO global_customer_memberships (global_customer_id, organization_id, customer_id)
                     VALUES ($1, $2, $3)`,
                    [globalCustId, orgAId, custAId]
                );
            },
            (err) => {
                // Must violate unique constraint
                assert.match(err.message, /unique constraint/i);
                return true;
            }
        );
    });

    test('5. Email uniqueness is case-insensitive on global_customers', async () => {
        const testEmailUpper = `GLOBAL_CASE_${testTag}@OPSPILOT-TEST.LOCAL`;
        const testEmailLower = `global_case_${testTag}@opspilot-test.local`;

        const firstRes = await query(
            `INSERT INTO global_customers (email, full_name, password_hash)
             VALUES ($1, 'Case Test User 1', 'dummyhash123')
             RETURNING id`,
            [testEmailUpper]
        );
        const createdId = firstRes.rows[0].id;

        try {
            await assert.rejects(
                async () => {
                    await query(
                        `INSERT INTO global_customers (email, full_name, password_hash)
                         VALUES ($1, 'Case Test User 2', 'dummyhash456')`,
                        [testEmailLower]
                    );
                },
                (err) => {
                    assert.match(err.message, /unique constraint|duplicate key/i);
                    return true;
                }
            );
        } finally {
            await query(`DELETE FROM global_customers WHERE id = $1`, [createdId]);
        }
    });

    test('6. Marketplace profiles default to disabled and PENDING', async () => {
        const slug = `test-slug-${testTag}-a`;
        // Clean existing profile for Org A if any
        await query(`DELETE FROM organization_marketplace_profiles WHERE organization_id = $1`, [orgAId]);

        const profileRes = await query(
            `INSERT INTO organization_marketplace_profiles (organization_id, public_slug, tagline, description, service_city)
             VALUES ($1, $2, 'Fast reliable service', 'Top rated service team in town', 'Mumbai')
             RETURNING is_enabled, approval_status, service_radius_km`,
            [orgAId, slug]
        );

        assert.strictEqual(profileRes.rows[0].is_enabled, false, 'Marketplace profile must default to disabled');
        assert.strictEqual(profileRes.rows[0].approval_status, 'PENDING', 'Marketplace profile must default to PENDING');
        assert.strictEqual(parseFloat(profileRes.rows[0].service_radius_km), 25.0, 'Default radius should be 25km');

        // Case-insensitive slug uniqueness test
        await assert.rejects(
            async () => {
                await query(
                    `INSERT INTO organization_marketplace_profiles (organization_id, public_slug)
                     VALUES ($1, $2)`,
                    [orgBId, slug.toUpperCase()]
                );
            },
            (err) => {
                assert.match(err.message, /unique constraint|duplicate key/i);
                return true;
            }
        );
    });

    test('7. Unlisted profiles can exist without affecting private company portal access', async () => {
        // Customer login for demo user in an existing organization continues working
        const demoRes = await apiRequest('/api/v1/auth/demo-login', {
            method: 'POST',
            body: {
                demoKey: 'customer_ac_hvac',
            },
        });
        assert.strictEqual(demoRes.status, 200);
        assert.ok(demoRes.data?.data?.accessToken);
        assert.strictEqual(demoRes.data?.data?.user?.role, 'CUSTOMER');

        // Customer can query their private portal profile
        const profileRes = await apiRequest('/api/v1/customer/me', {
            headers: {
                Authorization: `Bearer ${demoRes.data.data.accessToken}`,
            },
        });
        assert.strictEqual(profileRes.status, 200);
        assert.ok(profileRes.data?.data?.customer?.name, 'Profile name must be present in customer portal response');
        assert.strictEqual(profileRes.data?.data?.customer?.role, 'CUSTOMER');
    });

    test('8. Existing customer portal accounts and customer records remain intact', async () => {
        const cpaCountRes = await query(`SELECT COUNT(*) as cnt FROM customer_portal_accounts`);
        assert.ok(parseInt(cpaCountRes.rows[0].cnt, 10) > 0, 'Existing customer_portal_accounts must exist');

        const custCountRes = await query(`SELECT COUNT(*) as cnt FROM customers`);
        assert.ok(parseInt(custCountRes.rows[0].cnt, 10) > 0, 'Existing customers must exist');
    });

    test('9. Existing service-request sources continue to work, and MARKETPLACE is permitted', async () => {
        const srvRes = await query(
            `SELECT s.id FROM services s 
             JOIN organizations o ON o.business_type_id = s.business_type_id 
             WHERE o.id = $1 LIMIT 1`,
            [orgAId]
        );
        const serviceId = srvRes.rows[0].id;
        const reqNum = `REQ-TEST-${testTag}`;

        // Insert service request with source = 'MARKETPLACE' and linked global_customer_id
        const srRes = await query(
            `INSERT INTO service_requests (
                organization_id, request_number, customer_id, service_id, source, title, global_customer_id, status
             ) VALUES ($1, $2, $3, $4, 'MARKETPLACE', 'Marketplace AC Diagnostic', $5, 'NEW')
             RETURNING id, source, global_customer_id`,
            [orgAId, reqNum, custAId, serviceId, globalCustId]
        );

        assert.strictEqual(srRes.rows[0].source, 'MARKETPLACE');
        assert.strictEqual(srRes.rows[0].global_customer_id, globalCustId);

        // Clean up test request
        await query(`DELETE FROM service_requests WHERE id = $1`, [srRes.rows[0].id]);
    });

    test('10. Existing SaaS subscription schema and records are unchanged', async () => {
        const subRes = await query(`SELECT COUNT(*) as cnt FROM subscriptions`);
        assert.ok(parseInt(subRes.rows[0].cnt, 10) >= 0);

        const plansRes = await query(`SELECT COUNT(*) as cnt FROM plans`);
        assert.ok(parseInt(plansRes.rows[0].cnt, 10) >= 3, 'Must retain all SaaS plans (Starter, Growth, Business)');

        // Column check: no unexpected mutation of subscription tables
        const subColsRes = await query(
            `SELECT column_name FROM information_schema.columns 
             WHERE table_name = 'subscriptions' 
             ORDER BY column_name`
        );
        const cols = subColsRes.rows.map((r) => r.column_name);
        assert.ok(cols.includes('organization_id'));
        assert.ok(cols.includes('plan_id'));
        assert.ok(cols.includes('status'));
        assert.ok(cols.includes('provider'));
    });

    test('11. Gateway configurations are organization-scoped', async () => {
        // Clean existing test gateway for Org A
        await query(`DELETE FROM organization_payment_gateways WHERE organization_id = $1`, [orgAId]);

        const gwRes = await query(
            `INSERT INTO organization_payment_gateways (
                organization_id, provider, key_id, encrypted_secret, encrypted_webhook_secret, is_active, verification_status
             ) VALUES ($1, 'RAZORPAY', $2, 'enc_sec_xyz789', 'enc_wh_abc123', false, 'UNVERIFIED')
             RETURNING id, organization_id, key_id, is_active, verification_status`,
            [orgAId, `rzp_test_${testTag}_key`]
        );

        assert.strictEqual(gwRes.rows[0].organization_id, orgAId);
        assert.strictEqual(gwRes.rows[0].is_active, false);
        assert.strictEqual(gwRes.rows[0].verification_status, 'UNVERIFIED');

        // Cannot add duplicate gateway for the same organization & provider
        await assert.rejects(
            async () => {
                await query(
                    `INSERT INTO organization_payment_gateways (
                        organization_id, provider, key_id, encrypted_secret
                     ) VALUES ($1, 'RAZORPAY', 'rzp_test_dup', 'enc_sec')`,
                    [orgAId]
                );
            },
            (err) => {
                assert.match(err.message, /unique constraint|duplicate key/i);
                return true;
            }
        );
    });

    test('12. Invalid or incomplete gateway configuration cannot be treated as verified', async () => {
        // Check constraint enforces: verification_status != 'VERIFIED' OR (verified_at IS NOT NULL AND is_active IS TRUE)
        await assert.rejects(
            async () => {
                await query(
                    `INSERT INTO organization_payment_gateways (
                        organization_id, provider, key_id, encrypted_secret, is_active, verification_status, verified_at
                     ) VALUES ($1, 'RAZORPAY', $2, 'enc_sec', false, 'VERIFIED', NULL)`,
                    [orgBId, `rzp_test_${testTag}_b`]
                );
            },
            (err) => {
                assert.match(err.message, /check constraint|chk_org_payment_gateway_verified/i);
                return true;
            }
        );
    });
});

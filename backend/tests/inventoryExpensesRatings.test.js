const { describe, test, before, after } = require('node:test');
const assert = require('node:assert');
const http = require('http');
const app = require('../src/app');
const { query, closeDbPool } = require('../src/config/db');
const { closeRedisClient } = require('../src/config/redis');
const { generateAccessToken } = require('../src/utils/token');
const planLimitService = require('../src/services/planLimitService');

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
    } else if (contentType && contentType.includes('text/csv')) {
        data = await response.text();
    }

    return {
        status: response.status,
        data,
        headers: response.headers,
    };
}

describe('OpsPilot — Inventory, Expenses, Ratings & Reviews Verification', () => {
    let tokenOrgA;
    let tokenOrgB;
    let orgAId;
    let orgBId;
    let techUserA;
    let techTokenA;
    let technicianAId;
    let customerAId;
    let customerTokenA;
    let jobCompletedAId;
    let jobPendingAId;

    const timestamp = Date.now();
    const emailOrgA = `admin_a_${timestamp}@testops.com`;
    const emailOrgB = `admin_b_${timestamp}@testops.com`;
    const emailTechA = `tech_a_${timestamp}@testops.com`;
    const emailCustA = `cust_a_${timestamp}@testops.com`;

    before(async () => {
        server = http.createServer(app);
        await new Promise((resolve) => {
            server.listen(0, () => {
                const port = server.address().port;
                baseUrl = `http://localhost:${port}`;
                resolve();
            });
        });

        // 1. Register Org A (Owner/Admin)
        const resA = await apiRequest('/api/v1/auth/register', {
            method: 'POST',
            body: {
                ownerName: 'Org A Admin',
                email: emailOrgA,
                password: 'Password123!',
                confirmPassword: 'Password123!',
                businessName: `Cooling Solutions ${timestamp}`,
                phone: `98${Math.floor(10000000 + Math.random() * 90000000)}`,
                businessType: 'ac_hvac',
            },
        });
        assert.strictEqual(resA.status, 201, `Failed to register Org A: ${JSON.stringify(resA.data)}`);
        tokenOrgA = resA.data.data.accessToken;
        orgAId = resA.data.data.organization.id;

        // Upgrade Org A to Growth plan so all features are enabled
        await query(
            `INSERT INTO subscriptions (organization_id, plan_id, status, current_period_end)
             SELECT $1, id, 'ACTIVE', NOW() + INTERVAL '30 days'
             FROM plans WHERE key = 'growth'`,
            [orgAId]
        );
        await planLimitService.invalidateCache(orgAId);

        // Setup marketplace profile for Org A
        await query(
            `INSERT INTO organization_marketplace_profiles (
                organization_id, public_slug, tagline, is_enabled, approval_status, approved_at
            ) VALUES ($1, $2, 'Top Rated HVAC', true, 'APPROVED', NOW())
            ON CONFLICT (organization_id) DO NOTHING`,
            [orgAId, `test-provider-${timestamp}`]
        );

        // 2. Register Org B (Owner/Admin)
        const resB = await apiRequest('/api/v1/auth/register', {
            method: 'POST',
            body: {
                ownerName: 'Org B Admin',
                email: emailOrgB,
                password: 'Password123!',
                confirmPassword: 'Password123!',
                businessName: `Solar Tech ${timestamp}`,
                phone: `99${Math.floor(10000000 + Math.random() * 90000000)}`,
                businessType: 'solar',
            },
        });
        assert.strictEqual(resB.status, 201);
        tokenOrgB = resB.data.data.accessToken;
        orgBId = resB.data.data.organization.id;

        await query(
            `INSERT INTO subscriptions (organization_id, plan_id, status, current_period_end)
             SELECT $1, id, 'ACTIVE', NOW() + INTERVAL '30 days'
             FROM plans WHERE key = 'growth'`,
            [orgBId]
        );
        await planLimitService.invalidateCache(orgBId);

        // 3. Create Technician in Org A
        const techRes = await query(
            `INSERT INTO users (
                organization_id, email, phone, password_hash, full_name, role, status, created_at, updated_at
            ) VALUES ($1, $2, '9800000001', 'dummyhash', 'Ramesh Tech', 'TECHNICIAN', 'ACTIVE', NOW(), NOW())
            RETURNING id`,
            [orgAId, emailTechA]
        );
        techUserA = techRes.rows[0].id;

        const techProfileRes = await query(
            `INSERT INTO technicians (
                organization_id, user_id, name, phone, email, status, created_at, updated_at
            ) VALUES ($1, $2, 'Ramesh Tech', '9800000001', $3, 'available', NOW(), NOW())
            RETURNING id`,
            [orgAId, techUserA, emailTechA]
        );
        technicianAId = techProfileRes.rows[0].id;

        techTokenA = generateAccessToken({
            id: techUserA,
            organizationId: orgAId,
            role: 'TECHNICIAN',
        });

        // 4. Create Customer in Org A
        const custRes = await query(
            `INSERT INTO customers (
                organization_id, name, email, phone, created_at, updated_at
            ) VALUES ($1, 'Amit Sharma', $2, '9822222222', NOW(), NOW())
            RETURNING id`,
            [orgAId, emailCustA]
        );
        customerAId = custRes.rows[0].id;

        const portalRes = await query(
            `INSERT INTO customer_portal_accounts (
                organization_id, customer_id, email, phone, password_hash, status, created_at, updated_at
            ) VALUES ($1, $2, $3, '9822222222', 'dummyhash', 'ACTIVE', NOW(), NOW())
            RETURNING id`,
            [orgAId, customerAId, emailCustA]
        );
        const customerPortalId = portalRes.rows[0].id;

        customerTokenA = generateAccessToken({
            id: customerPortalId,
            organizationId: orgAId,
            role: 'CUSTOMER',
            customerId: customerAId,
        });

        // 5. Create Jobs in Org A
        const jobCompRes = await query(
            `INSERT INTO jobs (
                organization_id, customer_id, technician_id, job_number, title, status, completed_at, created_at, updated_at
            ) VALUES ($1, $2, $3, 'JOB-901', 'AC Compressor Service', 'COMPLETED', NOW(), NOW(), NOW())
            RETURNING id`,
            [orgAId, customerAId, technicianAId]
        );
        jobCompletedAId = jobCompRes.rows[0].id;

        const jobPendRes = await query(
            `INSERT INTO jobs (
                organization_id, customer_id, technician_id, job_number, title, status, created_at, updated_at
            ) VALUES ($1, $2, $3, 'JOB-902', 'AC Maintenance Visit', 'IN_PROGRESS', NOW(), NOW())
            RETURNING id`,
            [orgAId, customerAId, technicianAId]
        );
        jobPendingAId = jobPendRes.rows[0].id;
    });

    after(async () => {
        if (server) {
            await new Promise((resolve) => server.close(resolve));
        }
        await closeDbPool();
        await closeRedisClient();
    });

    // ==========================================
    // FEATURE 1: INVENTORY MANAGEMENT
    // ==========================================
    describe('Feature 1: Inventory Master & Stock Movements', () => {
        let partIdA;

        test('Admin can create a part in catalog with purchase and selling price', async () => {
            const res = await apiRequest('/api/v1/parts', {
                method: 'POST',
                headers: { Authorization: `Bearer ${tokenOrgA}` },
                body: {
                    partCode: 'CAP-45UF',
                    name: 'Run Capacitor 45uF',
                    category: 'Electrical',
                    purchasePrice: 220.00,
                    sellingPrice: 450.00,
                    unit: 'PCS',
                    lowStockThreshold: 10,
                },
            });

            assert.strictEqual(res.status, 201);
            assert.strictEqual(res.data.data.partCode, 'CAP-45UF');
            assert.strictEqual(parseFloat(res.data.data.currentStock), 0);
            assert.strictEqual(parseFloat(res.data.data.sellingPrice), 450);
            partIdA = res.data.data.id;
        });

        test('Enforces uniqueness of part_code per organization', async () => {
            const res = await apiRequest('/api/v1/parts', {
                method: 'POST',
                headers: { Authorization: `Bearer ${tokenOrgA}` },
                body: {
                    partCode: 'CAP-45UF',
                    name: 'Duplicate Run Capacitor',
                    sellingPrice: 500.00,
                },
            });
            assert.ok([400, 409].includes(res.status));
        });

        test('Admin can restock (+50 units) and verify stock becomes 50 with IN movement', async () => {
            const res = await apiRequest(`/api/v1/parts/${partIdA}/restock`, {
                method: 'POST',
                headers: { Authorization: `Bearer ${tokenOrgA}` },
                body: {
                    quantity: 50,
                    notes: 'Initial bulk inventory shipment',
                },
            });

            assert.strictEqual(res.status, 200);
            assert.strictEqual(parseFloat(res.data.data.part?.currentStock ?? res.data.data.currentStock), 50);

            // Verify movement history
            const movRes = await apiRequest(`/api/v1/parts/${partIdA}/movements`, {
                method: 'GET',
                headers: { Authorization: `Bearer ${tokenOrgA}` },
            });
            assert.strictEqual(movRes.status, 200);
            assert.strictEqual(movRes.data.data.length, 1);
            assert.strictEqual(movRes.data.data[0].movementType, 'IN');
            assert.strictEqual(parseFloat(movRes.data.data[0].quantity), 50);
        });

        test('Technician adds 2 units to a job -> stock atomically decreases from 50 to 48', async () => {
            const res = await apiRequest(`/api/v1/jobs/${jobPendingAId}/parts`, {
                method: 'POST',
                headers: { Authorization: `Bearer ${techTokenA}` },
                body: {
                    partId: partIdA,
                    partName: 'Run Capacitor 45uF',
                    partNumber: 'CAP-45UF',
                    quantity: 2,
                    unitCost: 450.00,
                },
            });

            assert.strictEqual(res.status, 201);

            // Verify part stock
            const partRes = await apiRequest(`/api/v1/parts/${partIdA}`, {
                method: 'GET',
                headers: { Authorization: `Bearer ${tokenOrgA}` },
            });
            assert.strictEqual(parseFloat(partRes.data.data.currentStock), 48);

            // Verify OUT movement exists
            const movRes = await apiRequest(`/api/v1/parts/${partIdA}/movements`, {
                method: 'GET',
                headers: { Authorization: `Bearer ${tokenOrgA}` },
            });
            const outMov = movRes.data.data.find((m) => m.movementType === 'OUT');
            assert.ok(outMov, 'OUT movement must be recorded');
            assert.strictEqual(parseFloat(outMov.quantity), 2);
            assert.strictEqual(outMov.referenceType, 'JOB');
        });

        test('Stock cannot go negative (concurrency / DB check)', async () => {
            const res = await apiRequest(`/api/v1/jobs/${jobPendingAId}/parts`, {
                method: 'POST',
                headers: { Authorization: `Bearer ${techTokenA}` },
                body: {
                    partId: partIdA,
                    partName: 'Run Capacitor 45uF',
                    quantity: 100, // available only 48
                },
            });

            assert.strictEqual(res.status, 400);
            assert.match(res.data.message, /insufficient stock/i);

            // Stock remains unchanged at 48
            const partRes = await apiRequest(`/api/v1/parts/${partIdA}`, {
                method: 'GET',
                headers: { Authorization: `Bearer ${tokenOrgA}` },
            });
            assert.strictEqual(parseFloat(partRes.data.data.currentStock), 48);
        });

        test('Low-stock alert idempotency: stock <= threshold sends notification once', async () => {
            // Clear any prior notifications for this part to test clean cycle
            await query(`DELETE FROM in_app_notifications WHERE entity_id = $1`, [partIdA]);

            // Adjust stock to 8 (threshold is 10)
            const adjRes = await apiRequest(`/api/v1/parts/${partIdA}/adjust`, {
                method: 'POST',
                headers: { Authorization: `Bearer ${tokenOrgA}` },
                body: {
                    newStock: 8,
                    reason: 'Quarterly stock count audit adjustment',
                },
            });
            assert.strictEqual(adjRes.status, 200);
            assert.strictEqual(parseFloat(adjRes.data.data.part?.currentStock ?? adjRes.data.data.currentStock), 8);

            // Verify notification created for low stock
            const notifRes = await query(
                `SELECT * FROM in_app_notifications 
                 WHERE organization_id = $1 AND entity_id = $2 AND entity_type = 'PART'`,
                [orgAId, partIdA]
            );
            assert.strictEqual(notifRes.rows.length, 1);
            assert.match(notifRes.rows[0].message, /low on stock/i);

            // Another deduction to 6 (still low): should NOT create a duplicate notification
            await apiRequest(`/api/v1/jobs/${jobPendingAId}/parts`, {
                method: 'POST',
                headers: { Authorization: `Bearer ${techTokenA}` },
                body: {
                    partId: partIdA,
                    partName: 'Run Capacitor 45uF',
                    quantity: 2,
                },
            });

            const notifRes2 = await query(
                `SELECT * FROM in_app_notifications 
                 WHERE organization_id = $1 AND entity_id = $2 AND entity_type = 'PART'`,
                [orgAId, partIdA]
            );
            assert.strictEqual(notifRes2.rows.length, 1, 'Idempotency: Low stock alert must not trigger duplicate notification');

            // Restock to 20 (above threshold) -> resets alert state
            await apiRequest(`/api/v1/parts/${partIdA}/restock`, {
                method: 'POST',
                headers: { Authorization: `Bearer ${tokenOrgA}` },
                body: { quantity: 14 },
            });

            // Dip below threshold again to 5 -> should trigger second alert
            await apiRequest(`/api/v1/parts/${partIdA}/adjust`, {
                method: 'POST',
                headers: { Authorization: `Bearer ${tokenOrgA}` },
                body: { newStock: 5, reason: 'Bulk damaged parts' },
            });

            const notifRes3 = await query(
                `SELECT * FROM in_app_notifications 
                 WHERE organization_id = $1 AND entity_id = $2 AND entity_type = 'PART'`,
                [orgAId, partIdA]
            );
            assert.strictEqual(notifRes3.rows.length, 2, 'Should re-notify when stock recovers and drops again');
        });

        test('Consumption report returns total OUT units and exports CSV', async () => {
            const reportRes = await apiRequest('/api/v1/reports/parts-consumption', {
                method: 'GET',
                headers: { Authorization: `Bearer ${tokenOrgA}` },
            });

            assert.strictEqual(reportRes.status, 200);
            assert.ok(reportRes.data.data.items.length >= 1);
            const item = reportRes.data.data.items.find((i) => i.partId === partIdA);
            assert.ok(item.totalQuantityOut >= 2);

            // CSV export
            const csvRes = await apiRequest('/api/v1/reports/parts-consumption?format=csv', {
                method: 'GET',
                headers: { Authorization: `Bearer ${tokenOrgA}` },
            });
            assert.strictEqual(csvRes.status, 200);
            assert.ok(typeof csvRes.data === 'string');
            assert.match(csvRes.data, /Part Code,Part Name/);
            assert.match(csvRes.data, /CAP-45UF/);
        });

        test('Tenant isolation on parts: Org B user cannot view or edit Org A part', async () => {
            const resGet = await apiRequest(`/api/v1/parts/${partIdA}`, {
                method: 'GET',
                headers: { Authorization: `Bearer ${tokenOrgB}` },
            });
            assert.strictEqual(resGet.status, 404);

            const resUpdate = await apiRequest(`/api/v1/parts/${partIdA}`, {
                method: 'PUT',
                headers: { Authorization: `Bearer ${tokenOrgB}` },
                body: { name: 'Hacked Part' },
            });
            assert.strictEqual(resUpdate.status, 404);
        });
    });

    // ==========================================
    // FEATURE 2: EXPENSE MANAGEMENT
    // ==========================================
    describe('Feature 2: Field Expenses & State Machine', () => {
        let categoryId;
        let expensePendingId;

        before(async () => {
            const catRes = await apiRequest('/api/v1/expenses/categories', {
                method: 'GET',
                headers: { Authorization: `Bearer ${tokenOrgA}` },
            });
            categoryId = catRes.data.data[0].id;
        });

        test('Technician submits expense without receipt and without reason -> 400 Bad Request', async () => {
            const res = await apiRequest('/api/v1/expenses', {
                method: 'POST',
                headers: { Authorization: `Bearer ${techTokenA}` },
                body: {
                    categoryId,
                    amount: 350.00,
                    expenseDate: new Date().toISOString().split('T')[0],
                    description: 'Toll plaza charges',
                },
            });
            assert.strictEqual(res.status, 400);
            assert.match(res.data.message, /receipt/i);
        });

        test('Technician submits expense with mandatory reason -> creates PENDING expense', async () => {
            const res = await apiRequest('/api/v1/expenses', {
                method: 'POST',
                headers: { Authorization: `Bearer ${techTokenA}` },
                body: {
                    categoryId,
                    amount: 420.00,
                    expenseDate: new Date().toISOString().split('T')[0],
                    description: 'Fuel for transit to customer site',
                    noReceiptReason: 'Local pump cash invoice slip lost',
                    jobId: jobCompletedAId,
                },
            });

            assert.strictEqual(res.status, 201);
            assert.strictEqual(res.data.data.status, 'PENDING');
            assert.strictEqual(parseFloat(res.data.data.amount), 420);
            assert.strictEqual(res.data.data.technicianId, technicianAId);
            expensePendingId = res.data.data.id;
        });

        test('Admin rejects expense without reason -> 400 Bad Request', async () => {
            const res = await apiRequest(`/api/v1/expenses/${expensePendingId}/reject`, {
                method: 'POST',
                headers: { Authorization: `Bearer ${tokenOrgA}` },
                body: {},
            });
            assert.strictEqual(res.status, 400);
            assert.match(JSON.stringify(res.data), /rejection/i);
        });

        test('Admin rejects with reason -> transitions to REJECTED & notifies technician', async () => {
            const res = await apiRequest(`/api/v1/expenses/${expensePendingId}/reject`, {
                method: 'POST',
                headers: { Authorization: `Bearer ${tokenOrgA}` },
                body: {
                    rejectionReason: 'Exceeds standard daily fuel allowance',
                },
            });

            assert.strictEqual(res.status, 200);
            assert.strictEqual(res.data.data.status, 'REJECTED');
            assert.strictEqual(res.data.data.rejectionReason, 'Exceeds standard daily fuel allowance');

            // Verify notification to technician
            const notifRes = await query(
                `SELECT * FROM in_app_notifications 
                 WHERE user_id = $1 AND entity_id = $2`,
                [techUserA, expensePendingId]
            );
            assert.strictEqual(notifRes.rows.length, 1);
            assert.match(notifRes.rows[0].message, /rejected/i);
        });

        test('State machine rule: REJECTED expense cannot be re-approved (final state)', async () => {
            const res = await apiRequest(`/api/v1/expenses/${expensePendingId}/approve`, {
                method: 'POST',
                headers: { Authorization: `Bearer ${tokenOrgA}` },
            });
            assert.strictEqual(res.status, 400);
            assert.match(res.data.message, /only pending/i);
        });

        test('Admin approves a PENDING expense -> sets approved_by and approved_at', async () => {
            // Create a second pending expense
            const createRes = await apiRequest('/api/v1/expenses', {
                method: 'POST',
                headers: { Authorization: `Bearer ${techTokenA}` },
                body: {
                    categoryId,
                    amount: 150.00,
                    expenseDate: new Date().toISOString().split('T')[0],
                    noReceiptReason: 'Parking ticket without GST',
                },
            });
            const expId = createRes.data.data.id;

            const appRes = await apiRequest(`/api/v1/expenses/${expId}/approve`, {
                method: 'POST',
                headers: { Authorization: `Bearer ${tokenOrgA}` },
            });

            assert.strictEqual(appRes.status, 200);
            assert.strictEqual(appRes.data.data.status, 'APPROVED');
            assert.ok(appRes.data.data.approvedBy);
            assert.ok(appRes.data.data.approvedAt);
        });

        test('Expense financial summary computes totals and matches DB sums', async () => {
            const res = await apiRequest('/api/v1/expenses/summary', {
                method: 'GET',
                headers: { Authorization: `Bearer ${tokenOrgA}` },
            });

            assert.strictEqual(res.status, 200);
            assert.ok(res.data.data.financialComparison);
            assert.strictEqual(res.data.data.statusTotals.approved, 150);
            assert.strictEqual(res.data.data.statusTotals.rejected, 420);
        });

        test('Tenant isolation on expenses: Org B cannot approve or view Org A expenses', async () => {
            const res = await apiRequest(`/api/v1/expenses/${expensePendingId}`, {
                method: 'GET',
                headers: { Authorization: `Bearer ${tokenOrgB}` },
            });
            assert.strictEqual(res.status, 404);

            const resApp = await apiRequest(`/api/v1/expenses/${expensePendingId}/approve`, {
                method: 'POST',
                headers: { Authorization: `Bearer ${tokenOrgB}` },
            });
            assert.strictEqual(resApp.status, 404);
        });
    });

    // ==========================================
    // FEATURE 3: RATINGS & REVIEWS
    // ==========================================
    describe('Feature 3: Job Ratings, Moderation & Public Marketplace', () => {
        let ratingId;

        test('Rating on a job not COMPLETED -> 403 Forbidden', async () => {
            const res = await apiRequest('/api/v1/ratings', {
                method: 'POST',
                headers: { Authorization: `Bearer ${customerTokenA}` },
                body: {
                    jobId: jobPendingAId, // IN_PROGRESS
                    rating: 5,
                    reviewText: 'Great service so far!',
                },
            });

            assert.strictEqual(res.status, 403);
            assert.match(res.data.message, /completed.*job/i);
        });


        test('Customer submits valid 5-star rating on COMPLETED job', async () => {
            const res = await apiRequest('/api/v1/ratings', {
                method: 'POST',
                headers: { Authorization: `Bearer ${customerTokenA}` },
                body: {
                    jobId: jobCompletedAId,
                    rating: 5,
                    reviewText: 'Punctual, clean, and resolved AC cooling promptly.',
                    tags: ['On-time', 'Professional', 'Good quality'],
                },
            });

            assert.strictEqual(res.status, 201);
            assert.strictEqual(res.data.data.rating, 5);
            assert.strictEqual(res.data.data.jobId, jobCompletedAId);
            assert.strictEqual(res.data.data.tags.length, 3);
            ratingId = res.data.data.id;
        });

        test('Duplicate rating on same job throws 409 Conflict', async () => {
            const res = await apiRequest('/api/v1/ratings', {
                method: 'POST',
                headers: { Authorization: `Bearer ${customerTokenA}` },
                body: {
                    jobId: jobCompletedAId,
                    rating: 4,
                    reviewText: 'Second review attempt',
                },
            });

            assert.strictEqual(res.status, 409);
            assert.match(res.data.message, /already been submitted/i);
        });

        test('Admin can add an owner reply within 7-day window', async () => {
            const res = await apiRequest(`/api/v1/ratings/${ratingId}/reply`, {
                method: 'POST',
                headers: { Authorization: `Bearer ${tokenOrgA}` },
                body: {
                    replyText: 'Thank you Amit! We appreciate your trust in Cooling Solutions.',
                },
            });

            assert.strictEqual(res.status, 200);
            assert.strictEqual(res.data.data.ownerReply, 'Thank you Amit! We appreciate your trust in Cooling Solutions.');
            assert.ok(res.data.data.ownerReplyAt);
        });

        test('Owner reply after 7-day cutoff throws 403 Forbidden', async () => {
            // Mock created_at to 10 days ago
            await query(
                `UPDATE job_ratings 
                 SET created_at = NOW() - INTERVAL '10 days' 
                 WHERE id = $1`,
                [ratingId]
            );

            const res = await apiRequest(`/api/v1/ratings/${ratingId}/reply`, {
                method: 'POST',
                headers: { Authorization: `Bearer ${tokenOrgA}` },
                body: {
                    replyText: 'Late reply attempt',
                },
            });

            assert.strictEqual(res.status, 403);
            assert.match(res.data.message, /7 days/i);

            // Restore created_at
            await query(`UPDATE job_ratings SET created_at = NOW() WHERE id = $1`, [ratingId]);
        });

        test('Public marketplace endpoint returns only published reviews with anonymized customer first name', async () => {
            const res = await apiRequest(`/api/v1/marketplace/providers/test-provider-${timestamp}/ratings`);

            assert.strictEqual(res.status, 200);
            assert.strictEqual(res.data.data.stats.totalReviews, 1);
            assert.strictEqual(res.data.data.stats.averageRating, 5.0);
            assert.strictEqual(res.data.data.items.length, 1);

            const pubReview = res.data.data.items[0];
            assert.strictEqual(pubReview.customerName, 'Amit'); // First name only, no PII
            assert.strictEqual(pubReview.rating, 5);
            assert.ok(pubReview.ownerReply);
        });

        test('Moderation: unpublish review hides it from public marketplace immediately', async () => {
            const unpubRes = await apiRequest(`/api/v1/ratings/${ratingId}/unpublish`, {
                method: 'POST',
                headers: { Authorization: `Bearer ${tokenOrgA}` },
            });
            assert.strictEqual(unpubRes.status, 200);

            // Check public marketplace endpoint
            const pubRes = await apiRequest(`/api/v1/marketplace/providers/test-provider-${timestamp}/ratings`);
            assert.strictEqual(pubRes.status, 200);
            assert.strictEqual(pubRes.data.data.items.length, 0, 'Unpublished review must not appear on public endpoint');

            // Re-publish review
            const pubAgainRes = await apiRequest(`/api/v1/ratings/${ratingId}/publish`, {
                method: 'POST',
                headers: { Authorization: `Bearer ${tokenOrgA}` },
            });
            assert.strictEqual(pubAgainRes.status, 200);

            const pubRes2 = await apiRequest(`/api/v1/marketplace/providers/test-provider-${timestamp}/ratings`);
            assert.strictEqual(pubRes2.data.data.items.length, 1, 'Re-published review must reappear on public endpoint');
        });

        test('Tenant isolation on ratings: Org B cannot moderate Org A reviews', async () => {
            const res = await apiRequest(`/api/v1/ratings/${ratingId}/unpublish`, {
                method: 'POST',
                headers: { Authorization: `Bearer ${tokenOrgB}` },
            });
            assert.strictEqual(res.status, 404);
        });
    });
});

const { describe, test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const path = require('path');
const { spawnSync } = require('child_process');
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const app = require('../src/app');
const env = require('../src/config/env');
const { query, closeDbPool } = require('../src/config/db');
const { closeRedisClient } = require('../src/config/redis');
const whatsappCloudClient = require('../src/services/whatsappCloudClient');
const whatsappAccountService = require('../src/services/whatsappAccountService');
const aiToolRegistry = require('../src/services/aiToolRegistry');
const WhatsAppProvider = require('../src/services/providers/whatsappProvider');

let server;
let baseUrl;
let originalFetch;

async function apiRequest(pathName, options = {}) {
    const response = await fetch(`${baseUrl}${pathName}`, {
        method: options.method || 'GET',
        headers: {
            'Content-Type': 'application/json',
            ...(options.headers || {}),
        },
        body: options.body ? JSON.stringify(options.body) : undefined,
    });
    const text = await response.text();
    let json = null;
    try {
        json = JSON.parse(text);
    } catch {
        json = { raw: text };
    }
    return { status: response.status, body: json };
}

function jsonResponse(data, status = 200) {
    return {
        ok: status >= 200 && status < 300,
        status,
        json: async () => data,
        text: async () => JSON.stringify(data),
    };
}

function makeFakeMetaFetch({
    isValid = true,
    expiresAt = Math.floor(Date.now() / 1000) + 3600,
    scopes = ['whatsapp_business_messaging', 'whatsapp_business_management'],
    granularScopes = [{ scope: 'whatsapp_business_messaging', target_ids: ['waba_valid_1'] }],
    phoneNumbers = [{ id: 'pn_valid_1', display_phone_number: '+91 98765 00001' }],
} = {}) {
    return async (url, init = {}) => {
        const u = String(url);
        if (u.startsWith(baseUrl)) {
            return originalFetch(url, init);
        }
        if (u.includes('/debug_token')) {
            return jsonResponse({
                data: {
                    is_valid: isValid,
                    expires_at: expiresAt,
                    scopes,
                    granular_scopes: granularScopes,
                },
            });
        }
        if (u.includes('/phone_numbers')) {
            return jsonResponse({ data: phoneNumbers });
        }
        return jsonResponse({ messages: [{ id: 'wamid.test_1' }] });
    };
}

describe('P0 SECURITY & CORE FIXES', () => {
    let orgId;
    let otherOrgId;
    let customerId;
    let otherCustomerId;
    let invoiceId;
    let quotationId;
    let prevMetaAppId;
    let prevMetaAppSecret;

    before(async () => {
        originalFetch = global.fetch;
        prevMetaAppId = env.WHATSAPP.META_APP_ID;
        prevMetaAppSecret = env.WHATSAPP.META_APP_SECRET;
        env.WHATSAPP.META_APP_ID = 'test_meta_app_id';
        env.WHATSAPP.META_APP_SECRET = 'test_meta_app_secret';
        await new Promise((resolve) => {
            server = http.createServer(app);
            server.listen(0, '127.0.0.1', () => {
                const addr = server.address();
                baseUrl = `http://127.0.0.1:${addr.port}/api/v1`;
                resolve();
            });
        });

        const orgRes = await query(`SELECT id FROM organizations ORDER BY created_at ASC LIMIT 2`);
        orgId = orgRes.rows[0].id;
        otherOrgId = orgRes.rows[1]?.id || crypto.randomUUID();

        const c1 = await query(
            `INSERT INTO customers (organization_id, name, phone, customer_type)
             VALUES ($1, 'P0 Customer 1', '+919800000101', 'residential') RETURNING id`,
            [orgId]
        );
        customerId = c1.rows[0].id;

        const c2 = await query(
            `INSERT INTO customers (organization_id, name, phone, customer_type)
             VALUES ($1, 'P0 Customer 2', '+919800000102', 'residential') RETURNING id`,
            [orgId]
        );
        otherCustomerId = c2.rows[0].id;

        const qRes = await query(
            `INSERT INTO quotations (
                organization_id, customer_id, quotation_number, title,
                subtotal, tax_amount, total_amount, status
             ) VALUES ($1, $2, $3, 'P0 Test Quote', 1000, 180, 1180, 'SENT')
             RETURNING id`,
            [orgId, customerId, `QT-P0-${Date.now()}`]
        );
        quotationId = qRes.rows[0].id;

        const invRes = await query(
            `INSERT INTO invoices (
                organization_id, customer_id, invoice_number,
                subtotal, tax_amount, total_amount, balance_due, status, currency
             ) VALUES ($1, $2, $3, 1000, 180, 1180, 1180, 'PENDING_PAYMENT', 'INR')
             RETURNING id`,
            [orgId, customerId, `INV-P0-${Date.now()}`]
        );
        invoiceId = invRes.rows[0].id;
    });

    after(async () => {
        global.fetch = originalFetch;
        env.WHATSAPP.META_APP_ID = prevMetaAppId;
        env.WHATSAPP.META_APP_SECRET = prevMetaAppSecret;
        if (invoiceId) {
            await query('DELETE FROM invoices WHERE id = $1', [invoiceId]).catch(() => {});
        }
        if (quotationId) {
            await query('DELETE FROM quotations WHERE id = $1', [quotationId]).catch(() => {});
        }
        if (customerId) {
            await query('DELETE FROM customers WHERE id = $1', [customerId]).catch(() => {});
        }
        if (otherCustomerId) {
            await query('DELETE FROM customers WHERE id = $1', [otherCustomerId]).catch(() => {});
        }
        if (server) {
            await new Promise((resolve) => server.close(resolve));
        }
        await closeRedisClient().catch(() => {});
        await closeDbPool().catch(() => {});
    });

    test('1. Consolidated sendInteractiveButtons supports both bodyText and body conventions', async () => {
        const payloads = [];
        global.fetch = async (url, init) => {
            if (String(url).startsWith(baseUrl)) return originalFetch(url, init);
            payloads.push(JSON.parse(init.body));
            return jsonResponse({ messages: [{ id: 'wamid.btn_1' }] });
        };

        await whatsappCloudClient.sendInteractiveButtons({
            phoneNumberId: 'pn_1',
            accessToken: 'tok_1',
            to: '+919800000101',
            headerText: 'Confirm',
            bodyText: 'Proceed with booking?',
            footerText: 'OpsPilot',
            buttons: [{ id: 'yes', title: 'Yes' }],
        });

        await whatsappCloudClient.sendInteractiveButtons({
            phoneNumberId: 'pn_1',
            accessToken: 'tok_1',
            to: '+919800000101',
            body: 'Legacy body convention',
            buttons: [{ id: 'ok', title: 'OK' }],
        });

        assert.equal(payloads.length, 2);
        assert.equal(payloads[0].interactive.body.text, 'Proceed with booking?');
        assert.equal(payloads[0].interactive.header.text, 'Confirm');
        assert.equal(payloads[0].interactive.footer.text, 'OpsPilot');
        assert.equal(payloads[1].interactive.body.text, 'Legacy body convention');
        assert.equal(payloads[1].interactive.header, undefined);
    });

    test('2a. Rejects invalid Meta access token', async () => {
        global.fetch = makeFakeMetaFetch({ isValid: false });
        await assert.rejects(
            () =>
                whatsappAccountService.verifyMetaTokenAndOwnership({
                    accessToken: 'bad_tok',
                    wabaId: 'waba_valid_1',
                    phoneNumberId: 'pn_valid_1',
                    forceVerify: true,
                }),
            (err) => err.statusCode === 400 && /invalid/i.test(err.message)
        );
    });

    test('2b. Rejects expired Meta access token', async () => {
        global.fetch = makeFakeMetaFetch({
            isValid: true,
            expiresAt: Math.floor(Date.now() / 1000) - 60,
        });
        await assert.rejects(
            () =>
                whatsappAccountService.verifyMetaTokenAndOwnership({
                    accessToken: 'exp_tok',
                    wabaId: 'waba_valid_1',
                    phoneNumberId: 'pn_valid_1',
                    forceVerify: true,
                }),
            (err) => err.statusCode === 400 && /expired/i.test(err.message)
        );
    });

    test('2c. Rejects Meta token missing WhatsApp permissions', async () => {
        global.fetch = makeFakeMetaFetch({
            isValid: true,
            scopes: ['public_profile'],
        });
        await assert.rejects(
            () =>
                whatsappAccountService.verifyMetaTokenAndOwnership({
                    accessToken: 'no_perm_tok',
                    wabaId: 'waba_valid_1',
                    phoneNumberId: 'pn_valid_1',
                    forceVerify: true,
                }),
            (err) => err.statusCode === 400 && /permissions/i.test(err.message)
        );
    });

    test('2d. Rejects WABA ownership mismatch', async () => {
        global.fetch = makeFakeMetaFetch({
            isValid: true,
            granularScopes: [{ scope: 'whatsapp_business_messaging', target_ids: ['waba_other'] }],
        });
        await assert.rejects(
            () =>
                whatsappAccountService.verifyMetaTokenAndOwnership({
                    accessToken: 'wrong_waba_tok',
                    wabaId: 'waba_valid_1',
                    phoneNumberId: 'pn_valid_1',
                    forceVerify: true,
                }),
            (err) => err.statusCode === 400 && /WABA ID/i.test(err.message)
        );
    });

    test('2e. Rejects Phone Number ID mismatch under WABA', async () => {
        global.fetch = makeFakeMetaFetch({
            isValid: true,
            phoneNumbers: [{ id: 'pn_other', display_phone_number: '+91 98765 99999' }],
        });
        await assert.rejects(
            () =>
                whatsappAccountService.verifyMetaTokenAndOwnership({
                    accessToken: 'wrong_pn_tok',
                    wabaId: 'waba_valid_1',
                    phoneNumberId: 'pn_valid_1',
                    forceVerify: true,
                }),
            (err) => err.statusCode === 400 && /Phone Number ID/i.test(err.message)
        );
    });

    test('2f. Accepts valid Meta token, WABA ownership, and Phone Number ID', async () => {
        global.fetch = makeFakeMetaFetch();
        const result = await whatsappAccountService.verifyMetaTokenAndOwnership({
            accessToken: 'good_tok',
            wabaId: 'waba_valid_1',
            phoneNumberId: 'pn_valid_1',
            forceVerify: true,
        });
        assert.equal(result.verified, true);
        assert.equal(result.wabaId, 'waba_valid_1');
        assert.equal(result.phoneNumberId, 'pn_valid_1');
    });

    test('3a. Portal token is rejected by normal user authenticate middleware', async () => {
        const url = aiToolRegistry.createExpiringPortalLink({
            type: 'invoice',
            id: invoiceId,
            organizationId: orgId,
            customerId,
        });
        const token = new URL(url).searchParams.get('token');
        assert.ok(token);

        const res = await apiRequest('/whatsapp/account', {
            headers: { Authorization: `Bearer ${token}` },
        });
        assert.equal(res.status, 401);
    });

    test('3b. Portal verification rejects expired token', async () => {
        const url = aiToolRegistry.createExpiringPortalLink({
            type: 'invoice',
            id: invoiceId,
            organizationId: orgId,
            customerId,
            expiresIn: '-10s',
        });
        const token = new URL(url).searchParams.get('token');
        const res = await apiRequest(`/whatsapp/portal-link/invoice/${invoiceId}?token=${encodeURIComponent(token)}`);
        assert.equal(res.status, 401);
    });

    test('3c. Portal verification rejects wrong audience', async () => {
        const badAudToken = jwt.sign(
            {
                tokenPurpose: 'WHATSAPP_PORTAL_LINK',
                scope: 'whatsapp_invoice',
                id: invoiceId,
                organizationId: orgId,
                customerId,
            },
            aiToolRegistry._getPortalLinkSecret(),
            { audience: 'wrong_audience', expiresIn: '5m' }
        );
        const res = await apiRequest(
            `/whatsapp/portal-link/invoice/${invoiceId}?token=${encodeURIComponent(badAudToken)}`
        );
        assert.equal(res.status, 401);
    });

    test('3d. Portal verification rejects wrong scope', async () => {
        const url = aiToolRegistry.createExpiringPortalLink({
            type: 'quotation',
            id: invoiceId,
            organizationId: orgId,
            customerId,
        });
        const token = new URL(url).searchParams.get('token');
        const res = await apiRequest(`/whatsapp/portal-link/invoice/${invoiceId}?token=${encodeURIComponent(token)}`);
        assert.equal(res.status, 403);
    });

    test('3e. Portal verification rejects wrong resource id', async () => {
        const url = aiToolRegistry.createExpiringPortalLink({
            type: 'invoice',
            id: invoiceId,
            organizationId: orgId,
            customerId,
        });
        const token = new URL(url).searchParams.get('token');
        const res = await apiRequest(
            `/whatsapp/portal-link/invoice/${crypto.randomUUID()}?token=${encodeURIComponent(token)}`
        );
        assert.equal(res.status, 403);
    });

    test('3f. Portal verification rejects wrong organization or customer ownership', async () => {
        const wrongCustUrl = aiToolRegistry.createExpiringPortalLink({
            type: 'invoice',
            id: invoiceId,
            organizationId: orgId,
            customerId: otherCustomerId,
        });
        const wrongCustToken = new URL(wrongCustUrl).searchParams.get('token');
        const r1 = await apiRequest(
            `/whatsapp/portal-link/invoice/${invoiceId}?token=${encodeURIComponent(wrongCustToken)}`
        );
        assert.equal(r1.status, 404);

        const wrongOrgUrl = aiToolRegistry.createExpiringPortalLink({
            type: 'quotation',
            id: quotationId,
            organizationId: otherOrgId,
            customerId,
        });
        const wrongOrgToken = new URL(wrongOrgUrl).searchParams.get('token');
        const r2 = await apiRequest(
            `/whatsapp/portal-link/quotation/${quotationId}?token=${encodeURIComponent(wrongOrgToken)}`
        );
        assert.equal(r2.status, 404);
    });

    test('3g. Valid customer portal links verify invoice and quotation ownership', async () => {
        const invUrl = aiToolRegistry.createExpiringPortalLink({
            type: 'invoice',
            id: invoiceId,
            organizationId: orgId,
            customerId,
        });
        const invToken = new URL(invUrl).searchParams.get('token');
        const invRes = await apiRequest(
            `/whatsapp/portal-link/invoice/${invoiceId}?token=${encodeURIComponent(invToken)}`
        );
        assert.equal(invRes.status, 200);
        assert.equal(invRes.body.data.resourceType, 'invoice');
        assert.equal(invRes.body.data.resource.id, invoiceId);

        const qtUrl = aiToolRegistry.createExpiringPortalLink({
            type: 'quotation',
            id: quotationId,
            organizationId: orgId,
            customerId,
        });
        const qtToken = new URL(qtUrl).searchParams.get('token');
        const qtRes = await apiRequest(
            `/whatsapp/portal-link/quotation/${quotationId}?token=${encodeURIComponent(qtToken)}`
        );
        assert.equal(qtRes.status, 200);
        assert.equal(qtRes.body.data.resourceType, 'quotation');
        assert.equal(qtRes.body.data.resource.id, quotationId);
    });

    // =========================================================================
    // P0.1 SECURITY HARDENING TESTS (MOCKED META API & ENV ENFORCEMENT)
    // Note: These tests mock global.fetch for Meta Graph API; live Meta API
    // verification requires real META_APP_ID, META_APP_SECRET, and WABA tokens.
    // =========================================================================

    test('4a. Manual connectAccount cannot bypass Meta verification and invalid token prevents DB writes', async () => {
        const prevDemo = env.NOTIFICATIONS.DEMO_MODE;
        env.NOTIFICATIONS.DEMO_MODE = false;
        global.fetch = makeFakeMetaFetch({ isValid: false });

        try {
            const ownerRes = await apiRequest('/auth/demo-login', {
                method: 'POST',
                body: { demoKey: 'role_owner' },
            });
            const ownerToken = ownerRes.body.data.accessToken;
            const ownerOrgId = ownerRes.body.data.organization.id;

            await query('DELETE FROM organization_whatsapp_accounts WHERE organization_id = $1', [ownerOrgId]);

            const res = await apiRequest('/whatsapp/connect', {
                method: 'POST',
                headers: { Authorization: `Bearer ${ownerToken}` },
                body: {
                    wabaId: 'waba_forged_1',
                    phoneNumberId: 'pn_forged_1',
                    accessToken: 'invalid_manual_token',
                },
            });
            assert.equal(res.status, 400);

            const dbCheck = await query(
                'SELECT COUNT(*)::int AS cnt FROM organization_whatsapp_accounts WHERE organization_id = $1',
                [ownerOrgId]
            );
            assert.equal(dbCheck.rows[0].cnt, 0);
        } finally {
            env.NOTIFICATIONS.DEMO_MODE = prevDemo;
        }
    });

    test('4b. Cross-organization WABA conflict is rejected (409)', async () => {
        const prevDemo = env.NOTIFICATIONS.DEMO_MODE;
        env.NOTIFICATIONS.DEMO_MODE = false;
        try {
            const [owner1Res, owner2Res] = await Promise.all([
                apiRequest('/auth/demo-login', { method: 'POST', body: { demoKey: 'role_owner' } }),
                apiRequest('/auth/demo-login', { method: 'POST', body: { demoKey: 'solar' } }),
            ]);
            const org1Token = owner1Res.body.data.accessToken;
            const org1Id = owner1Res.body.data.organization.id;
            const org2Token = owner2Res.body.data.accessToken;
            const org2Id = owner2Res.body.data.organization.id;

            await query(
                'DELETE FROM organization_whatsapp_accounts WHERE organization_id = ANY($1::uuid[])',
                [[org1Id, org2Id]]
            );

            global.fetch = makeFakeMetaFetch({
                isValid: true,
                granularScopes: [{ scope: 'whatsapp_business_messaging', target_ids: ['waba_shared_900'] }],
                phoneNumbers: [
                    { id: 'pn_org1_900', display_phone_number: '+91 90000 00001' },
                    { id: 'pn_org2_900', display_phone_number: '+91 90000 00002' },
                ],
            });

            const r1 = await apiRequest('/whatsapp/connect', {
                method: 'POST',
                headers: { Authorization: `Bearer ${org1Token}` },
                body: {
                    wabaId: 'waba_shared_900',
                    phoneNumberId: 'pn_org1_900',
                    accessToken: 'valid_tok_1',
                },
            });
            assert.equal(r1.status, 200);

            const r2 = await apiRequest('/whatsapp/connect', {
                method: 'POST',
                headers: { Authorization: `Bearer ${org2Token}` },
                body: {
                    wabaId: 'waba_shared_900',
                    phoneNumberId: 'pn_org2_900',
                    accessToken: 'valid_tok_2',
                },
            });
            assert.equal(r2.status, 409);

            await query(
                'DELETE FROM organization_whatsapp_accounts WHERE organization_id = ANY($1::uuid[])',
                [[org1Id, org2Id]]
            );
        } finally {
            env.NOTIFICATIONS.DEMO_MODE = prevDemo;
        }
    });

    test('4c. Concurrent duplicate WABA connection attempts allow only one organization', async () => {
        const prevDemo = env.NOTIFICATIONS.DEMO_MODE;
        env.NOTIFICATIONS.DEMO_MODE = false;
        try {
            const [owner1Res, owner2Res] = await Promise.all([
                apiRequest('/auth/demo-login', { method: 'POST', body: { demoKey: 'role_owner' } }),
                apiRequest('/auth/demo-login', { method: 'POST', body: { demoKey: 'solar' } }),
            ]);
            const org1Token = owner1Res.body.data.accessToken;
            const org1Id = owner1Res.body.data.organization.id;
            const org2Token = owner2Res.body.data.accessToken;
            const org2Id = owner2Res.body.data.organization.id;

            await query(
                'DELETE FROM organization_whatsapp_accounts WHERE organization_id = ANY($1::uuid[])',
                [[org1Id, org2Id]]
            );

            global.fetch = makeFakeMetaFetch({
                isValid: true,
                granularScopes: [{ scope: 'whatsapp_business_messaging', target_ids: ['waba_race_777'] }],
                phoneNumbers: [
                    { id: 'pn_race_1', display_phone_number: '+91 90000 00011' },
                    { id: 'pn_race_2', display_phone_number: '+91 90000 00012' },
                ],
            });

            const [r1, r2] = await Promise.all([
                apiRequest('/whatsapp/connect', {
                    method: 'POST',
                    headers: { Authorization: `Bearer ${org1Token}` },
                    body: { wabaId: 'waba_race_777', phoneNumberId: 'pn_race_1', accessToken: 'tok_r1' },
                }),
                apiRequest('/whatsapp/connect', {
                    method: 'POST',
                    headers: { Authorization: `Bearer ${org2Token}` },
                    body: { wabaId: 'waba_race_777', phoneNumberId: 'pn_race_2', accessToken: 'tok_r2' },
                }),
            ]);

            const statuses = [r1.status, r2.status].sort((a, b) => a - b);
            assert.deepStrictEqual(statuses, [200, 409]);

            await query(
                'DELETE FROM organization_whatsapp_accounts WHERE organization_id = ANY($1::uuid[])',
                [[org1Id, org2Id]]
            );
        } finally {
            env.NOTIFICATIONS.DEMO_MODE = prevDemo;
        }
    });

    test('4d. Rejects empty granular_scopes, missing target_ids, and wrong target_ids', async () => {
        global.fetch = makeFakeMetaFetch({ isValid: true, granularScopes: [] });
        await assert.rejects(
            () =>
                whatsappCloudClient.verifyWabaOwnership({
                    accessToken: 'tok',
                    wabaId: 'waba_valid_1',
                    phoneNumberId: 'pn_valid_1',
                }),
            (err) => err.statusCode === 403 && /granular_scopes/i.test(err.message)
        );

        global.fetch = makeFakeMetaFetch({
            isValid: true,
            granularScopes: [{ scope: 'whatsapp_business_messaging' }],
        });
        await assert.rejects(
            () =>
                whatsappCloudClient.verifyWabaOwnership({
                    accessToken: 'tok',
                    wabaId: 'waba_valid_1',
                    phoneNumberId: 'pn_valid_1',
                }),
            (err) => err.statusCode === 403 && /granular_scopes/i.test(err.message)
        );

        global.fetch = makeFakeMetaFetch({
            isValid: true,
            granularScopes: [{ scope: 'whatsapp_business_messaging', target_ids: ['waba_wrong'] }],
        });
        await assert.rejects(
            () =>
                whatsappCloudClient.verifyWabaOwnership({
                    accessToken: 'tok',
                    wabaId: 'waba_valid_1',
                    phoneNumberId: 'pn_valid_1',
                }),
            (err) => err.statusCode === 403 && /not authorized/i.test(err.message)
        );
    });

    test('4e. Meta debug_token timeout, OAuth timeout, 5xx response, and malformed JSON fail closed', async () => {
        global.fetch = async (url, init) => {
            if (String(url).startsWith(baseUrl)) return originalFetch(url, init);
            const abortErr = new Error('The operation was aborted');
            abortErr.name = 'AbortError';
            throw abortErr;
        };

        await assert.rejects(
            () =>
                whatsappCloudClient.verifyWabaOwnership({
                    accessToken: 'tok',
                    wabaId: 'waba_1',
                    phoneNumberId: 'pn_1',
                }),
            (err) => err.statusCode === 504 && /timed out/i.test(err.message)
        );

        await assert.rejects(
            () => whatsappCloudClient.exchangeEmbeddedSignupCode({ code: 'auth_code_1' }),
            (err) => err.statusCode === 504 && /timed out/i.test(err.message)
        );

        global.fetch = async (url, init) => {
            if (String(url).startsWith(baseUrl)) return originalFetch(url, init);
            return jsonResponse({ error: { message: 'Meta Internal Error' } }, 500);
        };
        await assert.rejects(
            () =>
                whatsappCloudClient.verifyWabaOwnership({
                    accessToken: 'tok',
                    wabaId: 'waba_1',
                    phoneNumberId: 'pn_1',
                }),
            (err) => err.statusCode === 502
        );

        global.fetch = async (url, init) => {
            if (String(url).startsWith(baseUrl)) return originalFetch(url, init);
            return {
                ok: true,
                status: 200,
                json: async () => {
                    throw new SyntaxError('Unexpected token < in JSON');
                },
            };
        };
        await assert.rejects(
            () =>
                whatsappCloudClient.verifyWabaOwnership({
                    accessToken: 'tok',
                    wabaId: 'waba_1',
                    phoneNumberId: 'pn_1',
                }),
            (err) => err.code === 'META_MALFORMED_JSON'
        );
        await assert.rejects(
            () => whatsappCloudClient.exchangeEmbeddedSignupCode({ code: 'auth_code_1' }),
            (err) => err.code === 'META_MALFORMED_JSON'
        );
    });

    test('4f. Failed portal verification returns no sensitive invoice/quotation data', async () => {
        const res = await apiRequest(`/whatsapp/portal-link/invoice/${invoiceId}?token=tampered.jwt.token`);
        assert.equal(res.status, 401);
        assert.equal(res.body.data, undefined);
        assert.equal(res.body.resource, undefined);
    });

    test('4g. Production DEMO_MODE cannot bypass verification and WhatsAppProvider never returns mock success', async () => {
        const prevNodeEnv = env.NODE_ENV;
        const prevDemo = env.NOTIFICATIONS.DEMO_MODE;
        env.NODE_ENV = 'production';
        env.NOTIFICATIONS.DEMO_MODE = true;

        try {
            global.fetch = makeFakeMetaFetch({ isValid: false });
            await assert.rejects(
                () =>
                    whatsappAccountService.verifyMetaTokenAndOwnership({
                        accessToken: 'bad_tok',
                        wabaId: 'waba_1',
                        phoneNumberId: 'pn_1',
                    }),
                (err) => err.statusCode === 400 && /invalid/i.test(err.message)
            );

            const provider = new WhatsAppProvider();
            const sendRes = await provider.send({
                recipient: '+919800000101',
                body: 'Hello',
                metadata: { organizationId: orgId },
            });
            assert.equal(sendRes.success, false);
            assert.notEqual(sendRes.status, 'MOCK_SENT');
        } finally {
            env.NODE_ENV = prevNodeEnv;
            env.NOTIFICATIONS.DEMO_MODE = prevDemo;
        }
    });

    test('4h. env.js rejects implicit production without NODE_ENV and enforces Meta vars when WhatsApp enabled', () => {
        const projectRoot = path.resolve(__dirname, '..');
        const baseProdEnv = {
            PATH: process.env.PATH,
            NODE_ENV: 'production',
            JWT_ACCESS_SECRET: 'prod_strong_access_secret_value_123456',
            JWT_REFRESH_SECRET: 'prod_strong_refresh_secret_value_123456',
            DATABASE_URL: 'postgresql://user:pass@db.example.com:5432/opspilot_prod',
            REDIS_URL: 'redis://redis.example.com:6379',
            CLIENT_URL: 'https://app.opspilot.example.com',
            RAZORPAY_KEY_ID: 'rzp_live_1234567890',
            RAZORPAY_KEY_SECRET: 'rzp_live_secret_1234567890',
            GATEWAY_ENCRYPTION_KEY: '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
            RAZORPAY_SUBSCRIPTION_WEBHOOK_SECRET: 'prod_sub_webhook_secret_at_least_24_chars',
        };

        const implicitProc = spawnSync('node', ['-e', "require('./src/config/env')"], {
            cwd: projectRoot,
            env: {
                PATH: process.env.PATH,
                CLIENT_URL: 'https://app.opspilot.example.com',
                DATABASE_URL: 'postgresql://user:pass@db.example.com:5432/opspilot_prod',
            },
            encoding: 'utf8',
        });
        assert.notEqual(implicitProc.status, 0);
        assert.match(implicitProc.stderr, /NODE_ENV/i);

        const missingMetaProc = spawnSync('node', ['-e', "require('./src/config/env')"], {
            cwd: projectRoot,
            env: { ...baseProdEnv, WHATSAPP_ENABLED: 'true' },
            encoding: 'utf8',
        });
        assert.notEqual(missingMetaProc.status, 0);
        assert.match(missingMetaProc.stderr, /META_APP_ID/i);

        const validMetaProc = spawnSync('node', ['-e', "const e = require('./src/config/env'); if (e.NOTIFICATIONS.DEMO_MODE) process.exit(2);"], {
            cwd: projectRoot,
            env: {
                ...baseProdEnv,
                WHATSAPP_ENABLED: 'true',
                NOTIFICATION_DEMO_MODE: 'true',
                META_APP_ID: 'app_123',
                META_APP_SECRET: 'secret_123',
                META_WEBHOOK_VERIFY_TOKEN: 'verify_123',
            },
            encoding: 'utf8',
        });
        assert.equal(validMetaProc.status, 0, validMetaProc.stderr);
    });
});

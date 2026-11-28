const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('crypto');
const env = require('../src/config/env');
const { query, closeDbPool } = require('../src/config/db');
const { closeRedisClient } = require('../src/config/redis');
const { encryptGatewaySecret } = require('../src/utils/gatewayEncryption');
const aiIntentService = require('../src/services/aiIntentService');
const whatsappConversationEngine = require('../src/services/whatsappConversationEngine');
const { CONVERSATION_STATES } = require('../src/services/whatsappConversationEngine');

describe('STEP 7 — STATEFUL CUSTOMER CONVERSATION ENGINE', () => {
    let orgId;
    let orgName;
    let accountId;
    let convId;
    let customerId;
    let serviceId;
    let prevDemoMode;

    before(async () => {
        prevDemoMode = env.NOTIFICATIONS.DEMO_MODE;
        env.NOTIFICATIONS.DEMO_MODE = true;
        if (!process.env.GATEWAY_ENCRYPTION_KEY && !env.GATEWAY_ENCRYPTION_KEY) {
            process.env.GATEWAY_ENCRYPTION_KEY = crypto.randomBytes(32).toString('hex');
        }

        const orgRes = await query(`SELECT id, name, business_type_id FROM organizations LIMIT 1`);
        orgId = orgRes.rows[0].id;
        orgName = orgRes.rows[0].name;

        const svcRes = await query(
            `SELECT id, name, base_price FROM services WHERE business_type_id = $1 AND is_active = true LIMIT 1`,
            [orgRes.rows[0].business_type_id]
        );
        serviceId = svcRes.rows[0].id;

        await query('DELETE FROM whatsapp_messages WHERE organization_id = $1', [orgId]);
        await query('DELETE FROM whatsapp_conversations WHERE organization_id = $1', [orgId]);
        await query('DELETE FROM organization_whatsapp_accounts WHERE organization_id = $1', [orgId]);

        const accRes = await query(
            `INSERT INTO organization_whatsapp_accounts (
                organization_id, waba_id, phone_number_id, encrypted_access_token, status
             ) VALUES ($1, 'waba_step7', 'pn_step7', $2, 'CONNECTED')
             RETURNING id`,
            [orgId, encryptGatewaySecret('step7_tok')]
        );
        accountId = accRes.rows[0].id;

        const custRes = await query(
            `INSERT INTO customers (organization_id, name, phone, customer_type)
             VALUES ($1, 'Step7 Customer', '+91 98777 66554', 'residential')
             RETURNING id`,
            [orgId]
        );
        customerId = custRes.rows[0].id;

        const convRes = await query(
            `INSERT INTO whatsapp_conversations (
                organization_id, whatsapp_account_id, customer_id, customer_phone, state
             ) VALUES ($1, $2, $3, '919877766554', 'INITIAL')
             RETURNING id`,
            [orgId, accountId, customerId]
        );
        convId = convRes.rows[0].id;
    });

    after(async () => {
        env.NOTIFICATIONS.DEMO_MODE = prevDemoMode;
        await query(`DELETE FROM service_requests WHERE organization_id = $1 AND customer_id = $2`, [orgId, customerId]);
        await query('DELETE FROM whatsapp_messages WHERE organization_id = $1', [orgId]);
        await query('DELETE FROM whatsapp_conversations WHERE organization_id = $1', [orgId]);
        await query('DELETE FROM organization_whatsapp_accounts WHERE organization_id = $1', [orgId]);
        await query('DELETE FROM customers WHERE id = $1', [customerId]);
        await closeDbPool().catch(() => {});
        await closeRedisClient().catch(() => {});
    });

    async function getConv() {
        const res = await query(`SELECT * FROM whatsapp_conversations WHERE id = $1`, [convId]);
        return res.rows[0];
    }

    test('Detects Gujarati, Hindi, and English and classifies Step 7 intents + localized UNKNOWN menu', async () => {
        const services = [{ id: serviceId, name: 'AC General Service', basePrice: 499 }];
        assert.strictEqual(aiIntentService.detectLanguage('નમસ્તે મારે સર્વિસ બુક કરવી છે'), 'gu');
        assert.strictEqual(aiIntentService.detectLanguage('नमस्ते मुझे सर्विस बुक करनी है'), 'hi');
        assert.strictEqual(aiIntentService.detectLanguage('Hello I want to reschedule'), 'en');

        assert.strictEqual(aiIntentService.classifyRuleBased('Reschedule my booking', services).intent, 'RESCHEDULE_BOOKING');
        assert.strictEqual(aiIntentService.classifyRuleBased('Cancel my booking', services).intent, 'CANCEL_BOOKING');
        assert.strictEqual(aiIntentService.classifyRuleBased('Where is technician?', services).intent, 'TECHNICIAN_TRACKING');
        assert.strictEqual(aiIntentService.classifyRuleBased('What services offered?', services).intent, 'SERVICE_INFORMATION');

        const guUnknown = await whatsappConversationEngine.handleStatefulTurn({
            account: { organization_id: orgId },
            conversation: await getConv(),
            text: 'અજય',
            availableServices: services,
            orgName,
            customerPhone: '919877766554',
            intentResult: { intent: 'UNKNOWN', language: 'gu' },
        });
        assert.strictEqual(guUnknown.state, CONVERSATION_STATES.INITIAL);
        assert.match(guUnknown.reply, /સર્વિસ બુક કરો/);
    });

    test('Multi-step booking persists states in PostgreSQL, handles incomplete replies, and creates booking on YES', async () => {
        const services = [{ id: serviceId, name: 'AC General Service', basePrice: 499 }];
        const account = { organization_id: orgId };

        // Step 1: Start booking without specifying service -> SERVICE_SELECTION
        let turn = await whatsappConversationEngine.handleStatefulTurn({
            account,
            conversation: await getConv(),
            text: 'I want to book',
            availableServices: services,
            orgName,
            customerPhone: '919877766554',
            intentResult: { intent: 'CREATE_BOOKING', slots: {}, language: 'en' },
        });
        assert.strictEqual(turn.state, CONVERSATION_STATES.SERVICE_SELECTION);

        // Incomplete/invalid reply stays in SERVICE_SELECTION
        turn = await whatsappConversationEngine.handleStatefulTurn({
            account,
            conversation: await getConv(),
            text: '99',
            availableServices: services,
            orgName,
            customerPhone: '919877766554',
        });
        assert.strictEqual(turn.state, CONVERSATION_STATES.SERVICE_SELECTION);

        // Valid selection "1" -> LOCATION_REQUIRED (since customer_id is already linked, skips CUSTOMER_DETAILS)
        turn = await whatsappConversationEngine.handleStatefulTurn({
            account,
            conversation: await getConv(),
            text: '1',
            availableServices: services,
            orgName,
            customerPhone: '919877766554',
        });
        assert.strictEqual(turn.state, CONVERSATION_STATES.LOCATION_REQUIRED);

        // Provide address -> DATE_SELECTION
        turn = await whatsappConversationEngine.handleStatefulTurn({
            account,
            conversation: await getConv(),
            text: '12 MG Road, Ahmedabad',
            availableServices: services,
            orgName,
            customerPhone: '919877766554',
        });
        assert.strictEqual(turn.state, CONVERSATION_STATES.DATE_SELECTION);

        // Provide date -> TIME_SELECTION
        turn = await whatsappConversationEngine.handleStatefulTurn({
            account,
            conversation: await getConv(),
            text: 'tomorrow',
            availableServices: services,
            orgName,
            customerPhone: '919877766554',
        });
        assert.strictEqual(turn.state, CONVERSATION_STATES.TIME_SELECTION);

        // Provide time -> CONFIRMATION_REQUIRED
        turn = await whatsappConversationEngine.handleStatefulTurn({
            account,
            conversation: await getConv(),
            text: 'morning',
            availableServices: services,
            orgName,
            customerPhone: '919877766554',
        });
        assert.strictEqual(turn.state, CONVERSATION_STATES.CONFIRMATION_REQUIRED);

        // Confirm YES -> BOOKING_COMPLETED
        turn = await whatsappConversationEngine.handleStatefulTurn({
            account,
            conversation: await getConv(),
            text: 'YES',
            availableServices: services,
            orgName,
            customerPhone: '919877766554',
        });
        assert.strictEqual(turn.state, CONVERSATION_STATES.BOOKING_COMPLETED);
        assert.ok(turn.requestNumber);
    });

    test('Session expiry resets mid-flow state and RESCHEDULE / CANCEL work on active bookings', async () => {
        const services = [{ id: serviceId, name: 'AC General Service', basePrice: 499 }];
        const account = { organization_id: orgId };

        // Simulate expired DATE_SELECTION session
        await query(
            `UPDATE whatsapp_conversations
             SET state = 'DATE_SELECTION', expires_at = NOW() - INTERVAL '5 minutes'
             WHERE id = $1`,
            [convId]
        );
        const expiredTurn = await whatsappConversationEngine.handleStatefulTurn({
            account,
            conversation: await getConv(),
            text: 'hi',
            availableServices: services,
            orgName,
            customerPhone: '919877766554',
            intentResult: { intent: 'GREETING', language: 'en' },
        });
        assert.strictEqual(expiredTurn.state, CONVERSATION_STATES.INITIAL);
        assert.match(expiredTurn.reply, /expired/i);

        // Reschedule active booking
        const resched = await whatsappConversationEngine.handleStatefulTurn({
            account,
            conversation: await getConv(),
            text: 'Reschedule tomorrow at 15:00',
            availableServices: services,
            orgName,
            customerPhone: '919877766554',
            intentResult: { intent: 'RESCHEDULE_BOOKING', language: 'en' },
        });
        assert.match(resched.reply, /rescheduled/i);

        // Cancel active booking
        const cancelled = await whatsappConversationEngine.handleStatefulTurn({
            account,
            conversation: await getConv(),
            text: 'Cancel my booking',
            availableServices: services,
            orgName,
            customerPhone: '919877766554',
            intentResult: { intent: 'CANCEL_BOOKING', language: 'en' },
        });
        assert.strictEqual(cancelled.state, CONVERSATION_STATES.RESOLVED);
        assert.match(cancelled.reply, /cancelled/i);
    });
});

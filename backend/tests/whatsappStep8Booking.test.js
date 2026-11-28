const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('crypto');
const env = require('../src/config/env');
const { query, closeDbPool } = require('../src/config/db');
const { closeRedisClient } = require('../src/config/redis');
const { encryptGatewaySecret } = require('../src/utils/gatewayEncryption');
const whatsappConversationEngine = require('../src/services/whatsappConversationEngine');
const { CONVERSATION_STATES } = require('../src/services/whatsappConversationEngine');
const { getBookingFieldsForBusiness } = require('../src/config/whatsappBookingFields');

const ALL_8_BUSINESS_ANSWERS = {
    ac_hvac: { ac_type: 'Split AC', capacity: '1.5 Ton', issue: 'Not cooling', service_mode: 'Repair' },
    solar: { system_capacity: '5 kW', service_mode: 'Repair', site_location: 'Rooftop Residential' },
    ro_water_purifier: { brand: 'Kent', model: 'Grand Plus', water_issue: 'Low flow' },
    cctv_security: { camera_count: '4 cameras', service_mode: 'Installation' },
    appliance_repair: { appliance_type: 'Washing Machine', brand: 'LG', issue: 'Spin error' },
    plumbing: { plumbing_type: 'Leakage', issue_details: 'Kitchen sink pipe leaking' },
    electrical: { electrical_problem: 'MCB tripping', required_service: 'MCB replacement' },
    cleaning: { property_type: '2 BHK Apartment', area: '1100 sq ft', cleaning_type: 'Deep Cleaning' },
};

describe('STEP 8 — WHATSAPP AUTOMATED SERVICE BOOKING (ALL 8 BUSINESS VERTICALS)', () => {
    let prevDemoMode;
    const createdAccountOrgIds = [];
    const createdCustomerIds = [];
    const createdRequestIds = [];
    const createdTechIds = [];

    before(async () => {
        prevDemoMode = env.NOTIFICATIONS.DEMO_MODE;
        env.NOTIFICATIONS.DEMO_MODE = true;
        if (!process.env.GATEWAY_ENCRYPTION_KEY && !env.GATEWAY_ENCRYPTION_KEY) {
            process.env.GATEWAY_ENCRYPTION_KEY = crypto.randomBytes(32).toString('hex');
        }
    });

    after(async () => {
        env.NOTIFICATIONS.DEMO_MODE = prevDemoMode;
        if (createdRequestIds.length > 0) {
            await query(`DELETE FROM service_requests WHERE id = ANY($1::uuid[])`, [createdRequestIds]);
        }
        if (createdAccountOrgIds.length > 0) {
            await query(`DELETE FROM whatsapp_messages WHERE organization_id = ANY($1::uuid[])`, [createdAccountOrgIds]);
            await query(`DELETE FROM whatsapp_conversations WHERE organization_id = ANY($1::uuid[])`, [createdAccountOrgIds]);
            await query(`DELETE FROM organization_whatsapp_accounts WHERE organization_id = ANY($1::uuid[])`, [createdAccountOrgIds]);
        }
        if (createdCustomerIds.length > 0) {
            await query(`DELETE FROM customers WHERE id = ANY($1::uuid[])`, [createdCustomerIds]);
        }
        if (createdTechIds.length > 0) {
            await query(`DELETE FROM users WHERE id = ANY($1::uuid[])`, [createdTechIds]);
        }
        await closeDbPool().catch(() => {});
        await closeRedisClient().catch(() => {});
    });

    for (const [bizKey, answers] of Object.entries(ALL_8_BUSINESS_ANSWERS)) {
        test(`End-to-end automated WhatsApp booking for business vertical: ${bizKey}`, async () => {
            const orgRes = await query(
                `SELECT o.id, o.name, bt.id AS bt_id
                 FROM organizations o
                 JOIN business_types bt ON bt.id = o.business_type_id
                 WHERE bt.key = $1
                 ORDER BY o.created_at ASC LIMIT 1`,
                [bizKey]
            );
            assert.strictEqual(orgRes.rows.length, 1, `Expected demo org for ${bizKey}`);
            const org = orgRes.rows[0];
            createdAccountOrgIds.push(org.id);

            const svcRes = await query(
                `SELECT id, name, base_price FROM services WHERE business_type_id = $1 AND is_active = true ORDER BY name ASC LIMIT 1`,
                [org.bt_id]
            );
            assert.strictEqual(svcRes.rows.length, 1, `Expected active service for ${bizKey}`);
            const svc = svcRes.rows[0];
            const availableServices = [{ id: svc.id, name: svc.name, basePrice: svc.base_price }];

            await query('DELETE FROM whatsapp_messages WHERE organization_id = $1', [org.id]);
            await query('DELETE FROM whatsapp_conversations WHERE organization_id = $1', [org.id]);
            await query('DELETE FROM organization_whatsapp_accounts WHERE organization_id = $1', [org.id]);

            const techCheck = await query(
                `SELECT id FROM users WHERE organization_id = $1 AND role = 'TECHNICIAN' AND status = 'ACTIVE' LIMIT 1`,
                [org.id]
            );
            if (techCheck.rows.length === 0) {
                const tRes = await query(
                    `INSERT INTO users (organization_id, full_name, email, phone, password_hash, role, status)
                     VALUES ($1, 'Step8 Tech', $2, $3, 'hash', 'TECHNICIAN', 'ACTIVE') RETURNING id`,
                    [org.id, `step8_tech_${bizKey}_${Date.now()}@test.local`, `+91990000${createdTechIds.length}`]
                );
                createdTechIds.push(tRes.rows[0].id);
            }

            const accRes = await query(
                `INSERT INTO organization_whatsapp_accounts (
                    organization_id, waba_id, phone_number_id, encrypted_access_token, status
                 ) VALUES ($1, $2, $3, $4, 'CONNECTED')
                 RETURNING id`,
                [org.id, `waba_s8_${bizKey}`, `pn_s8_${bizKey}`, encryptGatewaySecret('s8_tok')]
            );

            const custRes = await query(
                `INSERT INTO customers (organization_id, name, phone, customer_type)
                 VALUES ($1, $2, $3, 'residential')
                 RETURNING id`,
                [org.id, `Step8 ${bizKey} User`, `+919855500${createdCustomerIds.length}`]
            );
            const customerId = custRes.rows[0].id;
            createdCustomerIds.push(customerId);

            const convRes = await query(
                `INSERT INTO whatsapp_conversations (
                    organization_id, whatsapp_account_id, customer_id, customer_phone, state
                 ) VALUES ($1, $2, $3, $4, 'INITIAL')
                 RETURNING id`,
                [org.id, accRes.rows[0].id, customerId, `919855500${createdCustomerIds.length}`]
            );
            const convId = convRes.rows[0].id;

            const getConv = async () => (await query(`SELECT * FROM whatsapp_conversations WHERE id = $1`, [convId])).rows[0];
            const account = { organization_id: org.id };
            const phone = `919855500${createdCustomerIds.length}`;

            // 1. Start booking & select service "1"
            let turn = await whatsappConversationEngine.handleStatefulTurn({
                account,
                conversation: await getConv(),
                text: 'I want to book',
                availableServices,
                orgName: org.name,
                businessTypeKey: bizKey,
                customerPhone: phone,
                intentResult: { intent: 'CREATE_BOOKING', slots: {}, language: 'en' },
            });
            assert.strictEqual(turn.state, CONVERSATION_STATES.SERVICE_SELECTION);

            turn = await whatsappConversationEngine.handleStatefulTurn({
                account,
                conversation: await getConv(),
                text: '1',
                availableServices,
                orgName: org.name,
                businessTypeKey: bizKey,
                customerPhone: phone,
            });

            // 2. Answer every business-specific field dynamically
            const expectedFields = getBookingFieldsForBusiness(bizKey);
            for (const f of expectedFields) {
                assert.strictEqual(turn.state, CONVERSATION_STATES.BOOKING_FLOW);
                assert.strictEqual(turn.pendingField, f.key);
                turn = await whatsappConversationEngine.handleStatefulTurn({
                    account,
                    conversation: await getConv(),
                    text: answers[f.key],
                    availableServices,
                    orgName: org.name,
                    businessTypeKey: bizKey,
                    customerPhone: phone,
                });
            }

            // 3. Location -> Date -> Time -> Confirmation
            assert.strictEqual(turn.state, CONVERSATION_STATES.LOCATION_REQUIRED);
            turn = await whatsappConversationEngine.handleStatefulTurn({
                account,
                conversation: await getConv(),
                text: '101 Ring Road, Ahmedabad',
                availableServices,
                orgName: org.name,
                businessTypeKey: bizKey,
                customerPhone: phone,
            });

            assert.strictEqual(turn.state, CONVERSATION_STATES.DATE_SELECTION);
            turn = await whatsappConversationEngine.handleStatefulTurn({
                account,
                conversation: await getConv(),
                text: '2027-01-15',
                availableServices,
                orgName: org.name,
                businessTypeKey: bizKey,
                customerPhone: phone,
            });

            assert.strictEqual(turn.state, CONVERSATION_STATES.TIME_SELECTION);
            turn = await whatsappConversationEngine.handleStatefulTurn({
                account,
                conversation: await getConv(),
                text: '14:00',
                availableServices,
                orgName: org.name,
                businessTypeKey: bizKey,
                customerPhone: phone,
            });

            assert.strictEqual(turn.state, CONVERSATION_STATES.CONFIRMATION_REQUIRED);
            assert.match(turn.reply, /Estimated Base Price|Pricing/);

            // 4. Confirm YES -> creates booking via serviceRequestService
            turn = await whatsappConversationEngine.handleStatefulTurn({
                account,
                conversation: await getConv(),
                text: 'YES',
                availableServices,
                orgName: org.name,
                businessTypeKey: bizKey,
                customerPhone: phone,
            });

            assert.strictEqual(turn.state, CONVERSATION_STATES.BOOKING_COMPLETED);
            assert.ok(turn.bookingId);
            assert.ok(turn.requestNumber);
            createdRequestIds.push(turn.bookingId);

            const convAfter = await getConv();
            assert.strictEqual(convAfter.context.lastRequestId, turn.bookingId);
            assert.strictEqual(convAfter.context.lastRequestNumber, turn.requestNumber);
        });
    }
});

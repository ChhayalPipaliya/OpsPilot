const { getClient } = require('../../config/db');
const logger = require('../../utils/logger');

const DEFAULT_EXPENSE_CATEGORIES = [ 'Fuel / Travel', 'Spare Parts', 'Tools & Equipment', 'Phone / Internet', 'Parking / Toll', 'Other'];
const PLAN_LIMIT_UPDATES = {
    starter: {
        inventory_enabled: { is_enabled: false, limit_value: null },
        max_parts: { is_enabled: false, limit_value: 0 },
        expenses_enabled: { is_enabled: false, limit_value: null },
        ratings_enabled: { is_enabled: true, limit_value: null },
    },
    growth: {
        inventory_enabled: { is_enabled: true, limit_value: null },
        max_parts: { is_enabled: true, limit_value: 250 },
        expenses_enabled: { is_enabled: true, limit_value: null },
        ratings_enabled: { is_enabled: true, limit_value: null },
    },
    business: {
        inventory_enabled: { is_enabled: true, limit_value: null },
        max_parts: { is_enabled: true, limit_value: 2500 },
        expenses_enabled: { is_enabled: true, limit_value: null },
        ratings_enabled: { is_enabled: true, limit_value: null },
    },
};

const NEW_NOTIFICATION_TEMPLATES = [
    {
        key: 'LOW_STOCK',
        channel: 'IN_APP',
        subject: 'Low Stock Alert',
        bodyTemplate: 'Part {{part.name}} is low on stock ({{part.current_stock}} left). Please restock soon.',
    },
    {
        key: 'LOW_STOCK',
        channel: 'EMAIL',
        subject: 'Low Stock Alert: {{part.name}}',
        bodyTemplate: 'Hello,\n\nThe stock level for {{part.name}} ({{part.code}}) has fallen to {{part.current_stock}} {{part.unit}}, which is at or below your low-stock threshold of {{part.threshold}}.\n\nPlease review inventory and restock.',
    },
    {
        key: 'EXPENSE_APPROVED',
        channel: 'IN_APP',
        subject: 'Expense Approved',
        bodyTemplate: 'Your expense of ₹{{expense.amount}} for {{expense.category}} has been approved.',
    },
    {
        key: 'EXPENSE_REJECTED',
        channel: 'IN_APP',
        subject: 'Expense Rejected',
        bodyTemplate: 'Your expense of ₹{{expense.amount}} was rejected. Reason: {{expense.reason}}',
    },
    {
        key: 'RATING_RECEIVED',
        channel: 'IN_APP',
        subject: 'New Customer Review',
        bodyTemplate: 'New {{rating.stars}}-star rating received for Job {{job.number}}: "{{rating.review}}"',
    },
    {
        key: 'RATING_RECEIVED',
        channel: 'EMAIL',
        subject: 'New {{rating.stars}}-Star Review Received for Job {{job.number}}',
        bodyTemplate: 'Hello,\n\nA customer has left a {{rating.stars}}-star review for Job {{job.number}}.\n\nReview: "{{rating.review}}"\nTags: {{rating.tags}}\n\nLog in to OpsPilot to review and reply.',
    },
];

async function seedInventoryAndExpenses() {
    const client = await getClient();
    try {
        await client.query('BEGIN');
        logger.info('Seeding Inventory, Expenses, and Ratings configurations...');

        for (const catName of DEFAULT_EXPENSE_CATEGORIES) {
            const existingCat = await client.query(
                `SELECT id FROM expense_categories WHERE organization_id IS NULL AND LOWER(name) = LOWER($1) LIMIT 1`,
                [catName]
            );
            if (existingCat.rows.length === 0) {
                await client.query(
                    `INSERT INTO expense_categories (organization_id, name, is_active, created_at, updated_at)
                     VALUES (NULL, $1, true, NOW(), NOW())`,
                    [catName]
                );
            }
        }
        logger.info('Default expense categories seeded.');

        const plansRes = await client.query(`SELECT id, key FROM plans`);
        for (const plan of plansRes.rows) {
            const planKey = (plan.key || '').toLowerCase();
            const config = PLAN_LIMIT_UPDATES[planKey];
            if (!config) continue;

            for (const [featureKey, featureData] of Object.entries(config)) {
                await client.query(
                    `INSERT INTO plan_limits (plan_id, feature_key, limit_value, is_enabled, updated_at)
                     VALUES ($1, $2, $3, $4, NOW())
                     ON CONFLICT (plan_id, feature_key) DO UPDATE SET
                         limit_value = EXCLUDED.limit_value,
                         is_enabled = EXCLUDED.is_enabled,
                         updated_at = NOW()`,
                    [plan.id, featureKey, featureData.limit_value, featureData.is_enabled]
                );
            }
        }
        logger.info('Plan limits for inventory, expenses, and ratings updated.');

        for (const tpl of NEW_NOTIFICATION_TEMPLATES) {
            const existingTpl = await client.query(
                `SELECT id FROM notification_templates WHERE organization_id IS NULL AND key = $1 AND channel = $2 LIMIT 1`,
                [tpl.key, tpl.channel]
            );
            if (existingTpl.rows.length === 0) {
                await client.query(
                    `INSERT INTO notification_templates (organization_id, key, name, channel, subject, body, variables, is_active, created_at, updated_at)
                     VALUES (NULL, $1, $2, $3, $4, $5, $6, true, NOW(), NOW())`,
                    [tpl.key, tpl.subject || tpl.key, tpl.channel, tpl.subject, tpl.bodyTemplate, JSON.stringify([])]
                );
            }
        }
        logger.info('Inventory, expense & rating notification templates seeded.');

        await client.query('COMMIT');
        logger.info('Inventory & Expenses seeds applied successfully.');
    } catch (err) {
        await client.query('ROLLBACK');
        logger.error('Failed to seed inventory & expenses:', err);
        throw err;
    } finally {
        client.release();
    }
}

if (require.main === module) {
    seedInventoryAndExpenses()
        .then(() => process.exit(0))
        .catch(() => process.exit(1));
}

module.exports = seedInventoryAndExpenses;
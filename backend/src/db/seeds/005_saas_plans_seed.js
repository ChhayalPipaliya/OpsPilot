const { query, getClient } = require('../../config/db');
const { hashPassword } = require('../../utils/password');
const logger = require('../../utils/logger');

const PLANS = [
  {
    key: 'starter',
    name: 'Starter',
    description: 'Essential field ops dispatching & service tracking for small teams.',
    monthly_price: 499.00,
    yearly_price: 4990.00,
    currency: 'INR',
    trial_days: 7,
    is_active: true,
    is_public: true,
    sort_order: 1,
    limits: {
      max_users: 2,
      max_technicians: 3,
      max_jobs_per_month: 100,
      max_customers: 500,
      max_assets: 500,
      max_storage_mb: 1024,
      max_monthly_notifications: 500,
      max_active_amc: 20,
      max_active_warranties: 50,
      basic_reports: { is_enabled: true, limit_value: null },
      service_proof: { is_enabled: true, limit_value: null },
      live_tracking: { is_enabled: false, limit_value: null },
      otp_verification: { is_enabled: false, limit_value: null },
      automated_reminders: { is_enabled: false, limit_value: null },
      dynamic_fields: { is_enabled: false, limit_value: null },
      advanced_reports: { is_enabled: false, limit_value: null },
      automation: { is_enabled: false, limit_value: null },
      custom_workflows: { is_enabled: false, limit_value: null },
      api_access: { is_enabled: false, limit_value: null },
      ai_features: { is_enabled: false, limit_value: null },
      priority_support: { is_enabled: false, limit_value: null },
      audit_logs: { is_enabled: false, limit_value: null },
      inventory_enabled: { is_enabled: false, limit_value: null },
      max_parts: 0,
      expenses_enabled: { is_enabled: false, limit_value: null },
      ratings_enabled: { is_enabled: true, limit_value: null },
    },
  },
  {
    key: 'growth',
    name: 'Growth',
    description: 'Complete automation, proofs & dispatching for scaling service companies.',
    monthly_price: 999.00,
    yearly_price: 9990.00,
    currency: 'INR',
    trial_days: 7,
    is_active: true,
    is_public: true,
    sort_order: 2,
    limits: {
      max_users: 10,
      max_technicians: 10,
      max_jobs_per_month: 500,
      max_customers: 5000,
      max_assets: 5000,
      max_storage_mb: 10240,
      max_monthly_notifications: 2500,
      max_active_amc: 200,
      max_active_warranties: 500,
      basic_reports: { is_enabled: true, limit_value: null },
      service_proof: { is_enabled: true, limit_value: null },
      live_tracking: { is_enabled: true, limit_value: null },
      otp_verification: { is_enabled: true, limit_value: null },
      automated_reminders: { is_enabled: true, limit_value: null },
      dynamic_fields: { is_enabled: true, limit_value: null },
      advanced_reports: { is_enabled: true, limit_value: null },
      automation: { is_enabled: false, limit_value: null },
      custom_workflows: { is_enabled: false, limit_value: null },
      api_access: { is_enabled: false, limit_value: null },
      ai_features: { is_enabled: false, limit_value: null },
      priority_support: { is_enabled: true, limit_value: null },
      audit_logs: { is_enabled: false, limit_value: null },
      inventory_enabled: { is_enabled: true, limit_value: null },
      max_parts: 250,
      expenses_enabled: { is_enabled: true, limit_value: null },
      ratings_enabled: { is_enabled: true, limit_value: null },
    },
  },
  {
    key: 'business',
    name: 'Business',
    description: 'High-volume operations with multi-branch capabilities, API access & priority SLA.',
    monthly_price: 1999.00,
    yearly_price: 19990.00,
    currency: 'INR',
    trial_days: 7,
    is_active: true,
    is_public: true,
    sort_order: 3,
    limits: {
      max_users: 50,
      max_technicians: 50,
      max_jobs_per_month: 2500,
      max_customers: 25000,
      max_assets: 25000,
      max_storage_mb: 51200,
      max_monthly_notifications: 10000,
      max_active_amc: 1000,
      max_active_warranties: 2500,
      basic_reports: { is_enabled: true, limit_value: null },
      service_proof: { is_enabled: true, limit_value: null },
      live_tracking: { is_enabled: true, limit_value: null },
      otp_verification: { is_enabled: true, limit_value: null },
      automated_reminders: { is_enabled: true, limit_value: null },
      dynamic_fields: { is_enabled: true, limit_value: null },
      advanced_reports: { is_enabled: true, limit_value: null },
      automation: { is_enabled: true, limit_value: null },
      custom_workflows: { is_enabled: true, limit_value: null },
      api_access: { is_enabled: true, limit_value: null },
      ai_features: { is_enabled: true, limit_value: null },
      priority_support: { is_enabled: true, limit_value: null },
      audit_logs: { is_enabled: true, limit_value: null },
      inventory_enabled: { is_enabled: true, limit_value: null },
      max_parts: 2500,
      expenses_enabled: { is_enabled: true, limit_value: null },
      ratings_enabled: { is_enabled: true, limit_value: null },
    },
  },
];

async function seedSaasPlans() {
  const client = await getClient();
  try {
    await client.query('BEGIN');
    logger.info('Seeding SaaS Plans & Plan Limits...');

    const planIdMap = {};

    for (const planData of PLANS) {
      const planRes = await client.query(
        `INSERT INTO plans (
          key, name, description, monthly_price, yearly_price,
          currency, trial_days, is_active, is_public, sort_order, updated_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, NOW())
        ON CONFLICT (key) DO UPDATE SET
          name = EXCLUDED.name,
          description = EXCLUDED.description,
          monthly_price = EXCLUDED.monthly_price,
          yearly_price = EXCLUDED.yearly_price,
          currency = EXCLUDED.currency,
          trial_days = EXCLUDED.trial_days,
          is_active = EXCLUDED.is_active,
          is_public = EXCLUDED.is_public,
          sort_order = EXCLUDED.sort_order,
          updated_at = NOW()
        RETURNING id, key`,
        [
          planData.key,
          planData.name,
          planData.description,
          planData.monthly_price,
          planData.yearly_price,
          planData.currency,
          planData.trial_days,
          planData.is_active,
          planData.is_public,
          planData.sort_order,
        ]
      );

      const planId = planRes.rows[0].id;
      planIdMap[planData.key] = planId;

      for (const [featureKey, featureConfig] of Object.entries(planData.limits)) {
        let isEnabled = true;
        let limitVal = null;

        if (typeof featureConfig === 'number') {
          limitVal = featureConfig;
          isEnabled = true;
        } else if (typeof featureConfig === 'object' && featureConfig !== null) {
          isEnabled = !!featureConfig.is_enabled;
          limitVal = featureConfig.limit_value !== undefined ? featureConfig.limit_value : null;
        }

        await client.query(
          `INSERT INTO plan_limits (
            plan_id, feature_key, limit_value, is_enabled, updated_at
          ) VALUES ($1, $2, $3, $4, NOW())
          ON CONFLICT (plan_id, feature_key) DO UPDATE SET
            limit_value = EXCLUDED.limit_value,
            is_enabled = EXCLUDED.is_enabled,
            updated_at = NOW()`,
          [planId, featureKey, limitVal, isEnabled]
        );
      }
    }

    const btRes = await client.query(`SELECT id FROM business_types LIMIT 1`);
    if (btRes.rows.length > 0) {
      const defaultBtId = btRes.rows[0].id;
      const orgRes = await client.query(
        `INSERT INTO organizations (name, slug, business_type_id, status)
         VALUES ('OpsPilot Platform System', 'opspilot-platform', $1, 'ACTIVE')
         ON CONFLICT (slug) DO UPDATE SET status = 'ACTIVE'
         RETURNING id`,
        [defaultBtId]
      );
      const platformOrgId = orgRes.rows[0].id;

      const adminPasswordHash = await hashPassword('PlatformAdmin2026!');
      await client.query(
        `INSERT INTO users (
          organization_id, full_name, email, phone, password_hash, role, status
        ) VALUES ($1, 'OpsPilot Platform Admin', 'platform.admin@opspilot.internal', '+919000000000', $2, 'PLATFORM_ADMIN', 'ACTIVE')
        ON CONFLICT (email) DO UPDATE SET
          role = 'PLATFORM_ADMIN',
          status = 'ACTIVE',
          password_hash = EXCLUDED.password_hash`,
        [platformOrgId, adminPasswordHash]
      );
      logger.info('Platform admin user seeded: platform.admin@opspilot.internal');
    }

    const demoSlugs = ['apex-cooling-services', 'sunpeak-solar-services', 'fidhost'];
    for (const slug of demoSlugs) {
      const orgRes = await client.query(
        `SELECT id, name FROM organizations WHERE slug = $1 LIMIT 1`,
        [slug]
      );
      if (orgRes.rows.length > 0 && planIdMap.growth) {
        const orgId = orgRes.rows[0].id;
        const orgName = orgRes.rows[0].name;
        const existingSub = await client.query(
          `SELECT id FROM subscriptions WHERE organization_id = $1 LIMIT 1`,
          [orgId]
        );

        const now = new Date();
        const periodEnd = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

        if (existingSub.rows.length === 0) {
          await client.query(
            `INSERT INTO subscriptions (
              organization_id, plan_id, provider, provider_subscription_id,
              status, billing_interval, amount, currency,
              current_period_start, current_period_end
            ) VALUES ($1, $2, 'DEMO', $3, 'ACTIVE', 'monthly', 999.00, 'INR', $4, $5)`,
            [orgId, planIdMap.growth, `sub_demo_${slug.replace(/-/g, '_')}_growth`, now, periodEnd]
          );
          logger.info(`Seeded active demo subscription for ${orgName}`);
        }
      }
    }

    await client.query('COMMIT');
    logger.info('SaaS plans and demo subscription seeded successfully.');
  } catch (err) {
    await client.query('ROLLBACK');
    logger.error('Failed to seed SaaS plans:', err);
    throw err;
  } finally {
    client.release();
  }
}

if (require.main === module) {
  seedSaasPlans()
    .then(() => process.exit(0))
    .catch((err) => {
      process.exit(1);
    });
}

module.exports = seedSaasPlans;
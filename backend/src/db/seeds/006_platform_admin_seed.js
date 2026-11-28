const { query, getClient } = require('../../config/db');
const { hashPassword } = require('../../utils/password');
const logger = require('../../utils/logger');

const DEMO_ORG_SUBSCRIPTIONS = [
  { slug: 'apex-cooling-services',      planKey: 'growth',   status: 'ACTIVE',     daysOffset: 30 },
  { slug: 'sunpeak-solar-services',     planKey: 'starter',  status: 'TRIALING',   trialDays: 14  },
  { slug: 'pureflow-water-solutions',   planKey: 'starter',  status: 'ACTIVE',     daysOffset: 30 },
  { slug: 'securevision-systems',       planKey: 'growth',   status: 'PAST_DUE',   daysOffset: -5 },
  { slug: 'homefix-appliance-care',     planKey: 'business', status: 'CANCELLED',  daysOffset: -10 },
  { slug: 'aquafix-plumbing-services',  planKey: 'starter',  status: 'ACTIVE',     daysOffset: 20 },
  { slug: 'voltedge-electrical-services', planKey: 'growth', status: 'TRIALING',   trialDays: 7   },
  { slug: 'sparkpro-cleaning-services', planKey: 'business', status: 'ACTIVE',     daysOffset: 30 },
];

const DEFAULT_PLATFORM_SETTINGS = [
  {
    key: 'default_trial_days',
    value: 7,
    description: 'Default number of free trial days for new organizations',
  },
  {
    key: 'default_currency',
    value: 'INR',
    description: 'Default currency for new subscription plans',
  },
  {
    key: 'default_timezone',
    value: 'Asia/Kolkata',
    description: 'Default timezone for platform operations',
  },
  {
    key: 'demo_mode_enabled',
    value: true,
    description: 'Controls whether demo quick login is available',
  },
  {
    key: 'maintenance_mode',
    value: false,
    description: 'Set to true to enable maintenance mode (future feature)',
  },
  {
    key: 'max_trial_extension_days',
    value: 90,
    description: 'Maximum number of days a trial can be extended at once',
  },
];

async function seedPlatformAdmin() {
  const client = await getClient();
  try {
    await client.query('BEGIN');
    logger.info('[Seed 006] Seeding Platform Admin & Demo Subscriptions...');

    let platformOrgId;
    const platformOrgRes = await client.query(
      `SELECT id FROM organizations WHERE slug = 'opspilot-platform' LIMIT 1`
    );

    if (platformOrgRes.rows.length === 0) {
      const btRes = await client.query(`SELECT id FROM business_types LIMIT 1`);
      if (btRes.rows.length === 0) {
        throw new Error('No business types found. Run earlier seeds first.');
      }
      const newOrgRes = await client.query(
        `INSERT INTO organizations (name, slug, business_type_id, status)
         VALUES ('OpsPilot Platform System', 'opspilot-platform', $1, 'ACTIVE')
         RETURNING id`,
        [btRes.rows[0].id]
      );
      platformOrgId = newOrgRes.rows[0].id;
    } else {
      platformOrgId = platformOrgRes.rows[0].id;
    }

    const rawPassword = process.env.PLATFORM_ADMIN_PASSWORD || 'PlatformAdmin2026!';
    const adminPasswordHash = await hashPassword(rawPassword);

    await client.query(
      `INSERT INTO users (
        organization_id, full_name, email, phone, password_hash, role, status, is_demo_account
      ) VALUES ($1, 'OpsPilot Super Admin', 'admin@opspilot.local', '+919000000000', $2, 'PLATFORM_ADMIN', 'ACTIVE', true)
      ON CONFLICT (email) DO UPDATE SET
        role = 'PLATFORM_ADMIN',
        status = 'ACTIVE',
        is_demo_account = true,
        full_name = 'OpsPilot Super Admin',
        password_hash = EXCLUDED.password_hash,
        updated_at = NOW()`,
      [platformOrgId, adminPasswordHash]
    );
    logger.info('[Seed 006] Platform admin user: admin@opspilot.local');

    await client.query(
      `INSERT INTO users (
        organization_id, full_name, email, phone, password_hash, role, status, is_demo_account
      ) VALUES ($1, 'OpsPilot Platform Admin', 'platform.admin@opspilot.internal', '+919000000001', $2, 'PLATFORM_ADMIN', 'ACTIVE', true)
      ON CONFLICT (email) DO UPDATE SET
        role = 'PLATFORM_ADMIN',
        status = 'ACTIVE',
        is_demo_account = true,
        password_hash = EXCLUDED.password_hash,
        updated_at = NOW()`,
      [platformOrgId, adminPasswordHash]
    );

    const plansRes = await client.query(`SELECT id, key FROM plans`);
    const planMap = {};
    plansRes.rows.forEach((p) => { planMap[p.key] = p.id; });

    if (Object.keys(planMap).length === 0) { } else {
      for (const config of DEMO_ORG_SUBSCRIPTIONS) {
        const orgRes = await client.query(
          `SELECT id, name FROM organizations WHERE slug = $1 LIMIT 1`,
          [config.slug]
        );

        if (orgRes.rows.length === 0) {
          continue;
        }

        const orgId = orgRes.rows[0].id;
        const orgName = orgRes.rows[0].name;
        const planId = planMap[config.planKey];

        if (!planId) {
          continue;
        }

        const now = new Date();

        await client.query(
          `DELETE FROM subscriptions WHERE organization_id = $1`,
          [orgId]
        );

        let insertParams;
        const providerSubId = `sub_demo_${config.slug.replace(/-/g, '_')}`;

        if (config.status === 'TRIALING') {
          const trialEnd = new Date(now.getTime() + (config.trialDays || 7) * 24 * 60 * 60 * 1000);
          insertParams = {
            status: 'TRIALING',
            trialStartAt: now,
            trialEndAt: trialEnd,
            currentPeriodStart: now,
            currentPeriodEnd: trialEnd,
            cancelledAt: null,
            endedAt: null,
          };
        } else if (config.status === 'CANCELLED') {
          const periodEnd = new Date(now.getTime() + (config.daysOffset || -10) * 24 * 60 * 60 * 1000);
          insertParams = {
            status: 'CANCELLED',
            trialStartAt: null,
            trialEndAt: null,
            currentPeriodStart: new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000),
            currentPeriodEnd: periodEnd,
            cancelledAt: now,
            endedAt: now,
          };
        } else if (config.status === 'PAST_DUE') {
          const periodEnd = new Date(now.getTime() + (config.daysOffset || -5) * 24 * 60 * 60 * 1000);
          insertParams = {
            status: 'PAST_DUE',
            trialStartAt: null,
            trialEndAt: null,
            currentPeriodStart: new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000),
            currentPeriodEnd: periodEnd,
            cancelledAt: null,
            endedAt: null,
          };
        } else {
          const periodEnd = new Date(now.getTime() + (config.daysOffset || 30) * 24 * 60 * 60 * 1000);
          insertParams = {
            status: 'ACTIVE',
            trialStartAt: null,
            trialEndAt: null,
            currentPeriodStart: new Date(now.getTime() - 5 * 24 * 60 * 60 * 1000),
            currentPeriodEnd: periodEnd,
            cancelledAt: null,
            endedAt: null,
          };
        }

        const planPriceRes = await client.query(`SELECT monthly_price FROM plans WHERE id = $1`, [planId]);
        const amount = planPriceRes.rows[0]?.monthly_price || 999.00;

        await client.query(
          `INSERT INTO subscriptions (
            organization_id, plan_id, provider, provider_subscription_id,
            status, billing_interval, amount, currency,
            trial_start_at, trial_end_at,
            current_period_start, current_period_end,
            cancel_at_period_end, cancelled_at, ended_at
          ) VALUES ($1, $2, 'DEMO', $3, $4, 'monthly', $5, 'INR',
                    $6, $7, $8, $9, $10, $11, $12)`,
          [
            orgId, planId, providerSubId,
            insertParams.status,
            amount,
            insertParams.trialStartAt, insertParams.trialEndAt,
            insertParams.currentPeriodStart, insertParams.currentPeriodEnd,
            config.status === 'CANCELLED',
            insertParams.cancelledAt,
            insertParams.endedAt,
          ]
        );

        logger.info(`[Seed 006] ${orgName}: ${config.status} / ${config.planKey}`);
      }
    }

    const demoSlugs = DEMO_ORG_SUBSCRIPTIONS.map((d) => d.slug);
    await client.query(
      `UPDATE organizations SET is_demo = true WHERE slug = ANY($1)`,
      [demoSlugs]
    );

    for (const setting of DEFAULT_PLATFORM_SETTINGS) {
      await client.query(
        `INSERT INTO platform_settings (key, value, description, updated_at)
         VALUES ($1, $2, $3, NOW())
         ON CONFLICT (key) DO UPDATE SET
           value = EXCLUDED.value,
           description = EXCLUDED.description,
           updated_at = NOW()`,
        [setting.key, JSON.stringify(setting.value), setting.description]
      );
    }
    logger.info('[Seed 006] Platform settings seeded.');

    await client.query('COMMIT');
    logger.info('[Seed 006] Platform Admin seed completed successfully.');
  } catch (err) {
    await client.query('ROLLBACK');
    logger.error('[Seed 006] Failed:', err.message);
    throw err;
  } finally {
    client.release();
  }
}

if (require.main === module) {
  seedPlatformAdmin()
    .then(() => process.exit(0))
    .catch((err) => {
      process.exit(1);
    });
}

module.exports = seedPlatformAdmin;
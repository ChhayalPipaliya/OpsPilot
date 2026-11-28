const seedBusinessTypes = require('./001_business_types');
const seedBusinessEngine = require('./002_business_engine_seeds');
const seedDemoData = require('./003_demo_data_seed');
const env = require('../../config/env');
const { closeDbPool } = require('../../config/db');
const logger = require('../../utils/logger');

async function runAllSeeds() {
    try {
        await seedBusinessTypes();
        await seedBusinessEngine();

        const seedSaasPlans = require('./005_saas_plans_seed');
        await seedSaasPlans();

        if (env.DEMO_MODE) {
            await seedDemoData();
        }

        const seedNotificationsAndAutomations = require('./004_notifications_and_automation_seed');
        await seedNotificationsAndAutomations();

        const seedPlatformAdmin = require('./006_platform_admin_seed');
        await seedPlatformAdmin();

        const seedInventoryAndExpenses = require('./007_inventory_seed');
        await seedInventoryAndExpenses();

    } catch (error) {
        logger.error('Seed run failed:', error);
        process.exit(1);
    } finally {
        await closeDbPool();
    }
}

if (require.main === module) {
    runAllSeeds();
}

module.exports = runAllSeeds;
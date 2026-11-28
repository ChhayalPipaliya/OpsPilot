const { query, closeDbPool } = require('../../config/db');
const env = require('../../config/env');
const logger = require('../../utils/logger');
const runAllSeeds = require('./seed');

async function resetAndSeed() {
    if (env.NODE_ENV === 'production') {
        process.exit(1);
    }

    try {
        await query(`
            TRUNCATE TABLE 
                jobs, assets, technicians, customers, organization_settings, organization_services,
                workflow_steps, workflow_templates, custom_fields, services, service_categories,
                password_reset_tokens, refresh_tokens, users, organizations, business_types, _migrations
            CASCADE;
        `);

        const runMigrations = require('../migrate');
        await runMigrations();
        await runAllSeeds();
    } catch (error) {
        process.exit(1);
    } finally {
        await closeDbPool();
    }
}

if (require.main === module) {
    resetAndSeed();
}

module.exports = resetAndSeed;
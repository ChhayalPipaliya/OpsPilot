const fs = require('fs');
const path = require('path');
const { getClient, closeDbPool } = require('../config/db');
const logger = require('../utils/logger');


async function runMigrations() {
    const client = await getClient();
    try {
        logger.info('Starting OpsPilot database migration check...');

        await client.query(`
      CREATE TABLE IF NOT EXISTS _migrations (
        id SERIAL PRIMARY KEY,
        name VARCHAR(255) NOT NULL UNIQUE,
        executed_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
      );
    `);

        const { rows: executedRows } = await client.query('SELECT name FROM _migrations ORDER BY id ASC');
        const executedMigrations = new Set(executedRows.map((r) => r.name));
        const migrationsDir = path.join(__dirname, 'migrations');
        if (!fs.existsSync(migrationsDir)) {
            return;
        }

        const migrationFiles = fs
            .readdirSync(migrationsDir)
            .filter((f) => f.endsWith('.sql'))
            .sort();

        let executedCount = 0;

        for (const file of migrationFiles) {
            if (executedMigrations.has(file)) {
                continue;
            }

            logger.info(`Applying migration: ${file}...`);
            const filePath = path.join(migrationsDir, file);
            const sql = fs.readFileSync(filePath, 'utf8');

            const start = Date.now();
            await client.query('BEGIN');
            try {
                await client.query(sql);
                await client.query('INSERT INTO _migrations (name) VALUES ($1)', [file]);
                await client.query('COMMIT');
                logger.info(`✓ Applied ${file} in ${Date.now() - start}ms`);
                executedCount++;
            } catch (err) {
                await client.query('ROLLBACK');
                logger.error(`✗ Migration ${file} failed. Rolled back.`, err.message);
                throw err;
            }
        }

        if (executedCount === 0) {
            logger.info('Database is already up to date. No pending migrations.');
        } else {
            logger.info(`Successfully executed ${executedCount} migration(s).`);
        }
    } finally {
        client.release();
    }
}

if (require.main === module) {
    runMigrations()
        .then(async () => {
            await closeDbPool();
            process.exit(0);
        })
        .catch(async (err) => {
            logger.error('Migration failed:', err);
            await closeDbPool();
            process.exit(1);
        });
}

module.exports = runMigrations;
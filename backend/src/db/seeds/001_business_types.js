const { query, closeDbPool } = require('../../config/db');
const logger = require('../../utils/logger');

const BUSINESS_TYPES = [
    {
        key: 'ac_hvac',
        name: 'AC / HVAC',
        description: 'Air conditioning, heating, ventilation, and cooling services',
    },
    {
        key: 'solar',
        name: 'Solar',
        description: 'Rooftop and commercial solar panel installation and maintenance',
    },
    {
        key: 'ro_water_purifier',
        name: 'RO / Water Purifier',
        description: 'Water purification systems, filters, membranes, and AMC',
    },
    {
        key: 'cctv_security',
        name: 'CCTV / Security',
        description: 'Surveillance systems, access control, and electronic security',
    },
    {
        key: 'appliance_repair',
        name: 'Appliance Repair',
        description: 'Home and kitchen appliance diagnosis, repair, and parts',
    },
    {
        key: 'plumbing',
        name: 'Plumbing',
        description: 'Pipes, drainage, water supply, fixtures, and leak detection',
    },
    {
        key: 'electrical',
        name: 'Electrical',
        description: 'Wiring, panels, switchboards, load testing, and power setups',
    },
    {
        key: 'cleaning',
        name: 'Cleaning',
        description: 'Deep cleaning, sanitization, facade cleaning, and facilities',
    },
];

async function seedBusinessTypes() {
    logger.info('Seeding initial 8 business types...');

    for (const bt of BUSINESS_TYPES) {
        await query(
        `
        INSERT INTO business_types (key, name, description, is_active)
        VALUES ($1, $2, $3, true)
        ON CONFLICT (key) DO UPDATE
        SET name = EXCLUDED.name,
            description = EXCLUDED.description,
            updated_at = NOW();
        `,
        [bt.key, bt.name, bt.description]
        );
    }

    logger.info(`✓ Successfully seeded ${BUSINESS_TYPES.length} business types.`);
}

if (require.main === module) {
    seedBusinessTypes()
        .then(async () => {
            await closeDbPool();
            process.exit(0);
        })
        .catch(async (err) => {
            logger.error('Seeding failed:', err);
            await closeDbPool();
            process.exit(1);
        });
}

module.exports = seedBusinessTypes;
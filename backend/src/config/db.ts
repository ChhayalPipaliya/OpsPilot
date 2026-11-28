import { Pool, PoolClient, QueryResult, QueryResultRow } from 'pg';
const env = require('./env');
const loggerModule = require('../utils/logger');
const logger = loggerModule.default || loggerModule.logger || loggerModule;

let pool: Pool | null = null;

export const createPool = (): Pool => {
    if (!pool) {
        const config = env.DATABASE.URL
            ? { connectionString: env.DATABASE.URL }
            : {
                host: env.DATABASE.HOST,
                port: env.DATABASE.PORT,
                database: env.DATABASE.NAME,
                user: env.DATABASE.USER,
                password: env.DATABASE.PASSWORD,
            };

        pool = new Pool({
            ...config,
            max: 20,
            idleTimeoutMillis: 30000,
            connectionTimeoutMillis: 5000,
        });

        pool.on('error', (err) => {
            logger.error('Unexpected error on idle PostgreSQL client', err);
        });
    }
    return pool;
};

export const getDbPool = (): Pool => {
    return createPool();
};

export const query = async <T extends QueryResultRow = any>(text: string, params?: any[]): Promise<QueryResult<T>> => {
    const start = Date.now();
    const currentPool = getDbPool();
    try {
        const res = await currentPool.query<T>(text, params);
        const duration = Date.now() - start;
        if (process.env.NODE_ENV === 'development' && duration > 200) {
            logger.debug(`Slow query (${duration}ms):`, { text });
        }

        return res;
    } catch (error: any) {
        logger.error(`Database query failed: ${error.message}`, { text });
        throw error;
    }
};

export const getClient = async (): Promise<PoolClient> => {
    const currentPool = getDbPool();
    const client = await currentPool.connect();
    const originalRelease = client.release.bind(client);

    let released = false;
    client.release = () => {
        if (!released) {
            released = true;
            originalRelease();
        }
    };

    return client;
};

export const checkDbConnection = async (): Promise<boolean> => {
    try {
        const res = await query('SELECT NOW() as now, current_database() as db');
        logger.info(`Connected to PostgreSQL: ${res.rows[0].db} (${res.rows[0].now})`);
        return true;
    } catch (error: any) {
        logger.error('PostgreSQL connection check failed:', error.message);
        return false;
    }
};

export const closeDbPool = async (): Promise<void> => {
    if (pool) {
        await pool.end();
        pool = null;
        logger.info('PostgreSQL pool drained and closed.');
    }
};

if (typeof module !== 'undefined' && module.exports) {
    module.exports = { getDbPool, query, getClient, checkDbConnection, closeDbPool };
}

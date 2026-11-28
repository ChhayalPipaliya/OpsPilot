import Redis, { Redis as RedisInstance } from 'ioredis';
const env = require('./env');
const loggerModule = require('../utils/logger');
const logger = loggerModule.default || loggerModule.logger || loggerModule;

let redisClient: RedisInstance | null = null;
let isConnected = false;

export const createRedisClient = (): RedisInstance => {
    if (!redisClient) {
        const redisUrl = env.REDIS.URL || `redis://${env.REDIS.HOST}:${env.REDIS.PORT}`;

        redisClient = new Redis(redisUrl, {
            maxRetriesPerRequest: 3,
            enableReadyCheck: true,
            retryStrategy: (times: number) => {
                const delay = Math.min(times * 100, 3000);
                return delay;
            },
        });

        redisClient.on('connect', () => {
            isConnected = true;
            logger.info(`Connected to Redis at ${env.REDIS.HOST}:${env.REDIS.PORT}`);
        });

        redisClient.on('ready', () => {
            isConnected = true;
        });

        redisClient.on('error', (err: Error) => {
            isConnected = false;
            logger.warn(`Redis connection error: ${err.message}`);
        });

        redisClient.on('close', () => {
            isConnected = false;
        });
    }
    return redisClient;
};

export const getRedisClient = (): RedisInstance => {
    return createRedisClient();
};

export const isRedisAvailable = (): boolean => isConnected;

export const checkRedisConnection = async (): Promise<boolean> => {
    try {
        const client = getRedisClient();
        const pong = await client.ping();
        logger.info(`Redis ping response: ${pong}`);
        return true;
    } catch {
        return false;
    }
};

export const closeRedisClient = async (): Promise<void> => {
    if (redisClient) {
        await redisClient.quit();
        redisClient = null;
        isConnected = false;
        logger.info('Redis connection closed.');
    }
};

if (typeof module !== 'undefined' && module.exports) {
    module.exports = { getRedisClient, isRedisAvailable, checkRedisConnection, closeRedisClient };
}

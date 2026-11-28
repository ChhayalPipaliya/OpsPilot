try {
    require('tsx/cjs');
} catch (_) {}

const loggerModule = require('./utils/logger');
const logger = (loggerModule && typeof loggerModule.info === 'function')
    ? loggerModule
    : (loggerModule?.default || loggerModule?.logger || loggerModule);
const http = require('http');
const app = require('./app');
const env = require('./config/env');
const { checkDbConnection, closeDbPool } = require('./config/db');
const { checkRedisConnection, closeRedisClient } = require('./config/redis');
const { initSocket } = require('./utils/socket');
const { initQueues, closeQueues } = require('./jobs/queueService');
const automationScheduler = require('./jobs/automationScheduler');
const eventBus = require('./services/eventBus');

const server = http.createServer(app);
initSocket(server);

async function startServer() {
    try {
        await checkDbConnection();
        await checkRedisConnection();

        initQueues();
        if (env.NODE_ENV !== 'test') {
            automationScheduler.start();
        }

        server.listen(env.PORT, () => {
            logger.info(`OpsPilot Backend API running at http://localhost:${env.PORT}`);
            logger.info(`Environment: ${env.NODE_ENV}`);
            logger.info(`Health check: http://localhost:${env.PORT}/health`);
            logger.info(`Auth routes ready: http://localhost:${env.PORT}/api/v1/auth/login`);
        });
    } catch (error) {
        process.exit(1);
    }
}

let isShuttingDown = false;
let shutdownPromise = null;

async function executeShutdownSequence({
    scheduler = automationScheduler,
    serverInstance = server,
    eventBusInstance = eventBus,
    closeQueuesFn = closeQueues,
    closeRedisFn = closeRedisClient,
    closeDbFn = closeDbPool,
    timeoutMs = 10000,
    loggerInstance = logger,
    isTest = process.env.NODE_ENV === 'test',
} = {}) {
    const forceTimeout = setTimeout(() => {
        if (!isTest) {
            process.exit(1);
        }
    }, timeoutMs);
    if (forceTimeout.unref) forceTimeout.unref();

    try {
        try {
            if (scheduler && typeof scheduler.stop === 'function') {
                await scheduler.stop();
            }
        } catch (err) {
            loggerInstance.error('Error stopping automation scheduler during shutdown:', err);
        }

        try {
            if (serverInstance && typeof serverInstance.close === 'function') {
                await new Promise((resolve) => {
                    serverInstance.close((err) => {
                        if (err) {
                            loggerInstance.warn('Error during server.close:', err.message);
                        } else {
                            loggerInstance.info('HTTP server closed. Existing requests finished.');
                        }
                        resolve();
                    });
                });
            }
        } catch (err) {
            loggerInstance.error('Error closing HTTP server:', err);
        }

        try {
            if (eventBusInstance && typeof eventBusInstance.drain === 'function') {
                await eventBusInstance.drain();
            }
        } catch (err) {
            loggerInstance.error('Error draining event bus during shutdown:', err);
        }

        try {
            if (typeof closeQueuesFn === 'function') {
                await closeQueuesFn();
            }
        } catch (err) {
            loggerInstance.error('Error closing queues during shutdown:', err);
        }

        try {
            const closePromises = [];
            if (typeof closeRedisFn === 'function') closePromises.push(closeRedisFn());
            if (typeof closeDbFn === 'function') closePromises.push(closeDbFn());
            await Promise.all(closePromises);
        } catch (err) {
            loggerInstance.error('Error during database/redis shutdown:', err);
        }
    } finally {
        clearTimeout(forceTimeout);
        if (!isTest) {
            process.exit(0);
        }
    }
}

const handleShutdown = async (signal = 'SIGTERM', overrides = {}) => {
    if (isShuttingDown) {
        return shutdownPromise;
    }
    isShuttingDown = true;

    shutdownPromise = executeShutdownSequence({
        scheduler: overrides.scheduler || automationScheduler,
        serverInstance: overrides.server || server,
        eventBusInstance: overrides.eventBus || eventBus,
        closeQueuesFn: overrides.closeQueues || closeQueues,
        closeRedisFn: overrides.closeRedisClient || closeRedisClient,
        closeDbFn: overrides.closeDbPool || closeDbPool,
        timeoutMs: overrides.timeoutMs !== undefined ? overrides.timeoutMs : 10000,
        loggerInstance: overrides.logger || logger,
        isTest: overrides.isTest !== undefined ? overrides.isTest : (process.env.NODE_ENV === 'test'),
    });

    return shutdownPromise;
};

handleShutdown._resetForTesting = () => {
    isShuttingDown = false;
    shutdownPromise = null;
};

process.on('SIGTERM', () => handleShutdown('SIGTERM'));
process.on('SIGINT', () => handleShutdown('SIGINT'));

if (process.env.NODE_ENV !== 'test') {
    startServer();
}

module.exports = { server, startServer, handleShutdown, executeShutdownSequence };
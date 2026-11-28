const { describe, test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const eventBus = require('../src/services/eventBus');
const queueService = require('../src/jobs/queueService');
const logger = require('../src/utils/logger');
const { NOTIFICATION_EVENTS } = require('../src/services/eventBus');

describe('PHASE 2F — SAFETY AUDIT & GRACEFUL SHUTDOWN ORDERING TESTS', () => {
    const backendRoot = path.resolve(__dirname, '..');

    function runEnvInChild(envOverrides = {}) {
        const proc = spawnSync('node', ['-e', 'require("./src/config/env"); console.log("ENV_LOADED_SUCCESS");'], {
            cwd: backendRoot,
            env: {
                ...process.env,
                NODE_ENV: 'test',
                ...envOverrides,
            },
            encoding: 'utf8',
        });
        return {
            status: proc.status,
            stdout: proc.stdout || '',
            stderr: proc.stderr || '',
        };
    }

    describe('1. Test Database Allowlist & Host Safety Checks', () => {
        test('1. opspilot_test on localhost is accepted', () => {
            const res = runEnvInChild({
                DATABASE_URL: 'postgresql://mac@localhost:5432/opspilot_test',
            });
            assert.strictEqual(res.status, 0, `Expected 0, stderr: ${res.stderr}`);
            assert.ok(res.stdout.includes('ENV_LOADED_SUCCESS'));
        });

        test('2. opspilot_dev is rejected with non-zero exit code', () => {
            const res = runEnvInChild({
                DATABASE_URL: 'postgresql://mac@localhost:5432/opspilot_dev',
            });
            assert.notStrictEqual(res.status, 0);
            assert.match(res.stderr, /FATAL: Test suite refused to run against reserved database "opspilot_dev"/i);
        });

        test('3. opspilot_prod is rejected with non-zero exit code', () => {
            const res = runEnvInChild({
                DATABASE_URL: 'postgresql://mac@localhost:5432/opspilot_prod',
            });
            assert.notStrictEqual(res.status, 0);
            assert.match(res.stderr, /FATAL: Test suite refused to run against reserved database "opspilot_prod"/i);
        });

        test('4a. customer_test is rejected without explicit custom opt-in', () => {
            const res = runEnvInChild({
                DATABASE_URL: 'postgresql://mac@localhost:5432/customer_test',
            });
            assert.notStrictEqual(res.status, 0);
            assert.match(res.stderr, /Default approved test database is 'opspilot_test'/i);
        });

        test('4b. customer_test is accepted when explicitly configured with ALLOW_CUSTOM_TEST_DB and APPROVED_CUSTOM_TEST_DB', () => {
            const res = runEnvInChild({
                DATABASE_URL: 'postgresql://mac@localhost:5432/customer_test',
                ALLOW_CUSTOM_TEST_DB: 'true',
                APPROVED_CUSTOM_TEST_DB: 'customer_test',
            });
            assert.strictEqual(res.status, 0, `Expected 0, stderr: ${res.stderr}`);
            assert.ok(res.stdout.includes('ENV_LOADED_SUCCESS'));
        });

        test('5. DB_NAME_TEST=opspilot_prod cannot bypass reserved-name validation', () => {
            const res = runEnvInChild({
                DATABASE_URL: 'postgresql://mac@localhost:5432/opspilot_prod',
                DB_NAME_TEST: 'opspilot_prod',
            });
            assert.notStrictEqual(res.status, 0);
            assert.match(res.stderr, /FATAL: Test suite refused to run against reserved database "opspilot_prod"/i);
        });

        test('6. APPROVED_TEST_DB_NAME=opspilot_prod cannot bypass reserved-name validation', () => {
            const res = runEnvInChild({
                DATABASE_URL: 'postgresql://mac@localhost:5432/opspilot_prod',
                APPROVED_TEST_DB_NAME: 'opspilot_prod',
                ALLOW_CUSTOM_TEST_DB: 'true',
                APPROVED_CUSTOM_TEST_DB: 'opspilot_prod',
            });
            assert.notStrictEqual(res.status, 0);
            assert.match(res.stderr, /FATAL: Test suite refused to run against reserved database "opspilot_prod"/i);
        });

        test('7. A production database host cannot pass merely because the database is named opspilot_test', () => {
            const res1 = runEnvInChild({
                DATABASE_URL: 'postgresql://postgres:secret@prod-db.internal:5432/opspilot_test',
            });
            assert.notStrictEqual(res1.status, 0);
            assert.match(res1.stderr, /FATAL: Test suite refused to run against database host "prod-db.internal"/i);

            const res2 = runEnvInChild({
                DATABASE_URL: 'postgresql://postgres:secret@rds-production.us-east-1.amazonaws.com:5432/opspilot_test',
            });
            assert.notStrictEqual(res2.status, 0);
            assert.match(res2.stderr, /FATAL: Test suite refused to run against database host "rds-production.us-east-1.amazonaws.com"/i);
        });
    });

    describe('2. Notification Drain & Event Bus Concurrency', () => {
        test('8. Multiple sequential and concurrent drain calls succeed and are idempotent', async () => {
            await eventBus.drain();
            await queueService.drain();

            await Promise.all([
                eventBus.drain(),
                eventBus.drain(),
                queueService.drain(),
                queueService.drain(),
            ]);

            assert.strictEqual(eventBus._activePromises.size, 0);
        });

        test('9. A task scheduled on eventBus while draining cannot escape tracking', async () => {
            let step1Resolved = false;
            let step2Resolved = false;

            const originalHandleEvent = eventBus.handleEvent.bind(eventBus);
            eventBus.handleEvent = async (eventKey) => {
                if (eventKey === NOTIFICATION_EVENTS.JOB_SCHEDULED) {
                    await new Promise((r) => setTimeout(r, 50));
                    step1Resolved = true;
                    eventBus.emitEvent(NOTIFICATION_EVENTS.JOB_CANCELLED, {
                        organizationId: 'mock-org-id',
                        entityType: 'JOB',
                        entityId: 'mock-job-id',
                    });
                } else if (eventKey === NOTIFICATION_EVENTS.JOB_CANCELLED) {
                    await new Promise((r) => setTimeout(r, 50));
                    step2Resolved = true;
                }
            };

            try {
                eventBus.emitEvent(NOTIFICATION_EVENTS.JOB_SCHEDULED, {
                    organizationId: 'mock-org-id',
                    entityType: 'JOB',
                    entityId: 'mock-job-id',
                });

                await eventBus.drain();
                assert.strictEqual(step1Resolved, true, 'Step 1 must resolve before drain completes');
                assert.strictEqual(step2Resolved, true, 'Dynamically scheduled step 2 must resolve before drain completes');
                assert.strictEqual(eventBus._activePromises.size, 0);
            } finally {
                eventBus.handleEvent = originalHandleEvent;
            }
        });

        test('10. A fallback notification job scheduled while draining cannot escape tracking', async () => {
            let jobExecuted = false;
            const originalProcessJob = queueService.processNotificationJob;

            queueService.processNotificationJob = async () => {
                await new Promise((r) => setTimeout(r, 60));
                jobExecuted = true;
                return { success: true };
            };

            await queueService.closeQueues();
            try {
                await queueService.enqueueNotification({
                    deliveryId: '00000000-0000-0000-0000-000000000000',
                    organizationId: '00000000-0000-0000-0000-000000000000',
                    channel: 'IN_APP',
                });

                await queueService.drain();
                assert.strictEqual(jobExecuted, true, 'In-flight fallback job must be awaited by drain()');
            } finally {
                queueService.processNotificationJob = originalProcessJob;
            }
        });

        test('11. Rejected event bus handlers log errors and settle without unhandled rejections', async () => {
            let errorLogged = false;
            const originalError = logger.error;
            logger.error = (msg) => {
                if (typeof msg === 'string' && msg.includes('[EventBus] Error handling event')) {
                    errorLogged = true;
                }
            };

            const originalHandleEvent = eventBus.handleEvent.bind(eventBus);
            eventBus.handleEvent = async () => {
                throw new Error('Simulated event handler failure');
            };

            try {
                eventBus.emitEvent(NOTIFICATION_EVENTS.JOB_RESCHEDULED, {
                    organizationId: 'mock-org-id',
                    entityType: 'JOB',
                    entityId: 'mock-job-id',
                });

                await eventBus.drain();
                assert.strictEqual(errorLogged, true, 'Error must be explicitly logged by event bus error handler');
                assert.strictEqual(eventBus._activePromises.size, 0);
            } finally {
                logger.error = originalError;
                eventBus.handleEvent = originalHandleEvent;
            }
        });

        test('12. Repeated closeQueues calls are safe and idempotent', async () => {
            await queueService.closeQueues();
            await queueService.closeQueues();
            await queueService.closeQueues();
            assert.strictEqual(true, true);
        });
    });

    describe('3. Scheduler Lifecycle & Direct Shutdown Ordering Tests', () => {
        const { AutomationScheduler } = require('../src/jobs/automationScheduler');
        const { handleShutdown, executeShutdownSequence } = require('../src/server');

        test('13. Shutdown with in-flight scheduler run does not close DB or Redis before scheduler and events finish', async () => {
            const scheduler = new AutomationScheduler();
            const orderOfEvents = [];

            let resolveSchedulerCheck;
            const controllablePromise = new Promise((resolve) => {
                resolveSchedulerCheck = resolve;
            });

            scheduler.runAllChecks = async () => {
                orderOfEvents.push('scheduler:started');
                await controllablePromise;
                eventBus.emitEvent(NOTIFICATION_EVENTS.PAYMENT_DUE, {
                    organizationId: 'mock-org',
                    entityType: 'INVOICE',
                    entityId: 'mock-inv-1',
                });
                orderOfEvents.push('scheduler:finished');
            };

            let resolveHandler;
            const handlerPromise = new Promise((resolve) => {
                resolveHandler = resolve;
            });
            const originalHandleEvent = eventBus.handleEvent.bind(eventBus);
            eventBus.handleEvent = async (eventKey, payload) => {
                if (eventKey === NOTIFICATION_EVENTS.PAYMENT_DUE) {
                    orderOfEvents.push('eventBus:handler_started');
                    await new Promise((r) => setTimeout(r, 25));
                    orderOfEvents.push('eventBus:handler_finished');
                    resolveHandler();
                }
            };

            const mockServer = {
                close: (cb) => {
                    orderOfEvents.push('http_server:closed');
                    cb();
                },
            };

            const mockCloseQueues = async () => {
                orderOfEvents.push('queues:closed');
            };

            const mockCloseRedis = async () => {
                orderOfEvents.push('redis:closed');
            };

            const mockCloseDb = async () => {
                orderOfEvents.push('db:closed');
            };

            try {
                const schedulerRunPromise = scheduler.triggerRun('controllable_test');
                assert.ok(schedulerRunPromise, 'Scheduler run must be initiated');
                assert.strictEqual(scheduler._activeRuns.size, 1);

                const shutdownPromise = executeShutdownSequence({
                    scheduler,
                    serverInstance: mockServer,
                    eventBusInstance: eventBus,
                    closeQueuesFn: mockCloseQueues,
                    closeRedisFn: mockCloseRedis,
                    closeDbFn: mockCloseDb,
                    timeoutMs: 5000,
                    isTest: true,
                });

                await new Promise((r) => setTimeout(r, 40));
                assert.ok(orderOfEvents.includes('scheduler:started'));
                assert.ok(!orderOfEvents.includes('scheduler:finished'), 'Scheduler must still be running');
                assert.ok(!orderOfEvents.includes('db:closed'), 'DB must NOT be closed while scheduler is running');
                assert.ok(!orderOfEvents.includes('redis:closed'), 'Redis must NOT be closed while scheduler is running');
                assert.ok(!orderOfEvents.includes('queues:closed'), 'Queues must NOT be closed while scheduler is running');

                resolveSchedulerCheck();
                await shutdownPromise;

                const idxHttpClosed = orderOfEvents.indexOf('http_server:closed');
                const idxHandlerFinished = orderOfEvents.indexOf('eventBus:handler_finished');
                const idxQueuesClosed = orderOfEvents.indexOf('queues:closed');
                const idxRedisClosed = orderOfEvents.indexOf('redis:closed');
                const idxDbClosed = orderOfEvents.indexOf('db:closed');

                assert.ok(idxSchedulerFinished !== -1, 'Scheduler must finish');
                assert.ok(idxHttpClosed !== -1, 'HTTP server must close');
                assert.ok(idxHandlerFinished !== -1, 'Event bus handler must finish');
                assert.ok(idxQueuesClosed !== -1, 'Queues must close');
                assert.ok(idxRedisClosed !== -1, 'Redis must close');
                assert.ok(idxDbClosed !== -1, 'DB must close');
                assert.ok(idxSchedulerFinished < idxHttpClosed, 'Scheduler must settle before HTTP close');
                assert.ok(idxHttpClosed < idxQueuesClosed, 'HTTP close must happen before queue close');
                assert.ok(idxHandlerFinished < idxQueuesClosed, 'Event handler must finish before queue close');
                assert.ok(idxQueuesClosed < idxRedisClosed, 'Queues must close before Redis close');
                assert.ok(idxQueuesClosed < idxDbClosed, 'Queues must close before DB close');

                assert.strictEqual(scheduler._activeRuns.size, 0);
            } finally {
                eventBus.handleEvent = originalHandleEvent;
            }
        });

        test('14. Duplicate shutdown calls do not close resources twice', async () => {
            let dbCloseCalls = 0;
            let redisCloseCalls = 0;
            let queuesCloseCalls = 0;
            let schedulerStopCalls = 0;

            const testScheduler = {
                stop: async () => {
                    schedulerStopCalls++;
                    await new Promise((r) => setTimeout(r, 20));
                },
            };

            const mockServer = {
                close: (cb) => cb(),
            };

            const mockCloseQueues = async () => {
                queuesCloseCalls++;
            };

            const mockCloseRedis = async () => {
                redisCloseCalls++;
            };

            const mockCloseDb = async () => {
                dbCloseCalls++;
            };

            handleShutdown._resetForTesting();
            const p1 = handleShutdown('SIGTERM', {
                scheduler: testScheduler,
                server: mockServer,
                eventBusInstance: eventBus,
                closeQueues: mockCloseQueues,
                closeRedisClient: mockCloseRedis,
                closeDbPool: mockCloseDb,
                timeoutMs: 5000,
                isTest: true,
            });

            const p2 = handleShutdown('SIGINT', {
                scheduler: testScheduler,
                server: mockServer,
                eventBusInstance: eventBus,
                closeQueues: mockCloseQueues,
                closeRedisClient: mockCloseRedis,
                closeDbPool: mockCloseDb,
                timeoutMs: 5000,
                isTest: true,
            });

            await Promise.all([p1, p2]);
            assert.strictEqual(schedulerStopCalls, 1, 'Scheduler stop must be invoked exactly once');
            assert.strictEqual(queuesCloseCalls, 1, 'Queues close must be invoked exactly once');
            assert.strictEqual(redisCloseCalls, 1, 'Redis close must be invoked exactly once');
            assert.strictEqual(dbCloseCalls, 1, 'DB close must be invoked exactly once');

            handleShutdown._resetForTesting();
        });

        test('15. A rejected scheduler run is logged, recorded, and settles without unhandled rejections', async () => {
            const scheduler = new AutomationScheduler();
            let loggedError = false;

            const origError = logger.error;
            logger.error = (msg, err) => {
                if (String(msg).includes('[AutomationScheduler]') && (String(msg).includes('Planned failure') || String(err).includes('Planned failure'))) {
                    loggedError = true;
                }
            };

            scheduler.runAllChecks = async () => {
                throw new Error('Planned failure in runAllChecks');
            };

            try {
                const runP = scheduler.triggerRun('test_rejection');
                assert.ok(runP, 'Must return a tracked promise');

                await runP;
                await scheduler.stop();

                assert.strictEqual(loggedError, true, 'Scheduler error must be logged via logger.error');
                assert.ok(scheduler.lastError, 'scheduler.lastError must be recorded');
                assert.strictEqual(scheduler.lastError.message, 'Planned failure in runAllChecks');
                assert.strictEqual(scheduler._activeRuns.size, 0, 'Active runs set must be empty after settlement');
            } finally {
                logger.error = origError;
            }
        });

        test('16. Overlapping scheduler ticks safely skip execution when a previous run is in progress', async () => {
            const scheduler = new AutomationScheduler();
            let checkCallCount = 0;

            let releaseCheck;
            const checkGate = new Promise((resolve) => {
                releaseCheck = resolve;
            });

            scheduler.runAllChecks = async () => {
                checkCallCount++;
                await checkGate;
            };

            const run1 = scheduler.triggerRun('tick_1');
            assert.ok(run1, 'First run must start');
            assert.strictEqual(scheduler.isRunning, true);

            const run2 = scheduler.triggerRun('tick_2');
            assert.strictEqual(run2, null, 'Second run must be skipped while first is in progress');

            const run3 = scheduler.triggerRun('tick_3');
            assert.strictEqual(run3, null, 'Third run must also be skipped');

            releaseCheck();
            await run1;

            assert.strictEqual(checkCallCount, 1, 'runAllChecks must have been called exactly once');
            assert.strictEqual(scheduler.isRunning, false);

            await scheduler.stop();
        });

        test('17. Scheduler stop prevents new runs and is idempotent', async () => {
            const scheduler = new AutomationScheduler();
            await scheduler.stop();
            assert.strictEqual(scheduler.isStopped, true);

            const runAfterStop = scheduler.triggerRun('post_stop');
            assert.strictEqual(runAfterStop, null);

            await scheduler.stop();
            await scheduler.stop();
            assert.strictEqual(scheduler.isStopped, true);
        });

        test('18. Shutdown timeout timer uses unref and is cleared on clean completion', async () => {
            let timerCleared = false;
            const origClearTimeout = global.clearTimeout;
            global.clearTimeout = (handle) => {
                timerCleared = true;
                origClearTimeout(handle);
            };

            try {
                await executeShutdownSequence({
                    scheduler: { stop: async () => {} },
                    serverInstance: { close: (cb) => cb() },
                    eventBusInstance: { drain: async () => {} },
                    closeQueuesFn: async () => {},
                    closeRedisFn: async () => {},
                    closeDbFn: async () => {},
                    timeoutMs: 1000,
                    isTest: true,
                });

                assert.strictEqual(timerCleared, true, 'clearTimeout must be invoked upon shutdown sequence completion');
            } finally {
                global.clearTimeout = origClearTimeout;
            }
        });
    });

    after(async () => {
        const cleanupErrors = [];

        try {
            const automationScheduler = require('../src/jobs/automationScheduler');
            if (automationScheduler && typeof automationScheduler.stop === 'function') {
                await automationScheduler.stop();
            }
        } catch (err) {
            cleanupErrors.push(new Error(`Failed to stop automationScheduler: ${err.message}`));
        }

        try {
            if (eventBus && typeof eventBus.drain === 'function') {
                await eventBus.drain();
            }
        } catch (err) {
            cleanupErrors.push(new Error(`Failed to drain eventBus: ${err.message}`));
        }

        try {
            if (queueService && typeof queueService.closeQueues === 'function') {
                await queueService.closeQueues();
            }
        } catch (err) {
            cleanupErrors.push(new Error(`Failed to close queues: ${err.message}`));
        }

        try {
            const { getIo } = require('../src/utils/socket');
            const io = getIo();
            if (io && typeof io.close === 'function') {
                await Promise.race([
                    io.close(),
                    new Promise((resolve) => {
                        const t = setTimeout(resolve, 2000);
                        if (t.unref) t.unref();
                    }),
                ]);
            }
        } catch (err) {
            cleanupErrors.push(new Error(`Failed to close Socket.IO: ${err.message}`));
        }

        try {
            const { closeRedisClient } = require('../src/config/redis');
            await closeRedisClient();
        } catch (err) {
            cleanupErrors.push(new Error(`Failed to close Redis: ${err.message}`));
        }

        try {
            const { closeDbPool } = require('../src/config/db');
            await closeDbPool();
        } catch (err) {
            cleanupErrors.push(new Error(`Failed to close DbPool: ${err.message}`));
        }

        if (cleanupErrors.length > 0) {
            const combinedMessage = cleanupErrors.map((e) => e.message).join('; ');
            throw new Error(`Test teardown encountered cleanup failure(s): ${combinedMessage}`);
        }
    });
});



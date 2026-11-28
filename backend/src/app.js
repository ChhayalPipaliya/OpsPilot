require('./utils/logger');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const cookieParser = require('cookie-parser');
const env = require('./config/env');
const routes = require('./routes');
const errorHandler = require('./middleware/errorHandler');
const { checkDbConnection } = require('./config/db');
const { checkRedisConnection, isRedisAvailable } = require('./config/redis');

const path = require('path');
const app = express();
app.set('trust proxy', 1);

app.use(
    helmet({
        crossOriginResourcePolicy: false,
    })
);

const allowedOrigins = [ env.CLIENT_URL, env.FRONTEND_URL].filter(Boolean);

app.use(
    cors({
        origin: (origin, callback) => {
            if (env.NODE_ENV === 'development') {
                return callback(null, true);
            }

            if (!origin || allowedOrigins.includes(origin)) {
                return callback(null, true);
            }

            return callback(new Error(`Origin ${origin} not allowed by CORS`));
        },
        credentials: true,
        methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
        allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
    })
);

app.use(
    express.json({
        limit: '20mb',
        verify: (req, res, buf) => {
            req.rawBody = buf;
        },
    })
);
app.use(express.urlencoded({ extended: true, limit: '20mb' }));
app.use(cookieParser());

app.use('/uploads', express.static(path.resolve(__dirname, '../uploads')));

// if (env.NODE_ENV !== 'test') {
//     app.use(morgan(':method :url :status :res[content-length] - :response-time ms'));
// }

app.get('/health', async (req, res) => {
    const [dbOk, redisOk] = await Promise.all([
        checkDbConnection(),
        checkRedisConnection(),
    ]);

    const isHealthy = dbOk && redisOk;

    res.status(isHealthy ? 200 : 503).json({
        app: 'OpsPilot API',
        status: isHealthy ? 'healthy' : 'degraded',
        environment: env.NODE_ENV,
        version: '1.0.0-rc.1',
        timestamp: new Date().toISOString(),
        services: {
            database: dbOk ? 'connected' : 'error',
            redis: redisOk ? 'connected' : 'error',
        },
    });
});

app.get('/ready', async (req, res) => {
    const [dbOk, redisOk] = await Promise.all([
        checkDbConnection(),
        checkRedisConnection(),
    ]);

    const isReady = dbOk && redisOk;

    res.status(isReady ? 200 : 503).json({
        app: 'OpsPilot API',
        status: isReady ? 'ready' : 'not_ready',
        version: '1.0.0-rc.1',
        environment: env.NODE_ENV,
        timestamp: new Date().toISOString(),
        checks: {
            database: dbOk ? 'ready' : 'unavailable',
            cache: redisOk ? 'ready' : 'unavailable',
            queues: redisOk ? 'ready' : 'unavailable',
        },
    });
});

app.use('/api/v1', routes);
app.use((req, res) => {
    res.status(404).json({
        success: false,
        message: `Endpoint ${req.originalUrl} not found`,
        code: 'NOT_FOUND',
    });
});

app.use(errorHandler);
module.exports = app;
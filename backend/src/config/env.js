const path = require('path');
const dotenv = require('dotenv');

const externalDatabaseUrl = process.env.DATABASE_URL;
const externalDatabaseUrlTest = process.env.DATABASE_URL_TEST;

let envTestConfig = {};
if (process.env.NODE_ENV === 'test') {
    const envTestResult = dotenv.config({ path: path.resolve(__dirname, '../../.env.test') });
    if (envTestResult.parsed) {
        envTestConfig = envTestResult.parsed;
    }
}
const initialNodeEnv = process.env.NODE_ENV;

if (process.env.NODE_ENV !== 'production') {
    dotenv.config({ path: path.resolve(__dirname, '../../.env') });
}

function detectImplicitProduction() {
    if (initialNodeEnv) return false;
    const isDistEntry = Boolean(
        (require.main && require.main.filename && require.main.filename.includes(`${path.sep}dist${path.sep}`)) ||
        (process.argv[1] && process.argv[1].includes(`${path.sep}dist${path.sep}`))
    );
    const hasCloudProdSignal = Boolean(
        process.env.RENDER === 'true' ||
        process.env.RAILWAY_ENVIRONMENT === 'production' ||
        process.env.FLY_APP_NAME ||
        process.env.HEROKU_APP_NAME ||
        process.env.VERCEL_ENV === 'production'
    );
    const clientUrl = process.env.CLIENT_URL || process.env.FRONTEND_URL || '';
    const hasHttpsRemoteClient = /^https:\/\/(?!localhost|127\.0\.0\.1)/i.test(clientUrl);
    const dbUrl = process.env.DATABASE_URL || '';
    const hasRemoteProdDb = Boolean(
        dbUrl &&
        !/(localhost|127\.0\.0\.1|::1)/i.test(dbUrl) &&
        !/(opspilot_dev|opspilot_test)/i.test(dbUrl)
    );
    return isDistEntry || hasCloudProdSignal || hasHttpsRemoteClient || hasRemoteProdDb;
}

if (detectImplicitProduction()) {
    throw new Error('FATAL: NODE_ENV must be explicitly set to "production" in production deployments (cannot default to development).');
}

const nodeEnv = process.env.NODE_ENV || 'development';

if (nodeEnv !== 'development') {
    if (!process.env.JWT_ACCESS_SECRET) {
        throw new Error('FATAL: JWT_ACCESS_SECRET must be set when NODE_ENV is not development.');
    }
    if (!process.env.JWT_REFRESH_SECRET) {
        throw new Error('FATAL: JWT_REFRESH_SECRET must be set when NODE_ENV is not development.');
    }
    if (nodeEnv === 'test') {
        let testDbUrl = externalDatabaseUrl ||
            externalDatabaseUrlTest ||
            envTestConfig.DATABASE_URL ||
            envTestConfig.DATABASE_URL_TEST ||
            process.env.DATABASE_URL_TEST;

        if (!testDbUrl) {
            const baseUser = process.env.DB_USER || 'postgres';
            const basePass = process.env.DB_PASSWORD ? `:${process.env.DB_PASSWORD}` : '';
            const baseHost = process.env.DB_HOST || 'localhost';
            const basePort = process.env.DB_PORT || 5432;
            const baseName = process.env.DB_NAME_TEST || 'opspilot_test';
            testDbUrl = `postgresql://${baseUser}${basePass}@${baseHost}:${basePort}/${baseName}`;
        }

        let parsedDbName = '';
        let parsedHost = 'localhost';
        try {
            const parsedUrl = new URL(testDbUrl);
            parsedDbName = (parsedUrl.pathname || '').replace(/^\//, '').split('?')[0].toLowerCase();
            parsedHost = (parsedUrl.hostname || 'localhost').toLowerCase();
        } catch {
            const nameMatch = testDbUrl.match(/\/([^/?#]+)(?:\?|$)/);
            if (nameMatch) {
                parsedDbName = nameMatch[1].toLowerCase();
            }
            const hostMatch = testDbUrl.match(/@([^:/?#]+)(?::\d+)?(?:[/?#]|$)/);
            if (hostMatch) {
                parsedHost = hostMatch[1].toLowerCase();
            }
        }

        const RESERVED_DISALLOWED_DB_NAMES = new Set([
            'opspilot_dev',
            'opspilot_prod',
            'opspilot_production',
            'opspilot',
            'postgres',
        ]);

        if (RESERVED_DISALLOWED_DB_NAMES.has(parsedDbName)) {
            throw new Error(`FATAL: Test suite refused to run against reserved database "${parsedDbName}". Target database name cannot be development or production.`);
        }

        let isApprovedTestDb = parsedDbName === 'opspilot_test';
        if (!isApprovedTestDb && process.env.ALLOW_CUSTOM_TEST_DB === 'true') {
            const approvedCustom = (process.env.APPROVED_CUSTOM_TEST_DB || '').trim().toLowerCase();
            if (approvedCustom && approvedCustom === parsedDbName && !RESERVED_DISALLOWED_DB_NAMES.has(approvedCustom)) {
                isApprovedTestDb = true;
            }
        }

        if (!isApprovedTestDb) {
            throw new Error(`FATAL: Test suite refused to run against database "${parsedDbName || testDbUrl}". Default approved test database is 'opspilot_test'. Custom test databases require ALLOW_CUSTOM_TEST_DB=true and APPROVED_CUSTOM_TEST_DB matching the database name.`);
        }

        const ALLOWED_TEST_HOSTS = new Set([
            'localhost',
            '127.0.0.1',
            '::1',
            '0.0.0.0',
            'host.docker.internal',
        ]);

        const isProductionHostPattern = parsedHost.includes('prod') || parsedHost.includes('production');
        const isAllowedHost = ALLOWED_TEST_HOSTS.has(parsedHost) || (process.env.ALLOW_REMOTE_TEST_DB === 'true' && !isProductionHostPattern);

        if (isProductionHostPattern || !isAllowedHost) {
            throw new Error(`FATAL: Test suite refused to run against database host "${parsedHost}". Test runs must target local test hosts (e.g. localhost) and cannot target production or unauthorized remote servers.`);
        }

        process.env.DATABASE_URL = testDbUrl;
        process.env.DB_NAME = parsedDbName;
    }
    if (nodeEnv === 'production') {
        if (process.env.JWT_ACCESS_SECRET.includes('dev')) {
            throw new Error('FATAL: Production environment requires an explicit, strong JWT_ACCESS_SECRET.');
        }
        if (process.env.JWT_REFRESH_SECRET.includes('dev')) {
            throw new Error('FATAL: Production environment requires an explicit, strong JWT_REFRESH_SECRET.');
        }
        if (!process.env.DATABASE_URL) {
            throw new Error('FATAL: Production environment requires DATABASE_URL to be set.');
        }
        if (!process.env.REDIS_URL) {
            throw new Error('FATAL: Production environment requires REDIS_URL to be set.');
        }
        if (!process.env.CLIENT_URL && !process.env.FRONTEND_URL) {
            throw new Error('FATAL: Production environment requires CLIENT_URL to be set.');
        }
        if (!process.env.RAZORPAY_KEY_ID || process.env.RAZORPAY_KEY_ID.includes('opspilot_dev')) {
            throw new Error('FATAL: Production environment requires RAZORPAY_KEY_ID to be set.');
        }
        if (!process.env.RAZORPAY_KEY_SECRET || process.env.RAZORPAY_KEY_SECRET.includes('opspilot_dev')) {
            throw new Error('FATAL: Production environment requires RAZORPAY_KEY_SECRET to be set.');
        }
        if (!process.env.GATEWAY_ENCRYPTION_KEY) {
            throw new Error('FATAL: Production environment requires GATEWAY_ENCRYPTION_KEY to be set.');
        }
        const subWebhookSecret = process.env.RAZORPAY_SUBSCRIPTION_WEBHOOK_SECRET;
        if (!subWebhookSecret) {
            throw new Error('FATAL: Production environment requires RAZORPAY_SUBSCRIPTION_WEBHOOK_SECRET to be set.');
        }
        if (subWebhookSecret.length < 24) {
            throw new Error('FATAL: RAZORPAY_SUBSCRIPTION_WEBHOOK_SECRET must be at least 24 characters long.');
        }
        if (subWebhookSecret.includes('dev') || subWebhookSecret === 'rzp_sub_webhook_secret_dev') {
            throw new Error('FATAL: Known default webhook secret string cannot be used in production.');
        }

        const whatsappExplicitlyDisabled = process.env.WHATSAPP_ENABLED === 'false';
        const whatsappEnabledInProd =
            !whatsappExplicitlyDisabled &&
            (process.env.WHATSAPP_ENABLED === 'true' ||
                Boolean(
                    process.env.META_APP_ID ||
                    process.env.META_APP_SECRET ||
                    process.env.META_WEBHOOK_VERIFY_TOKEN
                ));

        if (whatsappEnabledInProd) {
            if (!process.env.META_APP_ID) {
                throw new Error('FATAL: Production WhatsApp integration requires META_APP_ID to be set.');
            }
            if (!process.env.META_APP_SECRET) {
                throw new Error('FATAL: Production WhatsApp integration requires META_APP_SECRET to be set.');
            }
            if (!process.env.META_WEBHOOK_VERIFY_TOKEN) {
                throw new Error('FATAL: Production WhatsApp integration requires META_WEBHOOK_VERIFY_TOKEN to be set.');
            }
        }
    }
}

const env = {
    NODE_ENV: nodeEnv,
    PORT: parseInt(process.env.PORT || '5001', 10),
    CLIENT_URL: process.env.CLIENT_URL || process.env.FRONTEND_URL || 'http://localhost:5173',
    GATEWAY_ENCRYPTION_KEY: process.env.GATEWAY_ENCRYPTION_KEY || (nodeEnv === 'development' || nodeEnv === 'test' ? 'b3BzcGlsb3RfZGV2X2dhdGV3YXlfa2V5XzMyYnl0ZSE=' : undefined),
    FRONTEND_URL: process.env.FRONTEND_URL || process.env.CLIENT_URL || 'http://localhost:5173',
    
    DATABASE: {
        URL: process.env.DATABASE_URL,
        HOST: process.env.DB_HOST || 'localhost',
        PORT: parseInt(process.env.DB_PORT || '5432', 10),
        NAME: process.env.DB_NAME || (nodeEnv === 'test' ? 'opspilot_test' : 'opspilot_dev'),
        USER: process.env.DB_USER || 'postgres',
        PASSWORD: process.env.DB_PASSWORD || '',
    },

    REDIS: {
        URL: process.env.REDIS_URL || 'redis://localhost:6379',
        HOST: process.env.REDIS_HOST || 'localhost',
        PORT: parseInt(process.env.REDIS_PORT || '6379', 10),
        PASSWORD: process.env.REDIS_PASSWORD || null,
    },

    JWT: {
        ACCESS_SECRET: process.env.JWT_ACCESS_SECRET || (nodeEnv === 'development' ? 'dev_only_insecure_jwt_access_secret' : undefined),
        REFRESH_SECRET: process.env.JWT_REFRESH_SECRET || (nodeEnv === 'development' ? 'dev_only_insecure_jwt_refresh_secret' : undefined),
        ACCESS_EXPIRES_IN: process.env.JWT_ACCESS_EXPIRES_IN || '15m',
        REFRESH_EXPIRES_IN: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
    },

    SECURITY: {
        COOKIE_SECURE: process.env.COOKIE_SECURE === 'true' || nodeEnv === 'production',
        RATE_LIMIT_WINDOW_MS: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000', 10),
        AUTH_RATE_LIMIT_MAX: parseInt(process.env.AUTH_RATE_LIMIT_MAX || '10', 10),
    },

    DEMO_MODE: (nodeEnv === 'development' || nodeEnv === 'test') ? process.env.DEMO_MODE !== 'false' : false,
    DEMO_QUICK_LOGIN_ENABLED: process.env.DEMO_QUICK_LOGIN_ENABLED !== undefined 
        ? (nodeEnv === 'production' ? false : process.env.DEMO_QUICK_LOGIN_ENABLED === 'true')
        : ((nodeEnv === 'development' || nodeEnv === 'test') ? process.env.DEMO_MODE !== 'false' : false),
    DEMO_SUBSCRIPTION_MODE: (nodeEnv === 'development' || nodeEnv === 'test') ? process.env.DEMO_SUBSCRIPTION_MODE === 'true' : false,

    CACHE: {
        CONFIG_TTL_SECONDS: parseInt(process.env.CONFIG_CACHE_TTL || '3600', 10),
    },
    RAZORPAY: {
        KEY_ID: process.env.RAZORPAY_KEY_ID || 'rzp_test_opspilot_dev',
        KEY_SECRET: process.env.RAZORPAY_KEY_SECRET || 'rzp_secret_opspilot_dev',
        WEBHOOK_SECRET: process.env.RAZORPAY_WEBHOOK_SECRET || 'rzp_webhook_secret_dev',
    },
    NOTIFICATIONS: {
        DEMO_MODE: (nodeEnv === 'development' || nodeEnv === 'test') ? process.env.NOTIFICATION_DEMO_MODE !== 'false' : false,
        EMAIL_PROVIDER: process.env.EMAIL_PROVIDER || 'smtp',
        WHATSAPP_PROVIDER: process.env.WHATSAPP_PROVIDER || 'whatsapp_cloud',
        SMS_PROVIDER: process.env.SMS_PROVIDER || 'sms_gateway',
    },
    RAZORPAY_SUBSCRIPTION: {
        KEY_ID: process.env.RAZORPAY_SUBSCRIPTION_KEY_ID || process.env.RAZORPAY_KEY_ID || (nodeEnv === 'development' || nodeEnv === 'test' ? 'rzp_test_opspilot_sub' : undefined),
        KEY_SECRET: process.env.RAZORPAY_SUBSCRIPTION_KEY_SECRET || process.env.RAZORPAY_KEY_SECRET || (nodeEnv === 'development' || nodeEnv === 'test' ? 'rzp_secret_opspilot_sub' : undefined),
        WEBHOOK_SECRET: process.env.RAZORPAY_SUBSCRIPTION_WEBHOOK_SECRET || (nodeEnv === 'development' || nodeEnv === 'test' ? 'rzp_sub_webhook_secret_dev' : undefined),
    },
    SUBSCRIPTION: {
        DEFAULT_TRIAL_DAYS: parseInt(process.env.SUBSCRIPTION_DEFAULT_TRIAL_DAYS || '7', 10),
        GRACE_PERIOD_DAYS: parseInt(process.env.SUBSCRIPTION_GRACE_PERIOD_DAYS || '3', 10),
    },
    CUSTOMER_TRACKING: {
        LOCATION_MAX_AGE_SECONDS: parseInt(process.env.CUSTOMER_TRACKING_LOCATION_MAX_AGE_SECONDS || '300', 10),
        AVG_SPEED_KMH: parseFloat(process.env.CUSTOMER_TRACKING_AVG_SPEED_KMH || '30'),
    },
    ROUTING: {
        API_KEY: process.env.ROUTING_API_KEY || process.env.MAPBOX_API_KEY || null,
        PROVIDER: process.env.ROUTING_PROVIDER || 'osrm',
    },
    WHATSAPP: {
        ENABLED: process.env.WHATSAPP_ENABLED !== 'false',
        GRAPH_API_VERSION: process.env.META_GRAPH_API_VERSION || process.env.WHATSAPP_GRAPH_API_VERSION || 'v21.0',
        META_APP_ID: process.env.META_APP_ID || null,
        META_APP_SECRET: process.env.META_APP_SECRET || null,
        WEBHOOK_VERIFY_TOKEN: process.env.META_WEBHOOK_VERIFY_TOKEN || null,
        DEFAULT_PHONE_NUMBER_ID: process.env.WHATSAPP_DEFAULT_PHONE_NUMBER_ID || null,
        PORTAL_LINK_SECRET: process.env.WHATSAPP_PORTAL_LINK_SECRET || null,
    },
    AI: {
        PROVIDER: process.env.AI_PROVIDER || 'openai',
        API_KEY: process.env.AI_API_KEY || process.env.OPENAI_API_KEY || process.env.GEMINI_API_KEY || null,
        MODEL: process.env.AI_MODEL || 'gpt-4o-mini',
    },
};
module.exports = env;
const rateLimit = require('express-rate-limit');
const { RedisStore } = require('rate-limit-redis');
const { getRedisClient } = require('../config/redis');

const isDev = (process.env.NODE_ENV || 'development') === 'development';
const isTest = process.env.NODE_ENV === 'test';

const createLimiter = (options = {}) => {
    const { prefix = 'rl:', store, max, ...restOptions } = options;
    const defaultMax = max || 10;
    const effectiveMax = (req) => {
        if (req?.headers?.['x-test-rate-limit'] === 'true') {
            return defaultMax;
        }
        return isTest ? 50000 : (isDev ? Math.max(defaultMax, 100) : defaultMax);
    };
    return rateLimit({
        windowMs: options.windowMs || 15 * 60 * 1000,
        max: effectiveMax,
        skip: (req) => {
            if (req?.headers?.['x-test-rate-limit'] === 'true') {
                return false;
            }
            return process.env.NODE_ENV === 'test';
        },
        standardHeaders: true,
        legacyHeaders: false,
        store: store || new RedisStore({
            sendCommand: (command, ...args) => getRedisClient().call(command, ...args),
            prefix,
        }),
        message: {
            success: false,
            message: options.message || 'Too many attempts. Please try again later.',
            code: 'RATE_LIMIT_EXCEEDED',
        },
        ...restOptions,
    });
};

const loginLimiter = createLimiter({
    prefix: 'rl:login:',
    windowMs: 15 * 60 * 1000,
    max: 10,
    message: 'Too many login attempts. Please wait 15 minutes before trying again.',
});

const registerLimiter = createLimiter({
    prefix: 'rl:register:',
    windowMs: 60 * 60 * 1000,
    max: 10,
    message: 'Too many accounts registered from this IP. Please try again later.',
});

const forgotPasswordLimiter = createLimiter({
    prefix: 'rl:forgot-password:',
    windowMs: 15 * 60 * 1000,
    max: 5,
    message: 'Too many password reset requests. Please try again later.',
});

const resetPasswordLimiter = createLimiter({
    prefix: 'rl:reset-password:',
    windowMs: 15 * 60 * 1000,
    max: 10,
    message: 'Too many OTP verification attempts. Please try again later.',
});

const demoLoginLimiter = createLimiter({
    prefix: 'rl:demo-login:',
    windowMs: 15 * 60 * 1000,
    max: 30,
    message: 'Too many demo login attempts. Please wait a few minutes before trying again.',
});

const publicApiLimiter = createLimiter({
    prefix: 'rl:public:',
    windowMs: 15 * 60 * 1000,
    max: 100,
    message: 'Too many requests. Please try again later.',
});

module.exports = { loginLimiter, registerLimiter, forgotPasswordLimiter, resetPasswordLimiter, demoLoginLimiter, publicApiLimiter, createLimiter };
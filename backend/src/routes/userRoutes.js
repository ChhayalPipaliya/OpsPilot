const express = require('express');
const router = express.Router();
const authenticate = require('../middleware/authenticate');
const { requireRole } = require('../middleware/authorize');
const planLimitService = require('../services/planLimitService');
const { query } = require('../config/db');
const apiResponse = require('../utils/apiResponse');
const { hashPassword } = require('../utils/password');
const { ValidationError, ConflictError, AuthorizationError } = require('../utils/errors');

const ALLOWED_ROLES_BY_ACTOR = {
    OWNER: ['ADMIN', 'DISPATCHER', 'TECHNICIAN', 'ACCOUNTANT'],
    ADMIN: ['DISPATCHER', 'TECHNICIAN', 'ACCOUNTANT'],
};

const RESTRICTED_ELEVATED_ROLES = new Set([
    'OWNER',
    'PLATFORM_ADMIN',
    'SUPERADMIN',
    'CUSTOMER',
    'GLOBAL_CUSTOMER'
]);

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

router.use(authenticate);

router.get('/', requireRole('OWNER', 'ADMIN'), async (req, res, next) => {
    try {
        const result = await query(
            `SELECT id, full_name, email, phone, role, status, created_at, last_login_at
            FROM users
            WHERE organization_id = $1
            ORDER BY created_at DESC`,
            [req.user.organizationId]
        );
        return apiResponse.success(res, 'Organization users retrieved successfully', result.rows);
    } catch (err) {
        next(err);
    }
});

router.post('/', requireRole('OWNER', 'ADMIN'), async (req, res, next) => {
    try {
        const { fullName, email, phone, password, role = 'DISPATCHER' } = req.body;
        if (!fullName || !fullName.trim()) throw new ValidationError('Full name is required.');
        if (!email || !email.trim()) throw new ValidationError('Email is required.');
        if (!password) throw new ValidationError('Password is required.');

        const normalizedEmail = email.toLowerCase().trim();
        if (!EMAIL_REGEX.test(normalizedEmail)) {
            throw new ValidationError('Invalid email address format.');
        }

        if (typeof password !== 'string' || password.length < 8) {
            throw new ValidationError('Password must be at least 8 characters long.');
        }

        const actorRole = (req.user?.role || '').toUpperCase();
        const targetRole = (role || '').trim().toUpperCase();

        if (RESTRICTED_ELEVATED_ROLES.has(targetRole)) {
            throw new AuthorizationError(`Assigning role '${targetRole}' is strictly forbidden through this endpoint.`);
        }

        const assignable = ALLOWED_ROLES_BY_ACTOR[actorRole];
        if (!assignable || !assignable.includes(targetRole)) {
            throw new AuthorizationError(
                `Role '${actorRole}' is not authorized to create a user with role '${targetRole}'.`
            );
        }

        const existing = await query(`SELECT id FROM users WHERE LOWER(email) = $1 LIMIT 1`, [normalizedEmail]);
        if (existing.rows.length > 0) {
            throw new ConflictError('A user with this email address already exists.');
        }

        await planLimitService.enforceLimit(req.user.organizationId, 'max_users');

        const passwordHash = await hashPassword(password);
        const result = await query(
            `INSERT INTO users (
                organization_id, full_name, email, phone, password_hash, role, status
            ) VALUES ($1, $2, $3, $4, $5, $6, 'ACTIVE')
            RETURNING id, full_name, email, phone, role, status, created_at`,
            [req.user.organizationId, fullName.trim(), normalizedEmail, phone ? phone.trim() : '', passwordHash, targetRole]
        );

        await planLimitService.invalidateCache(req.user.organizationId);
        return apiResponse.created(res, 'User created successfully', result.rows[0]);
    } catch (err) {
        next(err);
    }
});

module.exports = router;
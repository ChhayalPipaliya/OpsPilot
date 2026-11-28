const express = require('express');
const router = express.Router();
const authenticate = require('../middleware/authenticate');
const { requireRole } = require('../middleware/authorize');
const planLimitService = require('../services/planLimitService');
const { query } = require('../config/db');
const apiResponse = require('../utils/apiResponse');
const { ValidationError, NotFoundError } = require('../utils/errors');

router.use(authenticate);

router.get('/', async (req, res, next) => {
    try {
        const result = await query(
            `SELECT * FROM technicians WHERE organization_id = $1 ORDER BY created_at DESC`,
            [req.user.organizationId]
        );
        return apiResponse.success(res, 'Technicians retrieved successfully', result.rows);
    } catch (err) {
        next(err);
    }
});

router.post('/', requireRole('OWNER', 'ADMIN', 'DISPATCHER'), async (req, res, next) => {
    try {
        const { name, phone, email, status = 'available', skills = [] } = req.body;
        if (!name || !name.trim()) throw new ValidationError('Technician name is required.');
        if (!phone || !phone.trim()) throw new ValidationError('Technician phone is required.');

        await planLimitService.enforceLimit(req.user.organizationId, 'max_technicians');
        const result = await query(
            `INSERT INTO technicians (organization_id, name, phone, email, status, skills)
            VALUES ($1, $2, $3, $4, $5, $6)
            RETURNING *`,
            [req.user.organizationId, name.trim(), phone.trim(), email ? email.trim() : null, status, JSON.stringify(skills)]
        );

        await planLimitService.invalidateCache(req.user.organizationId);
        return apiResponse.created(res, 'Technician created successfully', result.rows[0]);
    } catch (err) {
        next(err);
    }
});

router.patch('/:id/status', requireRole('OWNER', 'ADMIN', 'DISPATCHER'), async (req, res, next) => {
    try {
        const { status } = req.body;
        if (!status) throw new ValidationError('Status is required.');

        const techRes = await query(
            `SELECT id, status FROM technicians WHERE id = $1 AND organization_id = $2 LIMIT 1`,
            [req.params.id, req.user.organizationId]
        );

        if (techRes.rows.length === 0) {
            throw new NotFoundError('Technician not found.');
        }

        const currentTech = techRes.rows[0];
        if (currentTech.status === 'inactive' && status !== 'inactive') {
            await planLimitService.enforceLimit(req.user.organizationId, 'max_technicians');
        }

        const updateRes = await query(
            `UPDATE technicians SET status = $1, updated_at = NOW()
            WHERE id = $2 AND organization_id = $3
            RETURNING *`,
            [status, req.params.id, req.user.organizationId]
        );

        await planLimitService.invalidateCache(req.user.organizationId);
        return apiResponse.success(res, 'Technician status updated successfully', updateRes.rows[0]);
    } catch (err) {
        next(err);
    }
});

module.exports = router;
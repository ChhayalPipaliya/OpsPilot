const { query } = require('../config/db');
const { getIo } = require('../utils/socket');
const logger = require('../utils/logger');

class JobActivityService {
    async logActivity({ organizationId, jobId, actorUserId, eventType, metadata = {} }) {
        try {
            const sanitizedMeta = { ...metadata };
            delete sanitizedMeta.otp;
            delete sanitizedMeta.password;
            delete sanitizedMeta.passwordHash;
            delete sanitizedMeta.secret;

            const res = await query(
                `INSERT INTO job_activity_events (
                    organization_id, job_id, actor_user_id, event_type, metadata, created_at
                ) VALUES ($1, $2, $3, $4, $5, NOW())
                RETURNING *`,
                [organizationId, jobId, actorUserId || null, eventType, JSON.stringify(sanitizedMeta)]
            );

            const activity = res.rows[0];
            const io = getIo();
            if (io) {
                io.to(`org:${organizationId}`).emit('job.activity.created', {
                    jobId,
                    eventType,
                    activity,
                });
            }

            return activity;
        } catch (err) {
            return null;
        }
    }

    async getActivitiesForJob({ organizationId, jobId }) {
        const res = await query(
            `SELECT a.*, u.full_name as actor_name, u.role as actor_role
            FROM job_activity_events a
            LEFT JOIN users u ON u.id = a.actor_user_id
            WHERE a.organization_id = $1 AND a.job_id = $2
            ORDER BY a.created_at ASC`,
            [organizationId, jobId]
        );
        return res.rows;
    }
}

module.exports = new JobActivityService();
const crypto = require('crypto');
const { query } = require('../config/db');
const { getRedisClient, isRedisAvailable } = require('../config/redis');
const { ValidationError, NotFoundError } = require('../utils/errors');
const logger = require('../utils/logger');

const jobActivityService = require('./jobActivityService');
const notificationQueue = require('../jobs/notificationQueue');
const { NOTIFICATION_EVENTS } = notificationQueue;
const OTP_TTL_SECONDS = 600;
const RESEND_COOLDOWN_SECONDS = 60;
const MAX_ATTEMPTS = 5;
const memoryOtpStore = new Map();
const memoryCooldownStore = new Map();

class CustomerApprovalService {
    hashOtp(otp) {
        return crypto.createHash('sha256').update(String(otp).trim()).digest('hex');
    }

    generateOtp() {
        return Math.floor(100000 + Math.random() * 900000).toString();
    }

    async requestCustomerApproval({ organizationId, jobId, userId, isDevOrDemo = false }) {
        const jobRes = await query(
            `SELECT j.*, c.name as customer_name, c.phone as customer_phone,
                t.name as technician_name, t.phone as technician_phone
            FROM jobs j
            JOIN customers c ON c.id = j.customer_id
            LEFT JOIN technicians t ON t.id = j.technician_id
            WHERE j.id = $1 AND j.organization_id = $2`,
            [jobId, organizationId]
        );

        if (jobRes.rows.length === 0) {
            throw new NotFoundError('Job not found.');
        }

        const job = jobRes.rows[0];
        if (['COMPLETED', 'CANCELLED'].includes(job.status)) {
            throw new ValidationError(`Cannot request customer approval for a ${job.status.toLowerCase()} job.`);
        }

        const cooldownKey = `opspilot:job-approval-cooldown:${jobId}`;
        const approvalKey = `opspilot:job-approval:${jobId}`;

        if (isRedisAvailable()) {
            const redis = getRedisClient();
            const inCooldown = await redis.get(cooldownKey);
            if (inCooldown) {
                const ttl = await redis.ttl(cooldownKey);
                throw new ValidationError(`Please wait ${ttl > 0 ? ttl : 60} seconds before requesting a new code.`);
            }
        } else {
            const memCool = memoryCooldownStore.get(cooldownKey);
            if (memCool && memCool > Date.now()) {
                const leftSec = Math.ceil((memCool - Date.now()) / 1000);
                throw new ValidationError(`Please wait ${leftSec} seconds before requesting a new code.`);
            }
        }

        const otp = this.generateOtp();
        const otpHash = this.hashOtp(otp);
        const expiresAt = new Date(Date.now() + OTP_TTL_SECONDS * 1000).toISOString();

        const otpData = {
            otpHash,
            attempts: 0,
            expiresAt,
            customerName: job.customer_name,
            customerPhone: job.customer_phone,
        };

        if (isRedisAvailable()) {
            const redis = getRedisClient();
            await redis.set(approvalKey, JSON.stringify(otpData), 'EX', OTP_TTL_SECONDS);
            await redis.set(cooldownKey, '1', 'EX', RESEND_COOLDOWN_SECONDS);
        } else {
            memoryOtpStore.set(approvalKey, { ...otpData, exp: Date.now() + OTP_TTL_SECONDS * 1000 });
            memoryCooldownStore.set(cooldownKey, Date.now() + RESEND_COOLDOWN_SECONDS * 1000);
        }

        await query(
            `INSERT INTO job_customer_approvals (
                organization_id, job_id, status, approval_method, customer_name_snapshot, requested_at, updated_at
            ) VALUES ($1, $2, 'PENDING', 'OTP', $3, NOW(), NOW())
            ON CONFLICT (job_id) DO UPDATE
            SET status = 'PENDING',
                customer_name_snapshot = EXCLUDED.customer_name_snapshot,
                requested_at = NOW(),
                approved_at = NULL,
                rejected_at = NULL,
                updated_at = NOW()`,
            [organizationId, jobId, job.customer_name]
        );

        if (['IN_PROGRESS', 'ON_SITE'].includes(job.status)) {
            const updateRes = await query(
                `UPDATE jobs SET status = 'AWAITING_CUSTOMER', updated_at = NOW()
                 WHERE id = $1 AND organization_id = $2 AND status IN ('IN_PROGRESS', 'ON_SITE')
                 RETURNING status`,
                [jobId, organizationId]
            );
            if (updateRes.rows.length === 0) {
                throw new ValidationError('Job status could not be updated to awaiting customer because it is no longer in progress or on site.');
            }
        }

        await jobActivityService.logActivity({
            organizationId,
            jobId,
            actorUserId: userId,
            eventType: 'CUSTOMER_APPROVAL_REQUESTED',
            metadata: {
                customerName: job.customer_name,
                customerPhone: job.customer_phone,
                approvalMethod: 'OTP',
                expiresInSeconds: OTP_TTL_SECONDS,
            },
        });

        await notificationQueue.dispatch(NOTIFICATION_EVENTS.CUSTOMER_APPROVAL_REQUESTED, {
            jobId,
            jobNumber: job.job_number,
            customerName: job.customer_name,
            customerPhone: job.customer_phone,
            devOtp: isDevOrDemo ? otp : undefined,
        });

        const responseData = {
            jobId,
            status: 'PENDING',
            expiresInSeconds: OTP_TTL_SECONDS,
            customerPhone: job.customer_phone,
        };

        if (isDevOrDemo || process.env.NODE_ENV === 'development') {
            responseData.devOtp = otp;
        }

        return responseData;
    }

    async verifyCustomerApproval({ organizationId, jobId, otp, notes, userId }) {
        if (!otp || String(otp).trim().length !== 6) {
            throw new ValidationError('Please enter a valid 6-digit verification code.');
        }

        const approvalKey = `opspilot:job-approval:${jobId}`;
        let otpData = null;

        if (isRedisAvailable()) {
            const redis = getRedisClient();
            const raw = await redis.get(approvalKey);
            if (raw) otpData = JSON.parse(raw);
        } else {
            const mem = memoryOtpStore.get(approvalKey);
            if (mem && mem.exp > Date.now()) otpData = mem;
        }

        if (!otpData) {
            throw new ValidationError('Verification code has expired or is invalid. Please request a new code.');
        }

        if (otpData.attempts >= MAX_ATTEMPTS) {
            if (isRedisAvailable()) {
                const redis = getRedisClient();
                await redis.del(approvalKey);
            } else {
                memoryOtpStore.delete(approvalKey);
            }
            throw new ValidationError('Too many incorrect verification attempts. Please request a new code.');
        }

        const candidateHash = this.hashOtp(otp);
        if (candidateHash !== otpData.otpHash) {
            otpData.attempts += 1;
            const remaining = MAX_ATTEMPTS - otpData.attempts;

            if (isRedisAvailable()) {
                const redis = getRedisClient();
                await redis.set(approvalKey, JSON.stringify(otpData), 'KEEPTTL');
            } else {
                memoryOtpStore.set(approvalKey, otpData);
            }

            if (remaining <= 0) {
                throw new ValidationError('Too many incorrect verification attempts. Please request a new code.');
            }

            throw new ValidationError(`Incorrect verification code. ${remaining} attempt(s) remaining.`);
        }

        if (isRedisAvailable()) {
            const redis = getRedisClient();
            await redis.del(approvalKey);
            await redis.del(`opspilot:job-approval-cooldown:${jobId}`);
        } else {
            memoryOtpStore.delete(approvalKey);
            memoryCooldownStore.delete(`opspilot:job-approval-cooldown:${jobId}`);
        }

        const appRes = await query(
            `UPDATE job_customer_approvals
            SET status = 'APPROVED', approved_at = NOW(), notes = $1, updated_at = NOW()
            WHERE job_id = $2 AND organization_id = $3
            RETURNING *`,
            [notes || 'Customer verified on-site via 6-digit OTP.', jobId, organizationId]
        );

        await jobActivityService.logActivity({
            organizationId,
            jobId,
            actorUserId: userId,
            eventType: 'OTP_VERIFIED',
            metadata: {
                approvalMethod: 'OTP',
                approvedAt: new Date().toISOString(),
                customerName: otpData.customerName,
            },
        });

        return {
            success: true,
            status: 'APPROVED',
            approvedAt: appRes.rows[0]?.approved_at || new Date().toISOString(),
            message: 'Customer verification completed successfully.',
        };
    }

    async saveSignatureApproval({ organizationId, jobId, signerName, signatureData, notes, userId }) {
        const jobRes = await query(
            `SELECT j.*, c.name as customer_name 
             FROM jobs j 
             JOIN customers c ON c.id = j.customer_id 
             WHERE j.id = $1 AND j.organization_id = $2`,
            [jobId, organizationId]
        );
        if (jobRes.rows.length === 0) throw new NotFoundError('Job not found.');
        const job = jobRes.rows[0];

        const finalSigner = (signerName || job.customer_name || 'Customer').trim();
        const notesContent = `Customer verified on-site via digital touch signature (${finalSigner}). ${notes || ''}`.trim();

        const appRes = await query(
            `INSERT INTO job_customer_approvals (
                organization_id, job_id, status, approval_method, customer_name_snapshot, requested_at, approved_at, notes, updated_at
            ) VALUES ($1, $2, 'APPROVED', 'SIGNATURE', $3, NOW(), NOW(), $4, NOW())
            ON CONFLICT (job_id) DO UPDATE
            SET status = 'APPROVED',
                approval_method = 'SIGNATURE',
                customer_name_snapshot = EXCLUDED.customer_name_snapshot,
                approved_at = NOW(),
                rejected_at = NULL,
                notes = EXCLUDED.notes,
                updated_at = NOW()
            RETURNING *`,
            [organizationId, jobId, finalSigner, notesContent]
        );

        await jobActivityService.logActivity({
            organizationId,
            jobId,
            actorUserId: userId,
            eventType: 'SIGNATURE_VERIFIED',
            metadata: {
                approvalMethod: 'SIGNATURE',
                approvedAt: new Date().toISOString(),
                signerName: finalSigner,
                hasSignatureData: Boolean(signatureData),
            },
        });

        return {
            success: true,
            status: 'APPROVED',
            approvalMethod: 'SIGNATURE',
            signerName: finalSigner,
            approvedAt: appRes.rows[0]?.approved_at || new Date().toISOString(),
            message: 'Customer digital signature recorded successfully.',
        };
    }

    async getApprovalStatus({ organizationId, jobId }) {
        const res = await query(
            `SELECT * FROM job_customer_approvals
            WHERE job_id = $1 AND organization_id = $2
            ORDER BY created_at DESC LIMIT 1`,
            [jobId, organizationId]
        );

        return res.rows[0] || null;
    }
}

module.exports = new CustomerApprovalService();
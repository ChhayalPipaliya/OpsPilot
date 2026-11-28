const { query, getClient } = require('../db');
const { NotFoundError, ValidationError, ConflictError, ForbiddenError } = require('../utils/errors');
const { validateCustomFieldsData } = require('../utils/fieldValidator');
const { invalidateDashboardCache } = require('./dashboardService');

const VALID_JOB_STATUSES = [ 'NEW', 'SCHEDULED', 'ASSIGNED', 'EN_ROUTE', 'ON_SITE', 'IN_PROGRESS', 'AWAITING_CUSTOMER', 'COMPLETED', 'CANCELLED'];
const STATUS_TRANSITION_MAP = {
    NEW: ['SCHEDULED', 'ASSIGNED', 'EN_ROUTE', 'IN_PROGRESS', 'CANCELLED'],
    SCHEDULED: ['ASSIGNED', 'EN_ROUTE', 'ON_SITE', 'IN_PROGRESS', 'CANCELLED'],
    ASSIGNED: ['SCHEDULED', 'EN_ROUTE', 'ON_SITE', 'IN_PROGRESS', 'CANCELLED'],
    EN_ROUTE: ['ON_SITE', 'IN_PROGRESS', 'CANCELLED'],
    ON_SITE: ['IN_PROGRESS', 'AWAITING_CUSTOMER', 'COMPLETED', 'CANCELLED'],
    IN_PROGRESS: ['ON_SITE', 'AWAITING_CUSTOMER', 'COMPLETED', 'CANCELLED'],
    AWAITING_CUSTOMER: ['IN_PROGRESS', 'COMPLETED', 'CANCELLED'],
    COMPLETED: [],
    CANCELLED: [],
};

const generateJobNumber = async (client, organizationId) => {
    const year = new Date().getFullYear();
    const countRes = await client.query(
        `SELECT COUNT(*) as cnt FROM jobs 
        WHERE organization_id = $1 AND EXTRACT(YEAR FROM created_at) = $2`,
        [organizationId, year]
    );
    const nextSeq = parseInt(countRes.rows[0].cnt, 10) + 1;
    return `JOB-${year}-${String(nextSeq).padStart(4, '0')}`;
};

const listJobs = async ({
    organizationId,
    search = '',
    status = '',
    priority = '',
    technicianId = '',
    serviceId = '',
    customerId = '',
    page = 1,
    limit = 20,
}) => {
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
    const offset = (pageNum - 1) * limitNum;
    const whereClauses = ['j.organization_id = $1'];
    const params = [organizationId];
    let paramIdx = 2;

    if (search && search.trim()) {
        const pattern = `%${search.trim()}%`;
        whereClauses.push(
            `(j.job_number ILIKE $${paramIdx} OR j.title ILIKE $${paramIdx} OR c.name ILIKE $${paramIdx} OR c.phone ILIKE $${paramIdx} OR t.name ILIKE $${paramIdx})`
        );
        params.push(pattern);
        paramIdx++;
    }

    if (status && status.trim()) {
        whereClauses.push(`j.status = $${paramIdx}`);
        params.push(status.trim().toUpperCase());
        paramIdx++;
    }

    if (priority && priority.trim()) {
        whereClauses.push(`j.priority = $${paramIdx}`);
        params.push(priority.trim().toUpperCase());
        paramIdx++;
    }

    if (technicianId && technicianId.trim()) {
        whereClauses.push(`j.technician_id = $${paramIdx}`);
        params.push(technicianId.trim());
        paramIdx++;
    }

    if (serviceId && serviceId.trim()) {
        whereClauses.push(`j.service_id = $${paramIdx}`);
        params.push(serviceId.trim());
        paramIdx++;
    }

    if (customerId && customerId.trim()) {
        whereClauses.push(`j.customer_id = $${paramIdx}`);
        params.push(customerId.trim());
        paramIdx++;
    }

    const whereSql = whereClauses.join(' AND ');
    const countRes = await query(
        `SELECT COUNT(*) as total 
        FROM jobs j
        JOIN customers c ON c.id = j.customer_id
        LEFT JOIN technicians t ON t.id = j.technician_id
        WHERE ${whereSql}`,
        params
    );
    const total = parseInt(countRes.rows[0].total, 10);
    const totalPages = Math.ceil(total / limitNum);

    const dataRes = await query(
        `SELECT j.*,
            c.name as customer_name, c.phone as customer_phone, c.city as customer_city,
            a.name as asset_name, a.brand as asset_brand, a.model as asset_model,
            s.name as service_name, s.key as service_key, s.key as service_code,
            t.name as technician_name, t.phone as technician_phone,
            sr.request_number
        FROM jobs j
        JOIN customers c ON c.id = j.customer_id
        LEFT JOIN assets a ON a.id = j.asset_id
        LEFT JOIN services s ON s.id = j.service_id
        LEFT JOIN technicians t ON t.id = j.technician_id
        LEFT JOIN service_requests sr ON sr.id = j.request_id
        WHERE ${whereSql}
        ORDER BY j.created_at DESC
        LIMIT $${paramIdx} OFFSET $${paramIdx + 1}`,
        [...params, limitNum, offset]
    );

    return {
        data: dataRes.rows,
        items: dataRes.rows,
        pagination: {
            total,
            page: pageNum,
            limit: limitNum,
            totalPages,
            hasNext: pageNum < totalPages,
            hasPrev: pageNum > 1,
        },
    };
};

const getJobById = async ({ organizationId, jobId }) => {
    const res = await query(
        `SELECT j.*,
            c.name as customer_name, c.phone as customer_phone, c.email as customer_email,
            c.address_line1 as customer_address, c.city as customer_city,
            a.name as asset_name, a.brand as asset_brand, a.model as asset_model, a.specifications as asset_specifications,
            s.name as service_name, s.key as service_key, s.key as service_code,
            t.name as technician_name, t.phone as technician_phone, t.email as technician_email,
            sr.request_number, sr.created_at as request_created_at,
            u.full_name as creator_name
        FROM jobs j
        JOIN customers c ON c.id = j.customer_id
        LEFT JOIN assets a ON a.id = j.asset_id
        LEFT JOIN services s ON s.id = j.service_id
        LEFT JOIN technicians t ON t.id = j.technician_id
        LEFT JOIN service_requests sr ON sr.id = j.request_id
        LEFT JOIN users u ON u.id = j.created_by
        WHERE j.id = $1 AND j.organization_id = $2`,
        [jobId, organizationId]
    );

    if (res.rows.length === 0) {
        throw new NotFoundError('Job not found.');
    }

    const job = res.rows[0];
    const fieldsRes = await query(
        `SELECT cf.id, cf.key, cf.name, cf.field_type, cf.is_required, cf.placeholder,
            cf.options, cf.default_value, cf.sort_order, cf.service_id
        FROM custom_fields cf
        JOIN organizations o ON o.business_type_id = cf.business_type_id
        WHERE o.id = $1
            AND (cf.service_id = $2 OR cf.service_id IS NULL)
        ORDER BY cf.sort_order ASC, cf.id ASC`,
        [organizationId, job.service_id]
    );

    return {
        ...job,
        custom_fields_data: job.custom_fields_data || {},
        customFields: fieldsRes.rows,
    };
};

const createJob = async ({ organizationId, userId, data }) => {
    const planLimitService = require('./planLimitService');
    await planLimitService.enforceLimit(organizationId, 'max_jobs_per_month');

    const { customerId, assetId, serviceId, technicianId, title, description, priority = 'MEDIUM', scheduledAt, customFieldsData = {}, internalNotes } = data;
    const custRes = await query(
        `SELECT id FROM customers WHERE id = $1 AND organization_id = $2 AND is_archived = FALSE`,
        [customerId, organizationId]
    );
    if (custRes.rows.length === 0) {
        throw new ValidationError('Customer not found or does not belong to your organization.');
    }

    if (assetId) {
        const assetRes = await query(
            `SELECT id FROM assets WHERE id = $1 AND customer_id = $2 AND organization_id = $3 AND is_archived = FALSE`,
            [assetId, customerId, organizationId]
        );
        if (assetRes.rows.length === 0) {
            throw new ValidationError('Asset not found or does not belong to selected customer.');
        }
    }

    if (serviceId) {
        const srvRes = await query(
            `SELECT s.id FROM services s
            JOIN organizations o ON o.business_type_id = s.business_type_id
            WHERE s.id = $1 AND o.id = $2 AND s.is_active = TRUE`,
            [serviceId, organizationId]
        );
        if (srvRes.rows.length === 0) {
            throw new ValidationError('Selected service is not available for your industry.');
        }
    }

    const validatedFields = serviceId ? await validateCustomFieldsData(organizationId, serviceId, customFieldsData, { stage: 'REQUEST' }) : customFieldsData;
    if (technicianId) {
        const techRes = await query(
            `SELECT id, name FROM technicians WHERE id = $1 AND organization_id = $2 AND status != 'inactive'`,
            [technicianId, organizationId]
        );
        if (techRes.rows.length === 0) {
            throw new ValidationError('Technician not found or is inactive.');
        }

        if (scheduledAt) {
            const conflictRes = await query(
                `SELECT id, job_number, scheduled_at FROM jobs 
                WHERE organization_id = $1 AND technician_id = $2 
                AND status NOT IN ('COMPLETED', 'CANCELLED')
                AND scheduled_at >= $3::timestamptz - interval '1 hour 59 minutes'
                AND scheduled_at <= $3::timestamptz + interval '1 hour 59 minutes'
                LIMIT 1`,
                [organizationId, technicianId, scheduledAt]
            );
            if (conflictRes.rows.length > 0) {
                const conflictJob = conflictRes.rows[0];
                throw new ConflictError(
                    `Technician ${techRes.rows[0].name} already has job ${conflictJob.job_number} scheduled near this time.`
                );
            }
        }
    }

    let status = 'NEW';
    if (technicianId && scheduledAt) status = 'SCHEDULED';
    else if (technicianId) status = 'ASSIGNED';
    else if (scheduledAt) status = 'SCHEDULED';

    const client = await getClient();
    try {
        const jobNumber = await generateJobNumber(client, organizationId);
        const res = await client.query(
            `INSERT INTO jobs (
                organization_id, customer_id, asset_id, service_id, technician_id,
                job_number, status, priority, title, description, scheduled_at,
                custom_fields_data, internal_notes, created_by, created_at, updated_at
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, NOW(), NOW())
            RETURNING *`,
            [
                organizationId, customerId,
                assetId || null,
                serviceId || null,
                technicianId || null,
                jobNumber,
                status,
                priority ? priority.toUpperCase() : 'MEDIUM',
                title || 'Service Job',
                description || null,
                scheduledAt ? new Date(scheduledAt) : null,
                JSON.stringify(validatedFields),
                internalNotes || null,
                userId || null,
            ]
        );

        invalidateDashboardCache(organizationId).catch(() => {});
        return res.rows[0];
    } finally {
        client.release();
    }
};

const assignTechnician = async ({ organizationId, jobId, technicianId }) => {
    const client = await getClient();
    try {
        await client.query('BEGIN');

        const jobRes = await client.query(
            `SELECT * FROM jobs WHERE id = $1 AND organization_id = $2 FOR UPDATE`,
            [jobId, organizationId]
        );
        if (jobRes.rows.length === 0) {
            throw new NotFoundError('Job not found.');
        }
        const job = jobRes.rows[0];

        if (['COMPLETED', 'CANCELLED'].includes(job.status)) {
            throw new ValidationError(`Cannot assign technician to a ${job.status.toLowerCase()} job.`);
        }

        if (!technicianId) {
            const res = await client.query(
                `UPDATE jobs SET technician_id = NULL, updated_at = NOW() WHERE id = $1 AND organization_id = $2 RETURNING *`,
                [jobId, organizationId]
            );
            await client.query('COMMIT');
            invalidateDashboardCache(organizationId).catch(() => {});
            return res.rows[0];
        }

        const techRes = await client.query(
            `SELECT id, name FROM technicians WHERE id = $1 AND organization_id = $2 AND status != 'inactive'`,
            [technicianId, organizationId]
        );
        if (techRes.rows.length === 0) {
            throw new ValidationError('Technician not found or is inactive.');
        }

        if (job.scheduled_at) {
            const conflictRes = await client.query(
                `SELECT id, job_number, scheduled_at FROM jobs 
                WHERE organization_id = $1 AND technician_id = $2 AND id != $3
                AND status NOT IN ('COMPLETED', 'CANCELLED')
                AND scheduled_at >= $4::timestamptz - interval '1 hour 59 minutes'
                AND scheduled_at <= $4::timestamptz + interval '1 hour 59 minutes'
                LIMIT 1`,
                [organizationId, technicianId, jobId, job.scheduled_at]
            );

            if (conflictRes.rows.length > 0) {
                const conflictJob = conflictRes.rows[0];
                throw new ConflictError(
                    `Technician ${techRes.rows[0].name} already has job ${conflictJob.job_number} scheduled near this time (${new Date(conflictJob.scheduled_at).toLocaleTimeString()}).`
                );
            }
        }

        const nextStatus = job.status === 'NEW' ? 'ASSIGNED' : job.status;
        const res = await client.query(
            `UPDATE jobs SET technician_id = $1, status = $2, updated_at = NOW()
            WHERE id = $3 AND organization_id = $4
            RETURNING *`,
            [technicianId, nextStatus, jobId, organizationId]
        );

        await client.query('COMMIT');
        invalidateDashboardCache(organizationId).catch(() => {});
        return res.rows[0];
    } catch (err) {
        await client.query('ROLLBACK');
        throw err;
    } finally {
        client.release();
    }
};

const scheduleJob = async ({ organizationId, jobId, scheduledAt, technicianId }) => {
    if (!scheduledAt) {
        throw new ValidationError('Scheduled date and time is required.');
    }

    const client = await getClient();
    try {
        await client.query('BEGIN');

        const jobRes = await client.query(
            `SELECT j.*,
                c.name as customer_name, c.phone as customer_phone,
                t.name as technician_name
            FROM jobs j
            JOIN customers c ON c.id = j.customer_id
            LEFT JOIN technicians t ON t.id = j.technician_id
            WHERE j.id = $1 AND j.organization_id = $2 FOR UPDATE OF j`,
            [jobId, organizationId]
        );

        if (jobRes.rows.length === 0) {
            throw new NotFoundError('Job not found.');
        }

        const job = jobRes.rows[0];

        if (['COMPLETED', 'CANCELLED'].includes(job.status)) {
            throw new ValidationError(`Cannot schedule a ${job.status.toLowerCase()} job.`);
        }

        const effectiveTechId = technicianId !== undefined ? technicianId : job.technician_id;
        let assignedTechName = job.technician_name;
        if (effectiveTechId) {
            const techRes = await client.query(
                `SELECT id, name FROM technicians WHERE id = $1 AND organization_id = $2 AND status != 'inactive'`,
                [effectiveTechId, organizationId]
            );
            if (techRes.rows.length === 0) {
                throw new ValidationError('Technician not found or is inactive.');
            }
            assignedTechName = techRes.rows[0].name;

            const conflictRes = await client.query(
                `SELECT id, job_number, scheduled_at FROM jobs 
                WHERE organization_id = $1 AND technician_id = $2 AND id != $3
                    AND status NOT IN ('COMPLETED', 'CANCELLED')
                    AND scheduled_at >= $4::timestamptz - interval '1 hour 59 minutes'
                    AND scheduled_at <= $4::timestamptz + interval '1 hour 59 minutes'
                LIMIT 1`,
                [organizationId, effectiveTechId, jobId, scheduledAt]
            );

            if (conflictRes.rows.length > 0) {
                const conflictJob = conflictRes.rows[0];
                throw new ConflictError(
                    `Technician ${techRes.rows[0].name} already has job ${conflictJob.job_number} scheduled near this time (${new Date(conflictJob.scheduled_at).toLocaleTimeString()}).`
                );
            }
        }

        const nextStatus = ['NEW', 'ASSIGNED'].includes(job.status) ? 'SCHEDULED' : job.status;
        const res = await client.query(
            `UPDATE jobs SET scheduled_at = $1, technician_id = $2, status = $3, updated_at = NOW()
            WHERE id = $4 AND organization_id = $5
            RETURNING *`,
            [new Date(scheduledAt), effectiveTechId || null, nextStatus, jobId, organizationId]
        );

        await client.query('COMMIT');

        const notificationQueue = require('../jobs/notificationQueue');
        notificationQueue.dispatch(notificationQueue.NOTIFICATION_EVENTS.JOB_SCHEDULED, {
            jobId,
            jobNumber: job.job_number,
            customerName: job.customer_name,
            customerPhone: job.customer_phone,
            technicianName: assignedTechName,
            organizationId,
            customerId: job.customer_id,
        });

        invalidateDashboardCache(organizationId).catch(() => {});
        return res.rows[0];
    } catch (err) {
        await client.query('ROLLBACK');
        throw err;
    } finally {
        client.release();
    }
};

const updateJobStatus = async ({ organizationId, jobId, status, internalNotes, userRole, technicianId }) => {
    const normalizedStatus = status ? status.toUpperCase() : '';

    if (!VALID_JOB_STATUSES.includes(normalizedStatus)) {
        throw new ValidationError(
            `Invalid job status '${status}'. Allowed statuses: ${VALID_JOB_STATUSES.join(', ')}`
        );
    }

    const client = await getClient();
    try {
        await client.query('BEGIN');

        const jobRes = await client.query(
            `SELECT j.*,
                c.name as customer_name, c.phone as customer_phone,
                s.name as service_name,
                t.name as technician_name
            FROM jobs j
            JOIN customers c ON c.id = j.customer_id
            LEFT JOIN services s ON s.id = j.service_id
            LEFT JOIN technicians t ON t.id = j.technician_id
            WHERE j.id = $1 AND j.organization_id = $2 FOR UPDATE OF j`,
            [jobId, organizationId]
        );

        if (jobRes.rows.length === 0) {
            throw new NotFoundError('Job not found.');
        }

        const job = jobRes.rows[0];

        if (userRole === 'TECHNICIAN') {
            if (!technicianId || job.technician_id !== technicianId) {
                throw new ForbiddenError('You can only update status for jobs assigned to you');
            }
        }

        if (job.status === normalizedStatus) {
            await client.query('COMMIT');
            return job;
        }

        if (['COMPLETED', 'CANCELLED'].includes(job.status)) {
            throw new ValidationError(
                `Invalid status transition from terminal state '${job.status}'. Job cannot be transitioned out of ${job.status}.`
            );
        }

        const allowedTransitions = STATUS_TRANSITION_MAP[job.status] || [];
        if (!allowedTransitions.includes(normalizedStatus)) {
            throw new ValidationError(
                `Invalid status transition from '${job.status}' to '${normalizedStatus}'. Allowed next states: ${allowedTransitions.join(', ') || 'None'}`
            );
        }

        let startedAt = job.started_at;
        let completedAt = job.completed_at;

        if (['IN_PROGRESS', 'ON_SITE', 'EN_ROUTE'].includes(normalizedStatus) && !startedAt) {
            startedAt = new Date();
        }

        if (normalizedStatus === 'COMPLETED') {
            if (userRole === 'TECHNICIAN') {
                const workflowExecutionService = require('./workflowExecutionService');
                await workflowExecutionService.validateCompletion({ organizationId, jobId });
            }
            completedAt = new Date();
        }

        const notes = internalNotes !== undefined ? internalNotes : job.internal_notes;
        const res = await client.query(
            `UPDATE jobs SET
                status = $1, started_at = $2, completed_at = $3, internal_notes = $4, updated_at = NOW()
            WHERE id = $5 AND organization_id = $6
            RETURNING *`,
            [normalizedStatus, startedAt, completedAt, notes, jobId, organizationId]
        );

        const updatedJob = res.rows[0];
        await client.query('COMMIT');

        const jobActivityService = require('./jobActivityService');
        const activityEventType = normalizedStatus === 'COMPLETED' ? 'JOB_COMPLETED' : 'STATUS_UPDATED';
        await jobActivityService.logActivity({
            organizationId,
            jobId,
            actorUserId: null,
            eventType: activityEventType,
            metadata: { previousStatus: job.status, newStatus: normalizedStatus },
        });

        const notificationQueue = require('../jobs/notificationQueue');
        if (normalizedStatus === 'EN_ROUTE') {
            notificationQueue.dispatch(notificationQueue.NOTIFICATION_EVENTS.TECHNICIAN_EN_ROUTE, {
                jobId,
                jobNumber: job.job_number,
                customerName: job.customer_name,
                customerPhone: job.customer_phone,
                technicianName: job.technician_name,
                organizationId,
                customerId: job.customer_id,
            });
        }

        if (normalizedStatus === 'COMPLETED') {
            if (job.asset_id) {
                try {
                    const amcService = require('./amcService');
                    amcService.consumeAmcVisit(organizationId, job.asset_id, jobId).catch(() => {});
                } catch (e) {}

                try {
                    const execRes = await query(
                        `SELECT diagnosis, work_performed FROM job_execution_records WHERE job_id = $1`,
                        [jobId]
                    );
                    const exec = execRes.rows[0];
                    const summary = exec && exec.work_performed ? exec.work_performed : `${job.service_name || 'Service'} completed successfully.`;

                    await query(
                        `INSERT INTO asset_service_events (
                            organization_id, asset_id, job_id, service_id, event_type, summary, performed_by, occurred_at, created_at
                        ) VALUES ($1, $2, $3, $4, 'JOB_COMPLETED', $5, $6, NOW(), NOW())`,
                        [ organizationId, job.asset_id, jobId, job.service_id, summary, job.technician_name || 'Technician' ]
                    );
                } catch (assetErr) { }
            }

            notificationQueue.dispatch(notificationQueue.NOTIFICATION_EVENTS.JOB_COMPLETED, {
                jobId,
                jobNumber: job.job_number,
                customerName: job.customer_name,
                customerPhone: job.customer_phone,
                organizationId,
                customerId: job.customer_id,
            });
        }

        const { getIo } = require('../utils/socket');
        const io = getIo();
        if (io) {
            io.to(`org:${organizationId}`).emit('job.status.updated', {
                jobId,
                status: normalizedStatus,
                job: updatedJob,
            });
        }

        invalidateDashboardCache(organizationId).catch(() => {});
        return updatedJob;
    } catch (err) {
        await client.query('ROLLBACK');
        throw err;
    } finally {
        client.release();
    }
};

const cancelJob = async ({ organizationId, jobId, userId, reason }) => {
    const client = await getClient();
    try {
        await client.query('BEGIN');

        const peekRes = await client.query(
            `SELECT id, request_id FROM jobs WHERE id = $1 AND organization_id = $2`,
            [jobId, organizationId]
        );
        if (peekRes.rows.length === 0) {
            throw new NotFoundError('Job not found.');
        }

        let linkedSr = null;
        if (peekRes.rows[0].request_id) {
            const srRes = await client.query(
                `SELECT * FROM service_requests WHERE id = $1 AND organization_id = $2 FOR UPDATE`,
                [peekRes.rows[0].request_id, organizationId]
            );
            if (srRes.rows.length > 0) {
                linkedSr = srRes.rows[0];
            }
        }

        const jobRes = await client.query(
            `SELECT j.*, c.name as customer_name, c.phone as customer_phone, t.name as technician_name
            FROM jobs j
            JOIN customers c ON c.id = j.customer_id
            LEFT JOIN technicians t ON t.id = j.technician_id
            WHERE j.id = $1 AND j.organization_id = $2 FOR UPDATE OF j`,
            [jobId, organizationId]
        );

        const job = jobRes.rows[0];
        if (['COMPLETED', 'CANCELLED'].includes(job.status)) {
            throw new ValidationError(`Cannot cancel a ${job.status.toLowerCase()} job.`);
        }

        const cancelReason = (reason && String(reason).trim()) || 'Cancelled by provider';
        const res = await client.query(
            `UPDATE jobs SET
                status = 'CANCELLED',
                updated_at = NOW()
            WHERE id = $1 AND organization_id = $2
            RETURNING *`,
            [jobId, organizationId]
        );

        await client.query('SAVEPOINT cancel_job_audit');
        try {
            await client.query(
                `UPDATE jobs SET
                    cancellation_source = 'PROVIDER_CANCEL',
                    cancellation_reason = $1,
                    cancelled_at = NOW(),
                    previous_status = $2,
                    cancelled_by = $3,
                    cancelled_by_user_id = $3
                WHERE id = $4 AND organization_id = $5`,
                [cancelReason, job.status, userId || null, jobId, organizationId]
            );
            await client.query('RELEASE SAVEPOINT cancel_job_audit');
        } catch (colErr) {
            await client.query('ROLLBACK TO SAVEPOINT cancel_job_audit');
            if (colErr.code !== '42703') {
                throw colErr;
            }
        }

        if (linkedSr && linkedSr.status !== 'CANCELLED') {
            await client.query(
                `UPDATE service_requests SET
                    status = 'CANCELLED',
                    updated_at = NOW()
                WHERE id = $1 AND organization_id = $2`,
                [linkedSr.id, organizationId]
            );

            await client.query('SAVEPOINT cancel_sr_audit');
            try {
                await client.query(
                    `UPDATE service_requests SET
                        cancellation_source = 'PROVIDER_CANCEL',
                        cancellation_reason = $1,
                        cancelled_at = NOW(),
                        previous_status = $2,
                        cancelled_by = $3,
                        cancelled_by_user_id = $3
                    WHERE id = $4 AND organization_id = $5`,
                    [cancelReason, linkedSr.status, userId || null, linkedSr.id, organizationId]
                );
                await client.query('RELEASE SAVEPOINT cancel_sr_audit');
            } catch (srColErr) {
                await client.query('ROLLBACK TO SAVEPOINT cancel_sr_audit');
                if (srColErr.code !== '42703') {
                    throw srColErr;
                }
            }
        }

        const eventBus = require('./eventBus');
        let stagedEventId = null;
        try {
            stagedEventId = await eventBus.stageEvent(client, {
                organizationId,
                eventKey: 'JOB_CANCELLED',
                entityType: 'JOB',
                entityId: jobId,
                customerId: job.customer_id,
                jobId,
                metadata: {
                    cancellationSource: 'PROVIDER_CANCEL',
                    cancellationReason: cancelReason,
                    jobNumber: job.job_number,
                    customerName: job.customer_name,
                    customerPhone: job.customer_phone,
                },
            });
        } catch (notifErr) { }

        await client.query('COMMIT');

        const jobActivityService = require('./jobActivityService');
        await jobActivityService.logActivity({
            organizationId,
            jobId,
            actorUserId: userId || null,
            eventType: 'JOB_CANCELLED',
            metadata: {
                previousStatus: job.status,
                newStatus: 'CANCELLED',
                cancellationSource: 'PROVIDER_CANCEL',
                reason: cancelReason,
            },
        });

        const notificationQueue = require('../jobs/notificationQueue');
        notificationQueue.dispatch(notificationQueue.NOTIFICATION_EVENTS.JOB_CANCELLED, {
            jobId,
            jobNumber: job.job_number,
            customerName: job.customer_name,
            customerPhone: job.customer_phone,
            technicianName: job.technician_name,
            organizationId,
            customerId: job.customer_id,
            reason: cancelReason,
            stagedEventId,
        });

        invalidateDashboardCache(organizationId).catch(() => {});
        return res.rows[0];
    } catch (err) {
        await client.query('ROLLBACK');
        throw err;
    } finally {
        client.release();
    }
};

const updateJobCustomFields = async ({ organizationId, jobId, customFieldsData, userRole, technicianId, userId }) => {
    const jobRes = await query(
        `SELECT j.id, j.organization_id, j.service_id, j.technician_id, j.status, j.custom_fields_data
        FROM jobs j
        WHERE j.id = $1 AND j.organization_id = $2`,
        [jobId, organizationId]
    );

    if (jobRes.rows.length === 0) {
        throw new NotFoundError('Job not found.');
    }

    const job = jobRes.rows[0];
    if (userRole === 'TECHNICIAN') {
        if (!technicianId || job.technician_id !== technicianId) {
            throw new ForbiddenError('Access denied. You are not assigned to this job.');
        }
    }

    if (['COMPLETED', 'CANCELLED'].includes(job.status)) {
        throw new ValidationError(`Cannot update custom fields on a ${job.status.toLowerCase()} job.`);
    }

    if (!customFieldsData || typeof customFieldsData !== 'object') {
        throw new ValidationError('customFieldsData must be an object.');
    }

    const { validateCustomFieldsData } = require('../utils/fieldValidator');
    const existing = job.custom_fields_data || {};
    const mergedInput = { ...existing, ...customFieldsData };
    const validated = await validateCustomFieldsData(
        organizationId,
        job.service_id,
        mergedInput,
        {
            allowPartial: true,
            rejectUnknownKeys: userRole === 'TECHNICIAN',
            newKeysOnly: Object.keys(customFieldsData),
        }
    );

    const updateRes = await query(
        `UPDATE jobs
        SET custom_fields_data = $1, updated_at = NOW()
        WHERE id = $2 AND organization_id = $3
        RETURNING *`,
        [JSON.stringify(validated), jobId, organizationId]
    );

    const jobActivityService = require('./jobActivityService');
    await jobActivityService.logActivity({
        organizationId,
        jobId,
        actorUserId: userId || null,
        eventType: 'CUSTOM_FIELDS_UPDATED',
        metadata: { updatedKeys: Object.keys(validated) },
    });
    return updateRes.rows[0];
};

module.exports = { listJobs, getJobById, createJob, assignTechnician, scheduleJob, updateJobStatus, cancelJob, updateJobCustomFields };
const { query, getClient } = require('../config/db');
const { NotFoundError, ValidationError, ForbiddenError } = require('../utils/errors');

const partService = require('./partService');

const storageService = require('./storageService');
const jobActivityService = require('./jobActivityService');
const workflowExecutionService = require('./workflowExecutionService');
const { getIo } = require('../utils/socket');
const notificationQueue = require('../jobs/notificationQueue');
const { NOTIFICATION_EVENTS } = notificationQueue;

class TechnicianJobService {
    async listAssignedJobs({ organizationId, technicianId, tab = 'today', search = '' }) {
        if (!technicianId) {
            return { jobs: [], counters: { today: 0, upcoming: 0, completed: 0, total: 0 } };
        }

        const whereClauses = ['j.organization_id = $1', 'j.technician_id = $2'];
        const params = [organizationId, technicianId];
        let paramIdx = 3;

        if (search && search.trim()) {
            const pattern = `%${search.trim()}%`;
            whereClauses.push(
                `(j.job_number ILIKE $${paramIdx} OR j.title ILIKE $${paramIdx} OR c.name ILIKE $${paramIdx} OR c.phone ILIKE $${paramIdx} OR c.address_line1 ILIKE $${paramIdx})`
            );
            params.push(pattern);
            paramIdx++;
        }

        if (tab === 'today') {
            whereClauses.push(
                `((j.scheduled_at::date = CURRENT_DATE) OR (j.status IN ('ASSIGNED', 'EN_ROUTE', 'ON_SITE', 'IN_PROGRESS', 'AWAITING_CUSTOMER')))`
            );
        } else if (tab === 'upcoming') {
            whereClauses.push(`(j.scheduled_at > NOW() AND j.status IN ('SCHEDULED', 'ASSIGNED'))`);
        } else if (tab === 'completed') {
            whereClauses.push(`(j.status = 'COMPLETED')`);
        }

        const whereSql = whereClauses.join(' AND ');
        const jobsRes = await query(
            `SELECT j.*,
                c.name as customer_name, c.phone as customer_phone, c.address_line1 as customer_address,
                c.city as customer_city,
                a.name as asset_name, a.brand as asset_brand, a.model as asset_model,
                s.name as service_name, s.key as service_key, s.estimated_duration_minutes,
                t.name as technician_name
            FROM jobs j
            JOIN customers c ON c.id = j.customer_id
            LEFT JOIN assets a ON a.id = j.asset_id
            LEFT JOIN services s ON s.id = j.service_id
            LEFT JOIN technicians t ON t.id = j.technician_id
            WHERE ${whereSql}
            ORDER BY 
                CASE 
                    WHEN j.status IN ('EN_ROUTE', 'ON_SITE', 'IN_PROGRESS', 'AWAITING_CUSTOMER') THEN 1
                    WHEN j.status = 'ASSIGNED' THEN 2
                    WHEN j.status = 'SCHEDULED' THEN 3
                    ELSE 4
                END ASC,
                j.scheduled_at ASC NULLS LAST,
                j.created_at DESC`,
            params
        );

        const countsRes = await query(
            `SELECT 
                COUNT(*) FILTER (WHERE (scheduled_at::date = CURRENT_DATE) OR (status IN ('ASSIGNED', 'EN_ROUTE', 'ON_SITE', 'IN_PROGRESS', 'AWAITING_CUSTOMER'))) as today_count,
                COUNT(*) FILTER (WHERE scheduled_at > NOW() AND status IN ('SCHEDULED', 'ASSIGNED')) as upcoming_count,
                COUNT(*) FILTER (WHERE status = 'COMPLETED') as completed_count,
                COUNT(*) as total_count
            FROM jobs
            WHERE organization_id = $1 AND technician_id = $2`,
            [organizationId, technicianId]
        );

        const counts = countsRes.rows[0] || {};
        return {
            jobs: jobsRes.rows,
            counters: {
                today: parseInt(counts.today_count || 0, 10),
                upcoming: parseInt(counts.upcoming_count || 0, 10),
                completed: parseInt(counts.completed_count || 0, 10),
                total: parseInt(counts.total_count || 0, 10),
            },
        };
    }

    async getAssignedJobById({ organizationId, technicianId, jobId }) {
        const jobRes = await query(
            `SELECT j.*,
                c.name as customer_name, c.phone as customer_phone, c.email as customer_email,
                c.address_line1 as customer_address, c.city as customer_city, c.state as customer_state,
                c.postal_code as customer_pin,
                a.name as asset_name, a.brand as asset_brand, a.model as asset_model,
                a.serial_number as asset_serial, a.specifications as asset_specifications,
                s.name as service_name, s.key as service_key, s.description as service_desc,
                s.estimated_duration_minutes,
                t.name as technician_name, t.phone as technician_phone
            FROM jobs j
            JOIN customers c ON c.id = j.customer_id
            LEFT JOIN assets a ON a.id = j.asset_id
            LEFT JOIN services s ON s.id = j.service_id
            LEFT JOIN technicians t ON t.id = j.technician_id
            WHERE j.id = $1 AND j.organization_id = $2`,
            [jobId, organizationId]
        );

        if (jobRes.rows.length === 0) {
            throw new NotFoundError('Job not found.');
        }

        const job = jobRes.rows[0];
        if (technicianId && job.technician_id !== technicianId) {
            throw new ForbiddenError('Access denied. You can only view jobs assigned to you.');
        }

        const [workflowProgress, locRes, mediaRes, execRes, partsRes, approvalRes, activityRes, customFieldsRes] =
            await Promise.all([
                workflowExecutionService.getExecutionProgress({ organizationId, jobId }),
                query(
                    `SELECT * FROM job_location_events WHERE job_id = $1 AND organization_id = $2 ORDER BY captured_at DESC`,
                    [jobId, organizationId]
                ),
                query(
                    `SELECT * FROM job_media WHERE job_id = $1 AND organization_id = $2 ORDER BY created_at ASC`,
                    [jobId, organizationId]
                ),
                query(
                    `SELECT * FROM job_execution_records WHERE job_id = $1 AND organization_id = $2`,
                    [jobId, organizationId]
                ),
                query(
                    `SELECT * FROM job_parts_used WHERE job_id = $1 AND organization_id = $2 ORDER BY created_at ASC`,
                    [jobId, organizationId]
                ),
                query(
                    `SELECT * FROM job_customer_approvals WHERE job_id = $1 AND organization_id = $2 ORDER BY created_at DESC LIMIT 1`,
                    [jobId, organizationId]
                ),
                jobActivityService.getActivitiesForJob({ organizationId, jobId }),
                query(
                    `SELECT cf.id, cf.key, cf.name, cf.field_type, cf.is_required, cf.placeholder,
                        cf.options, cf.default_value, cf.sort_order, cf.service_id, cf.field_stage
                    FROM custom_fields cf
                    JOIN organizations o ON o.business_type_id = cf.business_type_id
                    WHERE o.id = $1
                        AND (cf.service_id = $2 OR cf.service_id IS NULL)
                    ORDER BY cf.sort_order ASC, cf.id ASC`,
                    [organizationId, job.service_id]
                ),
            ]);

        return {
            ...job,
            custom_fields_data: job.custom_fields_data || {},
            customFields: customFieldsRes.rows,
            workflowProgress,
            locationEvents: locRes.rows,
            media: mediaRes.rows,
            executionRecord: execRes.rows[0] || null,
            partsUsed: partsRes.rows,
            customerApproval: approvalRes.rows[0] || null,
            timeline: activityRes,
        };
    }

    async recordLocationEvent({ organizationId, technicianId, jobId, eventType, latitude, longitude, accuracyMeters, userId }) {
        const lat = parseFloat(latitude);
        const lng = parseFloat(longitude);

        if (isNaN(lat) || lat < -90 || lat > 90) {
            throw new ValidationError(`Invalid latitude '${latitude}'. Must be between -90 and 90.`);
        }

        if (isNaN(lng) || lng < -180 || lng > 180) {
            throw new ValidationError(`Invalid longitude '${longitude}'. Must be between -180 and 180.`);
        }

        const validEvents = ['EN_ROUTE', 'ARRIVAL', 'DEPARTURE', 'ON_SITE'];
        const normEvent = (eventType || 'ARRIVAL').toUpperCase();
        if (!validEvents.includes(normEvent)) {
            throw new ValidationError(`Invalid event type '${eventType}'. Allowed: ${validEvents.join(', ')}.`);
        }

        const jobRes = await query(
            `SELECT id, technician_id, status, job_number FROM jobs WHERE id = $1 AND organization_id = $2`,
            [jobId, organizationId]
        );
        if (jobRes.rows.length === 0) {
            throw new NotFoundError('Job not found.');
        }
        const job = jobRes.rows[0];

        if (technicianId && job.technician_id !== technicianId) {
            throw new ForbiddenError('Access denied. You are not assigned to this job.');
        }

        if (['COMPLETED', 'CANCELLED'].includes(job.status)) {
            throw new ValidationError(`Cannot record location events for a ${job.status.toLowerCase()} job.`);
        }

        if (normEvent === 'EN_ROUTE' && ['ON_SITE', 'IN_PROGRESS', 'AWAITING_CUSTOMER'].includes(job.status)) {
            throw new ValidationError(`Cannot send EN_ROUTE location event for job already in ${job.status} status.`);
        }

        const locRes = await query(
            `INSERT INTO job_location_events (
                organization_id, job_id, technician_id, event_type, latitude, longitude, accuracy_meters, captured_at, created_at
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, NOW(), NOW())
            RETURNING *`,
            [organizationId, jobId, job.technician_id, normEvent, lat, lng, accuracyMeters || null]
        );

        const locationEvent = locRes.rows[0];
        let newStatus = null;
        if (normEvent === 'EN_ROUTE' && ['NEW', 'SCHEDULED', 'ASSIGNED'].includes(job.status)) {
            newStatus = 'EN_ROUTE';
        } else if ((normEvent === 'ARRIVAL' || normEvent === 'ON_SITE') && ['NEW', 'SCHEDULED', 'ASSIGNED', 'EN_ROUTE'].includes(job.status)) {
            newStatus = 'ON_SITE';
        }

        if (newStatus) {
            const statusUpdateRes = await query(
                `UPDATE jobs SET status = $1, started_at = COALESCE(started_at, NOW()), updated_at = NOW()
                WHERE id = $2 AND organization_id = $3 AND status NOT IN ('COMPLETED', 'CANCELLED')
                RETURNING status`,
                [newStatus, jobId, organizationId]
            );
            if (statusUpdateRes.rows.length === 0) {
                throw new ValidationError(`Cannot update job to ${newStatus} because the job is cancelled or completed.`);
            }
        }

        await jobActivityService.logActivity({
            organizationId,
            jobId,
            actorUserId: userId,
            eventType: normEvent === 'ARRIVAL' ? 'ARRIVED' : normEvent,
            metadata: {
                latitude: lat,
                longitude: lng,
                accuracyMeters: accuracyMeters || null,
                newStatus: newStatus || job.status,
            },
        });

        const io = getIo();
        if (io) {
            io.to(`org:${organizationId}`).emit('job.arrival.recorded', {
                jobId,
                eventType: normEvent,
                location: locationEvent,
                newStatus: newStatus || job.status,
            });

            const effectiveStatus = newStatus || job.status;
            if (effectiveStatus === 'ON_SITE') {
                io.to(`job:${jobId}:tracking`).emit('job.tracking.stopped', {
                    jobId,
                    status: 'ON_SITE',
                    trackingAvailable: false,
                    message: 'Technician has arrived',
                });
            } else if (effectiveStatus === 'EN_ROUTE') {
                try {
                    const customerPortalService = require('./customerPortalService');
                    const trackingData = await customerPortalService.getJobTrackingInternal({ organizationId, jobId });
                    if (trackingData) {
                        io.to(`job:${jobId}:tracking`).emit('job.tracking.updated', trackingData);
                    }
                } catch (socketErr) { }
            }
        }

        if (normEvent === 'EN_ROUTE') {
            notificationQueue.dispatch(NOTIFICATION_EVENTS.TECHNICIAN_EN_ROUTE, {
                jobId,
                jobNumber: job.job_number,
            });
        }

        return locationEvent;
    }

    async saveExecutionRecord({
        organizationId,
        technicianId,
        jobId,
        diagnosis,
        workPerformed,
        recommendedAction,
        customerNotes,
        internalNotes,
        userId,
    }) {
        const jobRes = await query(
            `SELECT id, technician_id, status FROM jobs WHERE id = $1 AND organization_id = $2`,
            [jobId, organizationId]
        );
        if (jobRes.rows.length === 0) throw new NotFoundError('Job not found.');
        const job = jobRes.rows[0];

        if (technicianId && job.technician_id !== technicianId) {
            throw new ForbiddenError('Access denied. You are not assigned to this job.');
        }

        if (['COMPLETED', 'CANCELLED'].includes(job.status)) {
            throw new ValidationError(`Cannot update execution record for a ${job.status.toLowerCase()} job.`);
        }

        const res = await query(
            `INSERT INTO job_execution_records (
                organization_id, job_id, technician_id, diagnosis, work_performed, recommended_action, customer_notes, internal_notes, started_at, updated_at
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW(), NOW())
            ON CONFLICT (job_id) DO UPDATE
            SET diagnosis = COALESCE(EXCLUDED.diagnosis, job_execution_records.diagnosis),
                work_performed = COALESCE(EXCLUDED.work_performed, job_execution_records.work_performed),
                recommended_action = COALESCE(EXCLUDED.recommended_action, job_execution_records.recommended_action),
                customer_notes = COALESCE(EXCLUDED.customer_notes, job_execution_records.customer_notes),
                internal_notes = COALESCE(EXCLUDED.internal_notes, job_execution_records.internal_notes),
                updated_at = NOW()
            RETURNING *`,
            [ organizationId, jobId, job.technician_id, diagnosis || null, workPerformed || null, recommendedAction || null, customerNotes || null, internalNotes || null ]
        );

        if (job.status === 'ON_SITE') {
            await query(
                `UPDATE jobs SET status = 'IN_PROGRESS', updated_at = NOW()
                 WHERE id = $1 AND organization_id = $2 AND status = 'ON_SITE' AND status NOT IN ('COMPLETED', 'CANCELLED')`,
                [jobId, organizationId]
            );
        }

        if (diagnosis) {
            await jobActivityService.logActivity({
                organizationId,
                jobId,
                actorUserId: userId,
                eventType: 'DIAGNOSIS_ADDED',
                metadata: { diagnosisSnippet: diagnosis.substring(0, 100) },
            });
        }

        if (workPerformed) {
            await jobActivityService.logActivity({
                organizationId,
                jobId,
                actorUserId: userId,
                eventType: 'WORK_STARTED',
                metadata: { workSnippet: workPerformed.substring(0, 100) },
            });
        }

        return res.rows[0];
    }

    async addPartUsed({ organizationId, technicianId, jobId, partId, partName, partCode, quantity, unitCost, notes, userId }) {
        const qty = parseFloat(quantity) || 1.0;
        if (qty <= 0) {
            throw new ValidationError('Part quantity must be greater than zero.');
        }

        const jobRes = await query(
            `SELECT id, technician_id, status FROM jobs WHERE id = $1 AND organization_id = $2`,
            [jobId, organizationId]
        );
        if (jobRes.rows.length === 0) throw new NotFoundError('Job not found.');
        const job = jobRes.rows[0];

        if (technicianId && job.technician_id !== technicianId) {
            throw new ForbiddenError('Access denied. You are not assigned to this job.');
        }

        if (['COMPLETED', 'CANCELLED'].includes(job.status)) {
            throw new ValidationError(`Cannot add parts to a ${job.status.toLowerCase()} job.`);
        }

        let effectivePartName = (partName || '').trim();
        let effectivePartCode = (partCode || null);
        let effectiveUnitCost = unitCost !== undefined && unitCost !== null && unitCost !== '' ? parseFloat(unitCost) : null;
        let deductedPart = null;

        if (partId) {
            const client = await getClient();
            try {
                await client.query('BEGIN');

                const catPartRes = await client.query(
                    `SELECT id, name, part_code, selling_price, current_stock, low_stock_threshold, low_stock_alerted, is_active
                     FROM parts 
                     WHERE id = $1 AND organization_id = $2
                     FOR UPDATE`,
                    [partId, organizationId]
                );

                if (catPartRes.rows.length === 0) {
                    throw new NotFoundError('Part not found in inventory catalog.');
                }

                const catPart = catPartRes.rows[0];
                if (!catPart.is_active) {
                    throw new ValidationError('Cannot add inactive part to job.');
                }

                effectivePartName = effectivePartName || catPart.name;
                effectivePartCode = effectivePartCode || catPart.part_code;
                if (effectiveUnitCost === null) {
                    effectiveUnitCost = parseFloat(catPart.selling_price || 0);
                }

                const deductRes = await client.query(
                    `UPDATE parts 
                     SET current_stock = current_stock - $1,
                         updated_at = NOW()
                     WHERE id = $2 AND organization_id = $3 AND current_stock >= $1
                     RETURNING id, name, part_code, current_stock, low_stock_threshold, low_stock_alerted`,
                    [qty, partId, organizationId]
                );

                if (deductRes.rows.length === 0) {
                    throw new ValidationError('Insufficient stock');
                }

                deductedPart = deductRes.rows[0];

                await client.query(
                    `INSERT INTO stock_movements (
                        organization_id, part_id, movement_type, quantity,
                        reference_type, reference_id, job_id, notes, created_by, created_at
                    ) VALUES ($1, $2, 'OUT', $3, 'JOB', $4, $4, $5, $6, NOW())`,
                    [
                        organizationId,
                        partId,
                        qty,
                        jobId,
                        notes || `Used in Job #${job.id}`,
                        userId || null,
                    ]
                );

                const partInsertRes = await client.query(
                    `INSERT INTO job_parts_used (
                        organization_id, job_id, technician_id, part_id, part_name, part_code, quantity, unit_cost, notes, created_at
                    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NOW())
                    RETURNING *`,
                    [ organizationId, jobId, job.technician_id, partId, effectivePartName, effectivePartCode, qty, effectiveUnitCost, notes || null]
                );

                await client.query('COMMIT');
                if (deductedPart) {
                    await partService.checkAndNotifyLowStock({ organizationId, part: deductedPart });
                }

                await jobActivityService.logActivity({
                    organizationId,
                    jobId,
                    actorUserId: userId,
                    eventType: 'PART_ADDED',
                    metadata: { partId, partName: effectivePartName, quantity: qty, unitCost: effectiveUnitCost },
                });

                return partInsertRes.rows[0];
            } catch (err) {
                await client.query('ROLLBACK');
                throw err;
            } finally {
                client.release();
            }
        }

        if (!effectivePartName) {
            throw new ValidationError('Part name is required.');
        }

        const res = await query(
            `INSERT INTO job_parts_used (
                organization_id, job_id, technician_id, part_id, part_name, part_code, quantity, unit_cost, notes, created_at
            ) VALUES ($1, $2, $3, NULL, $4, $5, $6, $7, $8, NOW())
            RETURNING *`,
            [organizationId, jobId, job.technician_id, effectivePartName, effectivePartCode, qty, effectiveUnitCost, notes || null]
        );

        await jobActivityService.logActivity({
            organizationId,
            jobId,
            actorUserId: userId,
            eventType: 'PART_ADDED',
            metadata: { partName: effectivePartName, quantity: qty, unitCost: effectiveUnitCost },
        });

        return res.rows[0];
    }

    async addPartToJob(params) {
        return this.addPartUsed(params);
    }

    async uploadMediaEvidence({ organizationId, technicianId, jobId, stage, fileData, userId }) {
        const validStages = ['BEFORE', 'AFTER', 'OTHER'];
        const normStage = (stage || 'BEFORE').toUpperCase();
        if (!validStages.includes(normStage)) {
            throw new ValidationError(`Invalid media stage '${stage}'. Allowed: ${validStages.join(', ')}.`);
        }

        const jobRes = await query(
            `SELECT id, technician_id, status FROM jobs WHERE id = $1 AND organization_id = $2`,
            [jobId, organizationId]
        );
        if (jobRes.rows.length === 0) throw new NotFoundError('Job not found.');
        const job = jobRes.rows[0];

        if (technicianId && job.technician_id !== technicianId) {
            throw new ForbiddenError('Access denied. You are not assigned to this job.');
        }

        if (['COMPLETED', 'CANCELLED'].includes(job.status)) {
            throw new ValidationError(`Cannot upload photos to a ${job.status.toLowerCase()} job.`);
        }

        const storageResult = await storageService.saveFile({
            organizationId,
            jobId,
            stage: normStage,
            originalFilename: fileData.originalFilename,
            mimeType: fileData.mimeType,
            buffer: fileData.buffer,
            base64Data: fileData.base64Data,
        });

        const mediaRes = await query(
            `INSERT INTO job_media (
                organization_id, job_id, uploaded_by, media_type, stage, storage_key, storage_url,
                original_filename, mime_type, file_size, captured_at, created_at
            ) VALUES ($1, $2, $3, 'IMAGE', $4, $5, $6, $7, $8, $9, NOW(), NOW())
            RETURNING *`,
            [ organizationId, jobId, userId, normStage, storageResult.storageKey, storageResult.storageUrl, storageResult.originalFilename, storageResult.mimeType, storageResult.fileSize]
        );

        const media = mediaRes.rows[0];

        await jobActivityService.logActivity({
            organizationId,
            jobId,
            actorUserId: userId,
            eventType: normStage === 'BEFORE' ? 'BEFORE_PHOTO_ADDED' : normStage === 'AFTER' ? 'AFTER_PHOTO_ADDED' : 'MEDIA_ADDED',
            metadata: {
                mediaId: media.id,
                stage: normStage,
                filename: media.original_filename,
                fileSize: media.file_size,
            },
        });

        const io = getIo();
        if (io) {
            io.to(`org:${organizationId}`).emit('job.media.added', { jobId, media });
        }

        return media;
    }

    async deleteMediaEvidence({ organizationId, technicianId, jobId, mediaId, userId }) {
        const jobRes = await query(
            `SELECT id, technician_id, status FROM jobs WHERE id = $1 AND organization_id = $2`,
            [jobId, organizationId]
        );
        if (jobRes.rows.length === 0) throw new NotFoundError('Job not found.');
        const job = jobRes.rows[0];

        if (technicianId && job.technician_id !== technicianId) {
            throw new ForbiddenError('Access denied. You are not assigned to this job.');
        }

        if (['COMPLETED', 'CANCELLED'].includes(job.status)) {
            throw new ValidationError(`Cannot delete photos from a ${job.status.toLowerCase()} job.`);
        }

        const mediaRes = await query(
            `SELECT id, storage_key, stage FROM job_media WHERE id = $1 AND job_id = $2 AND organization_id = $3`,
            [mediaId, jobId, organizationId]
        );
        if (mediaRes.rows.length === 0) {
            throw new NotFoundError('Media file not found.');
        }

        const media = mediaRes.rows[0];

        await query(`DELETE FROM job_media WHERE id = $1`, [mediaId]);
        await storageService.deleteFile(media.storage_key);

        await jobActivityService.logActivity({
            organizationId,
            jobId,
            actorUserId: userId,
            eventType: 'MEDIA_DELETED',
            metadata: { mediaId, stage: media.stage },
        });

        return { success: true, message: 'Media deleted successfully.' };
    }
}

module.exports = new TechnicianJobService();
const { query, getClient } = require('../db');
const { NotFoundError, ValidationError, ConflictError, AuthorizationError } = require('../utils/errors');
const { validateCustomFieldsData } = require('../utils/fieldValidator');
const { invalidateDashboardCache } = require('./dashboardService');
const logger = require('../utils/logger');
const serviceCoverageService = require('./serviceCoverageService');

const memoryIdempotencyStore = new Map();

const generateRequestNumber = async (client, organizationId) => {
    const year = new Date().getFullYear();
    const countRes = await client.query(
        `SELECT COUNT(*) as cnt FROM service_requests 
        WHERE organization_id = $1 AND EXTRACT(YEAR FROM created_at) = $2`,
        [organizationId, year]
    );
    const nextSeq = parseInt(countRes.rows[0].cnt, 10) + 1;
    return `REQ-${year}-${String(nextSeq).padStart(4, '0')}`;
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

const listRequests = async ({
    organizationId,
    search = '',
    status = '',
    priority = '',
    serviceId = '',
    customerId = '',
    page = 1,
    limit = 20,
}) => {
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
    const offset = (pageNum - 1) * limitNum;
    const whereClauses = ['sr.organization_id = $1'];
    const params = [organizationId];
    let paramIdx = 2;

    if (search && search.trim()) {
        const pattern = `%${search.trim()}%`;
        whereClauses.push(`(sr.title ILIKE $${paramIdx} OR sr.request_number ILIKE $${paramIdx} OR c.name ILIKE $${paramIdx} OR c.phone ILIKE $${paramIdx})`);
        params.push(pattern);
        paramIdx++;
    }

    if (status && status.trim()) {
        whereClauses.push(`sr.status = $${paramIdx}`);
        params.push(status.trim().toUpperCase());
        paramIdx++;
    }

    if (priority && priority.trim()) {
        whereClauses.push(`sr.priority = $${paramIdx}`);
        params.push(priority.trim().toUpperCase());
        paramIdx++;
    }

    if (serviceId && serviceId.trim()) {
        whereClauses.push(`sr.service_id = $${paramIdx}`);
        params.push(serviceId.trim());
        paramIdx++;
    }

    if (customerId && customerId.trim()) {
        whereClauses.push(`sr.customer_id = $${paramIdx}`);
        params.push(customerId.trim());
        paramIdx++;
    }

    const whereSql = whereClauses.join(' AND ');
    const countRes = await query(
        `SELECT COUNT(*) as total 
        FROM service_requests sr
        JOIN customers c ON c.id = sr.customer_id
        WHERE ${whereSql}`,
        params
    );
    const total = parseInt(countRes.rows[0].total, 10);
    const totalPages = Math.ceil(total / limitNum);

    const dataRes = await query(
        `SELECT sr.*, 
            c.name as customer_name, c.phone as customer_phone, c.email as customer_email,
            a.name as asset_name, a.brand as asset_brand, a.model as asset_model,
            s.name as service_name, s.key as service_key, s.key as service_code,
            j.id as linked_job_id, j.job_number as linked_job_number, j.status as linked_job_status
        FROM service_requests sr
        JOIN customers c ON c.id = sr.customer_id
        LEFT JOIN assets a ON a.id = sr.asset_id
        JOIN services s ON s.id = sr.service_id
        LEFT JOIN jobs j ON j.request_id = sr.id
        WHERE ${whereSql}
        ORDER BY sr.created_at DESC
        LIMIT $${paramIdx} OFFSET $${paramIdx + 1}`,
        [...params, limitNum, offset]
    );

    return {
        data: dataRes.rows,
        items: dataRes.rows,
        pagination: {
            page: pageNum,
            limit: limitNum,
            total,
            totalPages,
        },
    };
};

const getRequestById = async ({ organizationId, requestId }) => {
    const res = await query(
        `SELECT sr.*, 
            c.name as customer_name, c.phone as customer_phone, c.email as customer_email, c.address_line1 as customer_address, c.city as customer_city,
            a.name as asset_name, a.brand as asset_brand, a.model as asset_model, a.specifications as asset_specifications,
            s.name as service_name, s.key as service_key, s.key as service_code,
            u.full_name as creator_name,
            j.id as linked_job_id, j.job_number as linked_job_number, j.status as linked_job_status, j.scheduled_at as linked_job_scheduled_at,
            t.name as linked_technician_name
        FROM service_requests sr
        JOIN customers c ON c.id = sr.customer_id
        LEFT JOIN assets a ON a.id = sr.asset_id
        JOIN services s ON s.id = sr.service_id
        LEFT JOIN users u ON u.id = sr.created_by
        LEFT JOIN jobs j ON j.request_id = sr.id
        LEFT JOIN technicians t ON t.id = j.technician_id
        WHERE sr.id = $1 AND sr.organization_id = $2`,
        [requestId, organizationId]
    );

    if (res.rows.length === 0) {
        throw new NotFoundError('Service request not found.');
    }
    return res.rows[0];
};

const createRequest = async ({ organizationId, userId, data }) => {
    const { customerId, assetId, serviceId, title, description, priority = 'MEDIUM', source = 'WEB', customFieldsData = {}, preferredDate, preferredTimeStart, preferredTimeEnd } = data;
    const globalCustomerId = data.globalCustomerId || null;
    const isMarketplace = (source && source.toUpperCase() === 'MARKETPLACE') || Boolean(data.isMarketplace);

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
            throw new ValidationError('Asset not found or does not belong to the selected customer.');
        }
    }

    const srvRes = await query(
        `SELECT s.id, s.name FROM services s
        JOIN organizations o ON o.business_type_id = s.business_type_id
        WHERE s.id = $1 AND o.id = $2 AND s.is_active = TRUE`,
        [serviceId, organizationId]
    );
    if (srvRes.rows.length === 0) {
        throw new ValidationError('Selected service is invalid or not available for your industry.');
    }

    if (!title || !title.trim()) {
        throw new ValidationError('Service request title is required.');
    }

    const isCustomerPortal = (source && (source.toUpperCase() === 'CUSTOMER_PORTAL' || source.toUpperCase() === 'MARKETPLACE')) || Boolean(data.allowPartial);
    const validatedFields = await validateCustomFieldsData(organizationId, serviceId, customFieldsData, { allowPartial: isCustomerPortal});

    const idempotencyKey = (data.idempotencyKey && String(data.idempotencyKey).trim()) || null;
    let requestHash = null;

    if (idempotencyKey) {
        const { canonicalizeBookingPayload, computeRequestHash } = require('../utils/idempotency');
        const canonical = canonicalizeBookingPayload({
            organizationId,
            serviceId,
            preferredDate: data.preferredDate,
            preferredTimeSlot: data.preferredTimeStart || (data.customFieldsData && data.customFieldsData.preferredTimeSlot),
            serviceAddress: (data.customFieldsData && data.customFieldsData.serviceAddress) || '',
            contactPhone: (data.customFieldsData && data.customFieldsData.contactPhone) || '',
            customerNotes: (data.customFieldsData && data.customFieldsData.customerNotes) || data.description || '',
        });
        requestHash = computeRequestHash(canonical);

        let existing = null;
        try {
            const existingRes = await query(
                `SELECT sr.*, c.name as customer_name, c.phone as customer_phone
                FROM service_requests sr
                JOIN customers c ON c.id = sr.customer_id
                WHERE sr.organization_id = $1 AND sr.idempotency_key = $2`,
                [organizationId, idempotencyKey]
            );

            if (existingRes.rows.length > 0) {
                existing = existingRes.rows[0];
            }
        } catch (colErr) {
            if (colErr.code === '42703') {
                const memKey = `${organizationId}:${idempotencyKey}`;
                existing = memoryIdempotencyStore.get(memKey) || null;
            } else {
                throw colErr;
            }
        }

        if (existing) {
            if (existing.customer_id !== customerId || (globalCustomerId && existing.global_customer_id && existing.global_customer_id !== globalCustomerId)) {
                throw new AuthorizationError('Access denied. You do not own this booking.');
            }

            if (existing.request_hash === requestHash) {
                return {
                    ...existing,
                    isIdempotentReplay: true,
                };
            } else {
                throw new ConflictError('Idempotency key already used with different booking parameters.');
            }
        }
    }

    const serviceLat = data.latitude !== undefined ? data.latitude : (data.serviceLatitude !== undefined ? data.serviceLatitude : (customFieldsData && (customFieldsData.latitude !== undefined ? customFieldsData.latitude : customFieldsData.lat)));
    const serviceLng = data.longitude !== undefined ? data.longitude : (data.serviceLongitude !== undefined ? data.serviceLongitude : (customFieldsData && (customFieldsData.longitude !== undefined ? customFieldsData.longitude : customFieldsData.lng)));

    if (isMarketplace) {
        if (serviceLat === undefined || serviceLng === undefined || serviceLat === null || serviceLng === null || serviceLat === '' || serviceLng === '') {
            throw new ValidationError('Latitude and longitude are mandatory for marketplace bookings.');
        }
    }

    let coverageCheck = { mode: 'AUTO', distanceKm: null, method: null };
    let storedLat = null;
    let storedLng = null;
    if (serviceLat !== undefined && serviceLng !== undefined && serviceLat !== null && serviceLng !== null && serviceLat !== '' && serviceLng !== '') {
        const latNum = parseFloat(serviceLat);
        const lngNum = parseFloat(serviceLng);
        if (!isNaN(latNum) && !isNaN(lngNum)) {
            storedLat = latNum;
            storedLng = lngNum;
            coverageCheck = await serviceCoverageService.enforceBookingCoverage({
                organizationId,
                latitude: latNum,
                longitude: lngNum,
                isMarketplace,
            });
        }
    }

    const isOutOfArea = coverageCheck.mode === 'APPROVAL';
    const initialStatus = isOutOfArea ? 'PENDING' : 'NEW';
    const distanceKm = coverageCheck.distanceKm !== undefined ? coverageCheck.distanceKm : null;
    const distanceMethod = coverageCheck.method || null;

    const client = await getClient();
    try {
        const requestNumber = await generateRequestNumber(client, organizationId);
        let res;

        if (idempotencyKey) {
            try {
                res = await client.query(
                    `INSERT INTO service_requests (
                        organization_id, request_number, customer_id, asset_id, service_id,
                        priority, source, title, description, custom_fields_data,
                        preferred_date, preferred_time_start, preferred_time_end, status,
                        idempotency_key, request_hash, created_by,
                        service_latitude, service_longitude, out_of_area, distance_km, distance_method,
                        global_customer_id,
                        created_at, updated_at
                    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, NOW(), NOW())
                    RETURNING *`,
                    [
                        organizationId,
                        requestNumber,
                        customerId,
                        assetId || null,
                        serviceId,
                        priority ? priority.toUpperCase() : 'MEDIUM',
                        source ? source.toUpperCase() : 'WEB',
                        title.trim(),
                        description ? description.trim() : null,
                        JSON.stringify(validatedFields),
                        preferredDate || null,
                        preferredTimeStart || null,
                        preferredTimeEnd || null,
                        initialStatus,
                        idempotencyKey,
                        requestHash,
                        userId || null,
                        storedLat,
                        storedLng,
                        isOutOfArea,
                        distanceKm,
                        distanceMethod,
                        globalCustomerId,
                    ]
                );
            } catch (insertErr) {
                if (insertErr.code === '23505') {
                    const raceRes = await client.query(
                        `SELECT sr.*, c.name as customer_name, c.phone as customer_phone
                         FROM service_requests sr
                         JOIN customers c ON c.id = sr.customer_id
                         WHERE sr.organization_id = $1 AND sr.idempotency_key = $2`,
                        [organizationId, idempotencyKey]
                    );
                    if (raceRes.rows.length > 0) {
                        const existing = raceRes.rows[0];
                        if (existing.customer_id !== customerId || (globalCustomerId && existing.global_customer_id && existing.global_customer_id !== globalCustomerId)) {
                            throw new AuthorizationError('Access denied. You do not own this booking.');
                        }
                        if (existing.request_hash === requestHash) {
                            return {
                                ...existing,
                                isIdempotentReplay: true,
                            };
                        }
                        throw new ConflictError('Idempotency key already used with different booking parameters.');
                    }

                    if (insertErr.constraint === 'uq_request_number_org' || (insertErr.detail && insertErr.detail.includes('request_number'))) {
                        const retryNumber = await generateRequestNumber(client, organizationId);
                        res = await client.query(
                            `INSERT INTO service_requests (
                                organization_id, request_number, customer_id, asset_id, service_id,
                                priority, source, title, description, custom_fields_data,
                                preferred_date, preferred_time_start, preferred_time_end, status,
                                idempotency_key, request_hash, created_by,
                                service_latitude, service_longitude, out_of_area, distance_km, distance_method,
                                global_customer_id,
                                created_at, updated_at
                            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, NOW(), NOW())
                            RETURNING *`,
                            [
                                organizationId,
                                retryNumber,
                                customerId,
                                assetId || null,
                                serviceId,
                                priority ? priority.toUpperCase() : 'MEDIUM',
                                source ? source.toUpperCase() : 'WEB',
                                title.trim(),
                                description ? description.trim() : null,
                                JSON.stringify(validatedFields),
                                preferredDate || null,
                                preferredTimeStart || null,
                                preferredTimeEnd || null,
                                initialStatus,
                                idempotencyKey,
                                requestHash,
                                userId || null,
                                storedLat,
                                storedLng,
                                isOutOfArea,
                                distanceKm,
                                distanceMethod,
                                globalCustomerId,
                            ]
                        );
                    } else {
                        throw insertErr;
                    }
                }

                if (insertErr.code === '42703') {
                    const memKey = `${organizationId}:${idempotencyKey}`;
                    const memExisting = memoryIdempotencyStore.get(memKey);
                    if (memExisting) {
                        if (memExisting.customer_id !== customerId || (globalCustomerId && memExisting.global_customer_id && memExisting.global_customer_id !== globalCustomerId)) {
                            throw new AuthorizationError('Access denied. You do not own this booking.');
                        }
                        if (memExisting.request_hash === requestHash) {
                            return {
                                ...memExisting,
                                isIdempotentReplay: true,
                            };
                        }
                        throw new ConflictError('Idempotency key already used with different booking parameters.');
                    }

                    res = await client.query(
                        `INSERT INTO service_requests (
                            organization_id, request_number, customer_id, asset_id, service_id,
                            priority, source, title, description, custom_fields_data,
                            preferred_date, preferred_time_start, preferred_time_end, status,
                            created_by,
                            service_latitude, service_longitude, out_of_area, distance_km, distance_method,
                            global_customer_id,
                            created_at, updated_at
                        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, NOW(), NOW())
                        RETURNING *`,
                        [
                            organizationId,
                            requestNumber,
                            customerId,
                            assetId || null,
                            serviceId,
                            priority ? priority.toUpperCase() : 'MEDIUM',
                            source ? source.toUpperCase() : 'WEB',
                            title.trim(),
                            description ? description.trim() : null,
                            JSON.stringify(validatedFields),
                            preferredDate || null,
                            preferredTimeStart || null,
                            preferredTimeEnd || null,
                            initialStatus,
                            userId || null,
                            storedLat,
                            storedLng,
                            isOutOfArea,
                            distanceKm,
                            distanceMethod,
                            globalCustomerId,
                        ]
                    );
                    memoryIdempotencyStore.set(memKey, {
                        ...res.rows[0],
                        customer_id: customerId,
                        request_hash: requestHash,
                        idempotency_key: idempotencyKey,
                    });
                } else {
                    throw insertErr;
                }
            }
        } else {
            res = await client.query(
                `INSERT INTO service_requests (
                    organization_id, request_number, customer_id, asset_id, service_id,
                    priority, source, title, description, custom_fields_data,
                    preferred_date, preferred_time_start, preferred_time_end, status,
                    created_by,
                    service_latitude, service_longitude, out_of_area, distance_km, distance_method,
                    global_customer_id,
                    created_at, updated_at
                ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, NOW(), NOW())
                RETURNING *`,
                [
                    organizationId,
                    requestNumber,
                    customerId,
                    assetId || null,
                    serviceId,
                    priority ? priority.toUpperCase() : 'MEDIUM',
                    source ? source.toUpperCase() : 'WEB',
                    title.trim(),
                    description ? description.trim() : null,
                    JSON.stringify(validatedFields),
                    preferredDate || null,
                    preferredTimeStart || null,
                    preferredTimeEnd || null,
                    initialStatus,
                    userId || null,
                    storedLat,
                    storedLng,
                    isOutOfArea,
                    distanceKm,
                    distanceMethod,
                    globalCustomerId,
                ]
            );
        }

        if (isOutOfArea && res && res.rows && res.rows[0]) {
            serviceCoverageService.notifyOutOfAreaRequest({
                organizationId,
                requestId: res.rows[0].id,
                distanceKm,
            }).catch(err => {
                logger.warn(`Failed to notify out-of-area request: ${err.message}`);
            });
        }

        invalidateDashboardCache(organizationId).catch(() => {});
        return res.rows[0];
    } finally {
        client.release();
    }
};

const updateRequest = async ({ organizationId, requestId, data }) => {
    if (data.status && data.status.toUpperCase() === 'CANCELLED') {
        throw new ValidationError('Generic status update cannot cancel a service request. Use the dedicated cancellation or decline endpoint.');
    }

    const existing = await getRequestById({ organizationId, requestId });
    if (existing.status === 'CONVERTED' && data.status && data.status !== 'CONVERTED') {
        throw new ValidationError('Cannot modify status of an already converted service request.');
    }

    const validStatuses = [ 'NEW', 'PENDING', 'CONTACTED', 'QUOTATION_REQUIRED', 'APPROVED', 'SCHEDULED', 'CONVERTED', 'CLOSED' ];
    const status = data.status !== undefined ? data.status.toUpperCase() : existing.status;
    if (!validStatuses.includes(status)) {
        throw new ValidationError(`Invalid request status. Allowed: ${validStatuses.join(', ')}`);
    }

    const priority = data.priority !== undefined ? data.priority.toUpperCase() : existing.priority;
    const title = data.title !== undefined ? data.title.trim() : existing.title;
    const description = data.description !== undefined ? (data.description ? data.description.trim() : null) : existing.description;
    const preferredDate = data.preferredDate !== undefined ? data.preferredDate || null : existing.preferred_date;

    const res = await query(
        `UPDATE service_requests SET
        status = $1, priority = $2, title = $3, description = $4, preferred_date = $5, updated_at = NOW()
        WHERE id = $6 AND organization_id = $7
        RETURNING *`,
        [status, priority, title, description, preferredDate, requestId, organizationId]
    );

    invalidateDashboardCache(organizationId).catch(() => {});
    return res.rows[0];
};

const declineRequest = async ({ organizationId, requestId, userId, reason }) => {
    const client = await getClient();
    try {
        await client.query('BEGIN');

        const reqRes = await client.query(
            `SELECT sr.*, c.name as customer_name, c.phone as customer_phone, c.email as customer_email,
                s.name as service_name
            FROM service_requests sr
            JOIN customers c ON c.id = sr.customer_id
            JOIN services s ON s.id = sr.service_id
            WHERE sr.id = $1 AND sr.organization_id = $2 FOR UPDATE OF sr`,
            [requestId, organizationId]
        );

        if (reqRes.rows.length === 0) {
            throw new NotFoundError('Service request not found.');
        }

        const sr = reqRes.rows[0];

        if (sr.status === 'CANCELLED') {
            throw new ValidationError('This service request has already been cancelled or declined.');
        }
        if (sr.status === 'CONVERTED') {
            throw new ValidationError('Cannot decline an already converted service request. Please cancel the linked job instead.');
        }
        if (sr.status === 'CLOSED') {
            throw new ValidationError('Closed service requests cannot be declined.');
        }

        const jobCheck = await client.query(
            `SELECT id FROM jobs WHERE request_id = $1 AND organization_id = $2 LIMIT 1`,
            [requestId, organizationId]
        );
        if (jobCheck.rows.length > 0) {
            throw new ValidationError('A job has already been created for this request. Please cancel the job instead.');
        }

        const declineReason = (reason && String(reason).trim()) || 'Declined by provider';
        const res = await client.query(
            `UPDATE service_requests SET
                status = 'CANCELLED',
                updated_at = NOW()
            WHERE id = $1 AND organization_id = $2
            RETURNING *`,
            [requestId, organizationId]
        );

        await client.query('SAVEPOINT decline_audit');
        try {
            await client.query(
                `UPDATE service_requests SET
                    cancellation_source = 'PROVIDER_DECLINE',
                    cancellation_reason = $1,
                    cancelled_at = NOW(),
                    previous_status = $2,
                    cancelled_by = $3,
                    cancelled_by_user_id = $3
                WHERE id = $4 AND organization_id = $5`,
                [declineReason, sr.status, userId || null, requestId, organizationId]
            );
            await client.query('RELEASE SAVEPOINT decline_audit');
        } catch (colErr) {
            await client.query('ROLLBACK TO SAVEPOINT decline_audit');
            if (colErr.code !== '42703') {
                throw colErr;
            }
        }

        const eventBus = require('./eventBus');
        let stagedEventId = null;
        try {
            stagedEventId = await eventBus.stageEvent(client, {
                organizationId,
                eventKey: 'REQUEST_DECLINED',
                entityType: 'SERVICE_REQUEST',
                entityId: requestId,
                customerId: sr.customer_id,
                metadata: {
                    cancellationSource: 'PROVIDER_DECLINE',
                    userFacingLabel: 'Declined by Provider',
                    declineReason,
                    requestNumber: sr.request_number,
                    customerName: sr.customer_name,
                    customerPhone: sr.customer_phone,
                    serviceName: sr.service_name,
                },
            });
        } catch (notifErr) { }

        await client.query('COMMIT');
        const notificationQueue = require('../jobs/notificationQueue');
        notificationQueue.dispatch(notificationQueue.NOTIFICATION_EVENTS.REQUEST_DECLINED, {
            requestId,
            requestNumber: sr.request_number,
            customerName: sr.customer_name,
            customerPhone: sr.customer_phone,
            serviceName: sr.service_name,
            organizationId,
            customerId: sr.customer_id,
            reason: declineReason,
            cancellationSource: 'PROVIDER_DECLINE',
            userFacingLabel: 'Declined by Provider',
            stagedEventId,
        });

        invalidateDashboardCache(organizationId).catch(() => {});
        return {
            ...res.rows[0],
            cancellation_source: 'PROVIDER_DECLINE',
            cancellation_reason: declineReason,
            user_facing_status: 'Declined by Provider',
        };
    } catch (err) {
        await client.query('ROLLBACK');
        throw err;
    } finally {
        client.release();
    }
};

const convertToJob = async ({
    organizationId,
    requestId,
    userId,
    scheduledAt,
    technicianId,
    internalNotes,
}) => {
    const client = await getClient();
    try {
        await client.query('BEGIN');
        const reqRes = await client.query(
            `SELECT * FROM service_requests WHERE id = $1 AND organization_id = $2 FOR UPDATE`,
            [requestId, organizationId]
        );

        if (reqRes.rows.length === 0) {
            throw new NotFoundError('Service request not found.');
        }

        const sr = reqRes.rows[0];
        if (sr.status === 'CONVERTED') {
            throw new ConflictError('This service request has already been converted to a job.');
        }

        const existingJobRes = await client.query(
            `SELECT id FROM jobs WHERE request_id = $1 AND organization_id = $2`,
            [sr.id, organizationId]
        );
        if (existingJobRes.rows.length > 0) {
            throw new ConflictError('A job has already been created for this service request.');
        }

        if (sr.status === 'CANCELLED') {
            throw new ValidationError('Cancelled service requests cannot be converted to jobs.');
        }

        if (technicianId) {
            const techRes = await client.query(
                `SELECT id, name FROM technicians WHERE id = $1 AND organization_id = $2 AND status != 'inactive'`,
                [technicianId, organizationId]
            );
            if (techRes.rows.length === 0) {
                throw new ValidationError('Assigned technician does not exist or is inactive.');
            }

            if (scheduledAt) {
                const conflictRes = await client.query(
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
                        `Technician ${techRes.rows[0].name} already has job ${conflictJob.job_number} scheduled near this time (${new Date(conflictJob.scheduled_at).toLocaleTimeString()}).`
                    );
                }
            }
        }

        const jobNumber = await generateJobNumber(client, organizationId);
        let initialStatus = 'NEW';
        if (technicianId && scheduledAt) {
            initialStatus = 'SCHEDULED';
        } else if (technicianId) {
            initialStatus = 'ASSIGNED';
        } else if (scheduledAt) {
            initialStatus = 'SCHEDULED';
        }

        let jobRes;
        try {
            jobRes = await client.query(
                `INSERT INTO jobs (
                    organization_id, request_id, customer_id, asset_id, service_id,
                    technician_id, job_number, status, priority, title, description,
                    scheduled_at, custom_fields_data, internal_notes, created_by, created_at, updated_at
                ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, NOW(), NOW())
                RETURNING *`,
                [
                    organizationId,
                    sr.id,
                    sr.customer_id,
                    sr.asset_id,
                    sr.service_id,
                    technicianId || null,
                    jobNumber,
                    initialStatus,
                    sr.priority,
                    sr.title,
                    sr.description,
                    scheduledAt ? new Date(scheduledAt) : null,
                    JSON.stringify(sr.custom_fields_data || {}),
                    internalNotes || null,
                    userId || null,
                ]
            );
        } catch (insertErr) {
            if (insertErr.code === '23505' && (insertErr.constraint === 'uq_jobs_request_id_unique' || (insertErr.detail && insertErr.detail.includes('request_id')))) {
                throw new ConflictError('A job has already been created for this service request.');
            }
            throw insertErr;
        }

        await client.query(
            `UPDATE service_requests SET status = 'CONVERTED', updated_at = NOW() WHERE id = $1 AND organization_id = $2`,
            [requestId, organizationId]
        );

        await client.query('COMMIT');
        invalidateDashboardCache(organizationId).catch(() => {});
        return jobRes.rows[0];
    } catch (err) {
        await client.query('ROLLBACK');
        throw err;
    } finally {
        client.release();
    }
};

module.exports = { listRequests, getRequestById, createRequest, updateRequest, declineRequest, convertToJob };
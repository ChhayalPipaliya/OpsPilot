const { query, getClient } = require('../config/db');
const { hashPassword, verifyPassword } = require('../utils/password');
const { generateAccessToken, generateRefreshToken, hashToken } = require('../utils/token');
const { ValidationError, AuthenticationError, ConflictError, NotFoundError } = require('../utils/errors');
const logger = require('../utils/logger');
const env = require('../config/env');
const { isValidCoordinate, calculateHaversineDistance, calculateEstimatedTravelMinutes } = require('../utils/geo');
const serviceRequestService = require('./serviceRequestService');
const paymentService = require('./paymentService');
const receiptService = require('./receiptService');
const routingService = require('./routingService');

class CustomerPortalService {
    async createPortalAccount({ organizationId, customerId, email, phone, password }) {
        if (!customerId) {
            throw new ValidationError('Customer ID is required.');
        }

        const custRes = await query(
            `SELECT id, organization_id, name, email, phone, is_archived
             FROM customers
             WHERE id = $1 AND organization_id = $2
             LIMIT 1`,
            [customerId, organizationId]
        );

        if (custRes.rows.length === 0) {
            throw new NotFoundError('Customer not found or does not belong to your organization.');
        }

        const customer = custRes.rows[0];
        if (customer.is_archived) {
            throw new ValidationError('Cannot create a portal account for an archived customer.');
        }

        const targetEmail = (email || customer.email || '').toLowerCase().trim();
        if (!targetEmail) {
            throw new ValidationError('A valid email address is required to create a customer portal account.');
        }

        const targetPhone = (phone || customer.phone || '').trim();

        if (!password || password.length < 6) {
            throw new ValidationError('Password must be at least 6 characters long.');
        }

        const existingCustAccount = await query(
            `SELECT id FROM customer_portal_accounts WHERE customer_id = $1 LIMIT 1`,
            [customerId]
        );
        if (existingCustAccount.rows.length > 0) {
            throw new ConflictError('A customer portal account already exists for this customer.');
        }

        const existingEmailAccount = await query(
            `SELECT id FROM customer_portal_accounts
            WHERE organization_id = $1 AND LOWER(email) = $2
            LIMIT 1`,
            [organizationId, targetEmail]
        );
        if (existingEmailAccount.rows.length > 0) {
            throw new ConflictError('A customer portal account with this email already exists in this organization.');
        }

        const passwordHash = await hashPassword(password);

        const insertRes = await query(
            `INSERT INTO customer_portal_accounts (
                organization_id, customer_id, email, phone, password_hash, status, created_at, updated_at
            ) VALUES ($1, $2, $3, $4, $5, 'ACTIVE', NOW(), NOW())
            RETURNING id, organization_id, customer_id, email, phone, status, created_at`,
            [organizationId, customerId, targetEmail, targetPhone, passwordHash]
        );

        const newAccount = insertRes.rows[0];
        logger.info(`Customer portal account created for customer ${customerId} (${targetEmail}) in org ${organizationId}`);

        return {
            id: newAccount.id,
            organizationId: newAccount.organization_id,
            customerId: newAccount.customer_id,
            customerName: customer.name,
            email: newAccount.email,
            phone: newAccount.phone,
            status: newAccount.status,
            createdAt: newAccount.created_at,
        };
    }

    async updatePortalAccountStatus({ organizationId, customerId, status }) {
        const validStatuses = ['ACTIVE', 'INACTIVE', 'SUSPENDED'];
        if (!validStatuses.includes(status)) {
            throw new ValidationError(`Status must be one of: ${validStatuses.join(', ')}`);
        }

        const updateRes = await query(
            `UPDATE customer_portal_accounts
            SET status = $1, updated_at = NOW()
            WHERE customer_id = $2 AND organization_id = $3
            RETURNING id, organization_id, customer_id, email, status, updated_at`,
            [status, customerId, organizationId]
        );

        if (updateRes.rows.length === 0) {
            throw new NotFoundError('Customer portal account not found.');
        }

        return updateRes.rows[0];
    }

    async login({ email, password, organizationSlug, organizationId }) {
        if (!email || !password) {
            throw new ValidationError('Email and password are required.');
        }

        const normalizedEmail = email.toLowerCase().trim();

        let queryText = `
            SELECT cpa.id, cpa.organization_id, cpa.customer_id, cpa.email, cpa.phone, cpa.password_hash, cpa.status,
                c.name as customer_name, c.is_archived as customer_archived,
                o.id as org_id, o.name as org_name, o.slug as org_slug, o.status as org_status,
                bt.key as business_type_key, bt.name as business_type_name
            FROM customer_portal_accounts cpa
            JOIN customers c ON c.id = cpa.customer_id
            JOIN organizations o ON o.id = cpa.organization_id
            JOIN business_types bt ON bt.id = o.business_type_id
            WHERE LOWER(cpa.email) = $1
        `;
        const queryParams = [normalizedEmail];

        if (organizationSlug) {
            queryParams.push(organizationSlug.trim().toLowerCase());
            queryText += ` AND LOWER(o.slug) = $${queryParams.length}`;
        } else if (organizationId) {
            queryParams.push(organizationId);
            queryText += ` AND o.id = $${queryParams.length}`;
        }

        queryText += ` LIMIT 1`;

        const { rows } = await query(queryText, queryParams);

        if (rows.length === 0) {
            throw new AuthenticationError('Invalid email or password.');
        }

        const account = rows[0];

        if (account.status !== 'ACTIVE' || account.customer_archived) {
            throw new AuthenticationError('This customer account has been deactivated.');
        }

        if (account.org_status === 'CLOSED') {
            throw new AuthenticationError('This organization account has been closed.');
        }

        const isMatch = await verifyPassword(password, account.password_hash);
        if (!isMatch) {
            throw new AuthenticationError('Invalid email or password.');
        }

        await query('UPDATE customer_portal_accounts SET last_login_at = NOW(), updated_at = NOW() WHERE id = $1', [
            account.id,
        ]);

        const accessToken = generateAccessToken({
            id: account.id,
            organizationId: account.org_id,
            customerId: account.customer_id,
            role: 'CUSTOMER',
        });

        const { rawToken: refreshToken, tokenHash, expiresAt } = generateRefreshToken();

        await query(
            `INSERT INTO customer_portal_refresh_tokens (account_id, token_hash, expires_at)
            VALUES ($1, $2, $3)`,
            [account.id, tokenHash, expiresAt]
        );

        logger.info(`Customer authenticated: ${account.email} (Cust: ${account.customer_name}, Org: ${account.org_slug})`);

        return {
            user: {
                id: account.id,
                customerId: account.customer_id,
                name: account.customer_name,
                email: account.email,
                phone: account.phone,
                role: 'CUSTOMER',
            },
            organization: {
                id: account.org_id,
                name: account.org_name,
                slug: account.org_slug,
                businessType: account.business_type_key,
                businessTypeName: account.business_type_name,
            },
            accessToken,
            refreshToken,
        };
    }

    async getProfile({ accountId, customerId, organizationId }) {
        const { rows } = await query(
            `SELECT cpa.id, cpa.customer_id, cpa.email, cpa.phone, cpa.status,
                c.name as customer_name, c.customer_type, c.address_line1, c.city, c.state, c.postal_code,
                o.id as org_id, o.name as org_name, o.slug as org_slug,
                bt.key as business_type_key, bt.name as business_type_name
            FROM customer_portal_accounts cpa
            JOIN customers c ON c.id = cpa.customer_id
            JOIN organizations o ON o.id = cpa.organization_id
            JOIN business_types bt ON bt.id = o.business_type_id
            WHERE cpa.id = $1 AND cpa.customer_id = $2 AND cpa.organization_id = $3
            LIMIT 1`,
            [accountId, customerId, organizationId]
        );

        if (rows.length === 0) {
            throw new NotFoundError('Customer profile not found.');
        }

        const r = rows[0];
        return {
            id: r.id,
            customerId: r.customer_id,
            name: r.customer_name,
            email: r.email,
            phone: r.phone,
            role: 'CUSTOMER',
            status: r.status,
            customerType: r.customer_type,
            address: r.address_line1,
            city: r.city,
            state: r.state,
            postalCode: r.postal_code,
            organization: {
                id: r.org_id,
                name: r.org_name,
                slug: r.org_slug,
                businessType: r.business_type_key,
                businessTypeName: r.business_type_name,
            },
        };
    }

    async refreshAccessToken(rawRefreshToken) {
        if (!rawRefreshToken) {
            throw new AuthenticationError('No refresh token provided.');
        }

        const tokenHash = hashToken(rawRefreshToken);
        const { rows: tokenRows } = await query(
            `SELECT * FROM customer_portal_refresh_tokens
            WHERE token_hash = $1 AND revoked = false AND expires_at > NOW()
            LIMIT 1`,
            [tokenHash]
        );

        if (tokenRows.length === 0) {
            throw new AuthenticationError('Invalid or expired refresh token.');
        }

        const tokenRecord = tokenRows[0];

        const { rows: accountRows } = await query(
            `SELECT cpa.id, cpa.organization_id, cpa.customer_id, cpa.email, cpa.phone, cpa.status,
                c.name as customer_name, c.is_archived as customer_archived,
                o.status as org_status
            FROM customer_portal_accounts cpa
            JOIN customers c ON c.id = cpa.customer_id
            JOIN organizations o ON o.id = cpa.organization_id
            WHERE cpa.id = $1 LIMIT 1`,
            [tokenRecord.account_id]
        );

        if (accountRows.length === 0) {
            throw new AuthenticationError('Customer account associated with this token no longer exists.');
        }

        const account = accountRows[0];

        if (account.status !== 'ACTIVE' || account.customer_archived) {
            throw new AuthenticationError('This customer account has been deactivated.');
        }

        if (account.org_status === 'CLOSED') {
            throw new AuthenticationError('This organization account has been closed.');
        }

        const accessToken = generateAccessToken({
            id: account.id,
            organizationId: account.organization_id,
            customerId: account.customer_id,
            role: 'CUSTOMER',
        });

        return {
            accessToken,
            user: {
                id: account.id,
                customerId: account.customer_id,
                name: account.customer_name,
                email: account.email,
                role: 'CUSTOMER',
            },
        };
    }

    async logout(rawRefreshToken) {
        if (rawRefreshToken) {
            const tokenHash = hashToken(rawRefreshToken);
            await query(
                `UPDATE customer_portal_refresh_tokens SET revoked = true WHERE token_hash = $1`,
                [tokenHash]
            );
        }
        return { success: true, message: 'Customer logged out successfully.' };
    }

    async getServicesForCustomer(organizationId) {
        const { rows } = await query(
            `SELECT 
                s.id, s.key, s.name as default_name, s.description, s.estimated_duration_minutes,
                s.base_price, s.category_id, s.sort_order,
                c.key as category_key, c.name as category_name,
                COALESCE(os.custom_name, s.name) as name,
                COALESCE(os.custom_price, s.base_price) as price,
                COALESCE(os.is_enabled, true) as is_enabled
            FROM services s
            JOIN organizations o ON o.business_type_id = s.business_type_id
            LEFT JOIN service_categories c ON c.id = s.category_id
            LEFT JOIN organization_services os ON os.service_id = s.id AND os.organization_id = o.id
            WHERE o.id = $1 AND s.is_active = true AND COALESCE(os.is_enabled, true) = true
            ORDER BY c.sort_order ASC, s.sort_order ASC, s.name ASC`,
            [organizationId]
        );
        return rows;
    }

    async createCustomerServiceRequest({ organizationId, customerId, data }) {
        if (!data.serviceId) {
            throw new ValidationError('Service selection is required.');
        }

        if (!data.description || typeof data.description !== 'string' || data.description.trim().length < 3) {
            throw new ValidationError('Service description is required (minimum 3 characters).');
        }

        const custRes = await query(
            `SELECT id, name, phone, email, address_line1, city, state, postal_code
            FROM customers
            WHERE id = $1 AND organization_id = $2 AND is_archived = FALSE
            LIMIT 1`,
            [customerId, organizationId]
        );

        if (custRes.rows.length === 0) {
            throw new NotFoundError('Customer record not found.');
        }

        const customer = custRes.rows[0];
        const effectiveAddress = (data.serviceAddress && data.serviceAddress.trim()) || customer.address_line1;

        if (!effectiveAddress || !effectiveAddress.trim()) {
            throw new ValidationError('Service address is required.');
        }

        const srvRes = await query(
            `SELECT s.id, s.name, s.estimated_duration_minutes, s.base_price, c.name as category_name
            FROM services s
            JOIN organizations o ON o.business_type_id = s.business_type_id
            LEFT JOIN service_categories c ON c.id = s.category_id
            WHERE s.id = $1 AND o.id = $2 AND s.is_active = true
            LIMIT 1`,
            [data.serviceId, organizationId]
        );

        if (srvRes.rows.length === 0) {
            throw new ValidationError('Selected service is invalid or unavailable.');
        }

        const service = srvRes.rows[0];
        const title = (data.title && data.title.trim()) || `${service.name} Request`;

        const customFieldsData = {
            ...(data.customFieldsData || {}),
            serviceAddress: effectiveAddress.trim(),
            contactPhone: (data.contactPhone && data.contactPhone.trim()) || customer.phone || null,
            customerNotes: (data.customerNotes && data.customerNotes.trim()) || null,
            preferredTimeSlot: (data.preferredTime && data.preferredTime.trim()) || null,
            bookingChannel: 'CUSTOMER_PORTAL',
        };

        if (!customer.address_line1 && effectiveAddress) {
            await query(
                `UPDATE customers SET address_line1 = $1, updated_at = NOW()
                WHERE id = $2 AND organization_id = $3`,
                [effectiveAddress.trim(), customerId, organizationId]
            );
        }

        const created = await serviceRequestService.createRequest({
            organizationId,
            userId: null,
            data: {
                customerId,
                serviceId: data.serviceId,
                title,
                description: data.description.trim(),
                priority: data.priority ? data.priority.toUpperCase() : 'MEDIUM',
                source: 'CUSTOMER_PORTAL',
                customFieldsData,
                preferredDate: data.preferredDate || null,
                preferredTimeStart: data.preferredTimeStart || null,
                preferredTimeEnd: data.preferredTimeEnd || null,
                idempotencyKey: data.idempotencyKey || null,
                latitude: data.latitude !== undefined ? data.latitude : (data.serviceLatitude !== undefined ? data.serviceLatitude : (data.customFieldsData && data.customFieldsData.latitude)),
                longitude: data.longitude !== undefined ? data.longitude : (data.serviceLongitude !== undefined ? data.serviceLongitude : (data.customFieldsData && data.customFieldsData.longitude)),
            },
        });

        return created;
    }

    async listCustomerRequests({ organizationId, customerId, page = 1, limit = 20, status = '', search = '' }) {
        return await serviceRequestService.listRequests({
            organizationId,
            customerId,
            page,
            limit,
            status,
            search,
        });
    }

    async getCustomerRequestById({ organizationId, customerId, requestId }) {
        const { rows } = await query(
            `SELECT sr.*, 
                c.name as customer_name, c.phone as customer_phone, c.email as customer_email, c.address_line1 as customer_address, c.city as customer_city,
                s.name as service_name, s.key as service_key, s.description as service_description,
                sc.name as category_name,
                j.id as linked_job_id, j.job_number as linked_job_number, j.status as linked_job_status, j.scheduled_at as linked_job_scheduled_at
            FROM service_requests sr
            JOIN customers c ON c.id = sr.customer_id
            JOIN services s ON s.id = sr.service_id
            LEFT JOIN service_categories sc ON sc.id = s.category_id
            LEFT JOIN jobs j ON j.request_id = sr.id
            WHERE sr.id = $1 AND sr.organization_id = $2 AND sr.customer_id = $3
            LIMIT 1`,
            [requestId, organizationId, customerId]
        );

        if (rows.length === 0) {
            throw new NotFoundError('Service request not found.');
        }

        return rows[0];
    }

    async cancelCustomerBooking({ organizationId, customerId, portalAccountId, requestId, jobId, reason }) {
        if (!requestId && !jobId) {
            throw new ValidationError('Booking ID or Request ID is required for cancellation.');
        }

        const client = await getClient();
        try {
            await client.query('BEGIN');

            let targetRequestId = requestId;
            if (!targetRequestId && jobId) {
                const jobPeek = await client.query(
                    `SELECT request_id, customer_id FROM jobs WHERE id = $1 AND organization_id = $2`,
                    [jobId, organizationId]
                );
                if (jobPeek.rows.length === 0) {
                    throw new NotFoundError('Job not found.');
                }
                if (jobPeek.rows[0].customer_id !== customerId) {
                    throw new ForbiddenError('You can only cancel your own bookings.');
                }
                targetRequestId = jobPeek.rows[0].request_id;
            }

            let sr = null;
            if (targetRequestId) {
                const srRes = await client.query(
                    `SELECT sr.*, c.name as customer_name, c.phone as customer_phone
                    FROM service_requests sr
                    JOIN customers c ON c.id = sr.customer_id
                    WHERE sr.id = $1 AND sr.organization_id = $2 FOR UPDATE OF sr`,
                    [targetRequestId, organizationId]
                );
                if (srRes.rows.length === 0) {
                    throw new NotFoundError('Service request not found.');
                }
                sr = srRes.rows[0];

                if (sr.customer_id !== customerId) {
                    throw new ForbiddenError('You can only cancel your own bookings.');
                }
                if (sr.status === 'CANCELLED') {
                    throw new ValidationError('This booking has already been cancelled.');
                }
                if (sr.status === 'CLOSED') {
                    throw new ValidationError('Closed service requests cannot be cancelled.');
                }
            }

            let job = null;
            if (targetRequestId) {
                const jobRes = await client.query(
                    `SELECT j.*, t.name as technician_name
                    FROM jobs j
                    LEFT JOIN technicians t ON t.id = j.technician_id
                    WHERE j.request_id = $1 AND j.organization_id = $2 FOR UPDATE OF j`,
                    [targetRequestId, organizationId]
                );
                if (jobRes.rows.length > 0) {
                    job = jobRes.rows[0];
                }
            } else if (jobId) {
                const jobRes = await client.query(
                    `SELECT j.*, t.name as technician_name
                    FROM jobs j
                    LEFT JOIN technicians t ON t.id = j.technician_id
                    WHERE j.id = $1 AND j.organization_id = $2 FOR UPDATE OF j`,
                    [jobId, organizationId]
                );
                if (jobRes.rows.length > 0) {
                    job = jobRes.rows[0];
                }
            }

            if (job && job.customer_id !== customerId) {
                throw new ForbiddenError('You can only cancel your own bookings.');
            }

            let cutoffHours = 2;
            await client.query('SAVEPOINT cutoff_settings_check');
            try {
                const settingsRes = await client.query(
                    `SELECT cancellation_cutoff_hours FROM organization_settings WHERE organization_id = $1`,
                    [organizationId]
                );
                await client.query('RELEASE SAVEPOINT cutoff_settings_check');
                if (settingsRes.rows.length > 0 && settingsRes.rows[0].cancellation_cutoff_hours !== null && settingsRes.rows[0].cancellation_cutoff_hours !== undefined) {
                    cutoffHours = Number(settingsRes.rows[0].cancellation_cutoff_hours);
                }
            } catch (setErr) {
                await client.query('ROLLBACK TO SAVEPOINT cutoff_settings_check');
                cutoffHours = 2;
            }

            if (job) {
                const PROHIBITED_JOB_STATUSES = ['EN_ROUTE', 'ON_SITE', 'IN_PROGRESS', 'AWAITING_CUSTOMER', 'COMPLETED'];
                if (PROHIBITED_JOB_STATUSES.includes(job.status)) {
                    throw new ValidationError(
                        'Cannot cancel booking: technician is already dispatched or service is currently in progress. Please contact the provider.'
                    );
                }

                if (job.status === 'CANCELLED') {
                    throw new ValidationError('This job is already cancelled.');
                }

                if (!job.scheduled_at) {
                    throw new ValidationError(
                        'This booking is not yet scheduled with a confirmed appointment time. Please contact your service provider directly to cancel.'
                    );
                }

                const scheduledTime = new Date(job.scheduled_at).getTime();
                const now = Date.now();
                const diffHours = (scheduledTime - now) / (1000 * 60 * 60);

                if (diffHours < cutoffHours) {
                    throw new ValidationError(
                        `Bookings cannot be cancelled less than ${cutoffHours} hour(s) before scheduled appointment time. Please contact your service provider.`
                    );
                }

                await client.query(
                    `UPDATE jobs SET status = 'CANCELLED', updated_at = NOW() WHERE id = $1 AND organization_id = $2`,
                    [job.id, organizationId]
                );

                await client.query('SAVEPOINT job_cancel_audit');
                try {
                    await client.query(
                        `UPDATE jobs SET
                            cancellation_source = 'CUSTOMER',
                            cancellation_reason = $1,
                            cancelled_at = NOW(),
                            previous_status = $2,
                            cancelled_by_customer_id = $3,
                            cancelled_by_portal_account_id = $4
                        WHERE id = $5 AND organization_id = $6`,
                        [reason ? String(reason).trim() : 'Cancelled by customer', job.status, customerId, portalAccountId || null, job.id, organizationId]
                    );
                    await client.query('RELEASE SAVEPOINT job_cancel_audit');
                } catch (colErr) {
                    await client.query('ROLLBACK TO SAVEPOINT job_cancel_audit');
                    if (colErr.code !== '42703') {
                        throw colErr;
                    }
                }
            }

            if (sr) {
                await client.query(
                    `UPDATE service_requests SET status = 'CANCELLED', updated_at = NOW() WHERE id = $1 AND organization_id = $2`,
                    [sr.id, organizationId]
                );

                await client.query('SAVEPOINT sr_cancel_audit');
                try {
                    await client.query(
                        `UPDATE service_requests SET
                            cancellation_source = 'CUSTOMER',
                            cancellation_reason = $1,
                            cancelled_at = NOW(),
                            previous_status = $2,
                            cancelled_by_customer_id = $3,
                            cancelled_by_portal_account_id = $4
                        WHERE id = $5 AND organization_id = $6`,
                        [reason ? String(reason).trim() : 'Cancelled by customer', sr.status, customerId, portalAccountId || null, sr.id, organizationId]
                    );
                    await client.query('RELEASE SAVEPOINT sr_cancel_audit');
                } catch (colErr) {
                    await client.query('ROLLBACK TO SAVEPOINT sr_cancel_audit');
                    if (colErr.code !== '42703') {
                        throw colErr;
                    }
                }
            }

            const eventBus = require('./eventBus');
            let stagedEventId = null;
            try {
                stagedEventId = await eventBus.stageEvent(client, {
                    organizationId,
                    eventKey: 'JOB_CANCELLED',
                    entityType: job ? 'JOB' : 'SERVICE_REQUEST',
                    entityId: job ? job.id : sr.id,
                    customerId,
                    jobId: job ? job.id : null,
                    metadata: {
                        cancellationSource: 'CUSTOMER',
                        reason: reason || 'Cancelled by customer',
                        jobNumber: job ? job.job_number : null,
                        requestNumber: sr ? sr.request_number : null,
                    },
                });
            } catch (notifErr) { }

            await client.query('COMMIT');
            const notificationQueue = require('../jobs/notificationQueue');
            notificationQueue.dispatch(notificationQueue.NOTIFICATION_EVENTS.JOB_CANCELLED, {
                jobId: job ? job.id : null,
                requestId: sr ? sr.id : null,
                jobNumber: job ? job.job_number : null,
                requestNumber: sr ? sr.request_number : null,
                customerName: sr ? sr.customer_name : null,
                customerPhone: sr ? sr.customer_phone : null,
                organizationId,
                customerId,
                reason: reason || 'Cancelled by customer',
                cancellationSource: 'CUSTOMER',
                stagedEventId,
            });

            return {
                success: true,
                message: 'Booking cancelled successfully.',
                requestId: sr ? sr.id : null,
                jobId: job ? job.id : null,
                status: 'CANCELLED',
                cancellationSource: 'CUSTOMER',
            };
        } catch (err) {
            await client.query('ROLLBACK');
            throw err;
        } finally {
            client.release();
        }
    }

    async listCustomerJobs({ organizationId, customerId, page = 1, limit = 20, status = '', search = '' }) {
        const pageNum = Math.max(1, parseInt(page, 10) || 1);
        const limitNum = Math.min(50, Math.max(1, parseInt(limit, 10) || 20));
        const offset = (pageNum - 1) * limitNum;

        const whereClauses = [
            'j.organization_id = $1',
            'j.customer_id = $2',
        ];
        const params = [organizationId, customerId];
        let paramIdx = 3;

        if (status && status.trim()) {
            const statusUpper = status.trim().toUpperCase();
            const ACTIVE_STATUSES = ['NEW', 'SCHEDULED', 'ASSIGNED', 'EN_ROUTE', 'ON_SITE', 'IN_PROGRESS', 'AWAITING_CUSTOMER'];
            if (statusUpper === 'ACTIVE') {
                whereClauses.push(`j.status = ANY($${paramIdx}::text[])`);
                params.push(ACTIVE_STATUSES);
                paramIdx++;
            } else if (statusUpper === 'COMPLETED' || statusUpper === 'CANCELLED') {
                whereClauses.push(`j.status = $${paramIdx}`);
                params.push(statusUpper);
                paramIdx++;
            } else {
                whereClauses.push(`j.status = $${paramIdx}`);
                params.push(statusUpper);
                paramIdx++;
            }
        }

        if (search && search.trim()) {
            const pattern = `%${search.trim()}%`;
            whereClauses.push(
                `(j.job_number ILIKE $${paramIdx} OR j.title ILIKE $${paramIdx} OR s.name ILIKE $${paramIdx} OR sr.request_number ILIKE $${paramIdx})`
            );
            params.push(pattern);
            paramIdx++;
        }

        const whereSql = whereClauses.join(' AND ');
        const countRes = await query(
            `SELECT COUNT(*) as total
            FROM jobs j
            LEFT JOIN services s ON s.id = j.service_id
            LEFT JOIN service_requests sr ON sr.id = j.request_id
            WHERE ${whereSql}`,
            params
        );
        const total = parseInt(countRes.rows[0].total, 10);
        const totalPages = Math.ceil(total / limitNum);

        const dataRes = await query(
            `SELECT
                j.id, j.job_number, j.request_id, j.quotation_id, j.service_id,
                j.customer_id, j.technician_id, j.asset_id,
                j.title, j.description, j.status, j.priority,
                j.scheduled_at, j.created_at, j.updated_at,
                s.name as service_name, s.key as service_key,
                sc.name as category_name,
                t.name as technician_name, t.phone as technician_phone,
                sr.request_number,
                a.name as asset_name, a.brand as asset_brand, a.model as asset_model,
                c.name as customer_name, c.phone as customer_phone,
                c.address_line1 as customer_address, c.city as customer_city
            FROM jobs j
            LEFT JOIN services s ON s.id = j.service_id
            LEFT JOIN service_categories sc ON sc.id = s.category_id
            LEFT JOIN technicians t ON t.id = j.technician_id
            LEFT JOIN service_requests sr ON sr.id = j.request_id
            LEFT JOIN assets a ON a.id = j.asset_id
            LEFT JOIN customers c ON c.id = j.customer_id
            WHERE ${whereSql}
            ORDER BY j.created_at DESC
            LIMIT $${paramIdx} OFFSET $${paramIdx + 1}`,
            [...params, limitNum, offset]
        );

        return {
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
    }

    async getCustomerJobById({ organizationId, customerId, jobId }) {
        const { rows } = await query(
            `SELECT
                j.id, j.job_number, j.request_id, j.quotation_id, j.service_id,
                j.customer_id, j.technician_id, j.asset_id,
                j.title, j.description, j.status, j.priority,
                j.scheduled_at, j.created_at, j.updated_at,
                s.name as service_name, s.key as service_key, s.description as service_description,
                sc.name as category_name,
                t.name as technician_name, t.phone as technician_phone,
                sr.request_number, sr.id as request_id_ref, sr.title as request_title, sr.created_at as request_created_at,
                a.name as asset_name, a.brand as asset_brand, a.model as asset_model, a.serial_number as asset_serial,
                c.name as customer_name, c.phone as customer_phone, c.email as customer_email,
                c.address_line1 as customer_address, c.city as customer_city, c.state as customer_state,
                c.postal_code as customer_postal_code
            FROM jobs j
            LEFT JOIN services s ON s.id = j.service_id
            LEFT JOIN service_categories sc ON sc.id = s.category_id
            LEFT JOIN technicians t ON t.id = j.technician_id
            LEFT JOIN service_requests sr ON sr.id = j.request_id
            LEFT JOIN assets a ON a.id = j.asset_id
            LEFT JOIN customers c ON c.id = j.customer_id
            WHERE j.id = $1 AND j.organization_id = $2 AND j.customer_id = $3
            LIMIT 1`,
            [jobId, organizationId, customerId]
        );

        if (rows.length === 0) {
            throw new NotFoundError('Job not found.');
        }

        return rows[0];
    }

    async listCustomerHistory({ organizationId, customerId, page = 1, limit = 20, status = '', search = '' }) {
        if (!customerId) {
            throw new ValidationError('Customer ID is required.');
        }

        const pageNum = Math.max(1, parseInt(page, 10) || 1);
        const limitNum = Math.min(50, Math.max(1, parseInt(limit, 10) || 20));
        const offset = (pageNum - 1) * limitNum;

        const whereClauses = [
            'j.organization_id = $1',
            'j.customer_id = $2',
        ];
        const params = [organizationId, customerId];
        let paramIdx = 3;

        const CLOSED_STATUSES = ['COMPLETED', 'CANCELLED'];
        if (status && status.trim()) {
            const statusUpper = status.trim().toUpperCase();
            if (statusUpper === 'COMPLETED' || statusUpper === 'CANCELLED') {
                whereClauses.push(`j.status = $${paramIdx}`);
                params.push(statusUpper);
                paramIdx++;
            } else if (statusUpper === 'ALL') {
                whereClauses.push(`j.status = ANY($${paramIdx}::text[])`);
                params.push(CLOSED_STATUSES);
                paramIdx++;
            } else {
                whereClauses.push(`j.status = $${paramIdx}`);
                params.push(statusUpper);
                paramIdx++;
            }
        } else {
            whereClauses.push(`j.status = ANY($${paramIdx}::text[])`);
            params.push(CLOSED_STATUSES);
            paramIdx++;
        }

        if (search && search.trim()) {
            const pattern = `%${search.trim()}%`;
            whereClauses.push(
                `(j.job_number ILIKE $${paramIdx} OR j.title ILIKE $${paramIdx} OR s.name ILIKE $${paramIdx} OR sr.request_number ILIKE $${paramIdx})`
            );
            params.push(pattern);
            paramIdx++;
        }

        const whereSql = whereClauses.join(' AND ');
        const countRes = await query(
            `SELECT COUNT(*) as total
            FROM jobs j
            LEFT JOIN services s ON s.id = j.service_id
            LEFT JOIN service_requests sr ON sr.id = j.request_id
            WHERE ${whereSql}`,
            params
        );
        const total = parseInt(countRes.rows[0].total, 10);
        const totalPages = Math.ceil(total / limitNum);

        const dataRes = await query(
            `SELECT
                j.id, j.job_number, j.request_id, j.quotation_id, j.service_id,
                j.customer_id, j.technician_id, j.asset_id,
                j.title, j.description, j.status, j.priority,
                j.scheduled_at,
                COALESCE(j.completed_at, jer.completed_at) as completed_at,
                j.created_at, j.updated_at,
                s.name as service_name, s.key as service_key,
                sc.name as category_name,
                bt.key as business_type_key, bt.name as business_type_name,
                t.name as technician_name, t.phone as technician_phone,
                sr.request_number,
                a.name as asset_name, a.brand as asset_brand, a.model as asset_model,
                c.name as customer_name, c.phone as customer_phone,
                c.address_line1 as customer_address, c.city as customer_city,
                c.state as customer_state, c.postal_code as customer_postal_code,
                inv.id as invoice_id,
                inv.invoice_number,
                inv.status as invoice_status,
                inv.total_amount as invoice_amount,
                inv.balance_due as invoice_balance_due,
                inv.currency as invoice_currency,
                inv.paid_at as invoice_paid_at,
                CASE WHEN j.status = 'COMPLETED' OR jer.id IS NOT NULL THEN true ELSE false END as service_report_available
            FROM jobs j
            JOIN organizations o ON o.id = j.organization_id
            LEFT JOIN business_types bt ON bt.id = o.business_type_id
            LEFT JOIN services s ON s.id = j.service_id
            LEFT JOIN service_categories sc ON sc.id = s.category_id
            LEFT JOIN technicians t ON t.id = j.technician_id
            LEFT JOIN service_requests sr ON sr.id = j.request_id
            LEFT JOIN assets a ON a.id = j.asset_id
            LEFT JOIN customers c ON c.id = j.customer_id
            LEFT JOIN LATERAL (
                SELECT id, invoice_number, status, total_amount, balance_due, currency, paid_at
                FROM invoices
                WHERE job_id = j.id AND organization_id = j.organization_id AND status != 'VOID'
                ORDER BY created_at DESC
                LIMIT 1
            ) inv ON true
            LEFT JOIN LATERAL (
                SELECT id, completed_at
                FROM job_execution_records
                WHERE job_id = j.id AND organization_id = j.organization_id
                LIMIT 1
            ) jer ON true
            WHERE ${whereSql}
            ORDER BY COALESCE(j.completed_at, jer.completed_at, j.updated_at) DESC, j.created_at DESC
            LIMIT $${paramIdx} OFFSET $${paramIdx + 1}`,
            [...params, limitNum, offset]
        );

        return {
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
    }

    async getJobTracking({ organizationId, customerId, jobId }) {
        if (!jobId) {
            throw new ValidationError('Job ID is required.');
        }

        const jobRes = await query(
            `SELECT
                j.id, j.job_number, j.status, j.priority, j.scheduled_at,
                j.customer_id, j.technician_id,
                j.service_latitude, j.service_longitude, j.custom_fields_data,
                t.id as tech_id, t.name as technician_name, t.phone as technician_phone,
                c.address_line1 as customer_address, c.city as customer_city, c.state as customer_state,
                c.postal_code as customer_postal_code
            FROM jobs j
            LEFT JOIN technicians t ON t.id = j.technician_id
            LEFT JOIN customers c ON c.id = j.customer_id
            WHERE j.id = $1 AND j.organization_id = $2 AND j.customer_id = $3
            LIMIT 1`,
            [jobId, organizationId, customerId]
        );

        if (jobRes.rows.length === 0) {
            throw new NotFoundError('Job not found.');
        }

        return this._buildTrackingResponse({ job: jobRes.rows[0], organizationId });
    }

    async getJobTrackingInternal({ organizationId, jobId }) {
        if (!jobId) return null;

        const jobRes = await query(
            `SELECT
                j.id, j.job_number, j.status, j.priority, j.scheduled_at,
                j.customer_id, j.technician_id,
                j.service_latitude, j.service_longitude, j.custom_fields_data,
                t.id as tech_id, t.name as technician_name, t.phone as technician_phone,
                c.address_line1 as customer_address, c.city as customer_city, c.state as customer_state,
                c.postal_code as customer_postal_code
            FROM jobs j
            LEFT JOIN technicians t ON t.id = j.technician_id
            LEFT JOIN customers c ON c.id = j.customer_id
            WHERE j.id = $1 AND j.organization_id = $2
            LIMIT 1`,
            [jobId, organizationId]
        );

        if (jobRes.rows.length === 0) return null;
        return this._buildTrackingResponse({ job: jobRes.rows[0], organizationId });
    }

    async _buildTrackingResponse({ job, organizationId }) {
        const addressParts = [
            job.customer_address,
            job.customer_city,
            job.customer_state,
            job.customer_postal_code,
        ].filter(Boolean);
        const serviceAddress = addressParts.join(', ');

        if (!job.technician_id || !job.tech_id) {
            return {
                jobId: job.id,
                jobNumber: job.job_number,
                status: job.status,
                trackingAvailable: false,
                reason: 'TECHNICIAN_NOT_ASSIGNED',
                message: 'Technician has not been assigned yet.',
                serviceLocation: {
                    address: serviceAddress,
                },
            };
        }

        const technician = {
            id: job.tech_id,
            name: job.technician_name,
            phone: job.technician_phone,
        };

        if (job.status === 'ON_SITE') {
            return {
                jobId: job.id,
                jobNumber: job.job_number,
                status: 'ON_SITE',
                trackingAvailable: false,
                reason: 'ON_SITE',
                message: 'Technician has arrived',
                technician,
                serviceLocation: {
                    address: serviceAddress,
                },
            };
        }

        if (job.status !== 'EN_ROUTE') {
            let message = 'Live tracking is not available for this job.';
            if (['NEW', 'SCHEDULED', 'ASSIGNED'].includes(job.status)) {
                message = 'Your technician is assigned. Tracking will become available when the technician starts travelling.';
            } else if (job.status === 'IN_PROGRESS') {
                message = 'Service In Progress';
            } else if (job.status === 'AWAITING_CUSTOMER') {
                message = 'Awaiting Customer Approval';
            } else if (job.status === 'COMPLETED') {
                message = 'Service completed.';
            } else if (job.status === 'CANCELLED') {
                message = 'Service cancelled.';
            }

            return {
                jobId: job.id,
                jobNumber: job.job_number,
                status: job.status,
                trackingAvailable: false,
                reason: job.status,
                message,
                technician,
                serviceLocation: {
                    address: serviceAddress,
                },
            };
        }

        const locRes = await query(
            `SELECT latitude, longitude, accuracy_meters, captured_at
            FROM job_location_events
            WHERE job_id = $1 AND organization_id = $2 AND technician_id = $3
            ORDER BY captured_at DESC
            LIMIT 1`,
            [job.id, organizationId, job.technician_id]
        );

        let technicianLocation = null;
        let isStale = false;

        if (locRes.rows.length > 0) {
            const rawLoc = locRes.rows[0];
            const lat = parseFloat(rawLoc.latitude);
            const lng = parseFloat(rawLoc.longitude);

            if (isValidCoordinate(lat, lng)) {
                const capturedTime = new Date(rawLoc.captured_at).getTime();
                const nowTime = Date.now();
                const maxAgeSeconds = env.CUSTOMER_TRACKING?.LOCATION_MAX_AGE_SECONDS || 300;
                const maxAgeMs = maxAgeSeconds * 1000;
                isStale = nowTime - capturedTime > maxAgeMs;

                technicianLocation = {
                    latitude: lat,
                    longitude: lng,
                    recordedAt: rawLoc.captured_at,
                    accuracyMeters: rawLoc.accuracy_meters ? parseFloat(rawLoc.accuracy_meters) : null,
                    isStale,
                };
            }
        }

        let serviceLat = null;
        let serviceLng = null;

        if (isValidCoordinate(job.service_latitude, job.service_longitude)) {
            serviceLat = parseFloat(job.service_latitude);
            serviceLng = parseFloat(job.service_longitude);
        } else if (job.custom_fields_data) {
            const cfd = typeof job.custom_fields_data === 'string' ? JSON.parse(job.custom_fields_data) : job.custom_fields_data;
            const cLat = cfd?.service_latitude || cfd?.latitude || cfd?.serviceLatitude;
            const cLng = cfd?.service_longitude || cfd?.longitude || cfd?.serviceLongitude;
            if (isValidCoordinate(cLat, cLng)) {
                serviceLat = parseFloat(cLat);
                serviceLng = parseFloat(cLng);
            }
        }

        const serviceLocation = {
            latitude: serviceLat,
            longitude: serviceLng,
            address: serviceAddress || null,
        };

        let distanceMeters = null;
        let etaMinutes = null;
        const etaSource = 'ESTIMATE';
        let routeCoordinates = null;

        if (technicianLocation && serviceLocation.latitude !== null && serviceLocation.longitude !== null) {
            distanceMeters = calculateHaversineDistance(
                technicianLocation.latitude,
                technicianLocation.longitude,
                serviceLocation.latitude,
                serviceLocation.longitude
            );

            if (distanceMeters !== null) {
                etaMinutes = calculateEstimatedTravelMinutes(
                    distanceMeters,
                    env.CUSTOMER_TRACKING?.AVG_SPEED_KMH || 30
                );
            }

            try {
                routeCoordinates = await routingService.getDrivingRoute(
                    technicianLocation.longitude,
                    technicianLocation.latitude,
                    serviceLocation.longitude,
                    serviceLocation.latitude
                );
            } catch (routeErr) {
                logger.warn(`Failed to fetch road driving route: ${routeErr.message}`);
            }
        }

        return {
            jobId: job.id,
            jobNumber: job.job_number,
            status: 'EN_ROUTE',
            trackingAvailable: true,
            technician,
            technicianLocation,
            serviceLocation,
            routeCoordinates,
            distanceMeters,
            etaMinutes,
            etaSource,
            message: technicianLocation ? null : 'Technician is on the way. Waiting for location update.',
        };
    }

    async listCustomerQuotations({
        organizationId,
        customerId,
        page = 1,
        limit = 20,
        status,
        search,
    }) {
        if (!customerId) {
            throw new ValidationError('Customer ID is required.');
        }

        const pageNum = Math.max(1, parseInt(page, 10) || 1);
        const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
        const offset = (pageNum - 1) * limitNum;

        const whereClauses = ['q.organization_id = $1', 'q.customer_id = $2'];
        const params = [organizationId, customerId];
        let paramIdx = 3;

        if (status && status.trim()) {
            const rawStatus = status.trim().toUpperCase();
            if (rawStatus === 'CONVERTED' || rawStatus === 'CONVERTED_TO_JOB') {
                whereClauses.push('q.converted_to_job_id IS NOT NULL');
            } else if (['DRAFT', 'SENT', 'ACCEPTED', 'REJECTED', 'EXPIRED'].includes(rawStatus)) {
                whereClauses.push(`q.status = $${paramIdx}`);
                params.push(rawStatus);
                paramIdx++;
            }
        }

        if (search && search.trim()) {
            const pattern = `%${search.trim()}%`;
            whereClauses.push(
                `(q.quotation_number ILIKE $${paramIdx} OR q.title ILIKE $${paramIdx} OR sr.request_number ILIKE $${paramIdx})`
            );
            params.push(pattern);
            paramIdx++;
        }

        const whereSql = whereClauses.join(' AND ');
        const countRes = await query(
            `SELECT COUNT(*) as total
            FROM quotations q
            LEFT JOIN service_requests sr ON sr.id = q.request_id
            WHERE ${whereSql}`,
            params
        );
        const total = parseInt(countRes.rows[0].total, 10);
        const totalPages = Math.ceil(total / limitNum);

        const dataRes = await query(
            `SELECT
                q.id, q.organization_id, q.customer_id, q.quotation_number, q.quotation_number as estimate_number, q.request_id, q.title, q.status,
                q.issue_date, q.expiry_date,
                q.subtotal, q.discount_type, q.discount_value, q.discount_amount, q.discount_amount as discount,
                q.tax_rate, q.tax_amount, q.tax_amount as tax, q.total_amount, q.total_amount as total, q.currency,
                q.notes, q.customer_notes, q.accepted_at, q.rejected_at, q.rejection_reason,
                q.converted_to_job_id, q.created_at, q.updated_at,
                sr.request_number, sr.title as request_title,
                s.name as service_name,
                j.job_number as converted_job_number
            FROM quotations q
            LEFT JOIN service_requests sr ON sr.id = q.request_id
            LEFT JOIN services s ON s.id = sr.service_id
            LEFT JOIN jobs j ON j.id = q.converted_to_job_id
            WHERE ${whereSql}
            ORDER BY q.created_at DESC
            LIMIT $${paramIdx} OFFSET $${paramIdx + 1}`,
            [...params, limitNum, offset]
        );

        return {
            items: dataRes.rows,
            data: dataRes.rows,
            pagination: {
                total,
                page: pageNum,
                limit: limitNum,
                totalPages,
                hasNext: pageNum < totalPages,
                hasPrev: pageNum > 1,
            },
        };
    }

    async getCustomerQuotationById({ organizationId, customerId, quotationId }) {
        if (!quotationId) {
            throw new ValidationError('Quotation ID is required.');
        }

        const { rows } = await query(
            `SELECT
                q.id, q.organization_id, q.customer_id, q.quotation_number, q.quotation_number as estimate_number, q.request_id, q.title, q.status,
                q.issue_date, q.expiry_date,
                q.subtotal, q.discount_type, q.discount_value, q.discount_amount, q.discount_amount as discount,
                q.tax_rate, q.tax_amount, q.tax_amount as tax, q.total_amount, q.total_amount as total, q.currency,
                q.notes, q.customer_notes, q.accepted_at, q.rejected_at, q.rejection_reason,
                q.converted_to_job_id, q.created_at, q.updated_at,
                sr.request_number, sr.title as request_title, sr.description as request_description,
                sr.preferred_date, sr.preferred_time_start, sr.preferred_time_end,
                c.name as customer_name, c.email as customer_email, c.phone as customer_phone,
                c.address_line1 as customer_address, c.city as customer_city,
                s.name as service_name,
                j.id as linked_job_id, j.job_number as linked_job_number, j.status as linked_job_status,
                o.name as organization_name
            FROM quotations q
            JOIN organizations o ON o.id = q.organization_id
            JOIN customers c ON c.id = q.customer_id
            LEFT JOIN service_requests sr ON sr.id = q.request_id
            LEFT JOIN services s ON s.id = sr.service_id
            LEFT JOIN jobs j ON j.id = COALESCE(q.converted_to_job_id, q.job_id)
            WHERE q.id = $1 AND q.organization_id = $2 AND q.customer_id = $3
            LIMIT 1`,
            [quotationId, organizationId, customerId]
        );

        if (rows.length === 0) {
            throw new NotFoundError('Quotation not found.');
        }

        const quotation = rows[0];
        const itemsRes = await query(
            `SELECT id, item_type, description, quantity, unit_price, total_price, metadata, created_at
            FROM quotation_items
            WHERE quotation_id = $1 AND organization_id = $2
            ORDER BY created_at ASC`,
            [quotationId, organizationId]
        );

        quotation.items = itemsRes.rows;
        return quotation;
    }

    async acceptCustomerQuotation({ organizationId, customerId, quotationId, notes }) {
        if (!quotationId) {
            throw new ValidationError('Quotation ID is required.');
        }

        const client = await getClient();
        try {
            await client.query('BEGIN');

            const res = await client.query(
                `SELECT * FROM quotations
                WHERE id = $1 AND organization_id = $2 AND customer_id = $3
                FOR UPDATE`,
                [quotationId, organizationId, customerId]
            );

            if (res.rows.length === 0) {
                throw new NotFoundError('Quotation not found.');
            }

            const quote = res.rows[0];
            if (quote.status === 'ACCEPTED') {
                throw new ValidationError('Cannot accept an already accepted quotation.');
            }

            if (quote.status === 'REJECTED') {
                throw new ValidationError('Cannot accept a rejected quotation.');
            }

            if (quote.status === 'EXPIRED') {
                throw new ValidationError('Cannot accept an expired quotation.');
            }

            if (quote.status !== 'SENT') {
                throw new ValidationError(`Cannot accept quotation in ${quote.status} status. Only SENT quotations can be accepted.`);
            }

            if (quote.expiry_date) {
                const today = new Date();
                today.setHours(0, 0, 0, 0);
                const expiry = new Date(quote.expiry_date);
                expiry.setHours(0, 0, 0, 0);

                if (expiry < today) {
                    await client.query(
                        `UPDATE quotations SET status = 'EXPIRED', updated_at = NOW() WHERE id = $1 AND organization_id = $2`,
                        [quotationId, organizationId]
                    );
                    throw new ValidationError('This quotation has expired and can no longer be accepted.');
                }
            }

            await client.query(
                `UPDATE quotations SET
                    status = 'ACCEPTED',
                    accepted_at = NOW(),
                    customer_notes = COALESCE($1, customer_notes),
                    updated_at = NOW()
                WHERE id = $2 AND organization_id = $3 AND customer_id = $4`,
                [notes ? String(notes).trim() : null, quotationId, organizationId, customerId]
            );

            if (quote.request_id) {
                await client.query(
                    `UPDATE service_requests
                    SET status = 'APPROVED', updated_at = NOW()
                    WHERE id = $1 AND organization_id = $2 AND status NOT IN ('CONVERTED', 'CANCELLED', 'CLOSED')`,
                    [quote.request_id, organizationId]
                );
            }

            await client.query('COMMIT');
            return await this.getCustomerQuotationById({ organizationId, customerId, quotationId });
        } catch (err) {
            await client.query('ROLLBACK');
            throw err;
        } finally {
            client.release();
        }
    }

    async rejectCustomerQuotation({ organizationId, customerId, quotationId, reason }) {
        if (!quotationId) {
            throw new ValidationError('Quotation ID is required.');
        }

        if (!reason || typeof reason !== 'string' || !reason.trim()) {
            throw new ValidationError('Rejection reason is required.');
        }

        const trimmedReason = reason.trim();
        if (trimmedReason.length < 3) {
            throw new ValidationError('Rejection reason must be at least 3 characters long.');
        }
        if (trimmedReason.length > 1000) {
            throw new ValidationError('Rejection reason cannot exceed 1000 characters.');
        }

        const client = await getClient();
        try {
            await client.query('BEGIN');

            const res = await client.query(
                `SELECT * FROM quotations
                WHERE id = $1 AND organization_id = $2 AND customer_id = $3
                FOR UPDATE`,
                [quotationId, organizationId, customerId]
            );

            if (res.rows.length === 0) {
                throw new NotFoundError('Quotation not found.');
            }

            const quote = res.rows[0];

            if (quote.status === 'REJECTED') {
                throw new ValidationError('Cannot reject an already rejected quotation.');
            }

            if (quote.status === 'ACCEPTED') {
                throw new ValidationError('Cannot reject an already accepted quotation.');
            }

            if (quote.status !== 'SENT') {
                throw new ValidationError(`Only SENT quotations can be rejected. Current status is ${quote.status}.`);
            }

            await client.query(
                `UPDATE quotations SET
                    status = 'REJECTED',
                    rejected_at = NOW(),
                    rejection_reason = $1,
                    updated_at = NOW()
                WHERE id = $2 AND organization_id = $3 AND customer_id = $4`,
                [trimmedReason, quotationId, organizationId, customerId]
            );

            await client.query('COMMIT');
            return await this.getCustomerQuotationById({ organizationId, customerId, quotationId });
        } catch (err) {
            await client.query('ROLLBACK');
            throw err;
        } finally {
            client.release();
        }
    }

    async listCustomerInvoices({
        organizationId,
        customerId,
        page = 1,
        limit = 20,
        status,
        search,
    }) {
        if (!customerId) {
            throw new ValidationError('Customer ID is required.');
        }

        const pageNum = Math.max(1, parseInt(page, 10) || 1);
        const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
        const offset = (pageNum - 1) * limitNum;
        const whereClauses = ['i.organization_id = $1', 'i.customer_id = $2', "i.status NOT IN ('DRAFT', 'VOID')"];
        const params = [organizationId, customerId];
        let paramIdx = 3;

        if (status && status.trim()) {
            const rawStatus = status.trim().toUpperCase();
            if (rawStatus === 'UNPAID' || rawStatus === 'PENDING') {
                whereClauses.push("i.status IN ('PENDING_PAYMENT', 'FINALIZED', 'PARTIALLY_PAID') AND i.balance_due > 0");
            } else if (rawStatus === 'PARTIALLY_PAID') {
                whereClauses.push("i.status = 'PARTIALLY_PAID' AND i.balance_due > 0");
            } else if (rawStatus === 'PAID') {
                whereClauses.push("(i.status = 'PAID' OR i.balance_due <= 0)");
            } else if (rawStatus === 'OVERDUE') {
                whereClauses.push("i.due_date < CURRENT_DATE AND i.balance_due > 0 AND i.status NOT IN ('PAID', 'VOID')");
            } else if (['PENDING_PAYMENT', 'FINALIZED', 'PARTIALLY_PAID', 'PAID', 'REFUNDED'].includes(rawStatus)) {
                whereClauses.push(`i.status = $${paramIdx}`);
                params.push(rawStatus);
                paramIdx++;
            }
        }

        if (search && search.trim()) {
            const pattern = `%${search.trim()}%`;
            whereClauses.push(
                `(i.invoice_number ILIKE $${paramIdx} OR s.name ILIKE $${paramIdx} OR j.job_number ILIKE $${paramIdx})`
            );
            params.push(pattern);
            paramIdx++;
        }

        const whereSql = whereClauses.join(' AND ');
        const countRes = await query(
            `SELECT COUNT(*) as total
            FROM invoices i
            LEFT JOIN jobs j ON j.id = i.job_id
            LEFT JOIN services s ON s.id = j.service_id
            WHERE ${whereSql}`,
            params
        );
        const total = parseInt(countRes.rows[0].total, 10);
        const totalPages = Math.ceil(total / limitNum);

        const dataRes = await query(
            `SELECT
                i.id, i.organization_id, i.customer_id, i.invoice_number, i.status,
                i.subtotal, i.discount_amount as discount, i.tax_rate, i.tax_amount as tax,
                i.total_amount, i.balance_due, i.currency,
                (i.total_amount - i.balance_due) as paid_amount,
                i.due_date, i.finalized_at, i.paid_at, i.created_at, i.updated_at,
                j.id as job_id, j.job_number, j.title as job_title,
                s.id as service_id, s.name as service_name,
                (SELECT COUNT(*) FROM invoice_items ii WHERE ii.invoice_id = i.id) as item_count
            FROM invoices i
            LEFT JOIN jobs j ON j.id = i.job_id
            LEFT JOIN services s ON s.id = j.service_id
            WHERE ${whereSql}
            ORDER BY i.created_at DESC
            LIMIT $${paramIdx} OFFSET $${paramIdx + 1}`,
            [...params, limitNum, offset]
        );

        return {
            items: dataRes.rows,
            data: dataRes.rows,
            pagination: {
                total,
                page: pageNum,
                limit: limitNum,
                totalPages,
                hasNext: pageNum < totalPages,
                hasPrev: pageNum > 1,
            },
        };
    }

    async getCustomerInvoiceById({ organizationId, customerId, invoiceId }) {
        if (!invoiceId) {
            throw new ValidationError('Invoice ID is required.');
        }

        const { rows } = await query(
            `SELECT
                i.id, i.organization_id, i.customer_id, i.job_id, i.invoice_number, i.status,
                i.subtotal, i.discount_amount as discount, i.tax_rate, i.tax_amount as tax,
                i.total_amount, i.balance_due, i.currency,
                (i.total_amount - i.balance_due) as paid_amount,
                i.due_date, i.finalized_at, i.paid_at, i.notes, i.terms, i.created_at, i.updated_at,
                c.name as customer_name, c.email as customer_email, c.phone as customer_phone,
                c.address_line1 as customer_address, c.city as customer_city,
                j.job_number, j.title as job_title, j.status as job_status,
                s.id as service_id, s.name as service_name,
                sr.id as request_id, sr.request_number, sr.title as request_title,
                q.id as quotation_id, q.quotation_number,
                o.name as organization_name, o.slug as organization_slug
            FROM invoices i
            JOIN organizations o ON o.id = i.organization_id
            JOIN customers c ON c.id = i.customer_id
            LEFT JOIN jobs j ON j.id = i.job_id
            LEFT JOIN services s ON s.id = j.service_id
            LEFT JOIN service_requests sr ON sr.id = j.request_id
            LEFT JOIN quotations q ON q.id = i.quotation_id OR q.converted_to_job_id = j.id OR q.id = j.quotation_id
            WHERE i.id = $1 AND i.organization_id = $2 AND i.customer_id = $3
            LIMIT 1`,
            [invoiceId, organizationId, customerId]
        );

        if (rows.length === 0) {
            throw new NotFoundError('Invoice not found.');
        }

        const invoice = rows[0];
        const itemsRes = await query(
            `SELECT id, item_type, description, quantity, unit_price, total_price, metadata, created_at
            FROM invoice_items
            WHERE invoice_id = $1 AND organization_id = $2
            ORDER BY created_at ASC`,
            [invoiceId, organizationId]
        );

        const paymentsRes = await query(
            `SELECT id, payment_method, amount, currency, status, receipt_number, captured_at, created_at
            FROM payments
            WHERE invoice_id = $1 AND organization_id = $2 AND status = 'CAPTURED'
            ORDER BY captured_at DESC`,
            [invoiceId, organizationId]
        );

        invoice.items = itemsRes.rows;
        invoice.payments = paymentsRes.rows;
        return invoice;
    }

    async initiateCustomerInvoicePayment({ organizationId, customerId, invoiceId }) {
        if (!invoiceId) {
            throw new ValidationError('Invoice ID is required.');
        }

        const invCheck = await query(
            `SELECT id, status, balance_due FROM invoices
            WHERE id = $1 AND organization_id = $2 AND customer_id = $3`,
            [invoiceId, organizationId, customerId]
        );

        if (invCheck.rows.length === 0) {
            throw new NotFoundError('Invoice not found.');
        }

        const invoice = invCheck.rows[0];
        if (['PAID', 'VOID', 'REFUNDED'].includes(invoice.status)) {
            throw new ValidationError(`Invoice cannot be paid because status is ${invoice.status}.`);
        }

        if (parseFloat(invoice.balance_due) <= 0) {
            throw new ValidationError('Invoice is already fully paid. Balance due is 0.');
        }

        const existingPayments = await query(
            `SELECT id FROM payments WHERE invoice_id = $1 AND organization_id = $2 AND status = 'CAPTURED' LIMIT 1`,
            [invoiceId, organizationId]
        );
        if (existingPayments.rows.length > 0) {
            throw new ValidationError('This invoice has already been settled. Partial or multiple payments are not permitted.');
        }

        return await paymentService.initiateRazorpayOrder({
            organizationId,
            invoiceId,
            customerId,
        });
    }

    async verifyCustomerInvoicePayment({
        organizationId,
        customerId,
        invoiceId,
        razorpayOrderId,
        razorpayPaymentId,
        razorpaySignature,
    }) {
        if (!invoiceId) {
            throw new ValidationError('Invoice ID is required.');
        }
        if (!razorpayPaymentId) {
            throw new ValidationError('Payment verification requires paymentId.');
        }

        const result = await paymentService.verifyClientPayment({
            organizationId,
            invoiceId,
            razorpayOrderId,
            razorpayPaymentId,
            razorpaySignature,
            customerId,
        });

        return {
            payment: result.payment,
            invoice: result.invoice,
            status: result.payment?.status,
            paymentId: result.payment?.id,
            receiptNumber: result.payment?.receipt_number,
            receipt_number: result.payment?.receipt_number,
            paymentMethod: result.payment?.payment_method,
            payment_method: result.payment?.payment_method,
            amount: result.payment?.amount,
            currency: result.payment?.currency,
        };
    }

    async listCustomerPayments({ organizationId, customerId, page = 1, limit = 20 }) {
        if (!customerId) {
            throw new ValidationError('Customer ID is required.');
        }

        const pageNum = Math.max(1, parseInt(page, 10) || 1);
        const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
        const offset = (pageNum - 1) * limitNum;

        const countRes = await query(
            `SELECT COUNT(*) as total
            FROM payments p
            JOIN invoices i ON p.invoice_id = i.id
            WHERE p.organization_id = $1 AND (p.customer_id = $2 OR i.customer_id = $2) AND p.status = 'CAPTURED'`,
            [organizationId, customerId]
        );
        const total = parseInt(countRes.rows[0].total, 10);
        const totalPages = Math.ceil(total / limitNum);

        const dataRes = await query(
            `SELECT
                p.id, p.organization_id, p.invoice_id, p.payment_method, p.amount, p.currency,
                p.status, p.receipt_number, p.captured_at, p.created_at,
                i.invoice_number, i.total_amount as invoice_total, i.balance_due as invoice_balance,
                j.job_number, s.name as service_name
            FROM payments p
            JOIN invoices i ON p.invoice_id = i.id
            LEFT JOIN jobs j ON p.job_id = j.id
            LEFT JOIN services s ON j.service_id = s.id
            WHERE p.organization_id = $1 AND (p.customer_id = $2 OR i.customer_id = $2) AND p.status = 'CAPTURED'
            ORDER BY p.captured_at DESC
            LIMIT $3 OFFSET $4`,
            [organizationId, customerId, limitNum, offset]
        );

        return {
            items: dataRes.rows,
            data: dataRes.rows,
            pagination: {
                total,
                page: pageNum,
                limit: limitNum,
                totalPages,
                hasNext: pageNum < totalPages,
                hasPrev: pageNum > 1,
            },
        };
    }

    async getCustomerPaymentReceipt({ organizationId, customerId, paymentId }) {
        if (!paymentId) {
            throw new ValidationError('Payment ID is required.');
        }

        return await receiptService.getReceiptByPaymentId({
            organizationId,
            paymentId,
            customerId,
        });
    }
}

module.exports = new CustomerPortalService();
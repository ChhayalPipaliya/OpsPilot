const { query } = require('../config/db');
const { ValidationError, NotFoundError, ConflictError, ForbiddenError } = require('../utils/errors');
const logger = require('../utils/logger');
const { getIo } = require('../utils/socket');

class RatingService {
    async createRating({
        organizationId,
        customerId,
        jobId,
        rating,
        reviewText,
        tags = [],
    }) {
        if (!jobId) throw new ValidationError('Job ID is required.');
        if (!rating) throw new ValidationError('Rating score is required.');

        const numRating = parseInt(rating, 10);
        if (isNaN(numRating) || numRating < 1 || numRating > 5) {
            throw new ValidationError('Rating must be an integer between 1 and 5.');
        }

        const jobConditions = ['j.id = $1'];
        const jobParams = [jobId];

        if (organizationId) {
            jobParams.push(organizationId);
            jobConditions.push(`j.organization_id = $${jobParams.length}`);
        }

        if (customerId) {
            jobParams.push(customerId);
            jobConditions.push(`j.customer_id = $${jobParams.length}`);
        }

        const jobRes = await query(
            `SELECT j.id, j.organization_id, j.customer_id, j.technician_id, j.status, j.job_number,
                    t.name as technician_name, t.user_id as tech_user_id
             FROM jobs j
             LEFT JOIN technicians t ON t.id = j.technician_id
             WHERE ${jobConditions.join(' AND ')}
             LIMIT 1`,
            jobParams
        );

        if (jobRes.rows.length === 0) {
            throw new NotFoundError('Job not found or access denied.');
        }

        const job = jobRes.rows[0];
        const effectiveOrgId = organizationId || job.organization_id;
        const effectiveCustId = customerId || job.customer_id;

        if (job.status !== 'COMPLETED') {
            throw new ForbiddenError('Only completed service jobs can be rated.');
        }

        const existingRating = await query(
            `SELECT id FROM job_ratings WHERE job_id = $1 LIMIT 1`,
            [jobId]
        );
        if (existingRating.rows.length > 0) {
            throw new ConflictError('A rating has already been submitted for this service job.');
        }

        const cleanTags = Array.isArray(tags)
            ? tags.map((t) => String(t).trim()).filter(Boolean)
            : [];

        const insertRes = await query(
            `INSERT INTO job_ratings (
                organization_id, job_id, customer_id, technician_id,
                rating, review_text, tags, is_published, created_at, updated_at
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, true, NOW(), NOW())
            RETURNING *`,
            [
                effectiveOrgId,
                jobId,
                effectiveCustId,
                job.technician_id || null,
                numRating,
                reviewText ? reviewText.trim() : null,
                cleanTags,
            ]
        );

        const createdRating = insertRes.rows[0];
        try {
            const admins = await query(
                `SELECT id FROM users WHERE organization_id = $1 AND role IN ('OWNER', 'ADMIN') AND status = 'ACTIVE'`,
                [effectiveOrgId]
            );

            const notifTitle = 'New Customer Review';
            const notifMessage = `New ${numRating}-star rating received for Job #${job.job_number}${reviewText ? `: "${reviewText.substring(0, 60)}..."` : ''}`;

            for (const admin of admins.rows) {
                await query(
                    `INSERT INTO in_app_notifications (
                        organization_id, user_id, type, title, message, entity_type, entity_id, created_at
                    ) VALUES ($1, $2, 'INFO', $3, $4, 'RATING', $5, NOW())`,
                    [effectiveOrgId, admin.id, notifTitle, notifMessage, createdRating.id]
                );
            }

            if (job.tech_user_id) {
                await query(
                    `INSERT INTO in_app_notifications (
                        organization_id, user_id, type, title, message, entity_type, entity_id, created_at
                    ) VALUES ($1, $2, 'INFO', 'Customer Rating Received', $3, 'RATING', $4, NOW())`,
                    [effectiveOrgId, job.tech_user_id, `You received a ${numRating}-star rating on Job #${job.job_number}`, createdRating.id]
                );
            }

            const io = getIo();
            if (io) {
                io.to(`org:${effectiveOrgId}`).emit('rating.new', {
                    jobId,
                    rating: numRating,
                    technicianId: job.technician_id,
                });
            }
        } catch (e) {
            logger.warn('Failed to send rating notifications:', e.message);
        }

        return this.formatRating(createdRating);
    }

    async getCustomerRatings({ customerId, organizationId, page = 1, limit = 20 }) {
        if (!customerId) throw new ValidationError('Customer ID is required.');

        const pageNum = Math.max(1, parseInt(page, 10) || 1);
        const limitNum = Math.min(50, Math.max(1, parseInt(limit, 10) || 20));
        const offset = (pageNum - 1) * limitNum;

        const conditions = ['r.customer_id = $1'];
        const params = [customerId];

        if (organizationId) {
            params.push(organizationId);
            conditions.push(`r.organization_id = $${params.length}`);
        }

        const whereSql = conditions.join(' AND ');
        const countRes = await query(
            `SELECT COUNT(*)::int as total FROM job_ratings r WHERE ${whereSql}`,
            params
        );
        const total = countRes.rows[0]?.total || 0;

        params.push(limitNum);
        const limitIdx = params.length;
        params.push(offset);
        const offsetIdx = params.length;

        const { rows } = await query(
            `SELECT 
                r.*,
                j.job_number,
                j.title as job_title,
                t.name as technician_name,
                o.name as organization_name
            FROM job_ratings r
            JOIN jobs j ON j.id = r.job_id
            JOIN organizations o ON o.id = r.organization_id
            LEFT JOIN technicians t ON t.id = r.technician_id
            WHERE ${whereSql}
            ORDER BY r.created_at DESC
            LIMIT $${limitIdx} OFFSET $${offsetIdx}`,
            params
        );

        return {
            items: rows.map(this.formatRating),
            pagination: {
                page: pageNum,
                limit: limitNum,
                total,
                totalPages: Math.ceil(total / limitNum) || 1,
            },
        };
    }

    async listRatings({
        organizationId,
        technicianId,
        rating,
        hasReply,
        from,
        to,
        page = 1,
        limit = 20,
    }) {
        if (!organizationId) throw new ValidationError('Organization ID is required.');

        const pageNum = Math.max(1, parseInt(page, 10) || 1);
        const limitNum = Math.min(50, Math.max(1, parseInt(limit, 10) || 20));
        const offset = (pageNum - 1) * limitNum;

        const conditions = ['r.organization_id = $1'];
        const params = [organizationId];

        if (technicianId) {
            params.push(technicianId);
            conditions.push(`r.technician_id = $${params.length}`);
        }

        if (rating) {
            params.push(parseInt(rating, 10));
            conditions.push(`r.rating = $${params.length}`);
        }

        if (hasReply !== undefined && hasReply !== null && hasReply !== '') {
            if (String(hasReply) === 'true') {
                conditions.push(`r.owner_reply IS NOT NULL`);
            } else if (String(hasReply) === 'false') {
                conditions.push(`r.owner_reply IS NULL`);
            }
        }

        if (from) {
            params.push(new Date(from).toISOString());
            conditions.push(`r.created_at >= $${params.length}`);
        }

        if (to) {
            const toDate = new Date(to);
            toDate.setHours(23, 59, 59, 999);
            params.push(toDate.toISOString());
            conditions.push(`r.created_at <= $${params.length}`);
        }

        const whereSql = conditions.join(' AND ');

        const countRes = await query(
            `SELECT COUNT(*)::int as total FROM job_ratings r WHERE ${whereSql}`,
            params
        );
        const total = countRes.rows[0]?.total || 0;

        params.push(limitNum);
        const limitIdx = params.length;
        params.push(offset);
        const offsetIdx = params.length;

        const { rows } = await query(
            `SELECT 
                r.*,
                j.job_number,
                j.title as job_title,
                t.name as technician_name,
                c.name as customer_name
            FROM job_ratings r
            JOIN jobs j ON j.id = r.job_id
            JOIN customers c ON c.id = r.customer_id
            LEFT JOIN technicians t ON t.id = r.technician_id
            WHERE ${whereSql}
            ORDER BY r.created_at DESC
            LIMIT $${limitIdx} OFFSET $${offsetIdx}`,
            params
        );

        const statsRes = await query(
            `SELECT 
                ROUND(AVG(rating)::numeric, 1) as avg_rating,
                COUNT(*)::int as total_reviews,
                COUNT(*) FILTER (WHERE rating = 5)::int as five_star,
                COUNT(*) FILTER (WHERE rating = 4)::int as four_star,
                COUNT(*) FILTER (WHERE rating = 3)::int as three_star,
                COUNT(*) FILTER (WHERE rating = 2)::int as two_star,
                COUNT(*) FILTER (WHERE rating = 1)::int as one_star,
                COUNT(*) FILTER (WHERE owner_reply IS NOT NULL)::int as replied_count
            FROM job_ratings
            WHERE organization_id = $1`,
            [organizationId]
        );

        const stats = statsRes.rows[0] || {};
        return {
            items: rows.map(this.formatRating),
            stats: {
                averageRating: parseFloat(stats.avg_rating || 0),
                totalReviews: parseInt(stats.total_reviews || 0, 10),
                distribution: {
                    5: parseInt(stats.five_star || 0, 10),
                    4: parseInt(stats.four_star || 0, 10),
                    3: parseInt(stats.three_star || 0, 10),
                    2: parseInt(stats.two_star || 0, 10),
                    1: parseInt(stats.one_star || 0, 10),
                },
                repliedCount: parseInt(stats.replied_count || 0, 10),
            },
            pagination: {
                page: pageNum,
                limit: limitNum,
                total,
                totalPages: Math.ceil(total / limitNum) || 1,
            },
        };
    }

    async getRatingForJob({ organizationId, jobId, customerId }) {
        if (!jobId) throw new ValidationError('Job ID is required.');

        const conditions = ['r.job_id = $1'];
        const params = [jobId];

        if (organizationId) {
            params.push(organizationId);
            conditions.push(`r.organization_id = $${params.length}`);
        }

        if (customerId) {
            params.push(customerId);
            conditions.push(`r.customer_id = $${params.length}`);
        }

        const res = await query(
            `SELECT r.*, t.name as technician_name
             FROM job_ratings r
             LEFT JOIN technicians t ON t.id = r.technician_id
             WHERE ${conditions.join(' AND ')}
             LIMIT 1`,
            params
        );

        if (res.rows.length === 0) return null;
        return this.formatRating(res.rows[0]);
    }

    async replyToRating({ organizationId, ratingId, replyText, userId }) {
        if (!organizationId) throw new ValidationError('Organization ID is required.');
        if (!ratingId) throw new ValidationError('Rating ID is required.');

        const cleanReply = (replyText || '').trim();
        if (!cleanReply) {
            throw new ValidationError('Reply text cannot be empty.');
        }

        const res = await query(
            `SELECT id, created_at, owner_reply FROM job_ratings WHERE id = $1 AND organization_id = $2 LIMIT 1`,
            [ratingId, organizationId]
        );

        if (res.rows.length === 0) {
            throw new NotFoundError('Rating not found.');
        }

        const rating = res.rows[0];
        const daysSinceCreated = (Date.now() - new Date(rating.created_at).getTime()) / (1000 * 60 * 60 * 24);
        if (daysSinceCreated > 7) {
            throw new ForbiddenError('Owner replies are only allowed within 7 days of review submission.');
        }

        const updateRes = await query(
            `UPDATE job_ratings 
             SET owner_reply = $1,
                 owner_reply_at = NOW(),
                 updated_at = NOW()
             WHERE id = $2 AND organization_id = $3
             RETURNING *`,
            [cleanReply, ratingId, organizationId]
        );

        return this.formatRating(updateRes.rows[0]);
    }

    async setPublishedStatus({ organizationId, ratingId, isPublished }) {
        if (!organizationId) throw new ValidationError('Organization ID is required.');
        if (!ratingId) throw new ValidationError('Rating ID is required.');

        const res = await query(
            `UPDATE job_ratings 
             SET is_published = $1,
                 updated_at = NOW()
             WHERE id = $2 AND organization_id = $3
             RETURNING *`,
            [!!isPublished, ratingId, organizationId]
        );

        if (res.rows.length === 0) {
            throw new NotFoundError('Rating not found.');
        }

        return this.formatRating(res.rows[0]);
    }

    async getProviderPublicRatings({ providerIdOrSlug, page = 1, limit = 10 }) {
        if (!providerIdOrSlug) throw new ValidationError('Provider identifier is required.');

        const orgRes = await query(
            `SELECT o.id, o.name, omp.public_slug
             FROM organizations o
             LEFT JOIN organization_marketplace_profiles omp ON omp.organization_id = o.id
             WHERE o.id::text = $1 OR LOWER(omp.public_slug) = LOWER($1) OR LOWER(o.slug) = LOWER($1)
             LIMIT 1`,
            [providerIdOrSlug]
        );

        if (orgRes.rows.length === 0) {
            throw new NotFoundError('Provider not found.');
        }

        const org = orgRes.rows[0];
        const organizationId = org.id;

        const pageNum = Math.max(1, parseInt(page, 10) || 1);
        const limitNum = Math.min(50, Math.max(1, parseInt(limit, 10) || 10));
        const offset = (pageNum - 1) * limitNum;

        const statsRes = await query(
            `SELECT 
                ROUND(AVG(rating)::numeric, 1) as average_rating,
                COUNT(*)::int as total_count
             FROM job_ratings
             WHERE organization_id = $1 AND is_published = true`,
            [organizationId]
        );

        const averageRating = parseFloat(statsRes.rows[0]?.average_rating || 0);
        const totalCount = parseInt(statsRes.rows[0]?.total_count || 0, 10);
        const totalPages = Math.ceil(totalCount / limitNum) || 1;

        const { rows } = await query(
            `SELECT 
                r.id,
                r.rating,
                r.tags,
                r.review_text,
                r.owner_reply,
                r.owner_reply_at,
                r.created_at,
                c.name as customer_name
            FROM job_ratings r
            JOIN customers c ON c.id = r.customer_id
            WHERE r.organization_id = $1 AND r.is_published = true
            ORDER BY r.created_at DESC
            LIMIT $2 OFFSET $3`,
            [organizationId, limitNum, offset]
        );

        const reviews = rows.map((r) => {
            const rawName = (r.customer_name || 'Customer').trim();
            const parts = rawName.split(/\s+/);
            const firstName = parts[0] || 'Customer';

            return {
                id: r.id,
                rating: r.rating,
                tags: r.tags || [],
                reviewText: r.review_text,
                review_text: r.review_text,
                ownerReply: r.owner_reply,
                owner_reply: r.owner_reply,
                ownerReplyAt: r.owner_reply_at,
                owner_reply_at: r.owner_reply_at,
                createdAt: r.created_at,
                created_at: r.created_at,
                customerFirstName: firstName,
                customerName: firstName,
                customer_first_name: firstName,
            };
        });

        return {
            average_rating: averageRating,
            averageRating,
            total_count: totalCount,
            totalCount,
            reviews,
            items: reviews,
            stats: {
                averageRating,
                totalReviews: totalCount,
            },
            pagination: {
                page: pageNum,
                limit: limitNum,
                total: totalCount,
                totalPages,
            },
        };
    }

    async getTechnicianRatingSnippet({ organizationId, technicianId }) {
        if (!organizationId) throw new ValidationError('Organization ID is required.');
        if (!technicianId) throw new ValidationError('Technician ID is required.');

        const statsRes = await query(
            `SELECT 
                ROUND(AVG(rating)::numeric, 1) as avg_rating,
                COUNT(*)::int as total_ratings
             FROM job_ratings
             WHERE organization_id = $1 AND technician_id = $2 AND is_published = true`,
            [organizationId, technicianId]
        );

        const latestRes = await query(
            `SELECT rating, review_text, tags, created_at
             FROM job_ratings
             WHERE organization_id = $1 AND technician_id = $2 AND is_published = true AND review_text IS NOT NULL
             ORDER BY created_at DESC
             LIMIT 1`,
            [organizationId, technicianId]
        );

        return {
            averageRating: parseFloat(statsRes.rows[0]?.avg_rating || 0),
            totalRatings: parseInt(statsRes.rows[0]?.total_ratings || 0, 10),
            latestReview: latestRes.rows[0] ? {
                rating: latestRes.rows[0].rating,
                reviewText: latestRes.rows[0].review_text,
                tags: latestRes.rows[0].tags || [],
                createdAt: latestRes.rows[0].created_at,
            } : null,
        };
    }

    formatRating(row) {
        if (!row) return null;
        return {
            id: row.id,
            organizationId: row.organization_id || row.organizationId,
            jobId: row.job_id || row.jobId,
            jobNumber: row.job_number || row.jobNumber || null,
            jobTitle: row.job_title || row.jobTitle || null,
            customerId: row.customer_id || row.customerId,
            customerName: row.customer_name || row.customerName || null,
            technicianId: row.technician_id || row.technicianId,
            technicianName: row.technician_name || row.technicianName || null,
            rating: parseInt(row.rating, 10),
            reviewText: row.review_text || row.reviewText || '',
            tags: row.tags || [],
            ownerReply: row.owner_reply || row.ownerReply || null,
            ownerReplyAt: row.owner_reply_at || row.ownerReplyAt || null,
            isPublished: (row.is_published !== undefined ? !!row.is_published : !!row.isPublished),
            createdAt: row.created_at || row.createdAt,
            updatedAt: row.updated_at || row.updatedAt,
        };
    }
}

module.exports = new RatingService();
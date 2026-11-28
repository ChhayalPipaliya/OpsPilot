import { Server, Socket } from 'socket.io';
import { Server as HttpServer } from 'http';
import { verifyAccessToken } from './token';
import { query } from '../config/db';
import { resolveAuthContext } from './authContext';
const env = require('../config/env');

let io: Server | null = null;

const STAFF_ROLES = new Set(['OWNER', 'ADMIN', 'DISPATCHER', 'ACCOUNTANT']);
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export interface ExtendedSocket extends Socket {
    user?: any;
}

export const initSocket = (
    httpServer: HttpServer | any,
    allowedOrigins: string[] = [env.CLIENT_URL, env.FRONTEND_URL].filter(Boolean)
): Server | null => {
    try {
        io = new Server(httpServer, {
            cors: {
                origin: (origin: string | undefined, callback: (err: Error | null, allow?: boolean) => void) => {
                    if (process.env.NODE_ENV === 'development') {
                        return callback(null, true);
                    }
                    if (!origin || allowedOrigins.includes(origin)) {
                        return callback(null, true);
                    }
                    return callback(new Error(`Origin ${origin} not allowed by CORS`));
                },
                methods: ['GET', 'POST'],
                credentials: true,
            },
        });

        io.use(async (socket: ExtendedSocket, next) => {
            try {
                const rawToken = socket.handshake.auth?.token || (socket.handshake.headers?.authorization ? socket.handshake.headers.authorization.replace(/^Bearer\s+/i, '') : null);
                if (!rawToken) {
                    return next(new Error('Authentication required'));
                }

                const decoded = verifyAccessToken(rawToken);
                if (!decoded) {
                    return next(new Error('Invalid token'));
                }

                if (decoded.exp && (decoded.exp * 1000) <= Date.now()) {
                    return next(new Error('Token expired'));
                }

                const authUser = await resolveAuthContext(decoded);
                socket.user = authUser;
                return next();
            } catch (err: any) {
                return next(new Error(err.message || 'Authentication failed'));
            }
        });

        io.on('connection', (socket: ExtendedSocket) => {
            const { role, organizationId, customerId, technicianId, id: userId, exp } = socket.user || {};

            let expiryTimer: NodeJS.Timeout | null = null;
            if (exp) {
                const msUntilExpiry = (exp * 1000) - Date.now();
                if (msUntilExpiry > 0) {
                    expiryTimer = setTimeout(() => {
                        socket.emit('auth.expired', { message: 'Token expired, please reconnect with a fresh token' });
                        socket.disconnect(true);
                    }, msUntilExpiry);
                }
            }

            if (userId) {
                socket.join(`user:${userId}`);
            }

            if (STAFF_ROLES.has(role) && organizationId) {
                socket.join(`org:${organizationId}:staff`);
                socket.join(`org:${organizationId}`);
            } else if (role === 'TECHNICIAN') {
                if (technicianId) {
                    socket.join(`tech:${technicianId}`);
                }
            } else if (role === 'CUSTOMER') {
                if (customerId) {
                    socket.join(`customer:${customerId}`);
                }
            } else if (role === 'PLATFORM_ADMIN') {
                socket.join('platform:admin');
            }

            socket.on('join_org', ({ organizationId: requestedOrgId }: { organizationId: string }, callback: any) => {
                const cb = typeof callback === 'function' ? callback : () => {};
                if (!requestedOrgId) {
                    return cb({ success: false, error: 'Organization ID is required.' });
                }

                if (!STAFF_ROLES.has(socket.user?.role) || socket.user?.organizationId !== requestedOrgId) {
                    return cb({ success: false, error: 'Forbidden: only organization staff can join organization rooms.' });
                }

                socket.join(`org:${requestedOrgId}:staff`);
                socket.join(`org:${requestedOrgId}`);
                return cb({ success: true, room: `org:${requestedOrgId}:staff` });
            });

            socket.on('join_job_tracking', async ({ jobId }: { jobId: string }, callback: any) => {
                const cb = typeof callback === 'function' ? callback : () => {};
                if (!socket.user) {
                    return cb({ success: false, error: 'Authentication required.' });
                }
                if (!jobId || !UUID_REGEX.test(jobId)) {
                    return cb({ success: false, error: 'Valid Job UUID is required.' });
                }

                try {
                    const { organizationId: userOrgId, customerId: userCustId, role: userRole, technicianId: userTechId } = socket.user;

                    if (userRole === 'CUSTOMER') {
                        if (!userCustId) {
                            return cb({ success: false, error: 'Unauthorized.' });
                        }

                        const res = await query(
                            `SELECT id, status, technician_id FROM jobs 
                            WHERE id = $1 AND organization_id = $2 AND customer_id = $3`,
                            [jobId, userOrgId, userCustId]
                        );

                        if (res.rows.length === 0) {
                            return cb({ success: false, error: 'Job not found.' });
                        }

                        const job = res.rows[0];
                        if (job.status !== 'EN_ROUTE') {
                            return cb({
                                success: false,
                                error: `Tracking is unavailable for job in status ${job.status}.`,
                                status: job.status,
                            });
                        }

                        socket.join(`job:${jobId}:tracking`);
                        return cb({ success: true, room: `job:${jobId}:tracking` });
                    } else if (userRole === 'TECHNICIAN') {
                        if (!userTechId) {
                            return cb({ success: false, error: 'Unauthorized.' });
                        }

                        const res = await query(
                            `SELECT id, status, technician_id FROM jobs 
                            WHERE id = $1 AND organization_id = $2 AND technician_id = $3`,
                            [jobId, userOrgId, userTechId]
                        );

                        if (res.rows.length === 0) {
                            return cb({ success: false, error: 'Job not found or not assigned to you.' });
                        }

                        socket.join(`job:${jobId}:tracking`);
                        return cb({ success: true, room: `job:${jobId}:tracking` });
                    } else if (STAFF_ROLES.has(userRole)) {
                        const res = await query(
                            `SELECT id, status, technician_id FROM jobs 
                            WHERE id = $1 AND organization_id = $2`,
                            [jobId, userOrgId]
                        );

                        if (res.rows.length === 0) {
                            return cb({ success: false, error: 'Job not found.' });
                        }

                        socket.join(`job:${jobId}:tracking`);
                        return cb({ success: true, room: `job:${jobId}:tracking` });
                    } else {
                        return cb({ success: false, error: 'Unauthorized.' });
                    }
                } catch {
                    return cb({ success: false, error: 'Internal server error.' });
                }
            });

            socket.on('leave_job_tracking', ({ jobId }: { jobId: string }, callback: any) => {
                const cb = typeof callback === 'function' ? callback : () => {};
                if (jobId) {
                    socket.leave(`job:${jobId}:tracking`);
                }
                return cb({ success: true });
            });

            socket.on('disconnect', () => {
                if (expiryTimer) {
                    clearTimeout(expiryTimer);
                    expiryTimer = null;
                }
            });
        });

        return io;
    } catch {
        return null;
    }
};

export const getIo = (): Server | null => io;

export const disconnectUserSockets = (userId: string): void => {
    if (io && userId) {
        io.in(`user:${userId}`).disconnectSockets(true);
    }
};

export const disconnectOrgSockets = (organizationId: string): void => {
    if (io && organizationId) {
        io.in(`org:${organizationId}`).disconnectSockets(true);
        io.in(`org:${organizationId}:staff`).disconnectSockets(true);
    }
};

if (typeof module !== 'undefined' && module.exports) {
    module.exports = { initSocket, getIo, disconnectUserSockets, disconnectOrgSockets };
}

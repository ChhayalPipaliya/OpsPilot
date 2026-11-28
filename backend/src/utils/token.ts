import crypto from 'crypto';
import jwt from 'jsonwebtoken';
const env = require('../config/env');

export interface AccessTokenPayload {
    id: string;
    organizationId?: string | null;
    role: string;
    customerId?: string;
    globalCustomerId?: string;
    isGlobalCustomer?: boolean;
    isDemo?: boolean;
    demoBusinessType?: string;
}

export function hashToken(token: string): string {
    return crypto.createHash('sha256').update(token).digest('hex');
}

export function generateAccessToken(payload: AccessTokenPayload): string {
    return jwt.sign(
        {
            id: payload.id,
            ...(payload.organizationId !== undefined ? { organizationId: payload.organizationId } : {}),
            role: payload.role,
            ...(payload.customerId ? { customerId: payload.customerId } : {}),
            ...(payload.globalCustomerId ? { globalCustomerId: payload.globalCustomerId } : {}),
            ...(payload.isGlobalCustomer ? { isGlobalCustomer: true } : {}),
            ...(payload.isDemo ? { isDemo: true, demoBusinessType: payload.demoBusinessType } : {}),
        },
        env.JWT.ACCESS_SECRET,
        {
            expiresIn: env.JWT.ACCESS_EXPIRES_IN,
        }
    );
}

export function generateRefreshToken(): { rawToken: string; tokenHash: string; expiresAt: Date } {
    const rawToken = crypto.randomBytes(40).toString('hex');
    const tokenHash = hashToken(rawToken);
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    return { rawToken, tokenHash, expiresAt };
}

export function verifyAccessToken(token: string): any {
    try {
        return jwt.verify(token, env.JWT.ACCESS_SECRET);
    } catch {
        return null;
    }
}

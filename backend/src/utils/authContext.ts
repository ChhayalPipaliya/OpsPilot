import { query } from '../config/db';
import { AuthenticationError } from './errors';

export interface DecodedAuthToken {
    id: string;
    role: string;
    organizationId?: string | null;
    globalCustomerId?: string | null;
    isDemo?: boolean;
    demoBusinessType?: string | null;
    exp?: number;
}

export async function resolveAuthContext(decoded: DecodedAuthToken | null | undefined): Promise<any> {
    if (!decoded || !decoded.id) {
        throw new AuthenticationError('Invalid or expired authentication token.');
    }

    if (decoded.role === 'CUSTOMER') {
        const { rows } = await query(
            `SELECT cpa.id, cpa.organization_id, cpa.customer_id, cpa.email, cpa.phone, cpa.status, cpa.is_demo_account,
                c.name as customer_name, c.is_archived as customer_archived,
                o.name as org_name, o.slug as org_slug, o.status as org_status,
                bt.key as business_type_key, bt.name as business_type_name
            FROM customer_portal_accounts cpa
            JOIN customers c ON c.id = cpa.customer_id
            JOIN organizations o ON o.id = cpa.organization_id
            JOIN business_types bt ON bt.id = o.business_type_id
            WHERE cpa.id = $1 AND cpa.organization_id = $2
            LIMIT 1`,
            [decoded.id, decoded.organizationId]
        );

        if (rows.length === 0) {
            throw new AuthenticationError('Customer account associated with this token no longer exists.');
        }

        const account = rows[0];
        if (account.status !== 'ACTIVE' || account.customer_archived) {
            throw new AuthenticationError('This customer account has been deactivated.');
        }

        if (account.org_status === 'CLOSED') {
            throw new AuthenticationError('This organization account has been closed.');
        }

        return {
            id: account.id,
            customerId: account.customer_id,
            organizationId: account.organization_id,
            globalCustomerId: decoded.globalCustomerId || null,
            role: 'CUSTOMER',
            orgStatus: account.org_status,
            email: account.email,
            fullName: account.customer_name,
            customerName: account.customer_name,
            phone: account.phone,
            businessName: account.org_name,
            businessType: account.business_type_key,
            businessTypeName: account.business_type_name,
            isCustomer: true,
            isPlatformAdmin: false,
            is_demo_account: !!account.is_demo_account,
            isDemo: !!account.is_demo_account,
            exp: decoded.exp,
        };
    }

    const { rows } = await query(
        `SELECT u.id, u.organization_id, u.role, u.status, u.email, u.full_name, o.status as org_status
        FROM users u
        LEFT JOIN organizations o ON o.id = u.organization_id
        WHERE u.id = $1 LIMIT 1`,
        [decoded.id]
    );

    if (rows.length === 0) {
        throw new AuthenticationError('User account associated with this token no longer exists.');
    }

    const user = rows[0];
    if (user.status !== 'ACTIVE') {
        throw new AuthenticationError('This user account has been deactivated.');
    }

    if (user.role !== 'PLATFORM_ADMIN' && user.org_status === 'CLOSED') {
        throw new AuthenticationError('This organization account has been closed.');
    }

    let technicianId: string | null = null;
    if (user.role === 'TECHNICIAN') {
        const techRes = await query(
            `SELECT id FROM technicians WHERE user_id = $1 AND organization_id = $2 LIMIT 1`,
            [user.id, user.organization_id]
        );
        if (techRes.rows.length > 0) {
            technicianId = techRes.rows[0].id;
        }
    }

    const isPlatformAdmin = user.role === 'PLATFORM_ADMIN';
    return {
        id: user.id,
        organizationId: isPlatformAdmin ? null : user.organization_id,
        _platformOrgId: isPlatformAdmin ? user.organization_id : undefined,
        role: user.role,
        orgStatus: user.org_status,
        email: user.email,
        fullName: user.full_name,
        technicianId,
        isPlatformAdmin,
        isDemo: !!decoded.isDemo,
        demoBusinessType: decoded.demoBusinessType || null,
        exp: decoded.exp,
    };
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = { resolveAuthContext };
}

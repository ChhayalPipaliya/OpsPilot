export interface AuthUser {
    id: string;
    organizationId?: string | null;
    email: string;
    fullName?: string;
    phone?: string;
    role: string;
    status: string;
    isPlatformAdmin?: boolean;
    isDemo?: boolean;
    isCustomer?: boolean;
    customerId?: string;
}

declare global {
    namespace Express {
        interface Request {
            user?: AuthUser;
            organizationId?: string;
            rawBody?: Buffer;
            token?: string;
        }
    }
}

export {};

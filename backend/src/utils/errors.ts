export class AppError extends Error {
    public statusCode: number;
    public code: string;
    public details: any;
    public isOperational: boolean;

    constructor(message: string, statusCode: number = 500, code: string = 'INTERNAL_ERROR', details: any = null) {
        super(message);
        this.name = this.constructor.name;
        this.statusCode = statusCode;
        this.code = code;
        this.details = details;
        this.isOperational = true;
        Error.captureStackTrace(this, this.constructor);
    }
}

export class ValidationError extends AppError {
    constructor(message: string = 'Validation failed', details: any = null) {
        super(message, 400, 'VALIDATION_ERROR', details);
    }
}

export class AuthenticationError extends AppError {
    constructor(message: string = 'Invalid authentication credentials', details: any = null) {
        super(message, 401, 'AUTHENTICATION_FAILED', details);
    }
}

export class AuthorizationError extends AppError {
    constructor(message: string = 'You do not have permission to perform this action', details: any = null) {
        super(message, 403, 'FORBIDDEN', details);
    }
}

export class NotFoundError extends AppError {
    constructor(message: string = 'Requested resource not found', details: any = null) {
        super(message, 404, 'NOT_FOUND', details);
    }
}

export class ConflictError extends AppError {
    constructor(message: string = 'Resource already exists', details: any = null) {
        super(message, 409, 'CONFLICT', details);
    }
}

export class RateLimitError extends AppError {
    constructor(message: string = 'Too many requests, please try again later', details: any = null) {
        super(message, 429, 'RATE_LIMIT_EXCEEDED', details);
    }
}

export class DemoModeDisabledError extends AppError {
    constructor(message: string = 'Demo quick login is only available when DEMO_MODE is enabled.') {
        super(message, 403, 'DEMO_MODE_DISABLED');
    }
}

export class PlanLimitError extends AppError {
    public feature: string;
    public current: number;
    public limit: number;
    public upgradeRequired: boolean;

    constructor(feature: string, current: number, limit: number, message: string = 'Plan limit reached') {
        super(message, 403, 'PLAN_LIMIT_REACHED');
        this.feature = feature;
        this.current = current;
        this.limit = limit;
        this.upgradeRequired = true;
    }
}

export class FeatureNotIncludedError extends AppError {
    public feature: string;
    public upgradeRequired: boolean;

    constructor(feature: string, message: string = 'This feature is not included in your active plan') {
        super(message, 403, 'FEATURE_NOT_INCLUDED');
        this.feature = feature;
        this.upgradeRequired = true;
    }
}

export class SubscriptionRequiredError extends AppError {
    public upgradeRequired: boolean;

    constructor(message: string = 'An active subscription or valid trial is required to perform this action', details: any = null) {
        super(message, 403, 'SUBSCRIPTION_REQUIRED', details);
        this.upgradeRequired = true;
    }
}

export class OutOfServiceAreaError extends AppError {
    constructor(message: string = 'Service location is outside operational area', details: any = null) {
        super(message, 422, 'OUT_OF_SERVICE_AREA', details);
    }
}

export const ForbiddenError = AuthorizationError;

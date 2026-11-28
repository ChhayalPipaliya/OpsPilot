import { Response } from 'express';

export interface ApiResponseObject<T = any> {
    success: boolean;
    message: string;
    data?: T;
    meta?: any;
    errors?: any;
}

export const apiResponse = {
    success: <T = any>(res: Response, message: string = 'Success', data: T | null = null, statusCode: number = 200, meta: any = null) => {
        const response: ApiResponseObject<T> = {
            success: true,
            message,
            ...(data !== null ? { data } : {}),
        };
        if (meta) {
            response.meta = meta;
        }
        return res.status(statusCode).json(response);
    },

    created: <T = any>(res: Response, message: string = 'Resource created successfully', data: T | null = null) => {
        return apiResponse.success(res, message, data, 201);
    },

    error: (res: Response, message: string = 'An error occurred', statusCode: number = 500, errors: any = null) => {
        const response: ApiResponseObject = {
            success: false,
            message,
        };
        if (errors) {
            response.errors = errors;
        }
        return res.status(statusCode).json(response);
    },

    badRequest: (res: Response, message: string = 'Bad request', errors: any = null) => {
        return apiResponse.error(res, message, 400, errors);
    },

    unauthorized: (res: Response, message: string = 'Unauthorized access') => {
        return apiResponse.error(res, message, 401);
    },

    notFound: (res: Response, message: string = 'Resource not found') => {
        return apiResponse.error(res, message, 404);
    },
};

// CJS and ESM compatibility
if (typeof module !== 'undefined' && module.exports) {
    module.exports = apiResponse;
    (module.exports as any).default = apiResponse;
    (module.exports as any).apiResponse = apiResponse;
}

export default apiResponse;

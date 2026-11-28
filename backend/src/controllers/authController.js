const authService = require('../services/authService');
const apiResponse = require('../utils/apiResponse');
const env = require('../config/env');
const { query } = require('../config/db');
const { getPermissionsForRole } = require('../config/permissions');

const REFRESH_COOKIE_OPTIONS = {
    httpOnly: true,
    secure: env.SECURITY.COOKIE_SECURE,
    sameSite: 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
};

class AuthController {
    async register(req, res, next) {
        try {
            const result = await authService.register(req.body);
            if (result.refreshToken) {
                res.cookie('opspilot_refresh_token', result.refreshToken, REFRESH_COOKIE_OPTIONS);
            }

            return apiResponse.created(res, 'Organization and account registered successfully', {
                user: result.user,
                organization: result.organization,
                accessToken: result.accessToken,
            });
        } catch (error) {
            next(error);
        }
    }

    async login(req, res, next) {
        try {
            const result = await authService.login(req.body);

            if (result.refreshToken) {
                const cookieOpts = {
                    ...REFRESH_COOKIE_OPTIONS,
                    maxAge: result.rememberMe
                        ? 30 * 24 * 60 * 60 * 1000
                        : 7 * 24 * 60 * 60 * 1000,
                };
                res.cookie('opspilot_refresh_token', result.refreshToken, cookieOpts);
            }

            return apiResponse.success(res, 'Login successful', {
                user: result.user,
                organization: result.organization,
                accessToken: result.accessToken,
            });
        } catch (error) {
            next(error);
        }
    }

    async demoLogin(req, res, next) {
        try {
            const result = await authService.demoLogin(req.body);

            if (result.refreshToken) {
                res.cookie('opspilot_refresh_token', result.refreshToken, REFRESH_COOKIE_OPTIONS);
                if (result.user?.role === 'CUSTOMER') {
                    res.cookie('opspilot_customer_refresh_token', result.refreshToken, REFRESH_COOKIE_OPTIONS);
                }
            }

            return apiResponse.success(res, 'Demo login successful', {
                user: result.user,
                organization: result.organization,
                accessToken: result.accessToken,
            });
        } catch (error) {
            next(error);
        }
    }

    async getDemoConfig(req, res, next) {
        try {
            return apiResponse.success(res, 'Demo configuration retrieved', {
                enabled: !!env.DEMO_QUICK_LOGIN_ENABLED,
            });
        } catch (error) {
            next(error);
        }
    }

    async platformDemoLogin(req, res, next) {
        try {
            const result = await authService.platformDemoLogin();

            if (result.refreshToken) {
                res.cookie('opspilot_refresh_token', result.refreshToken, REFRESH_COOKIE_OPTIONS);
            }

            return apiResponse.success(res, 'Platform admin demo login successful', {
                user: result.user,
                organization: result.organization,
                accessToken: result.accessToken,
            });
        } catch (error) {
            next(error);
        }
    }

    async logout(req, res, next) {
        try {
            const rawRefreshToken = req.cookies?.opspilot_refresh_token || req.body?.refreshToken;

            await authService.logout(rawRefreshToken);
            res.clearCookie('opspilot_refresh_token', {
                ...REFRESH_COOKIE_OPTIONS,
                maxAge: 0,
            });

            return apiResponse.success(res, 'Logged out successfully');
        } catch (error) {
            next(error);
        }
    }

    async forgotPassword(req, res, next) {
        try {
            const result = await authService.forgotPassword(req.body.email);
            return apiResponse.success(res, result.message, {
                devOtp: result.devOtp,
            });
        } catch (error) {
            next(error);
        }
    }

    async resetPassword(req, res, next) {
        try {
            const result = await authService.resetPassword(req.body);
            return apiResponse.success(res, result.message, result);
        } catch (error) {
            next(error);
        }
    }

    async refresh(req, res, next) {
        try {
            const rawRefreshToken = req.cookies?.opspilot_refresh_token || req.cookies?.opspilot_customer_refresh_token || req.body?.refreshToken;
            const result = await authService.refreshAccessToken(rawRefreshToken);
            return apiResponse.success(res, 'Token refreshed successfully', { accessToken: result.accessToken });
        } catch (error) {
            next(error);
        }
    }

    async me(req, res, next) {
        try {
            let organization = null;
            if (req.user?.organizationId) {
                const { rows } = await query(
                    `SELECT o.id, o.name, o.slug, o.status, bt.key as business_type, bt.name as business_type_name
                    FROM organizations o
                    JOIN business_types bt ON bt.id = o.business_type_id
                    WHERE o.id = $1 LIMIT 1`,
                    [req.user.organizationId]
                );
                if (rows.length > 0) {
                    let plan = null;
                    try {
                        const planLimitService = require('../services/planLimitService');
                        plan = await planLimitService.getOrganizationPlan(req.user.organizationId);
                    } catch (e) {}

                    organization = {
                        id: rows[0].id,
                        name: rows[0].name,
                        slug: rows[0].slug,
                        status: rows[0].status,
                        businessType: rows[0].business_type,
                        businessTypeName: rows[0].business_type_name,
                        plan,
                    };
                }
            }
            return apiResponse.success(res, 'Session active', {
                user: {
                    ...req.user,
                    permissions: getPermissionsForRole(req.user?.role),
                },
                organization,
            });
        } catch (error) {
            next(error);
        }
    }
}

module.exports = new AuthController();
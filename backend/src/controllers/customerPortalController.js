const customerPortalService = require('../services/customerPortalService');
const apiResponse = require('../utils/apiResponse');
const env = require('../config/env');

const REFRESH_COOKIE_OPTIONS = {
    httpOnly: true,
    secure: env.SECURITY.COOKIE_SECURE,
    sameSite: 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/api/v1/customer',
};

class CustomerPortalController {
    async login(req, res, next) {
        try {
            const { email, password, organizationSlug, organizationId } = req.body;
            const result = await customerPortalService.login({
                email,
                password,
                organizationSlug,
                organizationId,
            });

            if (result.refreshToken) {
                res.cookie('opspilot_customer_refresh_token', result.refreshToken, REFRESH_COOKIE_OPTIONS);
            }

            return apiResponse.success(res, 'Customer login successful', {
                user: result.user,
                organization: result.organization,
                accessToken: result.accessToken,
            });
        } catch (error) {
            next(error);
        }
    }

    async me(req, res, next) {
        try {
            const profile = await customerPortalService.getProfile({
                accountId: req.user.id,
                customerId: req.user.customerId,
                organizationId: req.user.organizationId,
            });

            return apiResponse.success(res, 'Customer profile retrieved', {
                customer: profile,
            });
        } catch (error) {
            next(error);
        }
    }

    async refresh(req, res, next) {
        try {
            const rawRefreshToken =
                req.cookies?.opspilot_customer_refresh_token ||
                req.cookies?.opspilot_refresh_token ||
                req.body?.refreshToken;

            const result = await customerPortalService.refreshAccessToken(rawRefreshToken);

            return apiResponse.success(res, 'Token refreshed successfully', {
                accessToken: result.accessToken,
            });
        } catch (error) {
            next(error);
        }
    }

    async logout(req, res, next) {
        try {
            const rawRefreshToken = req.cookies?.opspilot_customer_refresh_token || req.cookies?.opspilot_refresh_token || req.body?.refreshToken;
            await customerPortalService.logout(rawRefreshToken);
            res.clearCookie('opspilot_customer_refresh_token', {
                ...REFRESH_COOKIE_OPTIONS,
                maxAge: 0,
            });

            return apiResponse.success(res, 'Customer logged out successfully');
        } catch (error) {
            next(error);
        }
    }

    async getServices(req, res, next) {
        try {
            const services = await customerPortalService.getServicesForCustomer(req.user.organizationId);
            return apiResponse.success(res, 'Available services retrieved successfully', { services });
        } catch (error) {
            next(error);
        }
    }

    async createRequest(req, res, next) {
        try {
            const idempotencyKey = req.headers['idempotency-key'] || req.headers['x-idempotency-key'] || req.body.idempotencyKey;
            const request = await customerPortalService.createCustomerServiceRequest({
                organizationId: req.user.organizationId,
                customerId: req.user.customerId,
                data: {
                    ...req.body,
                    idempotencyKey: idempotencyKey ? String(idempotencyKey).trim() : null,
                },
            });

            if (request.isIdempotentReplay) {
                return apiResponse.success(res, 'Service request retrieved (idempotent replay)', {
                    request,
                });
            }

            return apiResponse.created(res, 'Service request submitted successfully', {
                request,
            });
        } catch (error) {
            next(error);
        }
    }

    async cancelBooking(req, res, next) {
        try {
            const result = await customerPortalService.cancelCustomerBooking({
                organizationId: req.user.organizationId,
                customerId: req.user.customerId,
                portalAccountId: req.user.id,
                requestId: req.params.id,
                reason: req.body.reason,
            });

            return apiResponse.success(res, 'Booking cancelled successfully', result);
        } catch (error) {
            next(error);
        }
    }

    async listRequests(req, res, next) {
        try {
            const { page, limit, status, search } = req.query;
            const result = await customerPortalService.listCustomerRequests({
                organizationId: req.user.organizationId,
                customerId: req.user.customerId,
                page,
                limit,
                status,
                search,
            });

            return apiResponse.success(res, 'Service requests retrieved successfully', result);
        } catch (error) {
            next(error);
        }
    }

    async getRequestById(req, res, next) {
        try {
            const request = await customerPortalService.getCustomerRequestById({
                organizationId: req.user.organizationId,
                customerId: req.user.customerId,
                requestId: req.params.id,
            });

            return apiResponse.success(res, 'Service request details retrieved successfully', {
                request,
            });
        } catch (error) {
            next(error);
        }
    }

    async listJobs(req, res, next) {
        try {
            const { page, limit, status, search } = req.query;
            const result = await customerPortalService.listCustomerJobs({
                organizationId: req.user.organizationId,
                customerId: req.user.customerId,
                page,
                limit,
                status,
                search,
            });

            return apiResponse.success(res, 'Jobs retrieved successfully', result);
        } catch (error) {
            next(error);
        }
    }

    async listHistory(req, res, next) {
        try {
            const { page, limit, status, search } = req.query;
            const result = await customerPortalService.listCustomerHistory({
                organizationId: req.user.organizationId,
                customerId: req.user.customerId,
                page,
                limit,
                status,
                search,
            });

            return apiResponse.success(res, 'Customer service history retrieved successfully', result);
        } catch (error) {
            next(error);
        }
    }

    async getJobById(req, res, next) {
        try {
            const job = await customerPortalService.getCustomerJobById({
                organizationId: req.user.organizationId,
                customerId: req.user.customerId,
                jobId: req.params.id,
            });

            return apiResponse.success(res, 'Job details retrieved successfully', { job });
        } catch (error) {
            next(error);
        }
    }

    async getJobTracking(req, res, next) {
        try {
            const tracking = await customerPortalService.getJobTracking({
                organizationId: req.user.organizationId,
                customerId: req.user.customerId,
                jobId: req.params.id,
            });

            return apiResponse.success(res, 'Job tracking retrieved successfully', tracking);
        } catch (error) {
            next(error);
        }
    }

    async listQuotations(req, res, next) {
        try {
            const { page, limit, status, search } = req.query;
            const result = await customerPortalService.listCustomerQuotations({
                organizationId: req.user.organizationId,
                customerId: req.user.customerId,
                page,
                limit,
                status,
                search,
            });

            return apiResponse.success(res, 'Quotations retrieved successfully', result);
        } catch (error) {
            next(error);
        }
    }

    async getQuotationById(req, res, next) {
        try {
            const quotation = await customerPortalService.getCustomerQuotationById({
                organizationId: req.user.organizationId,
                customerId: req.user.customerId,
                quotationId: req.params.id,
            });

            return apiResponse.success(res, 'Quotation details retrieved successfully', {
                quotation,
                ...quotation,
            });
        } catch (error) {
            next(error);
        }
    }

    async acceptQuotation(req, res, next) {
        try {
            const { notes } = req.body || {};
            const quotation = await customerPortalService.acceptCustomerQuotation({
                organizationId: req.user.organizationId,
                customerId: req.user.customerId,
                quotationId: req.params.id,
                notes,
            });

            return apiResponse.success(res, 'Quotation accepted successfully', quotation);
        } catch (error) {
            next(error);
        }
    }

    async rejectQuotation(req, res, next) {
        try {
            const { reason } = req.body || {};
            const quotation = await customerPortalService.rejectCustomerQuotation({
                organizationId: req.user.organizationId,
                customerId: req.user.customerId,
                quotationId: req.params.id,
                reason,
            });

            return apiResponse.success(res, 'Quotation rejected successfully', quotation);
        } catch (error) {
            next(error);
        }
    }

    async listInvoices(req, res, next) {
        try {
            const { page, limit, status, search } = req.query;
            const result = await customerPortalService.listCustomerInvoices({
                organizationId: req.user.organizationId,
                customerId: req.user.customerId,
                page,
                limit,
                status,
                search,
            });

            return apiResponse.success(res, 'Invoices retrieved successfully', result);
        } catch (error) {
            next(error);
        }
    }

    async getInvoiceById(req, res, next) {
        try {
            const invoice = await customerPortalService.getCustomerInvoiceById({
                organizationId: req.user.organizationId,
                customerId: req.user.customerId,
                invoiceId: req.params.id,
            });

            return apiResponse.success(res, 'Invoice details retrieved successfully', invoice);
        } catch (error) {
            next(error);
        }
    }

    async initiateInvoicePayment(req, res, next) {
        try {
            const result = await customerPortalService.initiateCustomerInvoicePayment({
                organizationId: req.user.organizationId,
                customerId: req.user.customerId,
                invoiceId: req.params.id,
            });

            return apiResponse.success(res, 'Payment order initiated successfully', result);
        } catch (error) {
            next(error);
        }
    }

    async verifyInvoicePayment(req, res, next) {
        try {
            const { razorpayOrderId, razorpayPaymentId, razorpaySignature } = req.body || {};
            const result = await customerPortalService.verifyCustomerInvoicePayment({
                organizationId: req.user.organizationId,
                customerId: req.user.customerId,
                invoiceId: req.params.id,
                razorpayOrderId,
                razorpayPaymentId,
                razorpaySignature,
            });

            return apiResponse.success(res, 'Payment verified successfully', result);
        } catch (error) {
            next(error);
        }
    }

    async listPayments(req, res, next) {
        try {
            const { page, limit } = req.query;
            const result = await customerPortalService.listCustomerPayments({
                organizationId: req.user.organizationId,
                customerId: req.user.customerId,
                page,
                limit,
            });

            return apiResponse.success(res, 'Payments retrieved successfully', result);
        } catch (error) {
            next(error);
        }
    }

    async getPaymentReceipt(req, res, next) {
        try {
            const receipt = await customerPortalService.getCustomerPaymentReceipt({
                organizationId: req.user.organizationId,
                customerId: req.user.customerId,
                paymentId: req.params.id,
            });

            return apiResponse.success(res, 'Payment receipt retrieved successfully', receipt);
        } catch (error) {
            next(error);
        }
    }
}

module.exports = new CustomerPortalController();
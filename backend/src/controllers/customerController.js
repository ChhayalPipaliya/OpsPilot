const customerService = require('../services/customerService');
const apiResponse = require('../utils/apiResponse');

class CustomerController {
    async list(req, res, next) {
        try {
            const { search, customerType, page, limit, sort, order } = req.query;
            const result = await customerService.listCustomers({
                organizationId: req.user.organizationId,
                search,
                customerType,
                page,
                limit,
                sort,
                order,
            });
            return apiResponse.success(res, 'Customers retrieved successfully', result);
        } catch (error) {
            next(error);
        }
    }

    async getById(req, res, next) {
        try {
            const customer = await customerService.getCustomerById({
                organizationId: req.user.organizationId,
                customerId: req.params.id,
            });
            return apiResponse.success(res, 'Customer retrieved successfully', customer);
        } catch (error) {
            next(error);
        }
    }

    async create(req, res, next) {
        try {
            const customer = await customerService.createCustomer({
                organizationId: req.user.organizationId,
                data: req.body,
            });
            return apiResponse.created(res, 'Customer created successfully', customer);
        } catch (error) {
            next(error);
        }
    }

    async update(req, res, next) {
        try {
            const customer = await customerService.updateCustomer({
                organizationId: req.user.organizationId,
                customerId: req.params.id,
                data: req.body,
            });
            return apiResponse.success(res, 'Customer updated successfully', customer);
        } catch (error) {
            next(error);
        }
    }

    async archive(req, res, next) {
        try {
            await customerService.archiveCustomer({
                organizationId: req.user.organizationId,
                customerId: req.params.id,
            });
            return apiResponse.success(res, 'Customer archived successfully');
        } catch (error) {
            next(error);
        }
    }

    async getCommunications(req, res, next) {
        try {
            const db = require('../db');
            const organizationId = req.user.organizationId;
            const customerId = req.params.id || req.params.customerId;

            const queryStr = `
                SELECT 
                    d.*,
                    e.event_key,
                    e.entity_type,
                    e.entity_id,
                    t.name as template_name
                FROM notification_deliveries d
                JOIN notification_events e ON d.event_id = e.id
                LEFT JOIN notification_templates t ON d.template_id = t.id
                WHERE d.organization_id = $1 AND e.customer_id = $2
                ORDER BY d.created_at DESC
                LIMIT 50
            `;
            const result = await db.query(queryStr, [organizationId, customerId]);
            return apiResponse.success(res, 'Customer communications retrieved', result.rows);
        } catch (error) {
            next(error);
        }
    }

    async createPortalAccount(req, res, next) {
        try {
            const customerPortalService = require('../services/customerPortalService');
            const { email, phone, password } = req.body;
            const result = await customerPortalService.createPortalAccount({
                organizationId: req.user.organizationId,
                customerId: req.params.id,
                email,
                phone,
                password,
            });
            return apiResponse.created(res, 'Customer portal account created successfully', result);
        } catch (error) {
            next(error);
        }
    }

    async updatePortalAccountStatus(req, res, next) {
        try {
            const customerPortalService = require('../services/customerPortalService');
            const { status } = req.body;
            const result = await customerPortalService.updatePortalAccountStatus({
                organizationId: req.user.organizationId,
                customerId: req.params.id,
                status,
            });
            return apiResponse.success(res, 'Customer portal account status updated', result);
        } catch (error) {
            next(error);
        }
    }
}

module.exports = new CustomerController();
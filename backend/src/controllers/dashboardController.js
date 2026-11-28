const dashboardService = require('../services/dashboardService');
const apiResponse = require('../utils/apiResponse');

class DashboardController {
    async getSummary(req, res, next) {
        try {
            const range = typeof req.query.range === 'string' ? req.query.range : '30d';
            const summary = await dashboardService.getSummaryMetrics(req.user.organizationId, {
                range,
                role: req.user.role,
            });
            return apiResponse.success(res, 'Dashboard summary metrics retrieved successfully', summary);
        } catch (error) {
            next(error);
        }
    }

    async getUpcomingJobs(req, res, next) {
        try {
            const limit = parseInt(req.query.limit, 10) || 5;
            const jobs = await dashboardService.getUpcomingJobs(req.user.organizationId, limit);
            return apiResponse.success(res, 'Upcoming jobs retrieved successfully', jobs);
        } catch (error) {
            next(error);
        }
    }

    async getRecentRequests(req, res, next) {
        try {
            const limit = parseInt(req.query.limit, 10) || 5;
            const requests = await dashboardService.getRecentRequests(req.user.organizationId, limit);
            return apiResponse.success(res, 'Recent service requests retrieved successfully', requests);
        } catch (error) {
            next(error);
        }
    }

    async getRecentCustomers(req, res, next) {
        try {
            const limit = parseInt(req.query.limit, 10) || 5;
            const customers = await dashboardService.getRecentCustomers(req.user.organizationId, limit);
            return apiResponse.success(res, 'Recent customers retrieved successfully', customers);
        } catch (error) {
            next(error);
        }
    }
}

module.exports = new DashboardController();
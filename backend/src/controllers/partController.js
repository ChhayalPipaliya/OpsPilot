const partService = require('../services/partService');
const apiResponse = require('../utils/apiResponse');

class PartController {
    async list(req, res, next) {
        try {
            const organizationId = req.user.organizationId;
            const { search, category, isActive, page, limit } = req.query;
            const result = await partService.listParts({
                organizationId,
                search,
                category,
                isActive,
                page,
                limit,
            });
            return apiResponse.success(res, 'Parts retrieved successfully', result.items, 200, result.pagination);
        } catch (err) {
            next(err);
        }
    }

    async getById(req, res, next) {
        try {
            const organizationId = req.user.organizationId;
            const part = await partService.getPartById({
                organizationId,
                partId: req.params.id,
            });
            return apiResponse.success(res, 'Part retrieved successfully', part);
        } catch (err) {
            next(err);
        }
    }

    async getLowStock(req, res, next) {
        try {
            const organizationId = req.user.organizationId;
            const parts = await partService.getLowStockParts({ organizationId });
            return apiResponse.success(res, 'Low stock parts retrieved successfully', parts);
        } catch (err) {
            next(err);
        }
    }

    async create(req, res, next) {
        try {
            const organizationId = req.user.organizationId;
            const userId = req.user.id;
            const part = await partService.createPart({
                organizationId,
                ...req.body,
                userId,
            });
            return apiResponse.created(res, 'Part created successfully in inventory catalog', part);
        } catch (err) {
            next(err);
        }
    }

    async update(req, res, next) {
        try {
            const organizationId = req.user.organizationId;
            const part = await partService.updatePart({
                organizationId,
                partId: req.params.id,
                ...req.body,
            });
            return apiResponse.success(res, 'Part updated successfully', part);
        } catch (err) {
            next(err);
        }
    }

    async delete(req, res, next) {
        try {
            const organizationId = req.user.organizationId;
            const result = await partService.deletePart({
                organizationId,
                partId: req.params.id,
            });
            return apiResponse.success(res, result.message, { id: result.id });
        } catch (err) {
            next(err);
        }
    }

    async restock(req, res, next) {
        try {
            const organizationId = req.user.organizationId;
            const userId = req.user.id;
            const result = await partService.restockPart({
                organizationId,
                partId: req.params.id,
                quantity: req.body.quantity,
                notes: req.body.notes,
                userId,
            });
            return apiResponse.success(res, 'Stock replenished successfully', result);
        } catch (err) {
            next(err);
        }
    }

    async adjust(req, res, next) {
        try {
            const organizationId = req.user.organizationId;
            const userId = req.user.id;
            const result = await partService.adjustStock({
                organizationId,
                partId: req.params.id,
                quantity: req.body.quantity,
                newStock: req.body.newStock,
                reason: req.body.reason || req.body.notes,
                notes: req.body.notes,
                userId,
            });
            return apiResponse.success(res, 'Stock adjusted successfully', result);
        } catch (err) {
            next(err);
        }
    }

    async getMovements(req, res, next) {
        try {
            const organizationId = req.user.organizationId;
            const { page, limit } = req.query;
            const result = await partService.getPartMovements({
                organizationId,
                partId: req.params.id,
                page,
                limit,
            });
            return apiResponse.success(res, 'Part movement history retrieved successfully', result.movements, 200, {
                part: result.part,
                ...result.pagination,
            });
        } catch (err) {
            next(err);
        }
    }

    async getConsumptionReport(req, res, next) {
        try {
            const organizationId = req.user.organizationId;
            const { from, to, format } = req.query;
            const result = await partService.getPartsConsumptionReport({
                organizationId,
                from,
                to,
                format,
            });

            if (result.isCsv) {
                res.setHeader('Content-Type', 'text/csv');
                res.setHeader('Content-Disposition', `attachment; filename="parts-consumption-${Date.now()}.csv"`);
                return res.status(200).send(result.csv);
            }

            return apiResponse.success(res, 'Parts consumption report generated', result);
        } catch (err) {
            next(err);
        }
    }
}

module.exports = new PartController();
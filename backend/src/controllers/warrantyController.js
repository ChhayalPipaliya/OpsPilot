const warrantyService = require('../services/warrantyService');


class WarrantyController {
    async listWarranties(req, res) {
        try {
            const organizationId = req.user.organizationId;
            const result = await warrantyService.listWarranties(organizationId, req.query);
            return res.json({ success: true, ...result });
        } catch (err) {
            return res.status(err.status || 500).json({ success: false, error: err.message });
        }
    }

    async getWarrantyById(req, res) {
        try {
            const organizationId = req.user.organizationId;
            const result = await warrantyService.getWarrantyById(organizationId, req.params.id);
            return res.json({ success: true, data: result });
        } catch (err) {
            return res.status(err.status || 500).json({ success: false, error: err.message });
        }
    }

    async createWarranty(req, res) {
        try {
            const organizationId = req.user.organizationId;
            const result = await warrantyService.createWarranty(organizationId, req.body);
            return res.status(201).json({ success: true, data: result });
        } catch (err) {
            return res.status(err.status || 400).json({ success: false, error: err.message });
        }
    }

    async updateWarranty(req, res) {
        try {
            const organizationId = req.user.organizationId;
            const result = await warrantyService.updateWarranty(organizationId, req.params.id, req.body);
            return res.json({ success: true, data: result });
        } catch (err) {
            return res.status(err.status || 400).json({ success: false, error: err.message });
        }
    }
}

module.exports = new WarrantyController();
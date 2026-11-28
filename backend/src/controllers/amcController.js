const amcService = require('../services/amcService');


class AmcController {
    async listAmcs(req, res) {
        try {
            const organizationId = req.user.organizationId;
            const result = await amcService.listAmcs(organizationId, req.query);
            return res.json({ success: true, ...result });
        } catch (err) {
            return res.status(err.status || 500).json({ success: false, error: err.message });
        }
    }

    async getAmcById(req, res) {
        try {
            const organizationId = req.user.organizationId;
            const result = await amcService.getAmcById(organizationId, req.params.id);
            return res.json({ success: true, data: result });
        } catch (err) {
            return res.status(err.status || 500).json({ success: false, error: err.message });
        }
    }

    async createAmc(req, res) {
        try {
            const organizationId = req.user.organizationId;
            const result = await amcService.createAmc(organizationId, req.body);
            return res.status(201).json({ success: true, data: result });
        } catch (err) {
            return res.status(err.status || 400).json({ success: false, error: err.message });
        }
    }

    async updateAmc(req, res) {
        try {
            const organizationId = req.user.organizationId;
            const result = await amcService.updateAmc(organizationId, req.params.id, req.body);
            return res.json({ success: true, data: result });
        } catch (err) {
            return res.status(err.status || 400).json({ success: false, error: err.message });
        }
    }
}

module.exports = new AmcController();
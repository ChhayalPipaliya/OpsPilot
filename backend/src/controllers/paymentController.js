const paymentService = require('../services/paymentService');
const receiptService = require('../services/receiptService');
const reconciliationService = require('../services/reconciliationService');

class PaymentController {
    async createRazorpayOrder(req, res, next) {
        try {
            const organizationId = req.user.organizationId;
            const userId = req.user.id;
            const { invoiceId } = req.body;

            if (!invoiceId) {
                return res.status(400).json({
                    success: false,
                    message: 'invoiceId is required',
                });
            }

            const orderData = await paymentService.initiateRazorpayOrder({
                organizationId,
                invoiceId,
                userId,
            });

            return res.status(200).json({
                success: true,
                message: 'Razorpay order generated successfully',
                data: orderData,
            });
        } catch (err) {
            next(err);
        }
    }

    async verifyClientPayment(req, res, next) {
        try {
            const organizationId = req.user.organizationId;
            const userId = req.user.id;
            const { invoiceId, razorpayOrderId, razorpayPaymentId, razorpaySignature } = req.body;

            if (!invoiceId || !razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
                return res.status(400).json({
                    success: false,
                    message: 'Missing required payment verification parameters',
                });
            }

            const result = await paymentService.verifyClientPayment({
                organizationId,
                invoiceId,
                razorpayOrderId,
                razorpayPaymentId,
                razorpaySignature,
                userId,
            });

            return res.status(200).json({
                success: true,
                message: 'Payment verified and captured successfully',
                data: result,
            });
        } catch (err) {
            next(err);
        }
    }

    async handleRazorpayWebhook(req, res, next) {
        try {
            const signature = req.headers['x-razorpay-signature'];
            if (!signature) {
                return res.status(400).json({
                    success: false,
                    message: 'Missing x-razorpay-signature header',
                });
            }

            const rawBody = req.rawBody || JSON.stringify(req.body);
            const payload = req.body?.payload;
            const event = req.body?.event;

            const result = await paymentService.handleWebhook({
                rawBody,
                signature,
                event,
                payload,
            });

            return res.status(200).json(result);
        } catch (err) {
            return res.status(err.statusCode || 400).json({
                success: false,
                message: err.message || 'Webhook processing failed',
            });
        }
    }

    async recordCashPayment(req, res, next) {
        try {
            const organizationId = req.user.organizationId;
            const userId = req.user.id;
            const technicianId = req.user.technicianId || null;
            const { invoiceId, amount, notes } = req.body;

            if (!invoiceId || !amount) {
                return res.status(400).json({
                    success: false,
                    message: 'invoiceId and amount are required',
                });
            }

            const result = await paymentService.recordCashPayment({
                organizationId,
                invoiceId,
                amount,
                technicianId,
                userRole: req.user.role,
                notes,
                userId,
            });

            return res.status(200).json({
                success: true,
                message: 'Cash payment recorded and receipt issued successfully',
                data: result,
            });
        } catch (err) {
            next(err);
        }
    }

    async getReceipt(req, res, next) {
        try {
            const { id: paymentId } = req.params;
            const organizationId = req.user.organizationId;

            const receipt = await receiptService.getReceiptByPaymentId({
                organizationId,
                paymentId,
            });

            return res.status(200).json({
                success: true,
                data: receipt,
            });
        } catch (err) {
            next(err);
        }
    }

    async getReconciliationSummary(req, res, next) {
        try {
            const organizationId = req.user.organizationId;
            const { startDate, endDate } = req.query;

            const summary = await reconciliationService.getReconciliationSummary({
                organizationId,
                startDate,
                endDate,
            });

            return res.status(200).json({
                success: true,
                data: summary,
            });
        } catch (err) {
            next(err);
        }
    }
}

module.exports = new PaymentController();
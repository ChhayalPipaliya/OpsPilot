import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { ArrowLeft, CreditCard, CheckCircle2, AlertCircle, Printer, ShieldCheck, Receipt, Building, User, Briefcase } from 'lucide-react';
import { customerPortalService } from '../../services/customerPortalService';
import { Button, Loader } from '../../components/ui';
import { InvoiceStatusBadge } from './CustomerInvoices';

function formatCurrency(amount, currency = 'INR') {
    const val = parseFloat(amount) || 0;
    return new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: currency === 'INR' ? 'INR' : currency,
        maximumFractionDigits: 2,
    }).format(val);
}

function formatDate(dt) {
    if (!dt) return '—';
    return new Date(dt).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
    });
}

function formatDateTime(dt) {
    if (!dt) return '—';
    return new Date(dt).toLocaleString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    });
}

const loadRazorpayScript = () => {
    return new Promise((resolve) => {
        if (typeof window !== 'undefined' && window.Razorpay) {
            resolve(true);
            return;
        }
        const script = document.createElement('script');
        script.src = 'https://checkout.razorpay.com/v1/checkout.js';
        script.async = true;
        script.onload = () => resolve(true);
        script.onerror = () => resolve(false);
        document.body.appendChild(script);
    });
};

export default function CustomerInvoiceDetails() {
    const { id } = useParams();
    const navigate = useNavigate();
    const location = useLocation();
    const [invoice, setInvoice] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [paying, setPaying] = useState(false);
    const [paymentSuccess, setPaymentSuccess] = useState(null);
    const [paymentError, setPaymentError] = useState('');
    const [activeReceipt, setActiveReceipt] = useState(null);
    const [receiptLoading, setReceiptLoading] = useState(false);

    const fetchInvoice = useCallback(async () => {
        try {
            setLoading(true);
            setError('');
            const data = await customerPortalService.getInvoiceById(id);
            setInvoice(data);
        } catch (err) {
            setError(err?.response?.data?.message || err.message || 'Failed to load invoice details');
        } finally {
            setLoading(false);
        }
    }, [id]);

    useEffect(() => {
        fetchInvoice();
    }, [fetchInvoice]);

    useEffect(() => {
        const queryParams = new URLSearchParams(location.search);
        if (queryParams.get('pay') === 'true' && invoice && parseFloat(invoice.balance_due) > 0 && !paying && !paymentSuccess) {
            window.history.replaceState({}, '', `/customer/invoices/${id}`);
            handleInitiatePayment();
        }
    }, [invoice, location.search]);

    const handleInitiatePayment = async () => {
        try {
            setPaying(true);
            setPaymentError('');
            setPaymentSuccess(null);

            const orderData = await customerPortalService.initiateInvoicePayment(invoice.id);
            const scriptLoaded = await loadRazorpayScript();

            if (scriptLoaded && typeof window.Razorpay !== 'undefined') {
                const options = {
                    key: orderData.keyId,
                    amount: orderData.amountPaise,
                    currency: orderData.currency || 'INR',
                    name: invoice.organization_name || 'OpsPilot Services',
                    description: `Settlement for Invoice ${orderData.invoiceNumber}`,
                    ...(orderData.orderId ? { order_id: orderData.orderId } : {}),
                    prefill: {
                        name: orderData.customer?.name || invoice.customer_name || '',
                        email: orderData.customer?.email || invoice.customer_email || '',
                        contact: orderData.customer?.phone || invoice.customer_phone || '',
                    },
                    theme: { color: '#2563eb' },
                    handler: async function (response) {
                        try {
                            setPaying(true);
                            const verifyRes = await customerPortalService.verifyInvoicePayment(invoice.id, {
                                razorpayOrderId: response.razorpay_order_id || orderData.orderId || orderData.internalOrderId,
                                razorpayPaymentId: response.razorpay_payment_id,
                                razorpaySignature: response.razorpay_signature,
                            });
                            setPaymentSuccess(verifyRes);
                            await fetchInvoice();
                        } catch (vErr) {
                            setPaymentError(vErr?.response?.data?.message || vErr.message || 'Payment verification failed');
                        } finally {
                            setPaying(false);
                        }
                    },
                    modal: {
                        ondismiss: function () {
                            setPaying(false);
                        },
                    },
                };

                const rzp = new window.Razorpay(options);
                rzp.on('payment.failed', function (resp) {
                    setPaying(false);
                    setPaymentError(resp?.error?.description || 'Payment failed or declined.');
                });
                rzp.open();
            } else if (orderData.isMock && orderData.mockData) {
                const verifyRes = await customerPortalService.verifyInvoicePayment(invoice.id, {
                    razorpayOrderId: orderData.orderId,
                    razorpayPaymentId: orderData.mockData.mockPaymentId,
                    razorpaySignature: orderData.mockData.mockSignature,
                });
                setPaymentSuccess(verifyRes);
                await fetchInvoice();
            } else {
                throw new Error('Razorpay payment gateway script could not be initialized.');
            }
        } catch (err) {
            setPaymentError(err?.response?.data?.message || err.message || 'Failed to process payment');
        } finally {
            setPaying(false);
        }
    };

    const handleViewReceipt = async (paymentId) => {
        try {
            setReceiptLoading(true);
            const receiptData = await customerPortalService.getPaymentReceipt(paymentId);
            setActiveReceipt(receiptData);
        } catch (err) {
            alert(err?.response?.data?.message || err.message || 'Failed to retrieve payment receipt');
        } finally {
            setReceiptLoading(false);
        }
    };

    if (loading) {
        return (
            <div className="flex flex-col items-center justify-center py-24">
                <Loader size="lg" />
                <span className="text-xs text-slate-500 dark:text-slate-400 mt-3">Loading invoice...</span>
            </div>
        );
    }

    if (error || !invoice) {
        return (
            <div className="max-w-3xl mx-auto px-4 py-8">
                <div className="rounded-xl border border-rose-200 dark:border-rose-800/70 bg-rose-50 dark:bg-rose-950/50 p-4 text-center space-y-4">
                    <AlertCircle className="w-10 h-10 text-rose-700 dark:text-rose-300 mx-auto" />
                    <h2 className="text-lg font-semibold text-slate-900 dark:text-white">Invoice Not Found</h2>
                    <p className="text-sm text-slate-500 dark:text-slate-400">{error || 'This invoice does not exist or you do not have permission to view it.'}</p>
                    <Button onClick={() => navigate('/customer/invoices')} variant="secondary" className="border-slate-300 dark:border-slate-700">
                        <ArrowLeft className="w-4 h-4 mr-2" />
                        Back to Invoices
                    </Button>
                </div>
            </div>
        );
    }

    const balanceDue = parseFloat(invoice.balance_due) || 0;
    const totalAmount = parseFloat(invoice.total_amount) || 0;
    const subtotal = parseFloat(invoice.subtotal) || 0;
    const taxAmount = parseFloat(invoice.tax || invoice.tax_amount) || 0;
    const taxRate = parseFloat(invoice.tax_rate) || 18;
    const discount = parseFloat(invoice.discount || invoice.discount_amount) || 0;
    const paidAmount = parseFloat(invoice.paid_amount) || (totalAmount - balanceDue);
    const canPay = balanceDue > 0 && !['VOID', 'REFUNDED', 'DRAFT'].includes(invoice.status);

    return (
        <div className="mx-auto space-y-4 pb-12 print:p-0 print:m-0 print:space-y-0">
            <div className="flex items-center justify-between print:hidden">
                <Button variant="ghost" size="sm" onClick={() => navigate('/customer/invoices')} className="text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white">
                    <ArrowLeft className="w-4 h-4 mr-2" />Back to Invoices
                </Button>
                <div className="flex items-center gap-2">
                    <Button variant="secondary" size="sm" onClick={() => window.print()} className="border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white">
                        <Printer className="w-3.5 h-3.5 mr-1.5" />Print
                    </Button>
                </div>
            </div>
            {paymentSuccess && (
                <div className="rounded-xl border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50 dark:bg-emerald-950/50 p-4 text-emerald-700 dark:text-emerald-300 flex items-center justify-between gap-3 shadow-lg shadow-emerald-950/20 print:hidden">
                    <div className="flex items-center gap-3">
                        <CheckCircle2 className="w-6 h-6 text-emerald-700 dark:text-emerald-300 flex-shrink-0" />
                        <div>
                            <div className="text-sm font-semibold text-emerald-200">Payment Processed Successfully!</div>
                            <div className="text-xs text-emerald-700/80">
                                Receipt #{paymentSuccess.receiptNumber || paymentSuccess.receipt_number || 'Generated'}. Your invoice balance has been updated.
                            </div>
                        </div>
                    </div>
                    {paymentSuccess.paymentId && (
                        <Button size="xs" className="bg-emerald-600 hover:bg-emerald-500 text-white font-medium" onClick={() => handleViewReceipt(paymentSuccess.paymentId)}>
                            <Receipt className="w-3.5 h-3.5 mr-1" />View Receipt
                        </Button>
                    )}
                </div>
            )}
            {paymentError && (
                <div className="rounded-xl border border-rose-200 dark:border-rose-800/70 bg-rose-50 dark:bg-rose-950/50 p-4 text-rose-700 dark:text-rose-300 flex items-start justify-between gap-3 print:hidden">
                    <div className="flex items-start gap-3">
                        <AlertCircle className="w-5 h-5 text-rose-700 dark:text-rose-300 flex-shrink-0 mt-0.5" />
                        <div>
                            <div className="text-sm font-semibold text-rose-200">Payment Failed</div>
                            <div className="text-xs text-rose-700/90">{paymentError}</div>
                        </div>
                    </div>
                    <Button size="xs" variant="ghost" onClick={() => setPaymentError('')} className="text-rose-700 dark:text-rose-300">Dismiss</Button>
                </div>
            )}
            <div className={`bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-xl space-y-8 ${activeReceipt ? 'print:hidden' : 'print:block print:border-none print:shadow-none print:bg-white print:text-slate-900 print:p-0 print:m-0 print:space-y-3 print:break-inside-avoid'}`}>
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-6 print:flex print:flex-row print:items-start print:justify-between print:gap-4 print:pb-2.5 print:border-b-2 print:border-slate-200">
                    <div>
                        <div className="flex items-center gap-1.5 text-xs font-mono text-blue-700 dark:text-blue-300 uppercase tracking-wider mb-1 print:text-blue-700 print:font-bold print:text-xs">
                            <Building className="w-4 h-4 print:text-blue-700" />
                            {invoice.organization_name || 'OpsPilot Service Provider'}
                        </div>
                        <h1 className="text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight font-mono print:text-2xl print:text-slate-900 print:font-black">{invoice.invoice_number}</h1>
                        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 print:text-xs print:text-slate-500 print:mt-0.5">Service Delivery & Work Order Settlement</p>
                    </div>
                    <div className="flex flex-col sm:items-end gap-2 print:flex print:flex-col print:items-end print:gap-1">
                        <InvoiceStatusBadge status={invoice.status} balanceDue={invoice.balance_due} dueDate={invoice.due_date}/>
                        <div className="text-xs text-slate-500 dark:text-slate-400 space-y-0.5 sm:text-right print:text-right print:text-xs print:space-y-0.5 print:text-slate-600">
                            <div>Issued: <strong className="text-slate-700 dark:text-slate-200 print:text-slate-900 font-semibold">{formatDate(invoice.created_at)}</strong></div>
                            {invoice.due_date && (
                                <div>Due: <strong className="text-slate-700 dark:text-slate-200 print:text-slate-900 font-semibold">{formatDate(invoice.due_date)}</strong></div>
                            )}
                            {invoice.paid_at && (
                                <div className="text-emerald-700 dark:text-emerald-300 print:text-emerald-700 font-medium">Settled: {formatDateTime(invoice.paid_at)}</div>
                            )}
                        </div>
                    </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-slate-50 dark:bg-slate-950 p-4 rounded-xl border border-slate-200 dark:border-slate-800 print:grid print:grid-cols-2 print:gap-3 print:p-2.5 print:bg-slate-50 print:border print:border-slate-200 print:rounded-lg print:text-slate-900">
                    <div className="space-y-1.5 print:space-y-0.5">
                        <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1.5 print:text-slate-600 print:text-[11px]">
                            <User className="w-3.5 h-3.5 text-blue-700 dark:text-blue-300 print:text-blue-700" />Billed To
                        </div>
                        <div className="text-sm font-bold text-slate-900 dark:text-white print:text-slate-900 print:text-xs">{invoice.customer_name}</div>
                        {invoice.customer_phone && <div className="text-xs text-slate-700 dark:text-slate-200 font-mono print:text-slate-700 print:text-[11px]">{invoice.customer_phone}</div>}
                        {invoice.customer_email && <div className="text-xs text-slate-500 dark:text-slate-400 print:text-slate-600 print:text-[11px]">{invoice.customer_email}</div>}
                        {invoice.customer_address && (
                            <div className="text-xs text-slate-500 dark:text-slate-400 mt-1 print:text-slate-600 print:text-[11px] print:mt-0">{invoice.customer_address}{invoice.customer_city ? `, ${invoice.customer_city}` : ''}</div>
                        )}
                    </div>
                    <div className="space-y-1.5 md:border-l md:border-slate-200 md:pl-6 print:border-l print:border-slate-200 print:pl-3 print:space-y-0.5">
                        <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1.5 print:text-slate-600 print:text-[11px]">
                            <Briefcase className="w-3.5 h-3.5 text-blue-700 dark:text-blue-300 print:text-blue-700" />Service & Reference
                        </div>
                        <div className="text-sm font-semibold text-slate-900 dark:text-white print:text-slate-900 print:text-xs">{invoice.service_name || invoice.job_title || 'Field Service Job'}</div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 space-y-1 print:text-slate-600 print:text-[11px] print:space-y-0.5">
                            {invoice.job_number && (
                                <div>Job Reference: <span className="font-mono text-slate-700 dark:text-slate-200 print:text-slate-800 print:font-semibold">{invoice.job_number}</span></div>
                            )}
                            {invoice.request_number && (
                                <div>Service Request: <span className="font-mono text-slate-700 dark:text-slate-200 print:text-slate-800 print:font-semibold">{invoice.request_number}</span></div>
                            )}
                            {invoice.quotation_number && (
                                <div>Approved Estimate: <span className="font-mono text-slate-700 dark:text-slate-200 print:text-slate-800 print:font-semibold">{invoice.quotation_number}</span></div>
                            )}
                        </div>
                    </div>
                </div>
                <div className="space-y-3 print:space-y-1">
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white uppercase tracking-wider print:text-xs print:font-bold print:text-slate-800">Invoice Items & Services</h3>
                    <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 print:rounded-lg print:border print:border-slate-300 print:overflow-visible">
                        <table className="w-full text-left text-sm print:text-xs">
                            <thead className="bg-white/80 dark:bg-slate-900/80 text-xs text-slate-500 dark:text-slate-400 font-mono uppercase border-b border-slate-200 dark:border-slate-800 print:bg-slate-100 print:text-slate-800 print:font-bold print:border-slate-300">
                                <tr>
                                    <th className="py-3 px-4 print:py-1.5 print:px-3">Item Description</th>
                                    <th className="py-3 px-4 text-center print:py-1.5 print:px-2">Type</th>
                                    <th className="py-3 px-4 text-right print:py-1.5 print:px-2">Qty</th>
                                    <th className="py-3 px-4 text-right print:py-1.5 print:px-3">Rate</th>
                                    <th className="py-3 px-4 text-right print:py-1.5 print:px-3">Amount</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 font-mono print:divide-slate-200">
                                {(invoice.items || []).map((item, idx) => (
                                    <tr key={item.id || idx} className="hover:bg-slate-100/30 print:hover:bg-transparent print:border-b print:border-slate-100">
                                        <td className="py-3.5 px-4 font-sans text-slate-800 dark:text-slate-100 font-medium print:py-1.5 print:px-3 print:text-slate-900">{item.description}</td>
                                        <td className="py-3.5 px-4 text-center print:py-1.5 print:px-2">
                                            <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 print:bg-slate-100 print:text-slate-700 print:border print:border-slate-200">{item.item_type || 'SERVICE'}</span>
                                        </td>
                                        <td className="py-3.5 px-4 text-right text-slate-700 dark:text-slate-200 print:py-1.5 print:px-2 print:text-slate-700">{parseFloat(item.quantity || 1)}</td>
                                        <td className="py-3.5 px-4 text-right text-slate-700 dark:text-slate-200 print:py-1.5 print:px-3 print:text-slate-700">{formatCurrency(item.unit_price, invoice.currency)}</td>
                                        <td className="py-3.5 px-4 text-right font-semibold text-slate-900 dark:text-white print:py-1.5 print:px-3 print:text-slate-900 print:font-bold">{formatCurrency(item.total_price, invoice.currency)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
                <div className="flex flex-col sm:flex-row justify-between items-start gap-4 border-t border-slate-200 dark:border-slate-800 pt-6 print:flex print:flex-row print:justify-between print:items-start print:gap-4 print:border-t print:border-slate-300 print:pt-2.5 print:break-inside-avoid">
                    <div className="w-full sm:w-1/2 space-y-3 text-xs text-slate-500 dark:text-slate-400 print:w-[56%] print:space-y-1.5 print:text-[11px] print:text-slate-600">
                        {invoice.notes && (
                            <div className="print:space-y-0.5">
                                <span className="font-semibold text-slate-700 dark:text-slate-200 block mb-0.5 print:text-slate-800 print:font-semibold">Notes:</span>
                                <p className="bg-slate-50 dark:bg-slate-950 p-3 rounded-lg border border-slate-200 dark:border-slate-800 leading-relaxed print:bg-slate-50 print:p-2 print:rounded print:border print:border-slate-200 print:text-slate-700 print:leading-tight">{invoice.notes}</p>
                            </div>
                        )}
                        {invoice.terms && (
                            <div className="print:space-y-0.5">
                                <span className="font-semibold text-slate-700 dark:text-slate-200 block mb-0.5 print:text-slate-800 print:font-semibold">Payment Terms:</span>
                                <p className="leading-relaxed print:text-slate-700 print:leading-tight">{invoice.terms}</p>
                            </div>
                        )}
                        <div className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400 pt-2 print:pt-0.5 print:text-[10px] print:text-slate-500">
                            <ShieldCheck className="w-4 h-4 text-blue-700 dark:text-blue-300 print:text-blue-700 print:w-3.5 print:h-3.5" />
                            <span>Encrypted 256-bit secure transaction via Razorpay</span>
                        </div>
                    </div>
                    <div className="w-full sm:w-80 bg-white/70 p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2.5 text-sm font-mono print:w-[40%] print:bg-slate-50 print:p-2.5 print:rounded-lg print:border print:border-slate-300 print:space-y-1 print:text-xs print:text-slate-900">
                        <div className="flex justify-between text-slate-500 dark:text-slate-400 print:text-slate-600">
                            <span>Subtotal:</span>
                            <span className="print:text-slate-900">{formatCurrency(subtotal, invoice.currency)}</span>
                        </div>
                        {discount > 0 && (
                            <div className="flex justify-between text-emerald-700 dark:text-emerald-300 print:text-emerald-700">
                                <span>Discount:</span>
                                <span>-{formatCurrency(discount, invoice.currency)}</span>
                            </div>
                        )}
                        <div className="flex justify-between text-slate-500 dark:text-slate-400 print:text-slate-600">
                            <span>GST / Tax ({taxRate}%):</span>
                            <span className="print:text-slate-900">{formatCurrency(taxAmount, invoice.currency)}</span>
                        </div>
                        <div className="border-t border-slate-200 dark:border-slate-800 pt-2 flex justify-between text-base font-bold text-slate-900 dark:text-white print:border-slate-300 print:pt-1 print:text-xs print:text-slate-900">
                            <span className="font-sans">Total Amount:</span>
                            <span>{formatCurrency(totalAmount, invoice.currency)}</span>
                        </div>
                        {paidAmount > 0 && (
                            <div className="flex justify-between text-emerald-700 dark:text-emerald-300 text-xs print:text-emerald-700 print:text-[11px]">
                                <span>Total Paid:</span>
                                <span>{formatCurrency(paidAmount, invoice.currency)}</span>
                            </div>
                        )}
                        <div className="border-t border-slate-200 dark:border-slate-800 pt-2 flex justify-between text-lg font-bold print:border-slate-300 print:pt-1 print:text-sm">
                            <span className="font-sans text-sm font-semibold text-slate-700 dark:text-slate-200 print:text-slate-700 print:text-xs">Balance Due:</span>
                            <span className={balanceDue > 0 ? 'text-amber-800 print:text-amber-800' : 'text-emerald-700 print:text-emerald-800'}>
                                {formatCurrency(balanceDue, invoice.currency)}
                            </span>
                        </div>
                        {canPay && (
                            <div className="pt-3 print:hidden">
                                <Button onClick={handleInitiatePayment} disabled={paying}
                                    className="w-full py-2.5 bg-blue-600 hover:bg-blue-500 text-white font-semibold text-sm shadow-md shadow-blue-600/30 flex items-center justify-center gap-2"
                                >
                                    {paying ? (
                                        <>
                                            <Loader size="xs" />
                                            Processing Gateway...
                                        </>
                                    ) : (
                                        <>
                                            <CreditCard className="w-4 h-4" />
                                            Pay {formatCurrency(balanceDue, invoice.currency)} Now
                                        </>
                                    )}
                                </Button>
                            </div>
                        )}
                    </div>
                </div>
                {(invoice.payments || []).length > 0 && (
                    <div className="border-t border-slate-200 dark:border-slate-800 pt-6 space-y-4 print:border-slate-300 print:pt-2.5 print:space-y-1.5 print:break-inside-avoid">
                        <div className="flex items-center justify-between">
                            <h3 className="text-sm font-semibold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2 print:text-xs print:font-bold print:text-slate-900">
                                <Receipt className="w-4 h-4 text-emerald-700 dark:text-emerald-300 print:text-emerald-700 print:w-3.5 print:h-3.5" />Payment & Settlement History
                            </h3>
                        </div>
                        <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 print:rounded-lg print:border print:border-slate-300 print:overflow-visible">
                            <table className="w-full text-left text-sm print:text-xs">
                                <thead className="bg-white/80 dark:bg-slate-900/80 text-xs text-slate-500 dark:text-slate-400 font-mono uppercase border-b border-slate-200 dark:border-slate-800 print:bg-slate-100 print:text-slate-700 print:border-slate-300">
                                    <tr>
                                        <th className="py-3 px-4 print:py-1 print:px-2.5">Receipt #</th>
                                        <th className="py-3 px-4 print:py-1 print:px-2">Method</th>
                                        <th className="py-3 px-4 print:py-1 print:px-2">Captured At</th>
                                        <th className="py-3 px-4 text-right print:py-1 print:px-2.5">Amount</th>
                                        <th className="py-3 px-4 text-center print:py-1 print:px-2">Status</th>
                                        <th className="py-3 px-4 text-right print:hidden">Receipt</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-200 dark:divide-slate-800 font-mono print:divide-slate-200">
                                    {invoice.payments.map((p) => (
                                        <tr key={p.id} className="hover:bg-slate-100/30 print:hover:bg-transparent">
                                            <td className="py-3 px-4 text-blue-700 dark:text-blue-300 font-bold print:py-1 print:px-2.5 print:text-blue-700">{p.receipt_number || `REC-${p.id.slice(0, 8)}`}</td>
                                            <td className="py-3 px-4 text-slate-700 dark:text-slate-200 uppercase text-xs print:py-1 print:px-2 print:text-slate-700">{p.payment_method}</td>
                                            <td className="py-3 px-4 text-slate-500 dark:text-slate-400 text-xs print:py-1 print:px-2 print:text-slate-600">{formatDateTime(p.captured_at || p.created_at)}</td>
                                            <td className="py-3 px-4 text-right font-semibold text-emerald-700 dark:text-emerald-300 print:py-1 print:px-2.5 print:text-emerald-700">{formatCurrency(p.amount, p.currency)}</td>
                                            <td className="py-3 px-4 text-center print:py-1 print:px-2">
                                                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/70 print:bg-emerald-50 print:text-emerald-800 print:border-emerald-300">
                                                    CAPTURED
                                                </span>
                                            </td>
                                            <td className="py-3 px-4 text-right print:hidden">
                                                <Button size="xs" variant="secondary" className="border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200" onClick={() => handleViewReceipt(p.id)} disabled={receiptLoading}>
                                                    <Receipt className="w-3 h-3 mr-1" />View Receipt
                                                </Button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}
            </div>
            {activeReceipt && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs print:static print:p-0 print:m-0 print:bg-transparent print:backdrop-blur-none print:z-auto print:block">
                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-lg w-full p-4 space-y-4 shadow-2xl animate-in fade-in zoom-in duration-150 print:max-w-xl print:mx-auto print:border print:border-slate-300 print:rounded-2xl print:bg-white print:text-slate-900 print:shadow-none print:p-8 print:m-0">
                        <div className="flex items-start justify-between border-b border-slate-200 dark:border-slate-800 pb-4 print:border-slate-300">
                            <div>
                                <div className="text-xs font-mono text-emerald-700 dark:text-emerald-300 font-bold print:text-emerald-700">OFFICIAL PAYMENT RECEIPT</div>
                                <h3 className="text-xl font-bold text-slate-900 dark:text-white font-mono print:text-slate-900">{activeReceipt.receiptNumber}</h3>
                                <p className="text-xs text-slate-500 dark:text-slate-400 print:text-slate-600 mt-0.5">{invoice.organization_name || 'OpsPilot Service Provider'}</p>
                            </div>
                            <Button size="xs" variant="ghost" onClick={() => setActiveReceipt(null)} className="text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white print:hidden"> ✕ </Button>
                        </div>
                        <div className="space-y-4 text-sm font-mono print:space-y-3">
                            <div className="flex justify-between text-slate-500 dark:text-slate-400 print:text-slate-600">
                                <span>Payment Date:</span>
                                <span className="text-slate-900 dark:text-white print:text-slate-900 font-medium">{formatDateTime(activeReceipt.capturedAt || activeReceipt.captured_at)}</span>
                            </div>
                            <div className="flex justify-between text-slate-500 dark:text-slate-400 print:text-slate-600">
                                <span>Payment Method:</span>
                                <span className="text-slate-900 dark:text-white uppercase print:text-slate-900 font-medium">{activeReceipt.paymentMethod || activeReceipt.payment_method}</span>
                            </div>
                            <div className="flex justify-between text-slate-500 dark:text-slate-400 print:text-slate-600">
                                <span>Invoice Number:</span>
                                <span className="text-blue-700 dark:text-blue-300 font-bold print:text-blue-700">{activeReceipt.invoiceNumber || activeReceipt.invoice_number}</span>
                            </div>
                            <div className="flex justify-between text-slate-500 dark:text-slate-400 print:text-slate-600">
                                <span>Customer:</span>
                                <span className="text-slate-900 dark:text-white font-sans print:text-slate-900 font-medium">{activeReceipt.customerName || activeReceipt.customer_name}</span>
                            </div>
                            <div className="border-t border-slate-200 dark:border-slate-800 pt-3 flex justify-between text-base font-bold text-emerald-700 dark:text-emerald-300 print:border-slate-300 print:text-emerald-700">
                                <span>Amount Paid:</span>
                                <span>{formatCurrency(activeReceipt.amount, activeReceipt.currency)}</span>
                            </div>
                        </div>
                        <div className="hidden print:flex items-center justify-between pt-4 border-t border-slate-300 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300">
                            <span className="font-semibold text-emerald-700 dark:text-emerald-300">✓ Cryptographically Verified & Settled</span>
                            <span className="text-slate-500 dark:text-slate-400 font-mono">Work Order Settlement • OpsPilot</span>
                        </div>
                        <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200 dark:border-slate-800 print:hidden">
                            <Button variant="secondary" size="sm" onClick={() => window.print()} className="border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
                                <Printer className="w-3.5 h-3.5 mr-1.5" />Print Receipt
                            </Button>
                            <Button size="sm" onClick={() => setActiveReceipt(null)} className="bg-blue-600 hover:bg-blue-500 text-white">Done</Button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
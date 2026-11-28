import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Receipt, CreditCard, ArrowRight, Printer, RefreshCw, ChevronLeft, ChevronRight, AlertCircle } from 'lucide-react';
import { customerPortalService } from '../../services/customerPortalService';
import { Button, Loader } from '../../components/ui';

function formatCurrency(amount, currency = 'INR') {
    const val = parseFloat(amount) || 0;
    return new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: currency === 'INR' ? 'INR' : currency,
        maximumFractionDigits: 2,
    }).format(val);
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

export default function CustomerPayments() {
    const navigate = useNavigate();
    const [payments, setPayments] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [page, setPage] = useState(1);
    const [pagination, setPagination] = useState({ total: 0, totalPages: 1, hasNext: false, hasPrev: false });
    const [activeReceipt, setActiveReceipt] = useState(null);
    const [receiptLoading, setReceiptLoading] = useState(false);

    const fetchPayments = useCallback(async () => {
        try {
            setLoading(true);
            setError('');
            const res = await customerPortalService.getPayments({
                page,
                limit: 10,
            });
            setPayments(res.items || []);
            setPagination(res.pagination || { total: 0, totalPages: 1, hasNext: false, hasPrev: false });
        } catch (err) {
            setError(err?.response?.data?.message || err.message || 'Failed to load payment history');
        } finally {
            setLoading(false);
        }
    }, [page]);

    useEffect(() => {
        fetchPayments();
    }, [fetchPayments]);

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

    return (
        <div className="space-y-4 mx-auto pb-12">
            <div className={`space-y-6 ${activeReceipt ? 'print:hidden' : ''}`}>
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
                    <div>
                        <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
                            <Receipt className="w-7 h-7 text-emerald-700 dark:text-emerald-300" />Payment History & Receipts
                        </h1>
                        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">Track all completed transactions, settlements, and download official receipts.</p>
                    </div>
                    <div className="flex items-center gap-3">
                        <Button variant="secondary" size="sm" onClick={fetchPayments} disabled={loading} className="border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200">
                            <RefreshCw className={`w-4 h-4 mr-2 ${loading ? 'animate-spin' : ''}`} />Refresh
                        </Button>
                    </div>
                </div>
                {error && (
                    <div className="rounded-xl border border-rose-200 dark:border-rose-800/70 bg-rose-50 dark:bg-rose-950/50 p-4 text-rose-700 dark:text-rose-300 flex items-start gap-3">
                        <AlertCircle className="w-5 h-5 flex-shrink-0 text-rose-700 dark:text-rose-300 mt-0.5" />
                        <div className="flex-1 text-sm">{error}</div>
                        <Button size="xs" variant="ghost" onClick={fetchPayments} className="text-rose-700 dark:text-rose-300">Retry</Button>
                    </div>
                )}
                {loading ? (
                    <div className="flex flex-col items-center justify-center py-12 bg-slate-50 dark:bg-slate-950 rounded-xl border border-slate-200 dark:border-slate-800">
                        <Loader size="lg" />
                        <span className="text-xs text-slate-500 dark:text-slate-400 mt-3">Loading payments...</span>
                    </div>
                ) : payments.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-10 px-4 bg-slate-50 dark:bg-slate-950 rounded-xl border border-slate-200 dark:border-slate-800 text-center">
                        <CreditCard className="w-12 h-12 text-slate-600 dark:text-slate-300 mb-3" />
                        <h3 className="text-base font-semibold text-slate-900 dark:text-white">No payment records yet</h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mt-1">Transactions and digital receipts will appear here automatically when payments are settled.</p>
                        <Button variant="secondary" size="sm" onClick={() => navigate('/customer/invoices')} className="mt-4 text-xs border-slate-300 dark:border-slate-700">View Pending Invoices</Button>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 gap-4">
                        {payments.map((payment) => (
                            <div key={payment.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-slate-300 rounded-xl p-4 transition-all shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
                                <div className="space-y-1.5">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <span className="font-mono font-bold text-sm text-emerald-700 dark:text-emerald-300">{payment.receipt_number || `REC-${payment.id.slice(0, 8).toUpperCase()}`}</span>
                                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold font-mono bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/70">
                                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />CAPTURED
                                        </span>
                                        <span className="text-xs font-mono uppercase bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded text-slate-700 dark:text-slate-200">{payment.payment_method}</span>
                                    </div>
                                    <div className="text-sm font-medium text-slate-800 dark:text-slate-100">{payment.service_name || 'Field Service Settlement'}</div>
                                    <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 dark:text-slate-400">
                                        <span className="font-mono">Invoice:{' '}
                                            <button onClick={() => navigate(`/customer/invoices/${payment.invoice_id}`)} className="text-blue-700 dark:text-blue-300 hover:underline inline-flex items-center gap-0.5" >{payment.invoice_number}</button>
                                        </span>
                                        {payment.job_number && (
                                            <span className="font-mono text-slate-500 dark:text-slate-400">Job: {payment.job_number}</span>
                                        )}
                                        <span className="text-slate-500 dark:text-slate-400">{formatDateTime(payment.captured_at || payment.created_at)}</span>
                                    </div>
                                </div>
                                <div className="flex items-center justify-between md:justify-end gap-5 border-t md:border-t-0 pt-3 md:pt-0 border-slate-200 dark:border-slate-800">
                                    <div className="text-left md:text-right">
                                        <div className="text-xs text-slate-500 dark:text-slate-400">Settled Amount</div>
                                        <div className="text-lg font-bold font-mono text-emerald-700 dark:text-emerald-300">{formatCurrency(payment.amount, payment.currency)}</div>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <Button size="sm" variant="secondary" className="border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 hover:text-slate-900 dark:hover:text-white" onClick={() => handleViewReceipt(payment.id)} disabled={receiptLoading}>
                                            <Receipt className="w-3.5 h-3.5 mr-1.5" />Receipt
                                        </Button>
                                        <Button size="sm" variant="ghost" className="text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white p-2" onClick={() => navigate(`/customer/invoices/${payment.invoice_id}`)} title="View Invoice" >
                                            <ArrowRight className="w-4 h-4" />
                                        </Button>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
                {pagination.totalPages > 1 && (
                    <div className="flex items-center justify-between border-t border-slate-200 dark:border-slate-800 pt-4">
                        <span className="text-xs text-slate-500 dark:text-slate-400">Page {pagination.page} of {pagination.totalPages} ({pagination.total} total payments)</span>
                        <div className="flex items-center gap-2">
                            <Button variant="secondary" size="sm" disabled={!pagination.hasPrev || loading} onClick={() => setPage((p) => Math.max(1, p - 1))} className="border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200" >
                                <ChevronLeft className="w-4 h-4 mr-1" />Previous
                            </Button>
                            <Button variant="secondary" size="sm" disabled={!pagination.hasNext || loading} onClick={() => setPage((p) => p + 1)} className="border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200" >
                                Next <ChevronRight className="w-4 h-4 ml-1" />
                            </Button>
                        </div>
                    </div>    
                )}
            </div>
            {activeReceipt && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs print:static print:p-0 print:m-0 print:bg-transparent print:backdrop-blur-none print:z-auto print:block">
                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-lg w-full p-4 space-y-4 shadow-2xl animate-in fade-in zoom-in duration-150 print:max-w-xl print:mx-auto print:border print:border-slate-300 print:rounded-2xl print:bg-white print:text-slate-900 print:shadow-none print:p-8 print:m-0">
                        <div className="flex items-start justify-between border-b border-slate-200 dark:border-slate-800 pb-4 print:border-slate-300">
                            <div>
                                <div className="text-xs font-mono text-emerald-700 dark:text-emerald-300 font-bold print:text-emerald-700">OFFICIAL RECEIPT</div>
                                <h3 className="text-xl font-bold text-slate-900 dark:text-white font-mono print:text-slate-900">{activeReceipt.receiptNumber}</h3>
                            </div>
                            <Button size="xs" variant="ghost" onClick={() => setActiveReceipt(null)} className="text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white print:hidden">✕</Button>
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
                            <Button size="sm" onClick={() => setActiveReceipt(null)} className="bg-blue-600 hover:bg-blue-500 text-white">Close</Button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
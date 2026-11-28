import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, FileText, ArrowRight, Calendar, AlertCircle, CheckCircle2, Clock, CreditCard, RefreshCw, ChevronLeft, ChevronRight } from 'lucide-react';
import { customerPortalService } from '../../services/customerPortalService';
import { Button, Loader } from '../../components/ui';

const STATUS_TABS = [
    { key: '', label: 'All Invoices' },
    { key: 'UNPAID', label: 'Unpaid' },
    { key: 'PARTIALLY_PAID', label: 'Partially Paid' },
    { key: 'PAID', label: 'Paid' },
    { key: 'OVERDUE', label: 'Overdue' },
];

function formatCurrency(amount, currency = 'INR') {
    const val = parseFloat(amount) || 0;
    return new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: currency === 'INR' ? 'INR' : currency,
        maximumFractionDigits: 2,
    }).format(val);
}

function formatDate(dt) {
    if (!dt) return null;
    return new Date(dt).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
    });
}

export function InvoiceStatusBadge({ status, balanceDue, dueDate }) {
    const s = String(status || 'DRAFT').toUpperCase();
    const isOverdue = dueDate && new Date(dueDate) < new Date() && parseFloat(balanceDue) > 0 && s !== 'PAID' && s !== 'VOID' && s !== 'REFUNDED';

    if (isOverdue) {
        return (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold font-mono bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800/70 animate-pulse print:animate-none print:bg-rose-50 print:text-rose-700 print:border-rose-300">
                <span className="w-1.5 h-1.5 rounded-full bg-rose-400 print:bg-rose-600" />Overdue
            </span>
        );
    }

    switch (s) {
        case 'PAID':
            return (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold font-mono bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/70 print:bg-emerald-50 print:text-emerald-800 print:border-emerald-300">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 print:bg-emerald-600" />Paid
                </span>
            );
        case 'PARTIALLY_PAID':
            return (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold font-mono bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800/70 print:bg-amber-50 print:text-amber-800 print:border-amber-300">
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-400 print:bg-amber-600" />Partially Paid
                </span>
            );
        case 'PENDING_PAYMENT':
        case 'FINALIZED':
            return (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold font-mono bg-sky-50 text-sky-700 border border-sky-200 print:bg-sky-50 print:text-sky-800 print:border-sky-300">
                    <span className="w-1.5 h-1.5 rounded-full bg-sky-400 print:bg-sky-600" />Payment Pending
                </span>
            );
        case 'VOID':
            return (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold font-mono bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-300 dark:border-slate-700 print:bg-slate-100 print:text-slate-600 print:border-slate-300">
                    <span className="w-1.5 h-1.5 rounded-full bg-slate-500 print:bg-slate-500" />Void
                </span>
            );
        case 'REFUNDED':
            return (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold font-mono bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800/70 print:bg-indigo-50 print:text-indigo-800 print:border-indigo-300">
                    <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 print:bg-indigo-600" />Refunded
                </span>
            );
        default:
            return (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold font-mono bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 print:bg-slate-100 print:text-slate-700 print:border-slate-300">
                    <span className="w-1.5 h-1.5 rounded-full bg-slate-400 print:bg-slate-500" />{s}
                </span>
            );
    }
}

export default function CustomerInvoices() {
    const navigate = useNavigate();
    const [invoices, setInvoices] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [activeTab, setActiveTab] = useState('');
    const [searchQuery, setSearchQuery] = useState('');
    const [page, setPage] = useState(1);
    const [pagination, setPagination] = useState({ total: 0, totalPages: 1, hasNext: false, hasPrev: false });

    const fetchInvoices = useCallback(async () => {
        try {
            setLoading(true);
            setError('');
            const res = await customerPortalService.getInvoices({
                status: activeTab,
                search: searchQuery.trim(),
                page,
                limit: 10,
            });
            setInvoices(res.items || []);
            setPagination(res.pagination || { total: 0, totalPages: 1, hasNext: false, hasPrev: false });
        } catch (err) {
            setError(err?.response?.data?.message || err.message || 'Failed to load invoices');
        } finally {
            setLoading(false);
        }
    }, [activeTab, searchQuery, page]);

    useEffect(() => {
        fetchInvoices();
    }, [fetchInvoices]);

    const handleTabChange = (key) => {
        setActiveTab(key);
        setPage(1);
    };

    const handleSearchSubmit = (e) => {
        e.preventDefault();
        setPage(1);
        fetchInvoices();
    };

    const unpaidCount = invoices.filter( (i) => parseFloat(i.balance_due) > 0 && !['VOID', 'REFUNDED', 'DRAFT'].includes(i.status)).length;
    return (
        <div className="space-y-4 mx-auto pb-12">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
                <div>
                    <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
                        <FileText className="w-7 h-7 text-blue-500" />Invoices & Billing
                    </h1>
                    <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">Review your invoices, download receipts, and complete online payments securely.</p>
                </div>
                <div className="flex items-center gap-3">
                    <Button variant="secondary" size="sm" onClick={fetchInvoices} disabled={loading} className="border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200">
                        <RefreshCw className={`w-4 h-4 mr-2 ${loading ? 'animate-spin' : ''}`} />Refresh
                    </Button>
                </div>
            </div>
            {error && (
                <div className="rounded-xl border border-rose-200 dark:border-rose-800/70 bg-rose-50 dark:bg-rose-950/50 p-4 text-rose-700 dark:text-rose-300 flex items-start gap-3">
                    <AlertCircle className="w-5 h-5 flex-shrink-0 text-rose-700 dark:text-rose-300 mt-0.5" />
                    <div className="flex-1 text-sm">{error}</div>
                    <Button size="xs" variant="ghost" onClick={fetchInvoices} className="text-rose-700 dark:text-rose-300 hover:text-rose-700">Retry</Button>
                </div>
            )}
            {unpaidCount > 0 && (
                <div className="rounded-xl border border-amber-200 dark:border-amber-800/70 bg-amber-50 dark:bg-amber-950/50 p-4 text-amber-800 dark:text-amber-300 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                        <CreditCard className="w-5 h-5 text-amber-800 dark:text-amber-300 flex-shrink-0" />
                        <span className="text-sm font-medium">
                            You have <strong className="text-amber-200">{unpaidCount} invoice(s)</strong> with an outstanding balance.
                        </span>
                    </div>
                    <span className="text-xs text-amber-800/80 hidden sm:inline-block">Instant online settlement available via Razorpay / UPI</span>
                </div>
            )}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex flex-wrap gap-1.5 bg-white dark:bg-slate-900 p-1 rounded-xl border border-slate-200 dark:border-slate-800">
                    {STATUS_TABS.map((tab) => (
                        <button key={tab.key} onClick={() => handleTabChange(tab.key)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                                activeTab === tab.key ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
                            }`}
                        >
                            {tab.label}
                        </button>
                    ))}
                </div>
                <form onSubmit={handleSearchSubmit} className="relative min-w-[240px]">
                    <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 dark:text-slate-400 pointer-events-none" />
                    <input type="text" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="Search invoice or job #..."
                        className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg pl-9 pr-3 py-1.5 text-xs text-slate-900 dark:text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500"
                    />
                </form>
            </div>
            {loading ? (
                <div className="flex flex-col items-center justify-center py-12 bg-slate-50 dark:bg-slate-950 rounded-xl border border-slate-200 dark:border-slate-800">
                    <Loader size="lg" />
                    <span className="text-xs text-slate-500 dark:text-slate-400 mt-3">Loading invoices...</span>
                </div>
            ) : invoices.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-10 px-4 bg-slate-50 dark:bg-slate-950 rounded-xl border border-slate-200 dark:border-slate-800 text-center">
                    <FileText className="w-12 h-12 text-slate-600 dark:text-slate-300 mb-3" />
                    <h3 className="text-base font-semibold text-slate-900 dark:text-white">No invoices found</h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mt-1">
                        {searchQuery || activeTab ? 'No invoices match your current search or filter criteria. Try clearing filters.' : 'You have no invoices generated on your account yet.'}
                    </p>
                    {(searchQuery || activeTab) && (
                        <Button variant="secondary" size="sm" className="mt-4 text-xs border-slate-300 dark:border-slate-700"
                            onClick={() => {
                                setSearchQuery('');
                                setActiveTab('');
                            }}
                        >
                            Clear Filters
                        </Button>
                    )}
                </div>
            ) : (
                <div className="grid grid-cols-1 gap-4">
                    {invoices.map((invoice) => {
                        const balanceDue = parseFloat(invoice.balance_due) || 0;
                        const totalAmount = parseFloat(invoice.total_amount) || 0;
                        const paidAmount = parseFloat(invoice.paid_amount) || (totalAmount - balanceDue);
                        const canPay = balanceDue > 0 && !['VOID', 'REFUNDED', 'DRAFT'].includes(invoice.status);
                        return (
                            <div key={invoice.id} onClick={() => navigate(`/customer/invoices/${invoice.id}`)}
                                className="group relative bg-white dark:bg-slate-900 hover:bg-white border border-slate-200 dark:border-slate-800 hover:border-slate-300 rounded-xl p-4 transition-all duration-200 cursor-pointer shadow-sm hover:shadow-md"
                            >
                                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                                    <div className="space-y-2">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <span className="font-mono font-bold text-sm text-blue-700 dark:text-blue-300 group-hover:text-blue-700">{invoice.invoice_number}</span>
                                            <InvoiceStatusBadge status={invoice.status} balanceDue={invoice.balance_due} dueDate={invoice.due_date}/>
                                            {invoice.job_number && (
                                                <span className="text-xs font-mono text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded">Job: {invoice.job_number}</span>
                                            )}
                                        </div>
                                        <div className="text-sm font-medium text-slate-800 dark:text-slate-100">{invoice.service_name || invoice.job_title || 'Service Delivery'}</div>
                                        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 dark:text-slate-400">
                                            <span className="flex items-center gap-1">
                                                <Calendar className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />Created: {formatDate(invoice.created_at)}
                                            </span>
                                            {invoice.due_date && (
                                                <span className="flex items-center gap-1"><Clock className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />Due: {formatDate(invoice.due_date)}</span>
                                            )}
                                        </div>
                                    </div>
                                    <div className="flex flex-col sm:flex-row sm:items-center justify-between lg:justify-end gap-5 border-t lg:border-t-0 pt-3 lg:pt-0 border-slate-200 dark:border-slate-800">
                                        <div className="text-left sm:text-right space-y-1">
                                            <div className="text-xs text-slate-500 dark:text-slate-400">Total: <span className="text-slate-800 dark:text-slate-100 font-semibold">{formatCurrency(totalAmount, invoice.currency)}</span></div>
                                            {paidAmount > 0 && balanceDue > 0 && (
                                                <div className="text-xs text-emerald-700/90">Paid: {formatCurrency(paidAmount, invoice.currency)}</div>
                                            )}
                                            <div className="text-base font-bold font-mono">
                                                {balanceDue > 0 ? (
                                                    <span className="text-amber-800 dark:text-amber-300">Due: {formatCurrency(balanceDue, invoice.currency)}</span>
                                                ) : (
                                                    <span className="text-emerald-700 dark:text-emerald-300 flex items-center sm:justify-end gap-1"><CheckCircle2 className="w-4 h-4" />Fully Settled</span>
                                                )}
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            {canPay ? (
                                                <Button size="sm" className="bg-blue-600 hover:bg-blue-500 text-white font-medium shadow-sm shadow-blue-600/20"
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        navigate(`/customer/invoices/${invoice.id}?pay=true`);
                                                    }}
                                                >
                                                    <CreditCard className="w-3.5 h-3.5 mr-1.5" />Pay Now
                                                </Button>
                                            ) : (
                                                <Button size="sm" variant="secondary" className="border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 group-hover:border-slate-600"
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        navigate(`/customer/invoices/${invoice.id}`);
                                                    }}
                                                >
                                                    View Invoice
                                                    <ArrowRight className="w-3.5 h-3.5 ml-1.5" />
                                                </Button>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
            {pagination.totalPages > 1 && (
                <div className="flex items-center justify-between border-t border-slate-200 dark:border-slate-800 pt-4">
                    <span className="text-xs text-slate-500 dark:text-slate-400">Showing page {pagination.page} of {pagination.totalPages} ({pagination.total} total)</span>
                    <div className="flex items-center gap-2">
                        <Button variant="secondary" size="sm" disabled={!pagination.hasPrev || loading} onClick={() => setPage((p) => Math.max(1, p - 1))} className="border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200" >
                            <ChevronLeft className="w-4 h-4 mr-1" />Previous
                        </Button>
                        <Button variant="secondary" size="sm" disabled={!pagination.hasNext || loading} onClick={() => setPage((p) => p + 1)} className="border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200" >
                            Next<ChevronRight className="w-4 h-4 ml-1" />
                        </Button>
                    </div>
                </div>
            )}
        </div>
    );
}

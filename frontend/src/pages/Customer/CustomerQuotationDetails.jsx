import React, { useState, useEffect, useCallback } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { ChevronLeft, FileText, Clock, CheckCircle2, XCircle, AlertCircle, Check, X, MapPin, ArrowRight, Wrench, Receipt, Info } from "lucide-react";
import { customerPortalService } from "../../services/customerPortalService";
import { QuotationStatusBadge } from "./CustomerQuotations";
import { Button, Loader, Modal } from "../../components/ui";

function formatCurrency(amount, currency = "INR") {
    const val = parseFloat(amount) || 0;
    return new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: currency === "INR" ? "INR" : currency,
        maximumFractionDigits: 2,
    }).format(val);
}

function formatDate(dt) {
    if (!dt) return null;
    return new Date(dt).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    });
}

function formatDateOnly(dt) {
    if (!dt) return null;
    return new Date(dt).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
    });
}

export const CustomerQuotationDetails = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const [quotation, setQuotation] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [showAcceptModal, setShowAcceptModal] = useState(false);
    const [acceptNotes, setAcceptNotes] = useState("");
    const [acceptLoading, setAcceptLoading] = useState(false);
    const [acceptError, setAcceptError] = useState(null);
    const [showRejectModal, setShowRejectModal] = useState(false);
    const [rejectReason, setRejectReason] = useState("");
    const [rejectLoading, setRejectLoading] = useState(false);
    const [rejectError, setRejectError] = useState(null);

    const loadQuotation = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const data = await customerPortalService.getQuotationById(id);
            if (!data) {
                setError("Quotation not found.");
            } else {
                setQuotation(data);
            }
        } catch (err) {
            setError(err.message || "Quotation not found or access denied.");
        } finally {
            setLoading(false);
        }
    }, [id]);

    useEffect(() => {
        loadQuotation();
    }, [loadQuotation]);

    const handleAcceptSubmit = async () => {
        setAcceptLoading(true);
        setAcceptError(null);
        try {
            const updated = await customerPortalService.acceptQuotation(id, {
                notes: acceptNotes.trim() || undefined,
            });
            setShowAcceptModal(false);
            setAcceptNotes("");
            if (updated) {
                setQuotation(updated);
            } else {
                await loadQuotation();
            }
        } catch (err) {
            setAcceptError(err.message || "Failed to accept quotation. Please try again.");
        } finally {
            setAcceptLoading(false);
        }
    };

    const handleRejectSubmit = async () => {
        const trimmed = rejectReason.trim();
        if (!trimmed || trimmed.length < 3) {
            setRejectError("Please provide a reason (at least 3 characters).");
            return;
        }

        setRejectLoading(true);
        setRejectError(null);
        try {
            const updated = await customerPortalService.rejectQuotation(id, {
                reason: trimmed,
            });
            setShowRejectModal(false);
            setRejectReason("");
            if (updated) {
                setQuotation(updated);
            } else {
                await loadQuotation();
            }
        } catch (err) {
            setRejectError(err.message || "Failed to reject quotation. Please try again.");
        } finally {
            setRejectLoading(false);
        }
    };

    if (loading) {
        return (
            <div className="p-16 text-center space-y-3">
                <Loader size="lg" />
                <p className="text-xs text-slate-500 dark:text-slate-400">Loading quotation details...</p>
            </div>
        );
    }

    if (error || !quotation) {
        return (
            <div className="mx-auto space-y-4">
                <button onClick={() => navigate("/customer/quotations")} className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors">
                    <ChevronLeft className="w-4 h-4" />Back to Quotations
                </button>
                <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/70 space-y-3">
                    <div className="flex items-center gap-2.5 text-rose-700 dark:text-rose-300 font-bold text-sm">
                        <AlertCircle className="w-5 h-5 flex-shrink-0" />
                        <span>Unable to open quotation</span>
                    </div>
                    <p className="text-xs text-slate-700 dark:text-slate-200">{error || "Quotation does not exist or access is restricted."}</p>
                    <Button variant="outline" size="sm" onClick={() => navigate("/customer/quotations")} className="text-xs">View All Quotations</Button>
                </div>
            </div>
        );
    }

    const isPending = quotation.status === "SENT" && !quotation.converted_to_job_id;
    const isAccepted = quotation.status === "ACCEPTED";
    const isRejected = quotation.status === "REJECTED";
    const isExpired = quotation.status === "EXPIRED";
    const isConverted = !!quotation.converted_to_job_id;
    const items = quotation.items || [];

    return (
        <div className="space-y-4 mx-auto pb-12">
            <div className="flex items-center justify-between">
                <button onClick={() => navigate("/customer/quotations")} className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors">
                    <ChevronLeft className="w-4 h-4" />Back to Quotations
                </button>
                <div className="flex items-center gap-2">
                    <QuotationStatusBadge status={quotation.status} convertedToJobId={quotation.converted_to_job_id}/>
                </div>
            </div>
            {isPending && (
                <div className="p-4 sm:p-5 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-lg shadow-amber-950/20">
                    <div className="flex items-start gap-3">
                        <div className="w-8 h-8 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center flex-shrink-0 mt-0.5"><Clock className="w-4 h-4" /></div>
                        <div className="space-y-0.5">
                            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Quotation Awaiting Your Approval</h3>
                            <p className="text-xs text-amber-200/80">Please review the scope of work and cost breakdown below. You can accept or reject this estimate.</p>
                        </div>
                    </div>
                    <div className="flex items-center gap-2 self-end sm:self-center flex-shrink-0">
                        <Button variant="primary" size="sm" onClick={() => setShowAcceptModal(true)}
                            className="bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs flex items-center gap-1.5 shadow-md shadow-emerald-600/30"
                        >
                            <Check className="w-4 h-4" />Accept Quotation
                        </Button>
                        <Button variant="outline" size="sm" onClick={() => setShowRejectModal(true)}
                            className="border-rose-500/30 text-rose-700 dark:text-rose-300 hover:bg-rose-500/10 hover:border-rose-500/60 font-semibold text-xs flex items-center gap-1.5"
                        >
                            <X className="w-4 h-4" />Reject
                        </Button>
                    </div>
                </div>
            )}
            {isConverted && (
                <div className="p-4 sm:p-5 rounded-2xl bg-indigo-500/10 border border-indigo-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-lg">
                    <div className="flex items-start gap-3">
                        <div className="w-8 h-8 rounded-xl bg-indigo-500/20 text-indigo-400 flex items-center justify-center flex-shrink-0 mt-0.5"><Wrench className="w-4 h-4" /></div>
                        <div className="space-y-0.5">
                            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Converted to Active Service Job</h3>
                            <p className="text-xs text-indigo-200/80">
                                A service dispatch job has been scheduled from this accepted quotation (Job #{quotation.linked_job_number || "N/A"}).
                            </p>
                        </div>
                    </div>
                    {quotation.linked_job_id && (
                        <Button variant="primary" size="sm"
                            onClick={() =>
                                navigate(`/customer/jobs/${quotation.linked_job_id}`)
                            }
                            className="self-end sm:self-center flex items-center gap-1.5 text-xs bg-indigo-600 hover:bg-indigo-500"
                        >
                            View Job Details
                            <ArrowRight className="w-3.5 h-3.5" />
                        </Button>
                    )}
                </div>
            )}
            {isAccepted && !isConverted && (
                <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center gap-3 text-xs text-emerald-300">
                    <CheckCircle2 className="w-5 h-5 text-emerald-700 dark:text-emerald-300 flex-shrink-0" />
                    <div>
                        <strong className="font-bold text-slate-900 dark:text-white block text-sm">Quotation Accepted</strong>
                        <span>Accepted on {formatDate(quotation.accepted_at)}. Your service provider is preparing the dispatch schedule.</span>
                    </div>
                </div>
            )}
            {isRejected && (
                <div className="p-4 sm:p-5 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/70 space-y-2 text-xs">
                    <div className="flex items-center gap-2 text-rose-700 dark:text-rose-300 font-bold text-sm">
                        <XCircle className="w-5 h-5 flex-shrink-0" />
                        <span>Quotation Rejected</span>
                    </div>
                    <p className="text-slate-700 dark:text-slate-200">Rejected on {formatDate(quotation.rejected_at)}.</p>
                    {quotation.rejection_reason && (
                        <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-rose-900/40 mt-2">
                            <span className="text-[10px] uppercase tracking-wider font-bold text-rose-700 dark:text-rose-300 block font-mono">Stated Reason:</span>
                            <p className="text-xs text-slate-800 dark:text-slate-100 mt-0.5">{quotation.rejection_reason}</p>
                        </div>
                    )}
                </div>
            )}
            {isExpired && (
                <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                    <Clock className="w-5 h-5 text-slate-500 dark:text-slate-400 flex-shrink-0" />
                    <div>
                        <strong className="font-bold text-slate-800 dark:text-slate-100 block text-sm">Quotation Expired</strong>
                        <span>This proposal expired on {formatDateOnly(quotation.expiry_date)}. Please request a new service quote if required.</span>
                    </div>
                </div>
            )}
            <div className="p-4 sm:p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
                    <div className="space-y-1">
                        <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-bold text-blue-700 dark:text-blue-300">{quotation.quotation_number}</span>
                            <span className="text-slate-600 dark:text-slate-300">•</span>
                            <span className="text-xs text-slate-500 dark:text-slate-400">{quotation.organization_name || "OpsPilot Service Operations"}</span>
                        </div>
                        <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">{quotation.title || "Official Service Estimate"}</h2>
                        {quotation.service_name && (
                            <p className="text-xs text-slate-500 dark:text-slate-400"> Service Trade:{" "}
                                <strong className="text-slate-800 dark:text-slate-100">{quotation.service_name}</strong>
                            </p>
                        )}
                    </div>
                    <div className="text-left sm:text-right space-y-0.5 font-mono">
                        <span className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400 font-bold block">Total Estimate</span>
                        <span className="text-2xl font-extrabold text-slate-900 dark:text-white">{formatCurrency(quotation.total_amount, quotation.currency)}</span>
                    </div>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs pt-1">
                    <div>
                        <span className="text-slate-500 dark:text-slate-400 block font-mono text-[10px] uppercase">Issue Date</span>
                        <span className="text-slate-800 dark:text-slate-100 font-medium">{formatDateOnly(quotation.issue_date || quotation.created_at)}</span>
                    </div>
                    <div>
                        <span className="text-slate-500 dark:text-slate-400 block font-mono text-[10px] uppercase">Valid Until</span>
                        <span className="text-slate-800 dark:text-slate-100 font-medium">{formatDateOnly(quotation.expiry_date) || "30 Days from Issue"}</span>
                    </div>
                    <div>
                        <span className="text-slate-500 dark:text-slate-400 block font-mono text-[10px] uppercase">Currency</span>
                        <span className="text-slate-800 dark:text-slate-100 font-medium">{quotation.currency || "INR"}</span>
                    </div>
                    <div>
                        <span className="text-slate-500 dark:text-slate-400 block font-mono text-[10px] uppercase">Service Request</span>
                        {quotation.request_number ? (
                            <Link to={`/customer/requests/${quotation.request_id}`} className="text-blue-700 dark:text-blue-300 hover:underline font-mono font-medium">
                                {quotation.request_number}
                            </Link>
                        ) : (
                            <span className="text-slate-500 dark:text-slate-400">Direct Quote</span>
                        )}
                    </div>
                </div>
            </div>
            {quotation.request_id && (
                <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <FileText className="w-4 h-4 text-blue-700 dark:text-blue-300" />
                            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 font-mono">Linked Service Request</h3>
                        </div>
                        <Link
                            to={`/customer/requests/${quotation.request_id}`}
                            className="text-xs text-blue-700 dark:text-blue-300 hover:text-blue-700 font-semibold flex items-center gap-1"
                        >
                            View Request Details
                            <ArrowRight className="w-3 h-3" />
                        </Link>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-1">
                        <div>
                            <span className="text-slate-500 dark:text-slate-400 block text-[11px]">Request Number:</span>
                            <span className="text-slate-900 dark:text-white font-mono font-semibold">{quotation.request_number}</span>
                            {quotation.request_title && (
                                <p className="text-slate-700 dark:text-slate-200 mt-1">{quotation.request_title}</p>
                            )}
                        </div>
                        <div>
                            {quotation.customer_address && (
                                <div className="space-y-1">
                                    <span className="text-slate-500 dark:text-slate-400 block text-[11px] flex items-center gap-1">
                                        <MapPin className="w-3 h-3 text-slate-500 dark:text-slate-400" />Service Location:
                                    </span>
                                    <span className="text-slate-700 dark:text-slate-200">
                                        {quotation.customer_address}
                                        {quotation.customer_city
                                            ? `, ${quotation.customer_city}`
                                            : ""}
                                    </span>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}
            <div className="p-4 sm:p-4 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4 shadow-xl">
                <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
                        <Receipt className="w-4 h-4 text-blue-700 dark:text-blue-300" />Itemized Scope & Pricing
                    </h3>
                    <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                        {items.length} {items.length === 1 ? "item" : "items"}
                    </span>
                </div>
                {items.length === 0 ? (
                    <p className="text-xs text-slate-500 dark:text-slate-400 py-4 text-center">No line items specified.</p>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs border-collapse">
                            <thead>
                                <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400 font-mono uppercase">
                                    <th className="py-2.5 px-3">Type</th>
                                    <th className="py-2.5 px-3">Description</th>
                                    <th className="py-2.5 px-3 text-right">Qty</th>
                                    <th className="py-2.5 px-3 text-right">Rate</th>
                                    <th className="py-2.5 px-3 text-right">Amount</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 font-sans">
                                {items.map((item, idx) => (
                                    <tr key={item.id || idx} className="hover:bg-slate-100/30 transition-colors">
                                        <td className="py-3 px-3 align-top">
                                            <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-mono font-bold uppercase bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700">
                                                {item.item_type || "SERVICE"}
                                            </span>
                                        </td>
                                        <td className="py-3 px-3 align-top">
                                            <p className="text-slate-800 dark:text-slate-100 font-medium">{item.description}</p>
                                        </td>
                                        <td className="py-3 px-3 text-right align-top font-mono text-slate-700 dark:text-slate-200">{item.quantity}</td>
                                        <td className="py-3 px-3 text-right align-top font-mono text-slate-700 dark:text-slate-200">{formatCurrency(item.unit_price, quotation.currency)}</td>
                                        <td className="py-3 px-3 text-right align-top font-mono font-bold text-slate-900 dark:text-white">{formatCurrency(item.total_price, quotation.currency)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
                <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-col items-end space-y-2 text-xs">
                    <div className="w-full sm:w-72 space-y-2 font-mono">
                        <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
                            <span>Subtotal:</span>
                            <span className="text-slate-800 dark:text-slate-100">{formatCurrency(quotation.subtotal, quotation.currency)}</span>
                        </div>
                        {parseFloat(quotation.discount_amount) > 0 && (
                            <div className="flex items-center justify-between text-emerald-700 dark:text-emerald-300">
                                <span>
                                    Discount{" "}
                                    {quotation.discount_type === "PERCENTAGE"
                                        ? `(${quotation.discount_value}%)`
                                        : ""}
                                    :
                                </span>
                                <span> -{" "}
                                    {formatCurrency( quotation.discount_amount, quotation.currency)}
                                </span>
                            </div>
                        )}
                        <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
                            <span>Tax ({parseFloat(quotation.tax_rate) || 18}%):</span>
                            <span className="text-slate-800 dark:text-slate-100">{formatCurrency(quotation.tax_amount, quotation.currency)}</span>
                        </div>
                        <div className="pt-2 border-t border-slate-300 dark:border-slate-700 flex items-center justify-between text-base font-extrabold text-slate-900 dark:text-white">
                            <span>Grand Total:</span>
                            <span className="text-blue-700 dark:text-blue-300">{formatCurrency(quotation.total_amount, quotation.currency)}</span>
                        </div>
                    </div>
                </div>
            </div>
            {(quotation.notes || quotation.customer_notes) && (
                <div className="p-4 sm:p-4 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3 text-xs">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 font-mono flex items-center gap-1.5">
                        <Info className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />Terms & Notes
                    </h3>
                    {quotation.notes && (
                        <div className="space-y-1">
                            <span className="text-[11px] text-slate-500 dark:text-slate-400 font-semibold">Provider Instructions:</span>
                            <p className="text-slate-700 dark:text-slate-200 whitespace-pre-line leading-relaxed">{quotation.notes}</p>
                        </div>
                    )}
                    {quotation.customer_notes && (
                        <div className="space-y-1 pt-2 border-t border-slate-200 dark:border-slate-800">
                            <span className="text-[11px] text-emerald-700 dark:text-emerald-300 font-semibold">Your Acceptance Notes:</span>
                            <p className="text-slate-700 dark:text-slate-200 whitespace-pre-line">{quotation.customer_notes}</p>
                        </div>
                    )}
                </div>
            )}
            {isPending && (
                <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4">
                    <p className="text-xs text-slate-500 dark:text-slate-400">Ready to proceed? Accepting this quotation authorizes the business to schedule and dispatch your service.</p>
                    <div className="flex items-center gap-2.5 w-full sm:w-auto">
                        <Button variant="primary" size="md" onClick={() => setShowAcceptModal(true)}
                            className="flex-1 sm:flex-initial bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs flex items-center justify-center gap-1.5 shadow-lg shadow-emerald-600/30 px-5"
                        >
                            <Check className="w-4 h-4" />Accept Quotation
                        </Button>
                        <Button variant="outline" size="md" onClick={() => setShowRejectModal(true)}
                            className="flex-1 sm:flex-initial border-rose-500/30 text-rose-700 dark:text-rose-300 hover:bg-rose-500/10 hover:border-rose-500/60 font-semibold text-xs flex items-center justify-center gap-1.5 px-4"
                        >
                            <X className="w-4 h-4" />Reject
                        </Button>
                    </div>
                </div>
            )}
            <Modal isOpen={showAcceptModal} onClose={() => !acceptLoading && setShowAcceptModal(false)} title="Accept Quotation">
                <div className="space-y-4 text-left">
                    <p className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed">Are you sure you want to accept quotation{" "}
                        <strong className="text-slate-900 dark:text-white font-mono">{quotation.quotation_number}</strong>{" "}
                        for{" "}
                        <strong className="text-emerald-700 dark:text-emerald-300 font-mono">{formatCurrency(quotation.total_amount, quotation.currency)}</strong>
                        ?
                    </p>
                    <div className="space-y-1.5">
                        <label className="text-xs font-semibold text-slate-500 dark:text-slate-400">Notes / Scheduling Preferences (Optional):</label>
                        <textarea value={acceptNotes} onChange={(e) => setAcceptNotes(e.target.value)} placeholder="e.g. Please dispatch in the afternoon, or call before arrival..." rows={3}
                            className="w-full p-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-800 dark:text-slate-100 placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                        />
                    </div>
                    {acceptError && (
                        <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/70 text-xs text-rose-700 dark:text-rose-300">{acceptError}</div>
                    )}
                    <div className="flex items-center justify-end gap-2 pt-2">
                        <Button variant="outline" size="sm" disabled={acceptLoading} onClick={() => setShowAcceptModal(false)} className="text-xs">Cancel</Button>
                        <Button variant="primary" size="sm" disabled={acceptLoading} onClick={handleAcceptSubmit} className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs flex items-center gap-1.5">
                            {acceptLoading && <Loader size="sm" />}Confirm & Accept
                        </Button>
                    </div>
                </div>
            </Modal>
            <Modal isOpen={showRejectModal} onClose={() => !rejectLoading && setShowRejectModal(false)} title="Reject Quotation">
                <div className="space-y-4 text-left">
                    <p className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed">Please provide a reason for rejecting quotation{" "}
                        <strong className="text-slate-900 dark:text-white font-mono">{quotation.quotation_number}</strong>
                        .
                    </p>
                    <div className="space-y-1.5">
                        <label className="text-xs font-semibold text-slate-500 dark:text-slate-400">Reason for rejection <span className="text-rose-700 dark:text-rose-300">*</span></label>
                        <textarea value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} placeholder="e.g. Price is too high, scope needs adjustment, or no longer needed..." rows={4}
                            className="w-full p-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-800 dark:text-slate-100 placeholder-slate-500 focus:outline-none focus:border-rose-500"
                        />
                    </div>
                    {rejectError && (
                        <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/70 text-xs text-rose-700 dark:text-rose-300">{rejectError}</div>
                    )}
                    <div className="flex items-center justify-end gap-2 pt-2">
                        <Button variant="outline" size="sm" disabled={rejectLoading} onClick={() => setShowRejectModal(false)} className="text-xs">Cancel</Button>
                        <Button variant="danger" size="sm" disabled={rejectLoading || !rejectReason.trim()} onClick={handleRejectSubmit}
                            className="bg-rose-600 hover:bg-rose-500 text-white text-xs flex items-center gap-1.5"
                        >
                            {rejectLoading && <Loader size="sm" />}Reject Quotation
                        </Button>
                    </div>
                </div>
            </Modal>
        </div>
    );
};

export default CustomerQuotationDetails;
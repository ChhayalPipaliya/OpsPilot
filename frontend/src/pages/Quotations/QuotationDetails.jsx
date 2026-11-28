import React, { useState, useEffect } from "react";
import { useParams, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeft, Send, CheckCircle2, XCircle, Printer, Wrench, Receipt, Clock, AlertCircle, Building2, Phone, Mail } from "lucide-react";
import { quotationService } from "../../services/quotationService";
import { Button } from "../../components/ui/Button";
import { Card, Loader, Alert } from "../../components/ui";
import { useAuth } from "../../context/AuthContext";

export const QuotationDetails = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const shouldOpenConvert = searchParams.get("convert") === "job";
    const { organization } = useAuth();
    const [quotation, setQuotation] = useState(null);
    const [loading, setLoading] = useState(true);
    const [actionLoading, setActionLoading] = useState(false);
    const [error, setError] = useState(null);
    const [successMessage, setSuccessMessage] = useState(null);
    const [isConvertModalOpen, setIsConvertModalOpen] = useState(shouldOpenConvert);
    const [isAcceptModalOpen, setIsAcceptModalOpen] = useState(false);
    const [isRejectModalOpen, setIsRejectModalOpen] = useState(false);
    const [technicians, setTechnicians] = useState([]);
    const [selectedTechId, setSelectedTechId] = useState("");
    const [scheduledAt, setScheduledAt] = useState("");
    const [convertNotes, setConvertNotes] = useState("");
    const [approvalNotes, setApprovalNotes] = useState("");
    const [rejectionReason, setRejectionReason] = useState("");

    const fetchQuotation = async () => {
        try {
            setLoading(true);
            setError(null);
            const res = await quotationService.getQuotationById(id);
            setQuotation(res?.data?.data || res?.data);
        } catch (err) {
            setError(
                err.response?.data?.message || err.message || "Failed to load quotation details.",
            );
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchQuotation();
    }, [id]);

    const handleSend = async () => {
        try {
            setActionLoading(true);
            setError(null);
            await quotationService.sendQuotation(id);
            setSuccessMessage("Quotation sent to customer successfully.");
            await fetchQuotation();
        } catch (err) {
            setError(
                err.response?.data?.message || err.message || "Failed to send quotation.",
            );
        } finally {
            setActionLoading(false);
        }
    };

    const handleAccept = async () => {
        try {
            setActionLoading(true);
            setError(null);
            await quotationService.acceptQuotation(id, { notes: approvalNotes });
            setIsAcceptModalOpen(false);
            setSuccessMessage("Quotation accepted successfully.");
            await fetchQuotation();
        } catch (err) {
            setError(
                err.response?.data?.message || err.message || "Failed to accept quotation.",
            );
        } finally {
            setActionLoading(false);
        }
    };

    const handleReject = async () => {
        try {
            setActionLoading(true);
            setError(null);
            await quotationService.rejectQuotation(id, { reason: rejectionReason });
            setIsRejectModalOpen(false);
            setSuccessMessage("Quotation marked as rejected.");
            await fetchQuotation();
        } catch (err) {
            setError(
                err.response?.data?.message || err.message || "Failed to reject quotation.",
            );
        } finally {
            setActionLoading(false);
        }
    };

    const handleConvertToJob = async () => {
        try {
            setActionLoading(true);
            setError(null);
            const res = await quotationService.convertToJob(id, {
                technicianId: selectedTechId || undefined,
                scheduledAt: scheduledAt || undefined,
                internalNotes: convertNotes || undefined,
            });
            const createdJob = res?.data?.data || res?.data;
            setIsConvertModalOpen(false);
            navigate(`/jobs/${createdJob.id}`);
        } catch (err) {
            setError(
                err.response?.data?.message || err.message || "Failed to convert quotation to job.",
            );
        } finally {
            setActionLoading(false);
        }
    };

    const handleConvertToInvoice = async () => {
        try {
            setActionLoading(true);
            setError(null);
            const res = await quotationService.convertToInvoice(id);
            const invoice = res?.data?.data || res?.data;
            navigate(`/invoices/${invoice.id}`);
        } catch (err) {
            setError(
                err.response?.data?.message || err.message || "Failed to generate invoice.",
            );
        } finally {
            setActionLoading(false);
        }
    };

    const getStatusBadge = (status) => {
        switch (status) {
            case "DRAFT":
                return (
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 px-3 py-1 rounded-full">
                        <Clock className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />Draft
                    </span>
                );
            case "SENT":
                return (
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800/70 px-3 py-1 rounded-full">
                        <Send className="w-3.5 h-3.5" />Awaiting Customer Approval
                    </span>
                );
            case "ACCEPTED":
                return (
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/70 px-3 py-1 rounded-full">
                        <CheckCircle2 className="w-3.5 h-3.5" />Approved / Accepted
                    </span>
                );
            case "REJECTED":
                return (
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/70 px-3 py-1 rounded-full">
                        <XCircle className="w-3.5 h-3.5" />Rejected
                    </span>
                );
            case "EXPIRED":
                return (
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-3 py-1 rounded-full">
                        <AlertCircle className="w-3.5 h-3.5" />Expired
                    </span>
                );
            default:
                return <span>{status}</span>;
        }
    };

    if (loading) {
        return (
            <div className="min-h-[75vh] flex flex-col items-center justify-center space-y-3">
                <Loader size="lg" />
                <p className="text-xs text-slate-500 dark:text-slate-400">Loading estimate details...</p>
            </div>
        );
    }

    if (!quotation) {
        return (
            <div className="max-w-4xl mx-auto px-4 pt-8 text-center">
                <Alert type="error" message="Quotation not found." />
                <Button variant="secondary" onClick={() => navigate("/quotations")} className="mt-4 text-xs">Back to Quotations</Button>
            </div>
        );
    }

    const items = quotation.items || [];
    return (
        <div className="mx-auto px-4 sm:px-6 py-8 space-y-4 text-left">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
                <div className="flex items-center gap-3">
                    <Button variant="ghost" size="sm" onClick={() => navigate("/quotations")} className="text-xs text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white -ml-2">
                        <ArrowLeft className="w-4 h-4 mr-1" />Quotations
                    </Button>
                    <span className="text-slate-700 dark:text-slate-200">|</span>
                    <span className="font-mono text-sm font-bold text-blue-700 dark:text-blue-300">{quotation.quotation_number}</span>
                    {getStatusBadge(quotation.status)}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    <Button variant="secondary" size="sm" onClick={() => window.print()} className="text-xs flex items-center gap-1.5 border-slate-200 dark:border-slate-800">
                        <Printer className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />Print / PDF
                    </Button>
                    {quotation.status === "DRAFT" && (
                        <Button variant="primary" size="sm" disabled={actionLoading} onClick={handleSend} className="text-xs flex items-center gap-1.5 shadow-md shadow-blue-600/20">
                            <Send className="w-3.5 h-3.5" />Send to Customer
                        </Button>
                    )}
                    {quotation.status === "SENT" && (
                        <>
                            <Button variant="primary" size="sm" disabled={actionLoading} onClick={() => setIsAcceptModalOpen(true)} className="text-xs flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-white">
                                <CheckCircle2 className="w-3.5 h-3.5" />Customer Approve
                            </Button>
                            <Button variant="secondary" size="sm" disabled={actionLoading} onClick={() => setIsRejectModalOpen(true)} className="text-xs flex items-center gap-1.5 text-rose-700 dark:text-rose-300 hover:bg-rose-50 border-rose-900/30">
                                <XCircle className="w-3.5 h-3.5" />Reject
                            </Button>
                        </>
                    )}
                    {quotation.status === "ACCEPTED" && (
                        <>
                            {!quotation.converted_to_job_id ? (
                                <Button variant="primary" size="sm" disabled={actionLoading} onClick={() => setIsConvertModalOpen(true)} className="text-xs flex items-center gap-1.5 bg-blue-600 hover:bg-blue-500 shadow-md shadow-blue-600/20">
                                    <Wrench className="w-3.5 h-3.5" />Convert to Dispatched Job
                                </Button>
                            ) : (
                                <Button variant="outline" size="sm" className="text-xs border-emerald-500/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/10 flex items-center gap-1.5"
                                    onClick={() => navigate(`/jobs/${quotation.linked_job_id || quotation.converted_to_job_id}`)}
                                >
                                    <Wrench className="w-3.5 h-3.5" />View Job {quotation.linked_job_number}
                                </Button>
                            )}
                            {!quotation.converted_to_invoice_id ? (
                                <Button variant="secondary" size="sm" disabled={actionLoading} onClick={handleConvertToInvoice} className="text-xs flex items-center gap-1.5 border-slate-300 dark:border-slate-700">
                                    <Receipt className="w-3.5 h-3.5 text-purple-700" />Generate Invoice
                                </Button>
                            ) : (
                                <Button variant="outline" size="sm" className="text-xs border-purple-500/40 text-purple-700 hover:bg-purple-500/10 flex items-center gap-1.5"
                                    onClick={() => navigate(`/invoices/${quotation.linked_invoice_id || quotation.converted_to_invoice_id}`)}
                                >
                                    <Receipt className="w-3.5 h-3.5" />View Invoice {quotation.linked_invoice_number}
                                </Button>
                            )}
                        </>
                    )}
                </div>
            </div>
            {error && <Alert type="error" message={error} />}
            {successMessage && <Alert type="success" message={successMessage} />}
            <Card className="p-5 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 space-y-5 shadow-2xl">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-6">
                    <div>
                        <div className="flex items-center gap-2">
                            <span className="p-2 rounded-xl bg-blue-500/10 text-blue-400"><Building2 className="w-5 h-5" /></span>
                            <div>
                                <h2 className="text-base font-bold text-slate-900 dark:text-white leading-tight">{organization?.name || "OpsPilot Services"}</h2>
                                <span className="text-[11px] text-slate-500 dark:text-slate-400">Official Cost Estimate & Commercial Quotation</span>
                            </div>
                        </div>
                        <div className="mt-4 space-y-1">
                            <h1 className="text-xl font-extrabold text-slate-900 dark:text-white tracking-tight">{quotation.title}</h1>
                            {quotation.request_number && (
                                <p className="text-xs text-slate-500 dark:text-slate-400">Service Request:{" "}
                                    <span className="text-purple-700 font-mono font-medium">{quotation.request_number}</span>
                                </p>
                            )}
                        </div>
                    </div>
                    <div className="text-right sm:border-l sm:border-slate-200 sm:pl-6 space-y-1.5 text-xs">
                        <div>
                            <span className="text-slate-500 dark:text-slate-400 text-[10px] uppercase font-bold block">Quotation No</span>
                            <span className="font-mono font-extrabold text-blue-700 dark:text-blue-300 text-sm">{quotation.quotation_number}</span>
                        </div>
                        <div>
                            <span className="text-slate-500 dark:text-slate-400 text-[10px] uppercase font-bold block">Issue Date</span>
                            <span className="text-slate-700 dark:text-slate-200">
                                {new Date(
                                    quotation.issue_date || quotation.created_at,
                                ).toLocaleDateString()}
                            </span>
                        </div>
                        {quotation.expiry_date && (
                            <div>
                                <span className="text-slate-500 dark:text-slate-400 text-[10px] uppercase font-bold block">Valid Until</span>
                                <span className="text-amber-800 dark:text-amber-300 font-medium">{new Date(quotation.expiry_date).toLocaleDateString()}</span>
                            </div>
                        )}
                    </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs">
                    <div>
                        <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider block mb-1">Customer Details</span>
                        <div className="font-bold text-slate-900 dark:text-white text-sm">{quotation.customer_name}</div>
                        {quotation.customer_phone && (
                            <div className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400 mt-1">
                                <Phone className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />{quotation.customer_phone}
                            </div>
                        )}
                        {quotation.customer_email && (
                            <div className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400 mt-0.5">
                                <Mail className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />{quotation.customer_email}
                            </div>
                        )}
                    </div>
                    <div>
                        <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider block mb-1">Service Address</span>
                        <div className="text-slate-700 dark:text-slate-200 leading-relaxed">
                            {quotation.customer_address || "On-site service address provided upon job scheduling"}
                            {quotation.customer_city ? `, ${quotation.customer_city}` : ""}
                        </div>
                    </div>
                </div>
                <div className="space-y-2">
                    <h3 className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Itemized Scope & Pricing</h3>
                    <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                        <table className="w-full text-left text-xs">
                            <thead>
                                <tr className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400 tracking-wider">
                                    <th className="py-3 px-4 w-12">#</th>
                                    <th className="py-3 px-4">Item & Description</th>
                                    <th className="py-3 px-4 w-28">Type</th>
                                    <th className="py-3 px-4 w-24 text-right">Qty</th>
                                    <th className="py-3 px-4 w-28 text-right">Unit Price</th>
                                    <th className="py-3 px-4 w-32 text-right">Line Total</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-slate-700 dark:text-slate-200">
                                {items.map((it, idx) => (
                                    <tr key={it.id || idx} className="hover:bg-slate-850/20">
                                        <td className="py-3 px-4 font-mono text-slate-500 dark:text-slate-400">{idx + 1}</td>
                                        <td className="py-3 px-4 font-medium text-slate-900 dark:text-white">{it.description}</td>
                                        <td className="py-3 px-4">
                                            <span className="inline-block px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200">{it.item_type || it.itemType}</span>
                                        </td>
                                        <td className="py-3 px-4 text-right font-mono">{parseFloat(it.quantity)}</td>
                                        <td className="py-3 px-4 text-right font-mono">₹{parseFloat(it.unit_price).toFixed(2)}</td>
                                        <td className="py-3 px-4 text-right font-mono font-bold text-emerald-700 dark:text-emerald-300">₹{parseFloat(it.total_price).toFixed(2)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
                <div className="flex flex-col sm:flex-row justify-between items-start gap-4 pt-4 border-t border-slate-200 dark:border-slate-800">
                    <div className="flex-1 space-y-2 text-xs text-slate-500 dark:text-slate-400">
                        {quotation.notes && (
                            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                                <span className="font-bold text-slate-700 dark:text-slate-200 block mb-1">Commercial Notes & Terms:</span>
                                <p className="whitespace-pre-line leading-relaxed">{quotation.notes}</p>
                            </div>
                        )}
                        {quotation.rejection_reason && (
                            <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-900/50 text-rose-700 dark:text-rose-300">
                                <span className="font-bold block mb-1">Rejection Reason:</span>
                                <p>{quotation.rejection_reason}</p>
                            </div>
                        )}
                    </div>
                    <div className="w-full sm:w-80 p-4 rounded-xl bg-white/70 border border-slate-200 dark:border-slate-800 space-y-2.5 text-xs">
                        <div className="flex justify-between text-slate-500 dark:text-slate-400">
                            <span>Subtotal</span>
                            <span className="font-mono text-slate-800 dark:text-slate-100">₹{parseFloat(quotation.subtotal).toFixed(2)}</span>
                        </div>
                        {parseFloat(quotation.discount_amount) > 0 && (
                            <div className="flex justify-between text-rose-700 dark:text-rose-300">
                                <span>
                                    Discount (
                                        {quotation.discount_type === "PERCENTAGE" ? `${quotation.discount_value}%` : "Fixed"}
                                    )
                                </span>
                                <span className="font-mono">-₹{parseFloat(quotation.discount_amount).toFixed(2)}</span>
                            </div>
                        )}
                        <div className="flex justify-between text-slate-500 dark:text-slate-400">
                            <span>GST ({quotation.tax_rate}%)</span>
                            <span className="font-mono text-slate-800 dark:text-slate-100">+₹{parseFloat(quotation.tax_amount).toFixed(2)}</span>
                        </div>
                        <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-between items-baseline">
                            <span className="text-sm font-bold text-slate-900 dark:text-white">Grand Total</span>
                            <span className="text-xl font-extrabold text-emerald-700 dark:text-emerald-300 font-mono">₹{parseFloat(quotation.total_amount).toFixed(2)}</span>
                        </div>
                    </div>
                </div>
            </Card>
            {isConvertModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-50 dark:bg-slate-950 backdrop-blur-xs">
                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-md w-full p-4 space-y-4 shadow-2xl">
                        <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
                            <Wrench className="w-5 h-5 text-blue-700 dark:text-blue-300" />
                            <h3 className="text-base font-bold text-slate-900 dark:text-white">Convert to Dispatched Job</h3>
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400">This will create an active job in the dispatch center referencing Quote{" "}
                            <strong className="text-blue-700 dark:text-blue-300 font-mono">{quotation.quotation_number}</strong>.
                        </p>
                        <div className="space-y-3 text-xs">
                            <div>
                                <label className="block text-slate-700 dark:text-slate-200 font-medium mb-1">Scheduled Date & Time (Optional)</label>
                                <input type="datetime-local" value={scheduledAt} onChange={(e) => setScheduledAt(e.target.value)} className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"/>
                            </div>
                            <div>
                                <label className="block text-slate-700 dark:text-slate-200 font-medium mb-1">Internal Instructions for Tech</label>
                                <textarea rows={2} placeholder="Special instructions or gate pass details..." value={convertNotes} onChange={(e) => setConvertNotes(e.target.value)} className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"/>
                            </div>
                        </div>
                        <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                            <Button variant="secondary" size="sm" onClick={() => setIsConvertModalOpen(false)} >Cancel</Button>
                            <Button variant="primary" size="sm" disabled={actionLoading} onClick={handleConvertToJob} className="bg-blue-600 hover:bg-blue-500">Dispatch Job Now</Button>
                        </div>
                    </div>
                </div>
            )}
            {isAcceptModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-50 dark:bg-slate-950 backdrop-blur-xs">
                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-md w-full p-4 space-y-4 shadow-2xl">
                        <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
                            <CheckCircle2 className="w-5 h-5 text-emerald-700 dark:text-emerald-300" />
                            <h3 className="text-base font-bold text-slate-900 dark:text-white">Record Customer Acceptance</h3>
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400">Confirm that the customer has reviewed and agreed to the quoted scope of ₹{parseFloat(quotation.total_amount).toFixed(2)}.</p>
                        <div className="space-y-3 text-xs">
                            <div>
                                <label className="block text-slate-700 dark:text-slate-200 font-medium mb-1">Customer Approval Notes / PO Reference (Optional)</label>
                                <textarea rows={2} placeholder="Approved via email / WhatsApp on..." value={approvalNotes} onChange={(e) => setApprovalNotes(e.target.value)} className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"/>
                            </div>
                        </div>
                        <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                            <Button variant="secondary" size="sm" onClick={() => setIsAcceptModalOpen(false)}>Cancel</Button>
                            <Button variant="primary" size="sm" disabled={actionLoading} onClick={handleAccept} className="bg-emerald-600 hover:bg-emerald-500">Confirm Approval</Button>
                        </div>
                    </div>
                </div>
            )}
            {isRejectModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-50 dark:bg-slate-950 backdrop-blur-xs">
                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-md w-full p-4 space-y-4 shadow-2xl">
                        <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
                            <XCircle className="w-5 h-5 text-rose-700 dark:text-rose-300" />
                            <h3 className="text-base font-bold text-slate-900 dark:text-white">Record Customer Rejection</h3>
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400">Mark this quotation as rejected. You can specify feedback or reasons below.</p>
                        <div className="space-y-3 text-xs">
                            <div>
                                <label className="block text-slate-700 dark:text-slate-200 font-medium mb-1">Rejection Reason</label>
                                <textarea rows={2} placeholder="Customer found price too high / opted for alternative..." value={rejectionReason} onChange={(e) => setRejectionReason(e.target.value)} className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"/>
                            </div>
                        </div>
                        <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                            <Button variant="secondary" size="sm" onClick={() => setIsRejectModalOpen(false)}>Cancel</Button>
                            <Button variant="primary" size="sm" disabled={actionLoading} onClick={handleReject} className="bg-rose-600 hover:bg-rose-500">Confirm Rejection</Button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default QuotationDetails;
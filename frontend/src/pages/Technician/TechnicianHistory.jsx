import React, { useState, useEffect } from "react";
import { CheckCircle2, FileText, Search, ShieldCheck, Receipt, Clock, XCircle, Paperclip } from "lucide-react";
import technicianService from "../../services/technicianService";
import { expenseService } from "../../services/expenseService";
import { Badge, Loader, Alert, Button, Modal } from "../../components/ui";
import { ServiceReportModal } from "../../components/serviceReport/ServiceReportModal";

export const TechnicianHistory = () => {
    const [activeTab, setActiveTab] = useState("jobs");
    const [jobs, setJobs] = useState([]);
    const [loadingJobs, setLoadingJobs] = useState(true);
    const [searchTerm, setSearchTerm] = useState("");
    const [selectedReport, setSelectedReport] = useState(null);
    const [reportLoading, setReportLoading] = useState(false);
    const [modalOpen, setModalOpen] = useState(false);
    const [expenses, setExpenses] = useState([]);
    const [loadingExpenses, setLoadingExpenses] = useState(false);
    const [receiptPreviewUrl, setReceiptPreviewUrl] = useState(null);
    const [error, setError] = useState(null);

    const fetchCompletedJobs = async () => {
        try {
            setLoadingJobs(true);
            setError(null);
            const res = await technicianService.getTechnicianJobs({ tab: "ALL" });
            const rawData = res?.data;
            const allJobs = Array.isArray(rawData?.jobs) ? rawData.jobs : (Array.isArray(rawData) ? rawData : []);
            setJobs(allJobs.filter((j) => j.status === "COMPLETED"));
        } catch (err) {
            setError(err.message || "Failed to fetch job history.");
        } finally {
            setLoadingJobs(false);
        }
    };

    const fetchExpenses = async () => {
        try {
            setLoadingExpenses(true);
            setError(null);
            const res = await expenseService.listExpenses({ limit: 50 });
            setExpenses(res?.data || res?.items || []);
        } catch (err) {
            setError(err.response?.data?.message || err.message || "Failed to fetch expense claims.");
        } finally {
            setLoadingExpenses(false);
        }
    };

    useEffect(() => {
        if (activeTab === "jobs") {
            fetchCompletedJobs();
        } else {
            fetchExpenses();
        }
    }, [activeTab]);

    const handleViewReport = async (jobId) => {
        try {
            setReportLoading(true);
            const res = await technicianService.getServiceReport(jobId);
            setSelectedReport(res?.data);
            setModalOpen(true);
        } catch (err) {
            alert(err.message || "Could not load service report.");
        } finally {
            setReportLoading(false);
        }
    };

    const filteredJobs = jobs.filter(
        (j) =>
            j.title?.toLowerCase().includes(searchTerm.toLowerCase()) ||
            j.customer_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
            j.job_number?.toLowerCase().includes(searchTerm.toLowerCase()),
    );

    return (
        <div className="space-y-4">
            <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight">History & Claims</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">View completed service orders and track field expense claim status.</p>
            </div>
            <div className="flex bg-white dark:bg-slate-900 p-1 rounded-xl border border-slate-200 dark:border-slate-800 text-xs">
                <button type="button" onClick={() => setActiveTab("jobs")}
                    className={`flex-1 py-2 font-semibold rounded-lg transition-all flex items-center justify-center gap-2 ${
                        activeTab === "jobs" ? "bg-blue-600 text-white shadow-sm" : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                    }`}
                >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Completed Jobs
                </button>
                <button type="button" onClick={() => setActiveTab("expenses")}
                    className={`flex-1 py-2 font-semibold rounded-lg transition-all flex items-center justify-center gap-2 ${
                        activeTab === "expenses" ? "bg-blue-600 text-white shadow-sm" : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                    }`}
                >
                    <Receipt className="w-3.5 h-3.5" />
                    My Expense Claims
                </button>
            </div>
            {error && (
                <Alert variant="error" onClose={() => setError(null)}>{error}</Alert>
            )}
            {activeTab === "jobs" && (
                <>
                    <div className="relative">
                        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500 dark:text-slate-400" />
                        <input type="text" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} placeholder="Search history by job # or client..."
                            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-900 dark:text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 transition-colors"
                        />
                    </div>
                    {loadingJobs ? (
                        <div className="flex flex-col items-center justify-center py-10">
                            <Loader size="md" />
                            <span className="mt-3 text-xs text-slate-500 dark:text-slate-400 font-mono">Loading completed jobs...</span>
                        </div>
                    ) : filteredJobs.length === 0 ? (
                        <div className="p-10 text-center bg-slate-50 dark:bg-slate-950 rounded-2xl border border-slate-200 dark:border-slate-800">
                            <CheckCircle2 className="w-8 h-8 text-slate-600 dark:text-slate-300 mx-auto mb-2" />
                            <h4 className="text-sm font-semibold text-slate-900 dark:text-white">No completed jobs yet</h4>
                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Jobs marked COMPLETED will appear here with audited reports.</p>
                        </div>
                    ) : (
                        <div className="space-y-3">
                            {filteredJobs.map((job) => (
                                <div key={job.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-sm space-y-3">
                                    <div className="flex items-start justify-between gap-2">
                                        <div className="flex items-center gap-2">
                                            <span className="text-[11px] font-mono text-blue-700 dark:text-blue-300 font-bold">{job.job_number || "JOB"}</span>
                                            <Badge variant="emerald" icon={ShieldCheck}>OTP Verified</Badge>
                                        </div>
                                        <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                                            {job.completed_at ? new Date(job.completed_at).toLocaleDateString() : "Completed"}
                                        </span>
                                    </div>
                                    <div>
                                        <h3 className="text-sm font-bold text-slate-900 dark:text-white">{job.title}</h3>
                                        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                                            {job.customer_name && (
                                                <span className="text-slate-700 dark:text-slate-200 font-medium">{job.customer_name}</span>
                                            )}
                                            {job.asset_name && (
                                                <span className="text-blue-700 dark:text-blue-300 font-mono text-[11px]">• {job.asset_name}</span>
                                            )}
                                        </div>
                                    </div>
                                    <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
                                        <span className="text-[11px] text-emerald-700 dark:text-emerald-300 font-semibold flex items-center gap-1">
                                            <CheckCircle2 className="w-3.5 h-3.5" />Service Record Closed
                                        </span>
                                        <Button variant="outline" size="sm" disabled={reportLoading} onClick={() => handleViewReport(job.id)} className="text-xs py-1.5 px-3 flex items-center gap-1.5 touch-manipulation">
                                            <FileText className="w-3.5 h-3.5 text-blue-700 dark:text-blue-300" />
                                            <span>View Proof Report</span>
                                        </Button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </>
            )}
            {activeTab === "expenses" && (
                <>
                    {loadingExpenses ? (
                        <div className="flex flex-col items-center justify-center py-10">
                            <Loader size="md" />
                            <span className="mt-3 text-xs text-slate-500 dark:text-slate-400 font-mono">Loading claims...</span>
                        </div>
                    ) : expenses.length === 0 ? (
                        <div className="p-10 text-center bg-slate-50 dark:bg-slate-950 rounded-2xl border border-slate-200 dark:border-slate-800">
                            <Receipt className="w-8 h-8 text-slate-600 dark:text-slate-300 mx-auto mb-2" />
                            <h4 className="text-sm font-semibold text-slate-900 dark:text-white">No expense claims</h4>
                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Expenses submitted during field jobs will appear here with live approval status.</p>
                        </div>
                    ) : (
                        <div className="space-y-3">
                            {expenses.map((exp) => {
                                const isPending = exp.status === "PENDING";
                                const isApproved = exp.status === "APPROVED";
                                const isRejected = exp.status === "REJECTED";

                                return (
                                    <div key={exp.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-sm space-y-2.5">
                                        <div className="flex items-start justify-between gap-2">
                                            <div>
                                                <span className="text-xs font-semibold text-slate-900 dark:text-white">
                                                    {exp.categoryName || exp.category_name || "General Expense"}
                                                </span>
                                                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                                    {new Date(exp.expenseDate || exp.expense_date).toLocaleDateString()}
                                                </div>
                                            </div>
                                            <div className="text-right">
                                                <span className="font-mono text-sm font-bold text-slate-900 dark:text-white block">
                                                    ₹{parseFloat(exp.amount).toFixed(2)}
                                                </span>
                                                {isPending && (
                                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800/70">
                                                        <Clock className="w-2.5 h-2.5" /> Pending Review
                                                    </span>
                                                )}
                                                {isApproved && (
                                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/70">
                                                        <CheckCircle2 className="w-2.5 h-2.5" /> Approved
                                                    </span>
                                                )}
                                                {isRejected && (
                                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-red-50 dark:bg-red-950/50 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-800/70">
                                                        <XCircle className="w-2.5 h-2.5" /> Rejected
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                        {exp.description && (
                                            <p className="text-xs text-slate-700 dark:text-slate-200">{exp.description}</p>
                                        )}
                                        {isRejected && (exp.rejectionReason || exp.rejection_reason) && (
                                            <div className="p-2.5 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800/70 text-xs text-red-700 dark:text-red-300">
                                                <span className="font-semibold block text-[11px]">Reason for Rejection:</span>
                                                {exp.rejectionReason || exp.rejection_reason}
                                            </div>
                                        )}
                                        <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                                            {exp.receiptMediaUrl || exp.receipt_media_url ? (
                                                <button type="button"
                                                    onClick={() => setReceiptPreviewUrl(exp.receiptMediaUrl || exp.receipt_media_url)}
                                                    className="text-blue-700 dark:text-blue-300 hover:text-blue-700 flex items-center gap-1 font-medium"
                                                >
                                                    <Paperclip className="w-3 h-3" />
                                                    View Receipt Photo
                                                </button>
                                            ) : (
                                                <span className="text-amber-800/90 italic">
                                                    Reason: {exp.noReceiptReason || exp.no_receipt_reason}
                                                </span>
                                            )}
                                            {exp.jobTitle && (
                                                <span className="text-slate-500 dark:text-slate-400 truncate max-w-[150px]">
                                                    Job: {exp.jobTitle}
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </>
            )}
            <ServiceReportModal isOpen={modalOpen} onClose={() => setModalOpen(false)} report={selectedReport}/>
            <Modal isOpen={!!receiptPreviewUrl} onClose={() => setReceiptPreviewUrl(null)} title="Receipt Preview">
                <div className="p-2 flex flex-col items-center">
                    <img src={receiptPreviewUrl} alt="Receipt preview" className="max-h-[70vh] object-contain rounded-lg border border-slate-200 dark:border-slate-800" />
                    <div className="mt-4 flex justify-end w-full">
                        <Button variant="secondary" onClick={() => setReceiptPreviewUrl(null)}>
                            Close
                        </Button>
                    </div>
                </div>
            </Modal>
        </div>
    );
};

export default TechnicianHistory;
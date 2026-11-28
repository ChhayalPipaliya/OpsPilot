import React, { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { ArrowLeft, Clock, Calendar, MapPin, Wrench, FileText, AlertCircle, Activity, RefreshCw, ExternalLink } from "lucide-react";
import { customerPortalService } from "../../services/customerPortalService";
import { Button, Loader } from "../../components/ui";

export const CustomerRequestDetails = () => {
    const { id } = useParams();
    const navigate = useNavigate();

    const [request, setRequest] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    const loadRequest = async () => {
        setLoading(true);
        setError(null);
        try {
            const data = await customerPortalService.getRequestById(id);
            if (data) {
                setRequest(data);
            } else {
                setError("Service request not found or you are not authorized to view it.");
            }
        } catch (err) {
            setError(err.message || "Service request not found.");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadRequest();
    }, [id]);

    const getStatusBadge = (status) => {
        const s = (status || "NEW").toUpperCase();
        switch (s) {
            case "NEW":
                return (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800/70 font-mono">
                        <span className="w-2 h-2 rounded-full bg-blue-400" />New Request
                    </span>
                );
            case "SCHEDULED":
                return (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800/70 font-mono">
                        <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />Scheduled
                    </span>
                );
            case "CONVERTED":
                return (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800/70 font-mono">
                        <span className="w-2 h-2 rounded-full bg-indigo-400" />In Dispatch
                    </span>
                );
            case "COMPLETED":
            case "CLOSED":
                return (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/70 font-mono">
                        <span className="w-2 h-2 rounded-full bg-emerald-400" />Completed
                    </span>
                );
            case "CANCELLED":
                return (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-300 dark:border-slate-700 font-mono">
                        Cancelled
                    </span>
                );
            default:
                return (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 font-mono">{s}</span>
                );
        }
    };

    const formatDate = (dateStr) => {
        if (!dateStr) return "Not specified";
        try {
            return new Date(dateStr).toLocaleString(undefined, {
                year: "numeric",
                month: "short",
                day: "numeric",
                hour: "2-digit",
                minute: "2-digit",
            });
        } catch {
            return dateStr;
        }
    };

    if (loading) {
        return (
            <div className="flex flex-col items-center justify-center min-h-[360px] space-y-3">
                <Loader size="lg" />
                <p className="text-xs text-slate-500 dark:text-slate-400">Loading service request details...</p>
            </div>
        );
    }

    if (error || !request) {
        return (
            <div className="max-w-md mx-auto bg-white dark:bg-slate-900 border border-red-900/40 rounded-2xl p-4 text-center space-y-4 shadow-xl mt-8">
                <div className="w-12 h-12 rounded-xl bg-red-500/10 text-red-400 flex items-center justify-center mx-auto">
                    <AlertCircle className="w-6 h-6" />
                </div>
                <div className="space-y-1">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">Service Request Unavailable</h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{error || "Record does not exist or access is restricted."}</p>
                </div>
                <div className="pt-2 flex justify-center gap-3">
                    <Button variant="secondary" size="sm" onClick={() => navigate("/customer/requests")} className="text-xs">Back to Requests</Button>
                    <Button variant="outline" size="sm" onClick={loadRequest} className="text-xs flex items-center gap-1.5">
                        <RefreshCw className="w-3.5 h-3.5" />Retry
                    </Button>
                </div>
            </div>
        );
    }

    const customData = request.custom_fields_data || {};
    const serviceAddress = customData.serviceAddress || request.customer_address || "Address on file";
    const contactPhone = customData.contactPhone || request.customer_phone;
    const customerNotes = customData.customerNotes;
    const preferredTime = customData.preferredTimeSlot;

    return (
        <div className="space-y-4 mx-auto pb-12">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div className="flex items-center gap-3">
                    <Button variant="outline" size="sm" onClick={() => navigate("/customer/requests")} className="px-2.5 py-1.5 text-xs text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white">
                        <ArrowLeft className="w-3.5 h-3.5 mr-1" />My Requests
                    </Button>
                    <div>
                        <div className="flex items-center gap-2">
                            <span className="font-mono text-sm font-bold text-blue-700 dark:text-blue-300">{request.request_number}</span>
                        </div>
                        <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white font-heading">{request.title}</h1>
                    </div>
                </div>
                <div>{getStatusBadge(request.status)}</div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-4 shadow-xl">
                    <div className="flex items-center gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
                        <div className="p-2 rounded-xl bg-blue-500/10 text-blue-400"><Wrench className="w-4 h-4" /></div>
                        <div>
                            <h2 className="text-sm font-bold text-slate-900 dark:text-white">Service Specifications</h2>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">Catalog item & classification</p>
                        </div>
                    </div>
                    <div className="space-y-3 text-xs">
                        <div>
                            <span className="text-slate-500 dark:text-slate-400 block text-[11px]">Selected Service</span>
                            <span className="text-slate-800 dark:text-slate-100 font-semibold">{request.service_name}</span>
                        </div>
                        {request.category_name && (
                            <div>
                                <span className="text-slate-500 dark:text-slate-400 block text-[11px]">Category</span>
                                <span className="text-slate-700 dark:text-slate-200">{request.category_name}</span>
                            </div>
                        )}
                        <div>
                            <span className="text-slate-500 dark:text-slate-400 block text-[11px]">Priority Level</span>
                            <span className="text-slate-800 dark:text-slate-100 font-mono text-[11px] uppercase">{request.priority || "MEDIUM"}</span>
                        </div>
                        <div>
                            <span className="text-slate-500 dark:text-slate-400 block text-[11px]">Booking Channel</span>
                            <span className="text-blue-700 dark:text-blue-300 font-mono text-[11px]">{request.source || "CUSTOMER_PORTAL"}</span>
                        </div>
                    </div>
                </div>
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-4 shadow-xl">
                    <div className="flex items-center gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
                        <div className="p-2 rounded-xl bg-indigo-500/10 text-indigo-400"><Activity className="w-4 h-4" /></div>
                        <div>
                            <h2 className="text-sm font-bold text-slate-900 dark:text-white">Operations & Dispatch</h2>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">Live work order synchronization</p>
                        </div>
                    </div>
                    <div className="space-y-3 text-xs">
                        <div>
                            <span className="text-slate-500 dark:text-slate-400 block text-[11px]">Request Status</span>
                            <span className="text-slate-800 dark:text-slate-100 font-semibold">{request.status}</span>
                        </div>
                        <div>
                            <span className="text-slate-500 dark:text-slate-400 block text-[11px]">Assigned Job</span>
                            {request.linked_job_number ? (
                                <div className="mt-1 space-y-2">
                                    <div className="flex items-center gap-2">
                                        <span className="font-mono text-xs font-bold text-indigo-700 dark:text-indigo-300">{request.linked_job_number}</span>
                                        <span className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">({request.linked_job_status})</span>
                                    </div>
                                    {request.linked_job_id && (
                                        <Button variant="outline" size="sm"
                                            onClick={() =>
                                                navigate(`/customer/jobs/${request.linked_job_id}`)
                                            }
                                            className="text-[11px] px-2.5 py-1 flex items-center gap-1 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800/70 hover:border-indigo-600"
                                        >
                                            <ExternalLink className="w-3 h-3" />View Job
                                        </Button>
                                    )}
                                </div>
                            ) : (
                                <span className="text-slate-500 dark:text-slate-400 text-[11px]">Pending dispatcher review &amp; assignment</span>
                            )}
                        </div>
                        <div>
                            <span className="text-slate-500 dark:text-slate-400 block text-[11px]">Submitted On</span>
                            <span className="text-slate-700 dark:text-slate-200 font-mono text-[11px]">{formatDate(request.created_at)}</span>
                        </div>
                        <div>
                            <span className="text-slate-500 dark:text-slate-400 block text-[11px]">Last Updated</span>
                            <span className="text-slate-700 dark:text-slate-200 font-mono text-[11px]">{formatDate(request.updated_at)}</span>
                        </div>
                    </div>
                </div>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3 shadow-xl">
                <div className="flex items-center gap-2 pb-2 border-b border-slate-200 dark:border-slate-800">
                    <FileText className="w-4 h-4 text-amber-800 dark:text-amber-300" />
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">Issue Description</h3>
                </div>
                <div className="text-xs text-slate-700 dark:text-slate-200 whitespace-pre-wrap leading-relaxed bg-slate-50 dark:bg-slate-950 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800">
                    {request.description || "No detailed description provided."}
                </div>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-4 shadow-xl">
                <div className="flex items-center gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
                    <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-400"><MapPin className="w-4 h-4" /></div>
                    <div>
                        <h2 className="text-sm font-bold text-slate-900 dark:text-white">Location & Contact Details</h2>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">On-site delivery coordinates</p>
                    </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                    <div>
                        <span className="text-slate-500 dark:text-slate-400 block text-[11px]">Service Delivery Address</span>
                        <span className="text-slate-800 dark:text-slate-100 font-medium mt-0.5 block">{serviceAddress}</span>
                    </div>
                    <div>
                        <span className="text-slate-500 dark:text-slate-400 block text-[11px]">Contact Phone</span>
                        <span className="text-slate-800 dark:text-slate-100 font-mono mt-0.5 block">{contactPhone || "On file"}</span>
                    </div>
                    <div>
                        <span className="text-slate-500 dark:text-slate-400 block text-[11px] flex items-center gap-1"><Calendar className="w-3 h-3 text-slate-500 dark:text-slate-400" /> Preferred Date</span>
                        <span className="text-slate-800 dark:text-slate-100 mt-0.5 block">
                            {request.preferred_date ? new Date(request.preferred_date).toLocaleDateString() : "Flexible"}
                        </span>
                    </div>
                    {preferredTime && (
                        <div>
                            <span className="text-slate-500 dark:text-slate-400 block text-[11px] flex items-center gap-1">
                                <Clock className="w-3 h-3 text-slate-500 dark:text-slate-400" /> Preferred Slot
                            </span>
                            <span className="text-slate-800 dark:text-slate-100 mt-0.5 block">{preferredTime}</span>
                        </div>
                    )}
                </div>
                {customerNotes && (
                    <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
                        <span className="text-slate-500 dark:text-slate-400 block text-[11px] mb-1">Access Instructions</span>
                        <p className="text-xs text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-950 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800">{customerNotes}</p>
                    </div>
                )}
            </div>
        </div>
    );
};

export default CustomerRequestDetails;
import React, { useState, useEffect } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { Activity, ArrowLeft, Wrench, User, Package, CheckCircle2, MapPin, Phone, Mail, ChevronRight, FileSpreadsheet, AlertTriangle } from "lucide-react";
import { Card, Button, Loader, Alert } from "../../components/ui";
import { StatusBadge, PriorityBadge, ConvertRequestModal } from "../../components/operations";
import serviceRequestService from "../../services/serviceRequestService";

export const ServiceRequestDetails = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const [request, setRequest] = useState(null);
    const [loading, setLoading] = useState(true);
    const [actionLoading, setActionLoading] = useState(false);
    const [error, setError] = useState(null);
    const [isConvertModalOpen, setIsConvertModalOpen] = useState(false);

    useEffect(() => {
        fetchRequestDetails();
    }, [id]);

    const fetchRequestDetails = async () => {
        try {
            setLoading(true);
            setError(null);
            const res = await serviceRequestService.getRequestById(id);
            setRequest(res.data || res);
        } catch (err) {
            setError(err.message || "Failed to load request details.");
        } finally {
            setLoading(false);
        }
    };

    const handleApproveOutOfArea = async () => {
        try {
            setActionLoading(true);
            setError(null);
            await serviceRequestService.updateRequest(id, { status: "APPROVED" });
            await fetchRequestDetails();
        } catch (err) {
            setError(err.message || "Failed to approve out-of-area request.");
        } finally {
            setActionLoading(false);
        }
    };

    const handleRejectOutOfArea = async () => {
        try {
            setActionLoading(true);
            setError(null);
            await serviceRequestService.declineRequest(id, { reason: "Outside service area" });
            await fetchRequestDetails();
        } catch (err) {
            setError(err.message || "Failed to decline out-of-area request.");
        } finally {
            setActionLoading(false);
        }
    };

    const handleConverted = (job) => {
        fetchRequestDetails();
        navigate(`/jobs/${job.id}`);
    };

    if (loading) {
        return (
            <div className="min-h-[75vh] flex flex-col items-center justify-center space-y-3">
                <Loader size="lg" />
                <p className="text-xs text-slate-500 dark:text-slate-400">Loading service request...</p>
            </div>
        );
    }

    if (!request) {
        return (
            <div className="max-w-4xl mx-auto px-4 pt-6 text-center">
                <Alert type="error" message="Service request not found." />
                <Button variant="secondary" onClick={() => navigate("/service-requests")} className="mt-4 text-xs">
                    Back to Requests
                </Button>
            </div>
        );
    }

    const customFieldsData = request.custom_fields_data || {};
    return (
        <div className="mx-auto px-4 sm:px-6 pt-6 pb-16 space-y-4 text-left">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
                <div className="flex flex-wrap items-center gap-3">
                    <Button variant="ghost" size="sm" onClick={() => navigate("/service-requests")} className="text-xs text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white -ml-2">
                        <ArrowLeft className="w-4 h-4 mr-1" />Requests
                    </Button>
                    <span className="text-slate-700 dark:text-slate-200">|</span>
                    <span className="font-mono text-sm font-bold text-emerald-700 dark:text-emerald-300">{request.request_number}</span>
                    <StatusBadge status={request.status} />
                    <PriorityBadge priority={request.priority} />
                    {request.distance_km && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700">
                            <MapPin className="w-3 h-3 text-cyan-700" />
                            {parseFloat(request.distance_km).toFixed(1)} km • {request.distance_method === 'ROAD' ? 'Road' : (request.distance_method === 'STRAIGHT_LINE_FALLBACK' ? 'Straight-line (Fallback)' : 'Straight-line')}
                        </span>
                    )}
                    {request.out_of_area && (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800/70">
                            Out of Area
                        </span>
                    )}
                </div>
                <div className="flex items-center gap-2">
                    {request.status === "CONVERTED" ? (
                        <Button variant="outline" size="sm" onClick={() => navigate(`/jobs/${request.linked_job_id}`)} className="text-xs border-emerald-500/30 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/10">
                            <Wrench className="w-3.5 h-3.5 mr-1.5" />Open Job {request.linked_job_number}
                        </Button>
                    ) : (
                        <>
                            {request.status !== "CANCELLED" &&
                                request.status !== "CLOSED" && (
                                    <Button variant="outline" size="sm" className="text-xs border-blue-500/40 text-blue-700 dark:text-blue-300 hover:bg-blue-500/10 flex items-center gap-1.5"
                                        onClick={() =>
                                            navigate(`/quotations/new?requestId=${request.id}&customerId=${request.customer_id}`)
                                        }
                                    >
                                        <FileSpreadsheet className="w-3.5 h-3.5" />Create Estimate
                                    </Button>
                                )}
                            {(request.status === "NEW" ||
                                request.status === "PENDING" ||
                                request.status === "APPROVED") && (
                                    <Button variant="primary" size="sm" onClick={() => setIsConvertModalOpen(true)} className="text-xs">
                                        <Wrench className="w-3.5 h-3.5 mr-1.5" />Convert to Dispatched Job
                                    </Button>
                                )}
                        </>
                    )}
                </div>
            </div>
            {error && <Alert type="error" message={error} />}
            {request.out_of_area && request.status === "PENDING" && (
                <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800/70 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                        <AlertTriangle className="w-5 h-5 text-amber-800 dark:text-amber-300 shrink-0" />
                        <div className="text-xs">
                            <div className="font-semibold text-amber-800 dark:text-amber-300">
                                Out-of-Area Service Request {request.distance_km ? `(${parseFloat(request.distance_km).toFixed(1)} km away)` : ""}
                            </div>
                            <div className="text-slate-500 dark:text-slate-400 mt-0.5">
                                This booking is outside your normal service radius. You can approve it for scheduling or decline it.
                            </div>
                        </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                        <Button variant="outline" size="sm" disabled={actionLoading} onClick={handleRejectOutOfArea} className="text-xs border-rose-500/30 text-rose-700 dark:text-rose-300 hover:bg-rose-500/10">
                            Decline Request
                        </Button>
                        <Button variant="primary" size="sm" disabled={actionLoading} onClick={handleApproveOutOfArea} className="text-xs bg-emerald-600 hover:bg-emerald-500 text-white">
                            Approve Request
                        </Button>
                    </div>
                </div>
            )}
            {request.status === "CONVERTED" && (
                <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/70 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                        <CheckCircle2 className="w-5 h-5 text-emerald-700 dark:text-emerald-300 shrink-0" />
                        <div className="text-xs">
                            <div className="font-semibold text-emerald-700 dark:text-emerald-300">Dispatched as Job {request.linked_job_number}</div>
                            <div className="text-slate-500 dark:text-slate-400 mt-0.5">
                                {request.linked_technician_name ? `Assigned to ${request.linked_technician_name}` : "Pending technician scheduling"}
                                {request.linked_job_scheduled_at && ` • Scheduled: ${new Date(request.linked_job_scheduled_at).toLocaleString()}`}
                            </div>
                        </div>
                    </div>
                    <Button variant="secondary" size="sm" onClick={() => navigate(`/jobs/${request.linked_job_id}`)} className="text-xs shrink-0">View Job</Button>
                </div>
            )}
            <Card className="p-4 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 space-y-4">
                <div>
                    <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Issue Title</span>
                    <h1 className="text-xl font-bold text-slate-900 dark:text-white mt-1">{request.title}</h1>
                </div>
                {request.description && (
                    <div>
                        <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Customer Complaint / Notes</span>
                        <p className="text-sm text-slate-700 dark:text-slate-200 mt-1 whitespace-pre-line bg-slate-50 dark:bg-slate-950 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800">{request.description}</p>
                    </div>
                )}
                <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-200 dark:border-slate-800">
                    <div>Created:{" "}
                        <strong className="text-slate-700 dark:text-slate-200">{new Date(request.created_at).toLocaleString()}</strong>
                    </div>
                    {request.creator_name && (
                        <div>Logged By:{" "}<strong className="text-slate-700 dark:text-slate-200">{request.creator_name}</strong></div>
                    )}
                    <div>Service Type:{" "}<strong className="text-blue-700 dark:text-blue-300">{request.service_name}</strong></div>
                </div>
            </Card>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Card className="p-4 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 space-y-3">
                    <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800">
                        <h2 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                            <User className="w-4 h-4 text-purple-700" />Customer Profile
                        </h2>
                        <Link to={`/customers/${request.customer_id}`} className="text-xs text-blue-700 dark:text-blue-300 hover:text-blue-700 flex items-center gap-1">
                            Profile <ChevronRight className="w-3 h-3" />
                        </Link>
                    </div>
                    <div className="space-y-2 text-xs">
                        <div className="font-medium text-sm text-slate-800 dark:text-slate-100">{request.customer_name}</div>
                        <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
                            <Phone className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />{request.customer_phone}
                        </div>
                        {request.customer_email && (
                            <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
                                <Mail className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />{request.customer_email}
                            </div>
                        )}
                        {request.customer_address && (
                            <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
                                <MapPin className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                                {request.customer_address}
                                {request.customer_city ? `, ${request.customer_city}` : ""}
                            </div>
                        )}
                    </div>
                </Card>
                <Card className="p-4 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 space-y-3">
                    <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800">
                        <h2 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                            <Package className="w-4 h-4 text-blue-700 dark:text-blue-300" />Target Equipment / Asset
                        </h2>
                    </div>
                    {request.asset_id ? (
                        <div className="space-y-2 text-xs">
                            <div className="font-semibold text-sm text-slate-900 dark:text-white">{request.asset_name}</div>
                            <div className="text-slate-500 dark:text-slate-400">Brand:{" "}
                                <strong className="text-slate-700 dark:text-slate-200">{request.asset_brand || "N/A"}</strong>{" "} • Model:{" "}
                                <strong className="text-slate-700 dark:text-slate-200">{request.asset_model || "N/A"}</strong>
                            </div>
                            {request.asset_specifications &&
                                Object.keys(request.asset_specifications).length > 0 && (
                                    <div className="mt-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                                        <div className="text-[11px] text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">Specs</div>
                                        <div className="flex flex-wrap gap-1">
                                            {Object.entries(request.asset_specifications).map(
                                                ([k, v]) => (
                                                    <span key={k} className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[11px] text-slate-700 dark:text-slate-200">
                                                        {k}: <strong>{String(v)}</strong>
                                                    </span>
                                                ),
                                            )}
                                        </div>
                                    </div>
                                )}
                        </div>
                    ) : (
                        <div className="text-xs text-slate-500 dark:text-slate-400 py-3">No specific equipment linked to this request.</div>
                    )}
                </Card>
            </div>
            {Object.keys(customFieldsData).length > 0 && (
                <Card className="p-4 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 space-y-4">
                    <h2 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2 pb-2 border-b border-slate-200 dark:border-slate-800">
                        <Activity className="w-4 h-4 text-emerald-700 dark:text-emerald-300" />Industry Technical Fields ({request.service_name})
                    </h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                        {Object.entries(customFieldsData).map(([key, val]) => (
                            <div key={key} className="p-3 bg-slate-50 dark:bg-slate-950 rounded-xl border border-slate-200 dark:border-slate-800">
                                <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">{key.replace(/_/g, " ")}</div>
                                <div className="text-sm font-semibold text-slate-800 dark:text-slate-100 mt-1">{Array.isArray(val) ? val.join(", ") : String(val)}</div>
                            </div>
                        ))}
                    </div>
                </Card>
            )}
            <ConvertRequestModal isOpen={isConvertModalOpen} onClose={() => setIsConvertModalOpen(false)} request={request} onConverted={handleConverted}/>
        </div>
    );
};

export default ServiceRequestDetails;
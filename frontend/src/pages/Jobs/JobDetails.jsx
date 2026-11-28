import React, { useState, useEffect } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { ArrowLeft, Calendar, User, Package, Phone, Mail, MapPin, CheckCircle2, Play, XCircle, Activity, UserCheck, ChevronRight, ShieldCheck, Camera, FileText } from "lucide-react";
import { Card, Button, Badge, Loader, Alert } from "../../components/ui";
import { StatusBadge, PriorityBadge, ScheduleJobModal } from "../../components/operations";
import jobService from "../../services/jobService";
import technicianService from "../../services/technicianService";
import { ServiceReportModal } from "../../components/serviceReport/ServiceReportModal";

export const JobDetails = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const [job, setJob] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [transitioning, setTransitioning] = useState(false);
    const [isScheduleModalOpen, setIsScheduleModalOpen] = useState(false);
    const [serviceReport, setServiceReport] = useState(null);
    const [reportModalOpen, setReportModalOpen] = useState(false);
    const [fieldLoading, setFieldLoading] = useState(false);

    useEffect(() => {
        fetchJobDetails();
        loadFieldExecutionData();
    }, [id]);

    const loadFieldExecutionData = async () => {
        try {
            setFieldLoading(true);
            const res = await technicianService.getServiceReport(id);
            if (res?.data) {
                setServiceReport(res.data);
            }
        } catch {
        } finally {
            setFieldLoading(false);
        }
    };

    const fetchJobDetails = async () => {
        try {
            setLoading(true);
            setError(null);
            const res = await jobService.getJobById(id);
            setJob(res.data || res);
        } catch (err) {
            setError(err.message || "Failed to load job details.");
        } finally {
            setLoading(false);
        }
    };

    const handleStatusTransition = async (newStatus) => {
        try {
            setTransitioning(true);
            setError(null);
            const res = await jobService.updateJobStatus(job.id, {
                status: newStatus,
            });
            setJob(res.data || res);
        } catch (err) {
            setError(err.message || `Failed to transition job to ${newStatus}.`);
        } finally {
            setTransitioning(false);
        }
    };

    const handleJobScheduled = (updated) => {
        setJob(updated);
    };

    if (loading) {
        return (
            <div className="min-h-[75vh] flex flex-col items-center justify-center space-y-3">
                <Loader size="lg" />
                <p className="text-xs text-slate-500 dark:text-slate-400">Loading job dispatch details...</p>
            </div>
        );
    }

    if (!job) {
        return (
            <div className="max-w-4xl mx-auto px-4 pt-6 text-center">
                <Alert type="error" message="Job record not found." />
                <Button variant="secondary" onClick={() => navigate("/jobs")} className="mt-4 text-xs">Back to Jobs</Button>
            </div>
        );
    }

    const customFieldsData = job.custom_fields_data || {};
    return (
        <div className="mx-auto px-4 sm:px-6 pt-6 pb-16 space-y-4 text-left">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
                <div className="flex items-center gap-3">
                    <Button variant="ghost" size="sm" onClick={() => navigate("/jobs")} className="text-xs text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white -ml-2">
                        <ArrowLeft className="w-4 h-4 mr-1" />Jobs
                    </Button>
                    <span className="text-slate-700 dark:text-slate-200">|</span>
                    <span className="font-mono text-sm font-bold text-blue-700 dark:text-blue-300">{job.job_number}</span>
                    <StatusBadge status={job.status} />
                    <PriorityBadge priority={job.priority} />
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    {job.status === "SCHEDULED" && (
                        <Button variant="primary" size="sm" loading={transitioning} onClick={() => handleStatusTransition("IN_PROGRESS")} className="text-xs bg-amber-600 hover:bg-amber-500 border-amber-500">
                            <Play className="w-3.5 h-3.5 mr-1" />Start Field Work
                        </Button>
                    )}
                    {job.status === "IN_PROGRESS" && (
                        <Button variant="primary" size="sm" loading={transitioning} onClick={() => handleStatusTransition("COMPLETED")} className="text-xs bg-emerald-600 hover:bg-emerald-500 border-emerald-500">
                            <CheckCircle2 className="w-3.5 h-3.5 mr-1" />Mark Completed
                        </Button>
                    )}
                    {job.status !== "COMPLETED" && job.status !== "CANCELLED" && (
                        <Button variant="outline" size="sm" onClick={() => setIsScheduleModalOpen(true)} className="text-xs">
                            <Calendar className="w-3.5 h-3.5 mr-1" />Reschedule
                        </Button>
                    )}
                    {job.status !== "COMPLETED" && job.status !== "CANCELLED" && (
                        <Button variant="ghost" size="sm" loading={transitioning} onClick={() => handleStatusTransition("CANCELLED")} className="text-xs text-red-700 dark:text-red-300 hover:bg-red-500/10">
                            <XCircle className="w-3.5 h-3.5 mr-1" />Cancel
                        </Button>
                    )}
                </div>
            </div>
            {error && <Alert type="error" message={error} />}
            <Card className="p-4 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 space-y-4">
                <div>
                    <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Job Scope / Service</span>
                    <h1 className="text-xl font-bold text-slate-900 dark:text-white mt-1">{job.title || job.service_name}</h1>
                </div>
                {job.description && (
                    <p className="text-sm text-slate-700 dark:text-slate-200 whitespace-pre-line bg-slate-50 dark:bg-slate-950 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800">{job.description}</p>
                )}
                <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-200 dark:border-slate-800">
                    <div>
                        Scheduled:{" "}
                        <strong className="text-purple-700">
                            {job.scheduled_at ? new Date(job.scheduled_at).toLocaleString() : "Unscheduled"}
                        </strong>
                    </div>
                    {job.started_at && (
                        <div> Started:{" "}
                            <strong className="text-amber-800 dark:text-amber-300">{new Date(job.started_at).toLocaleString()}</strong>
                        </div>
                    )}
                    {job.completed_at && (
                        <div>Completed:{" "}
                            <strong className="text-emerald-700 dark:text-emerald-300">{new Date(job.completed_at).toLocaleString()}</strong>
                        </div>
                    )}
                    {job.request_number && (
                        <div>Origin Request:{" "}
                            <Link to={`/service-requests/${job.request_id}`} className="text-blue-700 dark:text-blue-300 hover:underline font-mono">{job.request_number}</Link>
                        </div>
                    )}
                </div>
                {job.internal_notes && (
                    <div className="p-3 rounded-xl bg-white/80 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                        <span className="font-semibold text-slate-700 dark:text-slate-200">Internal Dispatch Notes:{" "}</span>
                        {job.internal_notes}
                    </div>
                )}
            </Card>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Card className="p-4 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 space-y-3">
                    <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800">
                        <h2 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2"><User className="w-4 h-4 text-purple-700" /> Customer Details</h2>
                        <Link to={`/customers/${job.customer_id}`} className="text-xs text-blue-700 dark:text-blue-300 hover:text-blue-700 flex items-center gap-1">
                            Account <ChevronRight className="w-3 h-3" />
                        </Link>
                    </div>
                    <div className="space-y-2 text-xs">
                        <div className="font-medium text-sm text-slate-800 dark:text-slate-100">{job.customer_name}</div>
                        <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
                            <Phone className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />{job.customer_phone}
                        </div>
                        {job.customer_email && (
                            <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
                                <Mail className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />{job.customer_email}
                            </div>
                        )}
                        {job.customer_address && (
                            <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
                                <MapPin className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                                {job.customer_address}
                                {job.customer_city ? `, ${job.customer_city}` : ""}
                            </div>
                        )}
                    </div>
                </Card>
                <Card className="p-4 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 space-y-3">
                    <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800">
                        <h2 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                            <UserCheck className="w-4 h-4 text-amber-800 dark:text-amber-300" />Assigned Field Technician
                        </h2>
                        <Button variant="outline" size="sm" onClick={() => setIsScheduleModalOpen(true)} className="text-xs">
                            {job.technician_id ? "Reassign" : "Assign Tech"}
                        </Button>
                    </div>
                    {job.technician_id ? (
                        <div className="space-y-2 text-xs">
                            <div className="font-semibold text-sm text-slate-900 dark:text-white">{job.technician_name}</div>
                            {job.technician_phone && (
                                <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
                                    <Phone className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />{job.technician_phone}
                                </div>
                            )}
                            {job.technician_email && (
                                <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
                                    <Mail className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />{job.technician_email}
                                </div>
                            )}
                        </div>
                    ) : (
                        <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-300">
                            <div className="font-semibold">⚠️ No Technician Assigned</div>
                            <p className="text-slate-500 dark:text-slate-400 mt-1">Assign a technician to dispatch this job to the field.</p>
                        </div>
                    )}
                </Card>
            </div>
            {job.asset_id && (
                <Card className="p-4 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 space-y-3">
                    <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800">
                        <h2 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                            <Package className="w-4 h-4 text-blue-700 dark:text-blue-300" />Service Target Equipment: {job.asset_name}
                        </h2>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-6 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                        {job.asset_brand && (
                            <div>Brand:{" "}<strong className="text-slate-800 dark:text-slate-100">{job.asset_brand}</strong></div>
                        )}
                        {job.asset_model && (
                            <div>Model:{" "}<strong className="text-slate-800 dark:text-slate-100">{job.asset_model}</strong></div>
                        )}
                    </div>
                    {job.asset_specifications &&
                        Object.keys(job.asset_specifications).length > 0 && (
                            <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex flex-wrap gap-1.5">
                                {Object.entries(job.asset_specifications).map(([k, v]) => (
                                    <span key={k} className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[11px] text-slate-700 dark:text-slate-200">
                                        {k}: <strong>{String(v)}</strong>
                                    </span>
                                ))}
                            </div>
                        )}
                </Card>
            )}
            {Object.keys(customFieldsData).length > 0 && (
                <Card className="p-4 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 space-y-3">
                    <h2 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2 pb-2 border-b border-slate-200 dark:border-slate-800">
                        <Activity className="w-4 h-4 text-emerald-700 dark:text-emerald-300" />Field Job Specifications
                    </h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                        {Object.entries(customFieldsData).map(([k, val]) => (
                            <div key={k} className="p-3 bg-slate-50 dark:bg-slate-950 rounded-xl border border-slate-200 dark:border-slate-800">
                                <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">{k.replace(/_/g, " ")}</div>
                                <div className="text-sm font-semibold text-slate-800 dark:text-slate-100 mt-1">{Array.isArray(val) ? val.join(", ") : String(val)}</div>
                            </div>
                        ))}
                    </div>
                </Card>
            )}
            <Card className="p-4 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
                    <div>
                        <h2 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                            <ShieldCheck className="w-4 h-4 text-emerald-700 dark:text-emerald-300" />Field Execution & Service Proof
                        </h2>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Auditable on-site records, GPS arrival stamps, photo evidence, and customer sign-off.</p>
                    </div>
                    <Button variant="outline" size="sm" className="text-xs flex items-center gap-1.5 self-start sm:self-auto"
                        onClick={() => {
                            if (serviceReport) {
                                setReportModalOpen(true);
                            } else {
                                loadFieldExecutionData().then(() => setReportModalOpen(true));
                            }
                        }}
                    >
                        <FileText className="w-3.5 h-3.5 text-blue-700 dark:text-blue-300" />
                        <span>Digital Service Report</span>
                    </Button>
                </div>
                {serviceReport ? (
                    <div className="space-y-4 text-xs">
                        {serviceReport.locationEvents?.find(
                            (e) => e.eventType === "ARRIVED",
                        ) && (
                                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex items-center justify-between">
                                    <div className="flex items-center gap-2">
                                        <MapPin className="w-4 h-4 text-blue-700 dark:text-blue-300" />
                                        <div>
                                            <span className="font-semibold text-slate-900 dark:text-white block">Verified GPS On-Site Arrival</span>
                                            <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                                                {
                                                    serviceReport.locationEvents.find(
                                                        (e) => e.eventType === "ARRIVED",
                                                    ).latitude
                                                }
                                                ,{" "}
                                                {
                                                    serviceReport.locationEvents.find(
                                                        (e) => e.eventType === "ARRIVED",
                                                    ).longitude
                                                }
                                            </span>
                                        </div>
                                    </div>
                                    <span className="text-[11px] font-mono text-emerald-700 dark:text-emerald-300">
                                        {new Date(
                                            serviceReport.locationEvents.find(
                                                (e) => e.eventType === "ARRIVED",
                                            ).recordedAt,
                                        ).toLocaleTimeString()}
                                    </span>
                                </div>
                            )}
                        {serviceReport.execution && (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                <div className="p-3 bg-slate-50 dark:bg-slate-950 rounded-xl border border-slate-200 dark:border-slate-800">
                                    <span className="text-slate-500 dark:text-slate-400 font-semibold block mb-1">Diagnosis Notes:</span>
                                    <p className="text-slate-800 dark:text-slate-100">{serviceReport.execution.diagnosisNotes || "No notes"}</p>
                                </div>
                                <div className="p-3 bg-slate-50 dark:bg-slate-950 rounded-xl border border-slate-200 dark:border-slate-800">
                                    <span className="text-slate-500 dark:text-slate-400 font-semibold block mb-1">Work Performed:</span>
                                    <p className="text-slate-800 dark:text-slate-100">{serviceReport.execution.workPerformed || "No work summary"}</p>
                                </div>
                            </div>
                        )}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div className="p-3 bg-slate-50 dark:bg-slate-950 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                    <Camera className="w-4 h-4 text-purple-700" />
                                    <div>
                                        <span className="font-semibold text-slate-900 dark:text-white block">Service Photos</span>
                                        <span className="text-slate-500 dark:text-slate-400 text-[11px]">
                                            {serviceReport.media?.before?.length || 0} Before •{" "}
                                            {serviceReport.media?.after?.length || 0} After
                                        </span>
                                    </div>
                                </div>
                                {(serviceReport.media?.before?.length > 0 ||
                                    serviceReport.media?.after?.length > 0) && (
                                        <button onClick={() => setReportModalOpen(true)} className="text-blue-700 dark:text-blue-300 hover:text-blue-700 font-semibold">View Photos</button>
                                    )}
                            </div>
                            <div className="p-3 bg-slate-50 dark:bg-slate-950 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                    <UserCheck className="w-4 h-4 text-emerald-700 dark:text-emerald-300" />
                                    <div>
                                        <span className="font-semibold text-slate-900 dark:text-white block">Customer Sign-off</span>
                                        <span className="text-slate-500 dark:text-slate-400 text-[11px]">
                                            {serviceReport.approval?.verifiedViaOtp
                                                ? `OTP Verified (${serviceReport.approval.signerName || "Customer"})`
                                                : "Awaiting Customer Approval"}
                                        </span>
                                    </div>
                                </div>
                                {serviceReport.approval?.verifiedViaOtp && (
                                    <Badge variant="emerald" size="sm">Verified</Badge>
                                )}
                            </div>
                        </div>
                    </div>
                ) : (
                    <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-center text-xs text-slate-500 dark:text-slate-400"> No field service evidence recorded yet. Field updates will appear here in real time.</div>
                )}
            </Card>
            <ScheduleJobModal isOpen={isScheduleModalOpen} onClose={() => setIsScheduleModalOpen(false)} job={job} onSaved={handleJobScheduled}/>
            <ServiceReportModal isOpen={reportModalOpen} onClose={() => setReportModalOpen(false)} report={serviceReport}/>
        </div>
    );
};

export default JobDetails;
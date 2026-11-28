import React, { useState, useEffect, useRef, lazy, Suspense } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { ChevronLeft, Calendar, Clock, User, MapPin, Wrench, FileText, AlertCircle, RefreshCw, CheckCircle, Package, Phone, Navigation, Star, ThumbsUp, MessageSquare, Send } from "lucide-react";
import { customerPortalService } from "../../services/customerPortalService";
import { ratingService } from "../../services/ratingService";
import { subscribeToJobTracking } from "../../services/socketService";
import { getJobStatusConfig, JOB_LIFECYCLE_STEPS } from "../../utils/jobStatusConfig";
import { Button, Loader, Alert } from "../../components/ui";
import { ServiceReportModal } from "../../components/serviceReport/ServiceReportModal";

const CustomerTrackingMap = lazy(() => import("../../components/CustomerTrackingMap"));

function formatDateTime(dt) {
    if (!dt) return null;
    const d = new Date(dt);
    return {
        date: d.toLocaleDateString(undefined, {
            weekday: "long",
            month: "long",
            day: "numeric",
            year: "numeric",
        }),
        time: d.toLocaleTimeString(undefined, {
            hour: "2-digit",
            minute: "2-digit",
        }),
        short: d.toLocaleDateString(undefined, {
            month: "short",
            day: "numeric",
            year: "numeric",
        }),
    };
}

function formatDistance(meters) {
    if (typeof meters !== "number" || meters < 0 || isNaN(meters)) return null;
    if (meters < 1000) {
        return `${meters} m away`;
    }
    return `${(meters / 1000).toFixed(1)} km away`;
}

function formatRelativeTime(dateStr) {
    if (!dateStr) return null;
    const date = new Date(dateStr);
    const diffSec = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
    if (diffSec < 10) return "Just now";
    if (diffSec < 60) return `${diffSec}s ago`;
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return `${diffMin}m ago`;
    const diffHours = Math.floor(diffMin / 60);
    return `${diffHours}h ago`;
}

function JobStatusBadge({ status, size = "md" }) {
    const cfg = getJobStatusConfig(status);
    const padding = size === "lg" ? "px-3.5 py-1.5 text-xs" : "px-2.5 py-0.5 text-[11px]";
    return (
        <span className={`inline-flex items-center gap-1.5 rounded-full font-bold font-mono ${padding} ${cfg.bg} ${cfg.color} border ${cfg.border}`}>
            <span className={`w-1.5 h-1.5 rounded-full ${cfg.dotColor} ${cfg.pulse ? "animate-pulse" : ""}`}/>
            {size === "lg" ? cfg.label : cfg.shortLabel}
        </span>
    );
}

function LifecycleTimeline({ currentStatus }) {
    if (currentStatus === "CANCELLED") {
        const cfg = getJobStatusConfig("CANCELLED");
        return (
            <div className={`flex items-center gap-2 px-4 py-3 rounded-xl border ${cfg.bg} ${cfg.border}`}>
                <AlertCircle className={`w-4 h-4 flex-shrink-0 ${cfg.color}`} />
                <p className={`text-xs font-semibold ${cfg.color}`}>{cfg.description}</p>
            </div>
        );
    }

    const currentCfg = getJobStatusConfig(currentStatus);
    const currentStep = currentCfg.step;
    return (
        <div className="space-y-2">
            {JOB_LIFECYCLE_STEPS.map((status) => {
                const cfg = getJobStatusConfig(status);
                const isCurrent = status === currentStatus;
                const isDone = cfg.step < currentStep;

                return (
                    <div key={status}
                        className={`flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all ${isCurrent
                            ? `${cfg.bg} border ${cfg.border} shadow-sm` : isDone ? "opacity-60" : "opacity-30"
                        }`}
                    >
                        <div className={`w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 border ${isCurrent
                                ? `${cfg.bg} ${cfg.border} ${cfg.color}` : isDone ? "bg-emerald-50 border-emerald-200 text-emerald-700" : "bg-slate-100 border-slate-300 text-slate-500"
                            }`}
                        >
                            {isDone ? (
                                <CheckCircle className="w-3.5 h-3.5" />
                            ) : (
                                <span className={`text-[10px] font-bold font-mono ${isCurrent ? cfg.color : "text-slate-500 dark:text-slate-400"}`}>{cfg.step + 1}</span>
                            )}
                        </div>
                        <div className="flex-1 min-w-0">
                            <p className={`text-xs font-semibold ${isCurrent ? cfg.color : isDone ? "text-emerald-700" : "text-slate-500 dark:text-slate-400"}`}>
                                {cfg.label}
                                {isCurrent && (<span className="ml-2 text-[10px] font-normal opacity-80">← Current</span>)}
                            </p>
                        </div>
                        {isCurrent && cfg.pulse && (
                            <span className={`w-2 h-2 rounded-full ${cfg.dotColor} animate-pulse flex-shrink-0`}/>
                        )}
                    </div>
                );
            })}
        </div>
    );
}

function InfoRow({ label, value, mono = false, highlight = false }) {
    if (!value) return null;
    return (
        <div>
            <span className="text-slate-500 dark:text-slate-400 block text-[11px] uppercase tracking-wide font-mono">{label}</span>
            <span className={`mt-0.5 block text-xs ${mono ? "font-mono" : ""} ${highlight ? "text-blue-700 font-bold" : "text-slate-800 dark:text-slate-100 font-medium"}`}>{value}</span>
        </div>
    );
}

function Card({
    icon: Icon,
    iconColor = "text-slate-500",
    iconBg = "bg-slate-100",
    title,
    subtitle,
    children,
}) {
    return (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-4 shadow-xl">
            <div className="flex items-center gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
                <div className={`p-2 rounded-xl ${iconBg} ${iconColor}`}><Icon className="w-4 h-4" /></div>
                <div>
                    <h2 className="text-sm font-bold text-slate-900 dark:text-white">{title}</h2>
                    {subtitle && <p className="text-[11px] text-slate-500 dark:text-slate-400">{subtitle}</p>}
                </div>
            </div>
            {children}
        </div>
    );
}

export const CustomerJobDetails = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const [job, setJob] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [tracking, setTracking] = useState(null);
    const [isPolling, setIsPolling] = useState(false);
    const pollingTimerRef = useRef(null);
    const [existingRating, setExistingRating] = useState(null);
    const [ratingStars, setRatingStars] = useState(5);
    const [hoverStars, setHoverStars] = useState(0);
    const [reviewComment, setReviewComment] = useState("");
    const [selectedTags, setSelectedTags] = useState([]);
    const [submittingRating, setSubmittingRating] = useState(false);
    const [ratingSuccess, setRatingSuccess] = useState(false);
    const [ratingError, setRatingError] = useState(null);

    const [reportModalOpen, setReportModalOpen] = useState(false);
    const [reportData, setReportData] = useState(null);
    const [reportLoading, setReportLoading] = useState(false);

    const handleViewServiceReport = async () => {
        try {
            setReportLoading(true);
            const res = await customerPortalService.getJobServiceReport(id);
            setReportData(res?.data || res);
            setReportModalOpen(true);
        } catch (err) {
            alert("Could not load service report: " + (err.message || "Please try again later."));
        } finally {
            setReportLoading(false);
        }
    };

    const PRESET_TAGS = ["On-time", "Professional", "Good quality", "Fair price", "Clean work"];

    const loadJob = async () => {
        setLoading(true);
        setError(null);
        try {
            const data = await customerPortalService.getJobById(id);
            if (data) {
                setJob(data);
                if (data.status === "EN_ROUTE") {
                    await loadTracking();
                }
            } else {
                setError("Job not found or you are not authorized to view it.");
            }
        } catch (err) {
            setError(err.message || "Unable to load job details.");
        } finally {
            setLoading(false);
        }
    };

    const loadTracking = async () => {
        try {
            const trackData = await customerPortalService.getJobTracking(id);
            if (trackData) {
                setTracking(trackData);
                if (trackData.status && job && trackData.status !== job.status) {
                    setJob((prev) => prev ? { ...prev, status: trackData.status } : prev);
                }
            }
        } catch (err) {
            console.warn("Tracking query warning:", err.message);
        }
    };

    useEffect(() => {
        loadJob();
    }, [id]);

    useEffect(() => {
        if (!job || job.status !== "EN_ROUTE") {
            if (pollingTimerRef.current) clearInterval(pollingTimerRef.current);
            return;
        }

        const unsubscribe = subscribeToJobTracking(id, {
            onUpdate: (data) => {
                if (data) {
                    setTracking(data);
                    if (data.status && data.status !== "EN_ROUTE") {
                        setJob((prev) => (prev ? { ...prev, status: data.status } : prev));
                    }
                }
            },
            onStop: (stopData) => {
                setTracking((prev) =>
                    prev ? { ...prev, trackingAvailable: false, status: "ON_SITE", message: "Technician has arrived"} : null,
                );
                setJob((prev) => (prev ? { ...prev, status: "ON_SITE" } : prev));
            },
            onError: (errMsg) => {
                console.warn("[Tracking Socket] subscription error:", errMsg);
            },
        });

        pollingTimerRef.current = setInterval(() => {
            if (document.visibilityState === "visible") {
                loadTracking();
            }
        }, 15000);

        return () => {
            unsubscribe();
            if (pollingTimerRef.current) clearInterval(pollingTimerRef.current);
        };
    }, [id, job?.status]);

    useEffect(() => {
        if (job?.status === "COMPLETED") {
            ratingService.getJobRating(id)
                .then((res) => {
                    const data = res?.data || res || null;
                    if (data && data.id) {
                        setExistingRating(data);
                    }
                })
                .catch((err) => {
                    console.warn("No existing rating found:", err);
                });
        }
    }, [id, job?.status]);

    const handleToggleTag = (tag) => {
        setSelectedTags((prev) =>
            prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
        );
    };

    const handleSubmitRating = async (e) => {
        e.preventDefault();
        try {
            setSubmittingRating(true);
            setRatingError(null);
            const res = await ratingService.createRating({
                jobId: id,
                rating: ratingStars,
                reviewText: reviewComment.trim() || null,
                tags: selectedTags,
            });
            const data = res?.data || res || null;
            setExistingRating(data);
            setRatingSuccess(true);
        } catch (err) {
            setRatingError(err.response?.data?.message || err.message || "Failed to submit rating.");
        } finally {
            setSubmittingRating(false);
        }
    };

    if (loading) {
        return (
            <div className="flex flex-col items-center justify-center min-h-[360px] space-y-3">
                <Loader size="lg" />
                <p className="text-xs text-slate-500 dark:text-slate-400">Loading job details…</p>
            </div>
        );
    }

    if (error || !job) {
        return (
            <div className="max-w-md mx-auto space-y-5">
                <Button variant="outline" size="sm" onClick={() => navigate("/customer/jobs")} className="px-2.5 py-1.5 text-xs text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white flex items-center gap-1">
                    <ChevronLeft className="w-3.5 h-3.5" />My Jobs
                </Button>
                <div className="bg-white dark:bg-slate-900 border border-red-900/40 rounded-2xl p-5 text-center space-y-4 shadow-xl">
                    <div className="w-12 h-12 rounded-xl bg-red-500/10 text-red-400 flex items-center justify-center mx-auto">
                        <AlertCircle className="w-6 h-6" />
                    </div>
                    <div className="space-y-1">
                        <h3 className="text-sm font-bold text-slate-900 dark:text-white">Job Not Found</h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400">{error}</p>
                    </div>
                    <Button variant="outline" size="sm" onClick={loadJob} className="text-xs flex items-center gap-1.5 mx-auto">
                        <RefreshCw className="w-3.5 h-3.5" />Retry
                    </Button>
                </div>
            </div>
        );
    }

    const cfg = getJobStatusConfig(job.status);
    const scheduled = formatDateTime(job.scheduled_at);
    const createdAt = formatDateTime(job.created_at);
    const serviceAddress = job.customer_address || (job.customer_city ? job.customer_city : null);
    const priorityColors = {
        HIGH: "text-red-700 bg-red-50 border-red-200",
        MEDIUM: "text-amber-800 bg-amber-50 border-amber-200",
        LOW: "text-slate-500 bg-slate-100 border-slate-300",
    };
    const priorityClass = priorityColors[(job.priority || "MEDIUM").toUpperCase()] || priorityColors.MEDIUM;

    return (
        <div className="space-y-5 mx-auto pb-10">
            <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-3 min-w-0">
                    <Button variant="outline" size="sm" onClick={() => navigate("/customer/jobs")} className="px-2.5 py-1.5 text-xs text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white flex-shrink-0">
                        <ChevronLeft className="w-3.5 h-3.5 mr-1" />My Jobs
                    </Button>
                    <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-mono text-sm font-extrabold text-blue-700 dark:text-blue-300">{job.job_number}</span>
                            {job.request_number && (
                                <button className="text-[10px] text-indigo-700 dark:text-indigo-300 hover:text-indigo-700 font-mono hover:underline"
                                    onClick={() => navigate(`/customer/requests/${job.request_id}`)}
                                >
                                    ← {job.request_number}
                                </button>
                            )}
                        </div>
                        <h1 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white truncate mt-0.5">{job.title || job.service_name || "Service Job"}</h1>
                    </div>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0 flex-wrap justify-end">
                    {job.status === "COMPLETED" && (
                        <Button
                            variant="primary"
                            size="sm"
                            onClick={handleViewServiceReport}
                            disabled={reportLoading}
                            className="text-xs font-bold py-1.5 px-3 flex items-center gap-1.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white shadow-lg shadow-blue-600/20"
                        >
                            <FileText className="w-3.5 h-3.5" />
                            <span>{reportLoading ? "Loading..." : "Service Report"}</span>
                        </Button>
                    )}
                    <JobStatusBadge status={job.status} size="lg" />
                </div>
            </div>
            {job.status === "ASSIGNED" && (
                <div className="bg-gradient-to-r from-amber-50 via-white to-white dark:from-amber-950/40 dark:via-slate-900 dark:to-slate-900 border border-amber-500/30 rounded-2xl p-4 shadow-lg space-y-3">
                    <div className="flex items-start gap-3.5">
                        <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-400 flex items-center justify-center flex-shrink-0 mt-0.5">
                            <User className="w-5 h-5" />
                        </div>
                        <div className="space-y-1">
                            <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">Technician Assigned
                                <span className="text-[11px] font-normal text-amber-800/90 font-mono">({job.technician_name})</span>
                            </h2>
                            <p className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
                                Your technician has been assigned and scheduled. Live GPS tracking will become available as soon as the technician starts travelling to your location.
                            </p>
                        </div>
                    </div>
                    {scheduled && (
                        <div className="flex items-center gap-2 pt-1 pl-1 text-xs text-amber-800/80 font-mono">
                            <Clock className="w-3.5 h-3.5" />
                            <span>Scheduled: {scheduled.date} at {scheduled.time}</span>
                        </div>
                    )}
                </div>
            )}
            {job.status === "EN_ROUTE" && (
                <div className="bg-gradient-to-b from-blue-50 via-white to-white dark:from-blue-950/40 dark:via-slate-900 dark:to-slate-900 border border-blue-500/40 rounded-2xl p-4 shadow-2xl space-y-4">
                    <div className="flex items-center justify-between gap-3 flex-wrap">
                        <div className="flex items-center gap-2.5">
                            <div className="w-9 h-9 rounded-xl bg-blue-500/20 text-blue-400 flex items-center justify-center flex-shrink-0 border border-blue-500/30">
                                <Navigation className="w-5 h-5 animate-pulse" />
                            </div>
                            <div>
                                <h2 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">Technician On The Way
                                    <span className="relative flex h-2 w-2">
                                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-cyan-400 opacity-75"></span>
                                        <span className="relative inline-flex rounded-full h-2 w-2 bg-cyan-500"></span>
                                    </span>
                                </h2>
                                <p className="text-xs text-slate-500 dark:text-slate-400">
                                    {tracking?.technician?.name || job.technician_name || "Assigned Technician"}{" "}is travelling to your service address
                                </p>
                            </div>
                        </div>
                        {(tracking?.technician?.phone || job.technician_phone) && (
                            <a href={`tel:${tracking?.technician?.phone || job.technician_phone}`}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-600/20 border border-blue-500/40 text-blue-300 hover:bg-blue-600/30 text-xs font-semibold transition-colors"
                            >
                                <Phone className="w-3.5 h-3.5" />Call Technician
                            </a>
                        )}
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                        <div className="bg-white/70 border border-slate-200 dark:border-slate-800 rounded-xl p-3 space-y-1">
                            <span className="text-[10px] text-slate-500 dark:text-slate-400 uppercase tracking-wide font-mono block">Distance</span>
                            <p className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                                {tracking?.distanceMeters !== null && tracking?.distanceMeters !== undefined ? formatDistance(tracking.distanceMeters) : "Calculating…"}
                            </p>
                        </div>
                        <div className="bg-white/70 border border-slate-200 dark:border-slate-800 rounded-xl p-3 space-y-1">
                            <span className="text-[10px] text-slate-500 dark:text-slate-400 uppercase tracking-wide font-mono block">Estimated Arrival</span>
                            <p className="text-sm sm:text-base font-bold text-cyan-700">
                                {tracking?.etaMinutes !== null &&
                                    tracking?.etaMinutes !== undefined ? `~${tracking.etaMinutes} min` : "En route"}
                            </p>
                        </div>
                        <div className="col-span-2 sm:col-span-1 bg-white/70 border border-slate-200 dark:border-slate-800 rounded-xl p-3 space-y-1">
                            <span className="text-[10px] text-slate-500 dark:text-slate-400 uppercase tracking-wide font-mono block">Location Status</span>
                            <p className="text-xs font-medium text-slate-700 dark:text-slate-200 truncate">
                                {tracking?.technicianLocation ? (
                                    tracking.technicianLocation.isStale ? (
                                        <span className="text-amber-800 dark:text-amber-300">Last updated{" "}
                                            {formatRelativeTime(tracking.technicianLocation.recordedAt)}
                                        </span>
                                    ) : (
                                        <span className="text-emerald-700 dark:text-emerald-300">Updated{" "} {formatRelativeTime(tracking.technicianLocation.recordedA)}</span>
                                    )
                                ) : (
                                    <span className="text-slate-500 dark:text-slate-400 italic">Waiting for GPS…</span>
                                )}
                            </p>
                        </div>
                    </div>
                    {tracking?.technicianLocation?.isStale && (
                        <div className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800/70 text-amber-800 dark:text-amber-300 text-xs">
                            <AlertCircle className="w-4 h-4 flex-shrink-0 text-amber-800 dark:text-amber-300" />
                            <span>Technician location was last updated{" "} {formatRelativeTime(tracking.technicianLocation.recordedAt)}. Real-time GPS will refresh automatically once connection is restored.</span>
                        </div>
                    )}
                    <Suspense
                        fallback={
                            <div className="w-full h-[320px] rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col items-center justify-center space-y-2 text-slate-500 dark:text-slate-400">
                                <Loader size="md" />
                                <span className="text-xs font-mono">Loading GPS Live Map…</span>
                            </div>
                        }
                    >
                        <CustomerTrackingMap technicianLocation={tracking?.technicianLocation} serviceLocation={tracking?.serviceLocation} routeCoordinates={tracking?.routeCoordinates}
                            technicianName={tracking?.technician?.name || job.technician_name}  height="320px"
                            serviceAddress={tracking?.serviceLocation?.address || serviceAddress}
                        />
                    </Suspense>
                    {tracking && !tracking.technicianLocation && (
                        <div className="text-center py-2 text-xs text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-950 rounded-xl border border-slate-200 dark:border-slate-800">Waiting for the technician's GPS signal. The map will update automatically.</div>
                    )}
                </div>
            )}
            {job.status === "ON_SITE" && (
                <div className="bg-gradient-to-r from-emerald-50 via-white to-white dark:from-emerald-950/40 dark:via-slate-900 dark:to-slate-900 border border-emerald-500/30 rounded-2xl p-4 shadow-lg space-y-2">
                    <div className="flex items-start gap-3.5">
                        <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center flex-shrink-0 mt-0.5">
                            <CheckCircle className="w-5 h-5" />
                        </div>
                        <div>
                            <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">Technician has arrived
                                <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">✓ On-Site</span>
                            </h2>
                            <p className="text-xs text-slate-700 dark:text-slate-200 mt-1 leading-relaxed">
                                {job.technician_name ? `${job.technician_name} ` : "Your technician "}
                                has reached your service location and is preparing to begin service. Live GPS tracking has ended.
                            </p>
                        </div>
                    </div>
                </div>
            )}
            <div className={`flex items-start gap-3 p-4 rounded-xl border ${cfg.bg} ${cfg.border}`}>
                <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 bg-white/80 shadow-xs border border-slate-200/60 ${cfg.color}`} >
                    <Wrench className="w-4 h-4" />
                </div>
                <div>
                    <p className={`text-xs font-bold ${cfg.color}`}>{cfg.label}</p>
                    <p className="text-[11px] text-slate-700 dark:text-slate-200 mt-0.5 leading-relaxed">{cfg.description}</p>
                </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Card icon={Wrench} iconColor="text-emerald-700" iconBg="bg-emerald-500/10" title="Service Information">
                    <div className="space-y-3 text-xs">
                        <InfoRow label="Service" value={job.service_name} />
                        {job.category_name && (
                            <InfoRow label="Category" value={job.category_name} />
                        )}
                        {job.description && (
                            <div>
                                <span className="text-slate-500 dark:text-slate-400 block text-[11px] uppercase tracking-wide font-mono">Description</span>
                                <p className="mt-0.5 text-xs text-slate-700 dark:text-slate-200 leading-relaxed bg-slate-50 dark:bg-slate-950 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 whitespace-pre-wrap">{job.description}</p>
                            </div>
                        )}
                        <div className="flex items-center gap-2">
                            <span className="text-slate-500 dark:text-slate-400 text-[11px] uppercase tracking-wide font-mono">Priority</span>
                            <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold border font-mono ${priorityClass}`}>{job.priority || "MEDIUM"}</span>
                        </div>
                        {job.request_number && (
                            <div>
                                <span className="text-slate-500 dark:text-slate-400 block text-[11px] uppercase tracking-wide font-mono">Linked Request</span>
                                <button className="mt-0.5 text-xs font-mono font-bold text-indigo-700 dark:text-indigo-300 hover:text-indigo-700 hover:underline"
                                    onClick={() =>
                                        navigate(`/customer/requests/${job.request_id}`)
                                    }
                                >
                                    {job.request_number} →
                                </button>
                            </div>
                        )}
                    </div>
                </Card>
                <Card icon={Calendar} iconColor="text-amber-800" iconBg="bg-amber-500/10" title="Schedule">
                    <div className="space-y-3 text-xs">
                        {scheduled ? (
                            <>
                                <InfoRow label="Scheduled Date" value={scheduled.date} />
                                <InfoRow label="Scheduled Time" value={scheduled.time} mono />
                            </>
                        ) : (
                            <p className="text-xs text-slate-500 dark:text-slate-400 italic">Schedule not yet set — awaiting dispatcher assignment.</p>
                        )}
                        <InfoRow label="Created" value={createdAt?.short} mono />
                    </div>
                </Card>
                <Card icon={User} iconColor="text-indigo-700" iconBg="bg-indigo-500/10" title="Assigned Technician">
                    {job.technician_name ? (
                        <div className="space-y-3 text-xs">
                            <div className="flex items-center gap-3">
                                <div className="w-9 h-9 rounded-full bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400 font-bold text-sm flex-shrink-0">
                                    {job.technician_name.charAt(0).toUpperCase()}
                                </div>
                                <div>
                                    <p className="text-sm font-bold text-slate-900 dark:text-white">{job.technician_name}</p>
                                    <p className="text-[11px] text-slate-500 dark:text-slate-400">Service Technician</p>
                                </div>
                            </div>
                            {job.technician_phone && (
                                <div className="flex items-center gap-2 text-slate-700 dark:text-slate-200">
                                    <Phone className="w-3 h-3 text-slate-500 dark:text-slate-400" />
                                    <a href={`tel:${job.technician_phone}`} className="font-mono text-[11px] hover:text-blue-700 hover:underline">{job.technician_phone}</a>
                                </div>
                            )}
                        </div>
                    ) : (
                        <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                            <div className="w-9 h-9 rounded-full bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 flex items-center justify-center text-slate-500 dark:text-slate-400"><User className="w-4 h-4" /></div>
                            <div>
                                <p className="text-slate-700 dark:text-slate-200 font-medium">Not yet assigned</p>
                                <p className="text-[11px]">A technician will be assigned soon.</p>
                            </div>
                        </div>
                    )}
                </Card>
                <Card icon={MapPin} iconColor="text-cyan-700" iconBg="bg-cyan-500/10" title="Service Location">
                    <div className="space-y-2 text-xs">
                        {serviceAddress ? (
                            <>
                                <p className="text-slate-800 dark:text-slate-100 font-medium leading-relaxed">{job.customer_address}</p>
                                {job.customer_city && (
                                    <p className="text-slate-500 dark:text-slate-400">
                                        {[ job.customer_city, job.customer_state, job.customer_postal_code,]
                                            .filter(Boolean)
                                            .join(", ")}
                                    </p>
                                )}
                            </>
                        ) : (
                            <p className="text-slate-500 dark:text-slate-400 italic">No address on file.</p>
                        )}
                        {job.customer_phone && (
                            <div className="flex items-center gap-2 pt-1 text-slate-700 dark:text-slate-200">
                                <Phone className="w-3 h-3 text-slate-500 dark:text-slate-400" />
                                <span className="font-mono text-[11px]">{job.customer_phone}</span>
                            </div>
                        )}
                    </div>
                </Card>
            </div>
            {job.asset_name && (
                <Card icon={Package} iconColor="text-violet-700" iconBg="bg-violet-500/10" title="Equipment / Asset">
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                        <InfoRow label="Equipment" value={job.asset_name} />
                        {job.asset_brand && (
                            <InfoRow label="Brand" value={job.asset_brand} />
                        )}
                        {job.asset_model && (
                            <InfoRow label="Model" value={job.asset_model} mono />
                        )}
                        {job.asset_serial && (
                            <InfoRow label="Serial No." value={job.asset_serial} mono />
                        )}
                    </div>
                </Card>
            )}
            <Card icon={Clock} iconColor="text-blue-700" iconBg="bg-blue-500/10" title="Job Progress" subtitle="Real-time service lifecycle">
                <LifecycleTimeline currentStatus={job.status} />
            </Card>
            {job.status === "COMPLETED" && (
                <div className="bg-gradient-to-br from-white via-slate-50 to-indigo-50/70 dark:from-slate-900 dark:via-slate-900 dark:to-indigo-950/40 rounded-2xl border border-indigo-200 dark:border-indigo-800/70 p-4 shadow-xl space-y-4">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <Star className="w-5 h-5 text-amber-800 dark:text-amber-300 fill-amber-400" />
                            <h3 className="text-base font-bold text-slate-900 dark:text-white">
                                {existingRating ? "Your Service Feedback" : "Rate This Service"}
                            </h3>
                        </div>
                        {existingRating && (
                            <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/70 px-2.5 py-0.5 rounded-full">
                                Verified Review
                            </span>
                        )}
                    </div>
                    {ratingSuccess && (
                        <Alert variant="success" onClose={() => setRatingSuccess(false)}>
                            Thank you! Your verified rating and review have been submitted successfully.
                        </Alert>
                    )}
                    {ratingError && (
                        <Alert variant="danger" onClose={() => setRatingError(null)}>
                            {ratingError}
                        </Alert>
                    )}
                    {existingRating ? (
                        <div className="bg-slate-50 dark:bg-slate-950 p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2.5">
                            <div className="flex items-center gap-1.5">
                                {[1, 2, 3, 4, 5].map((star) => (
                                    <Star key={star}
                                        className={`w-5 h-5 ${
                                            star <= (existingRating.rating || 5) ? "text-amber-800 fill-amber-400" : "text-slate-700 dark:text-slate-200"
                                        }`}
                                    />
                                ))}
                                <span className="ml-2 font-bold text-sm text-slate-800 dark:text-slate-100">
                                    {existingRating.rating} / 5 Stars
                                </span>
                            </div>
                            {existingRating.reviewText && (
                                <p className="text-xs text-slate-700 dark:text-slate-200 italic pt-1">
                                    "{existingRating.reviewText}"
                                </p>
                            )}
                            {existingRating.tags && existingRating.tags.length > 0 && (
                                <div className="flex flex-wrap gap-1.5 pt-1">
                                    {existingRating.tags.map((t) => (
                                        <span key={t} className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800/70">
                                            {t}
                                        </span>
                                    ))}
                                </div>
                            )}
                            {existingRating.ownerReply && (
                                <div className="mt-3 p-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-200">
                                    <span className="font-semibold text-slate-900 dark:text-white block mb-1">
                                        Provider Response:
                                    </span>
                                    {existingRating.ownerReply}
                                </div>
                            )}
                        </div>
                    ) : (
                        <form onSubmit={handleSubmitRating} className="space-y-3.5">
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                                How was your field service experience with {job.technician_name || "our team"}?
                            </p>
                            <div className="flex items-center gap-2">
                                {[1, 2, 3, 4, 5].map((star) => (
                                    <button key={star} type="button" onClick={() => setRatingStars(star)} onMouseEnter={() => setHoverStars(star)} onMouseLeave={() => setHoverStars(0)}
                                        className="p-1 text-slate-600 dark:text-slate-300 hover:scale-110 transition-transform focus:outline-none"
                                    >
                                        <Star
                                            className={`w-7 h-7 transition-colors ${
                                                star <= (hoverStars || ratingStars) ? "text-amber-800 fill-amber-400" : "text-slate-700 dark:text-slate-200"
                                            }`}
                                        />
                                    </button>
                                ))}
                                <span className="ml-2 text-xs font-semibold text-amber-800 dark:text-amber-300">
                                    {ratingStars === 5 ? "Excellent!" : ratingStars === 4 ? "Very Good" : ratingStars === 3 ? "Good" : ratingStars === 2 ? "Fair" : "Poor"}
                                </span>
                            </div>
                            <div>
                                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block mb-1.5 uppercase tracking-wider">
                                    What went well?
                                </span>
                                <div className="flex flex-wrap gap-2">
                                    {PRESET_TAGS.map((tag) => {
                                        const isSelected = selectedTags.includes(tag);
                                        return (
                                            <button key={tag} type="button" onClick={() => handleToggleTag(tag)}
                                                className={`px-3 py-1 rounded-full text-xs font-medium transition-all ${
                                                    isSelected
                                                        ? "bg-indigo-600 text-white shadow-sm"
                                                        : "bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800"
                                                }`}
                                            >
                                                {tag}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                            <div>
                                <textarea rows={2} placeholder="Write a brief review (optional)..." value={reviewComment} onChange={(e) => setReviewComment(e.target.value)}
                                    className="w-full text-xs p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white placeholder-slate-500 outline-none focus:border-indigo-500"
                                />
                            </div>
                            <Button type="submit" variant="primary" disabled={submittingRating}
                                className="w-full text-xs py-2 font-bold flex items-center justify-center gap-1.5 bg-indigo-600 hover:bg-indigo-500"
                            >
                                <Send className="w-3.5 h-3.5" />
                                {submittingRating ? "Submitting..." : "Submit Review"}
                            </Button>
                        </form>
                    )}
                </div>
            )}
            <div className="flex flex-wrap gap-3 items-center">
                <Button variant="outline" size="sm" onClick={() => navigate("/customer/jobs")} className="text-xs flex items-center gap-1.5 text-slate-700 dark:text-slate-200">
                    <ChevronLeft className="w-3.5 h-3.5" />Back to My Jobs
                </Button>
                {job.status === "COMPLETED" && (
                    <Button
                        variant="primary"
                        size="sm"
                        onClick={handleViewServiceReport}
                        disabled={reportLoading}
                        className="text-xs font-bold flex items-center gap-1.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white shadow-md shadow-blue-600/20"
                    >
                        <FileText className="w-3.5 h-3.5" />
                        <span>{reportLoading ? "Loading..." : "View Official Service Report & Certificate"}</span>
                    </Button>
                )}
                {job.request_number && (
                    <Button variant="outline" size="sm" onClick={() => navigate(`/customer/requests/${job.request_id}`)} className="text-xs flex items-center gap-1.5 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800/70 hover:border-indigo-600">
                        <FileText className="w-3.5 h-3.5" />View Request {job.request_number}
                    </Button>
                )}
            </div>
            <ServiceReportModal
                isOpen={reportModalOpen}
                onClose={() => setReportModalOpen(false)}
                report={reportData}
            />
        </div>
    );
};

export default CustomerJobDetails;
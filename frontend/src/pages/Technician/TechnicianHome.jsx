import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { MapPin, Phone, MessageSquare, CheckCircle2, ArrowRight, ChevronRight, Star } from "lucide-react";
import technicianService from "../../services/technicianService";
import { ratingService } from "../../services/ratingService";
import { Badge, Button, Loader, Alert } from "../../components/ui";

export const TechnicianHome = () => {
    const navigate = useNavigate();
    const [jobs, setJobs] = useState([]);
    const [ratingSnippet, setRatingSnippet] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    const fetchJobs = async () => {
        try {
            setLoading(true);
            setError(null);
            const [jobsRes, snippetRes] = await Promise.allSettled([
                technicianService.getTechnicianJobs({ tab: "ALL" }),
                ratingService.getTechnicianSnippet()
            ]);
            
            if (jobsRes.status === "fulfilled") {
                const rawData = jobsRes.value?.data;
                const jobList = Array.isArray(rawData?.jobs) ? rawData.jobs : (Array.isArray(rawData) ? rawData : []);
                setJobs(jobList);
            }
            if (snippetRes.status === "fulfilled") {
                setRatingSnippet(snippetRes.value?.data || snippetRes.value || null);
            }
        } catch (err) {
            setError(err.message || "Failed to load your assigned jobs.");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchJobs();
    }, []);
    if (loading) {
        return (
            <div className="flex flex-col items-center justify-center py-12">
                <Loader size="lg" />
                <p className="mt-4 text-xs text-slate-500 dark:text-slate-400 font-mono">Loading field jobs...</p>
            </div>
        );
    }

    const safeJobs = Array.isArray(jobs) ? jobs : [];
    const activeJob = safeJobs.find((j) => ["IN_PROGRESS", "EN_ROUTE", "ARRIVED"].includes(j.status)) || safeJobs.find((j) => j.status === "ASSIGNED");
    const pendingCount = safeJobs.filter((j) => ["ASSIGNED", "SCHEDULED"].includes(j.status)).length;
    const inProgressCount = safeJobs.filter((j) => ["IN_PROGRESS", "EN_ROUTE", "ARRIVED"].includes(j.status)).length;
    const completedCount = safeJobs.filter((j) => j.status === "COMPLETED").length;

    const getStatusBadge = (status) => {
        switch (status) {
            case "COMPLETED":
                return <Badge variant="emerald">Completed</Badge>;
            case "IN_PROGRESS":
                return <Badge variant="blue">In Progress</Badge>;
            case "EN_ROUTE":
                return <Badge variant="purple">En Route</Badge>;
            case "ARRIVED":
                return <Badge variant="blue">Arrived On-Site</Badge>;
            case "ASSIGNED":
                return <Badge variant="amber">Assigned</Badge>;
            default:
                return <Badge variant="slate">{status}</Badge>;
        }
    };

    const getPriorityBadge = (priority) => {
        switch (priority) {
            case "CRITICAL":
            case "EMERGENCY":
                return (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-red-50 dark:bg-red-950/50 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-800/70">Urgent</span>
                );
            case "HIGH":
                return (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800/70">High</span>
                );
            default:
                return (
                    <span className="text-[10px] font-medium px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-300 dark:border-slate-700">Normal</span>
                );
        }
    };

    return (
        <div className="space-y-4">
            {error && (
                <Alert variant="error" onClose={() => setError(null)}>{error}</Alert>
            )}
            <div className="grid grid-cols-3 gap-2.5">
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3 text-center shadow-sm">
                    <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">Pending</span>
                    <span className="text-xl font-black text-amber-800 dark:text-amber-300 mt-0.5 block">{pendingCount}</span>
                </div>
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3 text-center shadow-sm">
                    <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">In Field</span>
                    <span className="text-xl font-black text-blue-700 dark:text-blue-300 mt-0.5 block">{inProgressCount}</span>
                </div>
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3 text-center shadow-sm">
                    <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">Done Today</span>
                    <span className="text-xl font-black text-emerald-700 dark:text-emerald-300 mt-0.5 block">{completedCount}</span>
                </div>
            </div>
            {ratingSnippet && (
                <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-2">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <div className="flex items-center gap-1 text-amber-800 dark:text-amber-300 font-bold text-sm">
                                <Star className="w-4 h-4 fill-amber-400" />
                                <span>{ratingSnippet.averageRating > 0 ? ratingSnippet.averageRating.toFixed(1) : "New"}</span>
                            </div>
                            <span className="text-xs text-slate-500 dark:text-slate-400">
                                ({ratingSnippet.totalRatings || 0} customer review{ratingSnippet.totalRatings === 1 ? "" : "s"})
                            </span>
                        </div>
                        <span className="text-[10px] font-bold tracking-wider uppercase text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/70 px-2 py-0.5 rounded-full">
                            Verified Rating
                        </span>
                    </div>
                    {ratingSnippet.latestReview ? (
                        <div className="bg-slate-50 dark:bg-slate-950 p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 text-xs">
                            <p className="text-slate-800 dark:text-slate-100 italic line-clamp-2">
                                "{ratingSnippet.latestReview.reviewText}"
                            </p>
                            {ratingSnippet.latestReview.tags && ratingSnippet.latestReview.tags.length > 0 && (
                                <div className="flex flex-wrap gap-1 mt-1.5">
                                    {ratingSnippet.latestReview.tags.map((t) => (
                                        <span key={t} className="text-[10px] bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800/70 px-1.5 py-0.5 rounded">
                                            {t}
                                        </span>
                                    ))}
                                </div>
                            )}
                        </div>
                    ) : (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            Complete assigned jobs with great service to build your verified customer rating score.
                        </p>
                    )}
                </div>
            )}
            {activeJob ? (
                <div className="relative overflow-hidden rounded-2xl bg-gradient-to-b from-blue-50 via-white to-white dark:from-blue-950/40 dark:via-slate-900/90 dark:to-slate-900 border border-blue-200 dark:border-blue-800/70 p-4 sm:p-5 shadow-xl">
                    <div className="flex items-center justify-between gap-2 mb-3">
                        <div className="flex items-center gap-1.5">
                            <span className="w-2 h-2 rounded-full bg-blue-400 animate-ping" />
                            <span className="text-xs font-bold uppercase tracking-wider text-blue-700 dark:text-blue-300 font-mono">
                                {["IN_PROGRESS", "EN_ROUTE", "ARRIVED"].includes(
                                    activeJob.status,
                                )
                                ? "Current Active Job"
                                : "Next Up"}
                            </span>
                        </div>
                        <div className="flex items-center gap-2">
                            {getPriorityBadge(activeJob.priority)}
                            {getStatusBadge(activeJob.status)}
                        </div>
                    </div>
                    <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white tracking-tight leading-snug">{activeJob.title}</h2>
                    <div className="mt-3 space-y-2 text-xs text-slate-700 dark:text-slate-200">
                        {activeJob.customer_name && (
                            <div className="flex items-center justify-between">
                                <span className="text-slate-500 dark:text-slate-400">Customer:</span>
                                <span className="font-semibold text-slate-900 dark:text-white">{activeJob.customer_name}</span>
                            </div>
                        )}
                        {activeJob.asset_name && (
                            <div className="flex items-center justify-between">
                                <span className="text-slate-500 dark:text-slate-400">Asset:</span>
                                <span className="font-medium text-blue-700 dark:text-blue-300">{activeJob.asset_name}</span>
                            </div>
                        )}
                        {activeJob.address && (
                            <div className="flex items-start justify-between gap-2 pt-1 border-t border-slate-200 dark:border-slate-800">
                                <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1 flex-shrink-0">
                                    <MapPin className="w-3.5 h-3.5 text-red-700 dark:text-red-300" />Address:
                                </span>
                                <span className="font-medium text-right text-slate-800 dark:text-slate-100 line-clamp-2">{activeJob.address}</span>
                            </div>
                        )}
                    </div>
                    <div className="mt-4 pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2">
                        {activeJob.customer_phone && (
                            <a href={`tel:${activeJob.customer_phone}`} className="flex-1 py-2.5 px-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-700/80 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-100 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors touch-manipulation">
                                <Phone className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-300" />
                                <span>Call</span>
                            </a>
                        )}
                        {activeJob.customer_phone && (
                            <a 
                                href={`https://wa.me/${activeJob.customer_phone.replace(/\D/g, "")}?text=${encodeURIComponent(`Hello ${activeJob.customer_name || ""}, I am your OpsPilot service technician for job #${activeJob.job_number}.`)}`} 
                                target="_blank" 
                                rel="noreferrer" 
                                className="flex-1 py-2.5 px-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 hover:bg-emerald-100 border border-emerald-200 dark:border-emerald-800/70 text-emerald-700 dark:text-emerald-300 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors touch-manipulation"
                                title="Chat on WhatsApp"
                            >
                                <MessageSquare className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-300" />
                                <span>WhatsApp</span>
                            </a>
                        )}
                        {activeJob.address && (
                            <a href={`https://maps.google.com/?q=${encodeURIComponent(activeJob.address)}`} target="_blank" rel="noreferrer"
                                className="p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-700/80 border border-slate-300 dark:border-slate-700 text-blue-700 dark:text-blue-300 text-xs font-semibold flex items-center justify-center transition-colors touch-manipulation"
                                title="Google Maps Navigation"
                            >
                                <MapPin className="w-4 h-4" />
                            </a>
                        )}
                        <Button variant="primary" size="sm" onClick={() => navigate(`/technician/jobs/${activeJob.id}`)} className="flex-1 py-2.5 text-xs font-bold shadow-lg shadow-blue-600/30 touch-manipulation">
                            <span>
                                {["IN_PROGRESS", "ARRIVED"].includes(activeJob.status) ? "Resume" : "Start"}
                            </span>
                            <ArrowRight className="w-3.5 h-3.5 ml-1" />
                        </Button>
                    </div>
                </div>
            ) : (
                <div className="rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-4 text-center">
                    <CheckCircle2 className="w-10 h-10 text-emerald-700 dark:text-emerald-300 mx-auto mb-2 opacity-80" />
                    <h3 className="text-base font-bold text-slate-900 dark:text-white">All Clear!</h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">No active jobs waiting for you right now.</p>
                </div>
            )}
            <div className="flex items-center justify-between pt-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 font-mono">Assigned Jobs ({jobs.length})</h3>
                <button onClick={() => navigate("/technician/jobs")} className="text-xs font-semibold text-blue-700 dark:text-blue-300 hover:text-blue-700 flex items-center gap-1">
                    View All <ChevronRight className="w-3.5 h-3.5" />
                </button>
            </div>
            <div className="space-y-2.5">
                {jobs.length === 0 ? (
                    <div className="p-5 text-center bg-slate-50 dark:bg-slate-950 rounded-xl border border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 text-xs">No jobs assigned to your technician profile.</div>
                ) : (
                    jobs.map((job) => (
                        <div key={job.id} onClick={() => navigate(`/technician/jobs/${job.id}`)}
                            className="bg-white dark:bg-slate-900 hover:bg-white border border-slate-200 dark:border-slate-800 hover:border-slate-300 rounded-xl p-3.5 transition-all cursor-pointer shadow-sm active:scale-[0.99] touch-manipulation"
                        >
                            <div className="flex items-start justify-between gap-2 mb-1.5">
                                <div className="flex items-center gap-2">
                                    <span className="text-[11px] font-mono text-blue-700 dark:text-blue-300 font-semibold">{job.job_number || "JOB"}</span>
                                    {getPriorityBadge(job.priority)}
                                </div>
                                {getStatusBadge(job.status)}
                            </div>
                            <h4 className="text-sm font-semibold text-slate-900 dark:text-white line-clamp-1">{job.title}</h4>
                            <div className="mt-2 flex flex-wrap items-center gap-y-1 gap-x-3 text-xs text-slate-500 dark:text-slate-400">
                                {job.customer_name && (
                                    <span className="text-slate-700 dark:text-slate-200 font-medium">{job.customer_name}</span>
                                )}
                                {job.asset_name && (
                                    <span className="text-slate-500 dark:text-slate-400 font-mono text-[11px]">• {job.asset_name}</span>
                                )}
                                {job.address && (
                                    <span className="flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1 w-full mt-0.5">
                                        <MapPin className="w-3 h-3 text-slate-500 dark:text-slate-400 flex-shrink-0" />{job.address}
                                    </span>
                                )}
                            </div>
                        </div>
                    ))
                )}
            </div>
        </div>
    );
};

export default TechnicianHome;
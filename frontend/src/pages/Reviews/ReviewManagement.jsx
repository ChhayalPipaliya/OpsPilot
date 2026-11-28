import React, { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import { Star, MessageSquare, ShieldCheck, EyeOff, Eye, Filter, Calendar, CheckCircle, Clock, AlertCircle, RefreshCw, CornerDownRight, Send, User, Briefcase} from "lucide-react";
import { ratingService } from "../../services/ratingService";
import { Button, Badge, Alert, Loader, Modal } from "../../components/ui";

export const ReviewManagement = () => {
    const [ratings, setRatings] = useState([]);
    const [stats, setStats] = useState({
        averageRating: 0,
        totalReviews: 0,
        distribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
        repliedCount: 0,
    });
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [successMessage, setSuccessMessage] = useState(null);
    const [ratingFilter, setRatingFilter] = useState("");
    const [hasReplyFilter, setHasReplyFilter] = useState("");
    const [page, setPage] = useState(1);
    const [pagination, setPagination] = useState({ page: 1, limit: 15, total: 0, totalPages: 1 });
    const [replyModalOpen, setReplyModalOpen] = useState(false);
    const [selectedReview, setSelectedReview] = useState(null);
    const [replyText, setReplyText] = useState("");
    const [actionLoading, setActionLoading] = useState(false);

    const fetchRatings = useCallback(async () => {
        try {
            setLoading(true);
            setError(null);
            const res = await ratingService.listRatings({
                rating: ratingFilter,
                hasReply: hasReplyFilter,
                page,
                limit: 15,
            });

            const items = Array.isArray(res?.data) ? res.data : (res?.data?.items || res?.items || (Array.isArray(res) ? res : []));
            setRatings(items);
            const statsData = res?.meta?.stats || res?.data?.stats || res?.stats;
            if (statsData) {
                setStats(statsData);
            }
            const metaData = res?.meta || res?.data?.pagination || res?.pagination;
            if (metaData) {
                setPagination(prev => ({
                    ...prev,
                    total: metaData.total ?? items.length,
                    totalPages: metaData.totalPages || 1,
                }));
            }

        } catch (err) {
            setError(err.response?.data?.message || "Failed to load customer reviews.");
        } finally {
            setLoading(false);
        }
    }, [ratingFilter, hasReplyFilter, page]);

    useEffect(() => {
        fetchRatings();
    }, [fetchRatings]);

    const handleOpenReply = (review) => {
        setSelectedReview(review);
        setReplyText(review.ownerReply || review.owner_reply || "");
        setReplyModalOpen(true);
    };

    const handleConfirmReply = async (e) => {
        e.preventDefault();
        if (!replyText.trim()) return;

        try {
            setActionLoading(true);
            await ratingService.replyToRating(selectedReview.id, {
                reply: replyText.trim(),
            });
            setReplyModalOpen(false);
            setSelectedReview(null);
            setReplyText("");
            setSuccessMessage("Owner response posted successfully.");
            fetchRatings();
        } catch (err) {
            setError(err.response?.data?.message || "Failed to post reply.");
        } finally {
            setActionLoading(false);
        }
    };

    const handleTogglePublish = async (review) => {
        const isCurrentlyPublished = review.isPublished ?? review.is_published ?? true;
        const action = isCurrentlyPublished ? "unpublish" : "publish";

        try {
            setActionLoading(true);
            if (isCurrentlyPublished) {
                await ratingService.unpublishRating(review.id);
                setSuccessMessage("Review unpublished from public marketplace.");
            } else {
                await ratingService.publishRating(review.id);
                setSuccessMessage("Review published to public marketplace.");
            }
            fetchRatings();
        } catch (err) {
            setError(err.response?.data?.message || `Failed to ${action} review.`);
        } finally {
            setActionLoading(false);
        }
    };

    const isWithin7Days = (createdAt) => {
        const diffMs = Date.now() - new Date(createdAt).getTime();
        return diffMs / (1000 * 60 * 60 * 24) <= 7;
    };

    return (
        <div className="p-4 sm:p-4 lg:p-5 space-y-4 mx-auto">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <div className="flex items-center gap-2 mb-1.5">
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-amber-500/10 text-amber-400 border border-amber-500/30 flex items-center gap-1.5">
                            <Star className="w-3 h-3 fill-amber-400" /> Verified Customer Feedback
                        </span>
                        <span className="text-xs text-slate-500 dark:text-slate-400">•</span>
                        <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">Marketplace Reputation</span>
                    </div>
                    <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight flex items-center gap-2.5 font-heading">
                        <Star className="w-7 h-7 text-amber-800 dark:text-amber-300 fill-amber-400" />
                        <span>Customer Ratings & Reviews</span>
                    </h1>
                    <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
                        Monitor verified job feedback, reply to customers within 7 days, and moderate public marketplace reviews.
                    </p>
                </div>
                <div className="flex items-center gap-3">
                    <Button variant="outline" size="sm" onClick={fetchRatings} disabled={loading}
                        className="text-xs flex items-center gap-1.5 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                        <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin text-blue-700" : ""}`} />
                        <span>Refresh</span>
                    </Button>
                </div>
            </div>
            {error && (
                <Alert variant="danger" onClose={() => setError(null)}>{error}</Alert>
            )}
            {successMessage && (
                <Alert variant="success" onClose={() => setSuccessMessage(null)}>{successMessage}</Alert>
            )}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-xl flex items-center gap-5 backdrop-blur-sm">
                    <div className="text-center shrink-0 pr-4 border-r border-slate-200 dark:border-slate-800">
                        <div className="text-4xl sm:text-5xl font-black text-slate-900 dark:text-white tracking-tight">
                            {Number(stats.averageRating || 0).toFixed(1)}
                        </div>
                        <div className="flex items-center justify-center gap-1 mt-1.5">
                            {[1, 2, 3, 4, 5].map((star) => (
                                <Star key={star}
                                    className={`w-4 h-4 ${
                                        star <= Math.round(stats.averageRating || 0) ? "text-amber-800 fill-amber-400" : "text-slate-700 dark:text-slate-200"
                                    }`}
                                />
                            ))}
                        </div>
                        <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mt-1.5 block">
                            {stats.totalReviews} total review{stats.totalReviews === 1 ? "" : "s"}
                        </span>
                    </div>
                    <div className="flex-1 space-y-1.5">
                        {[5, 4, 3, 2, 1].map((s) => {
                            const count = stats.distribution?.[s] || 0;
                            const pct = stats.totalReviews > 0 ? (count / stats.totalReviews) * 100 : 0;
                            return (
                                <div key={s} className="flex items-center gap-2.5 text-xs">
                                    <span className="w-5 text-slate-500 dark:text-slate-400 font-mono text-[11px] font-semibold">{s}★</span>
                                    <div className="flex-1 h-2 bg-slate-100/90 rounded-full overflow-hidden">
                                        <div className="h-full bg-gradient-to-r from-amber-500 to-amber-400 rounded-full transition-all duration-500" style={{ width: `${pct}%` }}/>
                                    </div>
                                    <span className="w-6 text-right text-slate-500 dark:text-slate-400 font-mono text-[11px]">{count}</span>
                                </div>
                            );
                        })}
                    </div>
                </div>
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-xl flex flex-col justify-between backdrop-blur-sm">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                            Owner Response Rate
                        </span>
                        <div className="w-10 h-10 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 flex items-center justify-center">
                            <MessageSquare className="w-5 h-5" />
                        </div>
                    </div>
                    <div className="my-2">
                        <div className="text-3xl font-extrabold text-slate-900 dark:text-white">
                            {stats.totalReviews > 0 ? `${Math.round(((stats.repliedCount || 0) / stats.totalReviews) * 100)}%` : "100%"}
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                            <strong className="text-slate-800 dark:text-slate-100">{stats.repliedCount || 0}</strong> replied out of <strong className="text-slate-800 dark:text-slate-100">{stats.totalReviews || 0}</strong> reviews
                        </p>
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 border-t border-slate-200 dark:border-slate-800 pt-2.5 flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                        <span>Replies permitted within 7 days of review</span>
                    </div>
                </div>
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-xl flex flex-col justify-between backdrop-blur-sm">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                            Marketplace Status
                        </span>
                        <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center">
                            <ShieldCheck className="w-5 h-5" />
                        </div>
                    </div>
                    <div className="my-2">
                        <div className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                            <span>Direct Public Feedback</span>
                            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                            Published reviews automatically appear on your public provider profile and marketplace directory.
                        </p>
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 border-t border-slate-200 dark:border-slate-800 pt-2.5 flex items-center gap-1.5">
                        <CheckCircle className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-300" />
                        <span>Privacy safe: Only customer first names shown</span>
                    </div>
                </div>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-xl flex flex-wrap items-center justify-between gap-4 backdrop-blur-sm">
                <div className="flex flex-wrap items-center gap-3">
                    <div className="flex items-center gap-1 bg-slate-100/80 dark:bg-slate-950/80 p-1 rounded-xl border border-slate-200 dark:border-slate-800 text-xs">
                        {[
                            { label: "All Stars", val: "" },
                            { label: "5 ★", val: "5" },
                            { label: "4 ★", val: "4" },
                            { label: "3 ★", val: "3" },
                            { label: "1-2 ★", val: "2" },
                        ].map((item) => (
                            <button
                                key={item.val}
                                type="button"
                                onClick={() => {
                                    setRatingFilter(item.val);
                                    setPage(1);
                                }}
                                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                                    ratingFilter === item.val
                                        ? "bg-blue-600 text-white shadow-md shadow-blue-600/30"
                                        : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
                                }`}
                            >
                                {item.label}
                            </button>
                        ))}
                    </div>
                    <div className="flex items-center gap-1 bg-slate-100/80 dark:bg-slate-950/80 p-1 rounded-xl border border-slate-200 dark:border-slate-800 text-xs">
                        {[
                            { label: "All Reviews", val: "" },
                            { label: "Awaiting Reply", val: "false" },
                            { label: "Replied", val: "true" },
                        ].map((item) => (
                            <button
                                key={item.val}
                                type="button"
                                onClick={() => {
                                    setHasReplyFilter(item.val);
                                    setPage(1);
                                }}
                                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                                    hasReplyFilter === item.val
                                        ? "bg-blue-600 text-white shadow-md shadow-blue-600/30"
                                        : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
                                }`}
                            >
                                {item.label}
                            </button>
                        ))}
                    </div>
                </div>
                {(ratingFilter || hasReplyFilter) && (
                    <button
                        className="text-xs text-blue-700 dark:text-blue-300 hover:text-blue-700 underline font-medium cursor-pointer"
                        type="button"
                        onClick={() => {
                            setRatingFilter("");
                            setHasReplyFilter("");
                            setPage(1);
                        }}
                    >
                        Clear Filters
                    </button>
                )}
            </div>
            <div className="space-y-4">
                {loading ? (
                    <div className="py-12 flex flex-col justify-center items-center bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xl space-y-3">
                        <Loader size="lg" />
                        <p className="text-xs text-slate-500 dark:text-slate-400">Loading verified customer reviews...</p>
                    </div>
                ) : ratings.length === 0 ? (
                    <div className="py-10 text-center bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xl p-5 backdrop-blur-sm">
                        <div className="w-16 h-16 rounded-2xl bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-500 dark:text-slate-400 flex items-center justify-center mx-auto mb-4">
                            <Star className="w-8 h-8 text-slate-500 dark:text-slate-400" />
                        </div>
                        <h3 className="text-lg font-bold text-slate-900 dark:text-white">No reviews found</h3>
                        <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-sm mx-auto mt-1.5 leading-relaxed">
                            {ratingFilter || hasReplyFilter
                                ? "No customer reviews match your selected filter criteria."
                                : "Reviews submitted by customers upon job completion will show up here automatically."}
                        </p>
                    </div>
                ) : (
                    ratings.map((review) => {
                        const isPublished = review.isPublished ?? review.is_published ?? true;
                        const ratingNum = review.rating || 5;
                        const hasReply = !!(review.ownerReply || review.owner_reply);
                        const canReply = isWithin7Days(review.createdAt || review.created_at);
                        const tags = review.tags || [];

                        return (
                            <div
                                key={review.id}
                                className={`rounded-2xl border p-5 sm:p-6 transition-all shadow-xl backdrop-blur-sm space-y-4 ${
                                    !isPublished ? "bg-slate-50 dark:bg-slate-900/70 border-amber-500/30" : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700"
                                }`}
                            >
                                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                                    <div className="flex items-start gap-3.5">
                                        <div className="w-11 h-11 rounded-xl bg-blue-500/10 border border-blue-500/20 text-blue-400 flex items-center justify-center font-bold text-base shrink-0">
                                            {(review.customerName || review.customer_name || "C")[0]}
                                        </div>
                                        <div>
                                            <div className="flex items-center gap-2.5">
                                                <h3 className="font-bold text-slate-900 dark:text-white text-base">
                                                    {review.customerName || review.customer_name || "Customer"}
                                                </h3>
                                                {!isPublished && (
                                                    <span className="inline-flex items-center gap-1 text-[11px] px-2.5 py-0.5 rounded-full font-medium bg-amber-500/10 text-amber-400 border border-amber-500/20">
                                                        <EyeOff className="w-3 h-3" /> Unpublished
                                                    </span>
                                                )}
                                            </div>
                                            <div className="flex items-center gap-2 mt-1">
                                                <div className="flex items-center gap-0.5">
                                                    {[1, 2, 3, 4, 5].map((star) => (
                                                        <Star
                                                            key={star}
                                                            className={`w-3.5 h-3.5 ${
                                                                star <= ratingNum ? "text-amber-800 fill-amber-400" : "text-slate-700 dark:text-slate-200"
                                                            }`}
                                                        />
                                                    ))}
                                                </div>
                                                <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                                                    {new Date(review.createdAt || review.created_at).toLocaleDateString()}
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                                        {(review.technicianName || review.technician_name) && (
                                            <div className="flex items-center gap-1.5 bg-slate-100/80 dark:bg-slate-800/80 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200">
                                                <User className="w-3.5 h-3.5 text-blue-700 dark:text-blue-300" />
                                                <span>Tech: <strong className="text-slate-900 dark:text-white font-medium">{review.technicianName || review.technician_name}</strong></span>
                                            </div>
                                        )}
                                        {review.jobNumber && (
                                            <div className="flex items-center gap-1.5 bg-slate-100/80 dark:bg-slate-800/80 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200">
                                                <Briefcase className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                                                <span>Job #{review.jobNumber}</span>
                                            </div>
                                        )}
                                    </div>
                                </div>
                                <div className="text-sm text-slate-800 dark:text-slate-100 pl-0 sm:pl-14">
                                    {review.reviewText || review.review_text ? (
                                        <p className="leading-relaxed whitespace-pre-line text-slate-800 dark:text-slate-100 text-sm">
                                            "{review.reviewText || review.review_text}"
                                        </p>
                                    ) : (
                                        <p className="text-slate-500 dark:text-slate-400 italic text-xs">No written comment provided.</p>
                                    )}
                                    {tags.length > 0 && (
                                        <div className="flex flex-wrap gap-1.5 mt-2.5">
                                            {tags.map((tag) => (
                                                <span key={tag} className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-500/10 text-blue-300 border border-blue-500/20">
                                                    {tag}
                                                </span>
                                            ))}
                                        </div>
                                    )}
                                </div>
                                {hasReply && (
                                    <div className="ml-0 sm:ml-14 bg-white/80 dark:bg-slate-900/80 p-4 rounded-xl border border-slate-200 dark:border-slate-800 flex items-start gap-3">
                                        <CornerDownRight className="w-4 h-4 text-blue-700 dark:text-blue-300 shrink-0 mt-0.5" />
                                        <div className="flex-1 text-xs">
                                            <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-1.5">
                                                <span className="font-semibold text-blue-700 dark:text-blue-300">Your Response:</span>
                                                <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                                                    {new Date(review.ownerReplyAt || review.owner_reply_at).toLocaleDateString()}
                                                </span>
                                            </div>
                                            <p className="text-slate-700 dark:text-slate-200 text-sm leading-relaxed">
                                                {review.ownerReply || review.owner_reply}
                                            </p>
                                        </div>
                                    </div>
                                )}
                                <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs pl-0 sm:pl-14">
                                    <div>
                                        {!canReply && !hasReply && (
                                            <span className="text-slate-500 dark:text-slate-400 text-[11px]">Reply window closed (7-day limit passed)</span>
                                        )}
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <button type="button" disabled={actionLoading} onClick={() => handleTogglePublish(review)}
                                            className="px-3 py-1.5 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 transition-colors flex items-center gap-1.5 cursor-pointer"
                                        >
                                            {isPublished ? (
                                                <>
                                                    <EyeOff className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" /> Unpublish
                                                </>
                                            ) : (
                                                <>
                                                    <Eye className="w-3.5 h-3.5 text-blue-700 dark:text-blue-300" /> Publish
                                                </>
                                            )}
                                        </button>
                                        {canReply && (
                                            <Button variant="secondary" size="sm" onClick={() => handleOpenReply(review)}
                                                className="flex items-center gap-1.5 text-xs bg-slate-100 dark:bg-slate-800 hover:bg-slate-700 text-slate-900 dark:text-white border-slate-300 dark:border-slate-700"
                                            >
                                                <MessageSquare className="w-3.5 h-3.5 text-blue-700 dark:text-blue-300" />
                                                {hasReply ? "Edit Response" : "Reply to Customer"}
                                            </Button>
                                        )}
                                    </div>
                                </div>
                            </div>
                        );
                    })
                )}
            </div>
            <Modal title={selectedReview?.ownerReply ? "Edit Owner Response" : "Reply to Customer Review"} isOpen={replyModalOpen}
                onClose={() => {
                    if (!actionLoading) {
                        setReplyModalOpen(false);
                        setSelectedReview(null);
                    }
                }}
            >
                <form onSubmit={handleConfirmReply} className="space-y-4">
                    <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
                        Your response will be publicly visible beneath the customer's review on your marketplace profile. Replies can be updated within 7 days of the review.
                    </p>
                    <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 uppercase tracking-wider mb-1.5">
                            Response Message *
                        </label>
                        <textarea rows={4} required placeholder="Thank you for your feedback! We are thrilled to hear our team did an excellent job..."
                            value={replyText} onChange={(e) => setReplyText(e.target.value)}
                            className="w-full text-sm p-3.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-white placeholder-slate-500 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition"
                        />
                    </div>
                    <div className="flex justify-end gap-2.5 pt-2">
                        <Button type="button" variant="secondary" disabled={actionLoading} className="text-xs border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                            onClick={() => {
                                setReplyModalOpen(false);
                                setSelectedReview(null);
                            }}
                        >
                            Cancel
                        </Button>
                        <Button type="submit" variant="primary" disabled={actionLoading || !replyText.trim()} className="text-xs bg-blue-600 hover:bg-blue-500 text-white">
                            {actionLoading ? "Posting..." : "Publish Response"}
                        </Button>
                    </div>
                </form>
            </Modal>
        </div>
    );
};

export default ReviewManagement;
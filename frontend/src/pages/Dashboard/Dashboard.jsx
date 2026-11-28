import React, { useState, useEffect, useCallback } from "react";
import { Loader, Alert } from "../../components/ui";
import dashboardService from "../../services/dashboardService";
import { invoiceService } from "../../services/invoiceService";
import { ratingService } from "../../services/ratingService";
import { useAuth } from "../../context/AuthContext";
import { OwnerDashboard } from "./OwnerDashboard";
import { AdminDashboard } from "./AdminDashboard";
import { DispatcherDashboard } from "./DispatcherDashboard";
import { BusinessDashboardRouter } from "../../features/dashboard/BusinessDashboardRouter";

export const Dashboard = () => {
    const { user, organization } = useAuth();
    const [metrics, setMetrics] = useState(null);
    const [upcomingJobs, setUpcomingJobs] = useState([]);
    const [recentRequests, setRecentRequests] = useState([]);
    const [recentCustomers, setRecentCustomers] = useState([]);
    const [recentInvoices, setRecentInvoices] = useState([]);
    const [ratingsData, setRatingsData] = useState({ items: [], stats: { averageRating: 0, totalReviews: 0 } });
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [lastRefreshed, setLastRefreshed] = useState(null);
    const [globalError, setGlobalError] = useState(null);
    const [range, setRange] = useState("all");

    // Strictly derive dashboard role from authenticated user.role (never from URL or UI toggles)
    const authenticatedRole = (user?.role || "OWNER").toUpperCase();

    const formatTime = (date) => {
        return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: true });
    };

    const fetchDashboardData = useCallback(async (isManualRefresh = false, targetRange = range) => {
        try {
            if (isManualRefresh) {
                setRefreshing(true);
            } else {
                setLoading(true);
            }
            setGlobalError(null);

            const [summaryRes, jobsRes, requestsRes, customersRes, ratingsRes, invoicesRes] =
                await Promise.allSettled([
                    dashboardService.getSummaryMetrics(targetRange),
                    dashboardService.getUpcomingJobs(5),
                    dashboardService.getRecentRequests(5),
                    dashboardService.getRecentCustomers(5),
                    ratingService.listRatings({ limit: 4 }),
                    typeof invoiceService?.listInvoices === "function"
                        ? invoiceService.listInvoices({ limit: 5 })
                        : Promise.resolve({ data: [] }),
                ]);

            if (summaryRes.status === "fulfilled") {
                setMetrics(summaryRes.value?.data || summaryRes.value || {});
            }

            if (jobsRes.status === "fulfilled") {
                setUpcomingJobs(jobsRes.value?.data || jobsRes.value || []);
            }

            if (requestsRes.status === "fulfilled") {
                setRecentRequests(requestsRes.value?.data || requestsRes.value || []);
            }

            if (customersRes.status === "fulfilled") {
                setRecentCustomers(customersRes.value?.data || customersRes.value || []);
            }

            if (invoicesRes.status === "fulfilled") {
                const invPayload = invoicesRes.value?.data?.items || invoicesRes.value?.data || invoicesRes.value || [];
                setRecentInvoices(Array.isArray(invPayload) ? invPayload.slice(0, 5) : []);
            }

            if (ratingsRes.status === "fulfilled") {
                const val = ratingsRes.value?.data || ratingsRes.value || {};
                setRatingsData({
                    items: val.items || [],
                    stats: val.stats || { averageRating: 0, totalReviews: 0 },
                });
            }

            setLastRefreshed(formatTime(new Date()));

            if (
                summaryRes.status === "rejected" &&
                jobsRes.status === "rejected" &&
                requestsRes.status === "rejected" &&
                customersRes.status === "rejected" &&
                ratingsRes.status === "rejected"
            ) {
                setGlobalError("Unable to connect to OpsPilot API services. Please verify backend connection.");
            }
        } catch (err) {
            setGlobalError(err?.message || "Unexpected error loading operations center.");
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, [range]);

    const handleRangeChange = (nextRange) => {
        setRange(nextRange);
        fetchDashboardData(true, nextRange);
    };

    useEffect(() => {
        fetchDashboardData();
    }, [fetchDashboardData]);

    if (loading) {
        return (
            <div className="min-h-[75vh] flex flex-col items-center justify-center space-y-3">
                <Loader size="lg" />
                <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">Loading operations workspace...</p>
            </div>
        );
    }

    const commonProps = {
        metrics,
        upcomingJobs,
        recentRequests,
        recentCustomers,
        recentInvoices,
        ratingsData,
        organization,
        onRefresh: () => fetchDashboardData(true, range),
        refreshing,
        lastRefreshed,
    };

    return (
        <div className="mx-auto px-4 sm:px-6 pt-4 pb-12 space-y-4 text-left">
            {globalError && (
                <Alert variant="danger" onClose={() => setGlobalError(null)} className="mb-4">
                    {globalError}
                </Alert>
            )}

            {/* Business-Wise + Role-Aware Dynamic Dashboard */}
            <BusinessDashboardRouter
                organization={organization}
                metrics={metrics}
                userRole={authenticatedRole}
                range={range}
                onRangeChange={handleRangeChange}
                onRefresh={() => fetchDashboardData(true, range)}
                refreshing={refreshing}
                lastRefreshed={lastRefreshed}
            />

            {/* Role-Specific Operations Console */}
            {authenticatedRole === "ADMIN" ? (
                <AdminDashboard {...commonProps} />
            ) : authenticatedRole === "DISPATCHER" ? (
                <DispatcherDashboard {...commonProps} />
            ) : (
                <OwnerDashboard {...commonProps} />
            )}
        </div>
    );
};

export default Dashboard;

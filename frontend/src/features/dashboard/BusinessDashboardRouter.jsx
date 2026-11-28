import React from 'react';
import { getBusinessDashboardConfig } from '../../config/businessDashboards';
import { DashboardHeader } from './DashboardHeader';
import { DashboardStats } from './DashboardStats';
import { DashboardCharts } from './DashboardCharts';
import { RecentActivities } from './RecentActivities';
import { QuickActions } from './QuickActions';

export const BusinessDashboardRouter = ({
    organization,
    metrics,
    userRole,
    range,
    onRangeChange,
    onRefresh,
    refreshing,
    lastRefreshed,
}) => {
    const resolvedBusinessType = metrics?.businessType || organization?.businessType;
    const businessConfig = getBusinessDashboardConfig(resolvedBusinessType);

    return (
        <div className="space-y-4">
            <DashboardHeader
                businessConfig={businessConfig}
                organization={organization}
                metrics={metrics}
                userRole={userRole}
                range={range}
                onRangeChange={onRangeChange}
                onRefresh={onRefresh}
                refreshing={refreshing}
                lastRefreshed={lastRefreshed}
            />
            <DashboardStats metrics={metrics} businessConfig={businessConfig} userRole={userRole} />
            <QuickActions businessConfig={businessConfig} userRole={userRole} />
            <DashboardCharts metrics={metrics} userRole={userRole} />
            <RecentActivities activities={metrics?.recentActivities || []} />
        </div>
    );
};

export default BusinessDashboardRouter;

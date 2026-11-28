import { Sparkles, Home, Building2, Users, ClipboardCheck, Repeat } from 'lucide-react';

const countMatchingJobs = (summary, keywords) => {
    const list = summary?.businessMetrics?.jobsByCategory || [];
    return list
        .filter((item) => {
            const text = `${item.service_name || ''} ${item.category_name || ''}`.toLowerCase();
            return keywords.some((kw) => text.includes(kw));
        })
        .reduce((sum, item) => sum + (Number(item.job_count) || 0), 0);
};

export const cleaningConfig = {
    key: 'cleaning',
    name: 'Cleaning',
    tagline: 'Deep cleaning, sanitization, commercial crews & recurring bookings',
    icon: Sparkles,
    accent: 'purple',
    badgeClass: 'bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-800/80',
    headerGradient: 'from-purple-50 via-white to-fuchsia-50/60 dark:from-slate-900 dark:via-slate-900 dark:to-purple-950/40',
    widgets: [
        {
            id: 'cleaning_bookings',
            label: 'Cleaning Bookings',
            icon: Sparkles,
            href: '/service-requests',
            tone: 'purple',
            getValue: (s) => s?.commonMetrics?.openRequests ?? s?.openRequests ?? 0,
            subtitle: (s) => `${s?.commonMetrics?.todayJobs ?? 0} bookings today`,
        },
        {
            id: 'residential_cleaning',
            label: 'Residential Cleaning',
            icon: Home,
            href: '/jobs',
            tone: 'blue',
            getValue: (s) => countMatchingJobs(s, ['home', 'residential', 'kitchen', 'bathroom', 'sofa', 'deep']),
            subtitle: 'Home deep-clean & sofa care',
        },
        {
            id: 'commercial_cleaning',
            label: 'Commercial Cleaning',
            icon: Building2,
            href: '/jobs',
            tone: 'indigo',
            getValue: (s) => countMatchingJobs(s, ['office', 'commercial', 'carpet', 'floor', 'sanitiz']),
            subtitle: 'Office & facility sanitization',
        },
        {
            id: 'staff_scheduling',
            label: 'Staff Scheduling',
            icon: Users,
            href: '/jobs',
            tone: 'emerald',
            getValue: (s) => s?.commonMetrics?.activeTechnicians ?? 0,
            subtitle: (s) => `${s?.commonMetrics?.activeJobs ?? 0} active crew assignments`,
        },
        {
            id: 'cleaning_checklists',
            label: 'Cleaning Checklists',
            icon: ClipboardCheck,
            href: '/reviews',
            tone: 'amber',
            getValue: (s) => (s?.businessMetrics?.averageRating ? `${s.businessMetrics.averageRating} ★` : `${s?.commonMetrics?.completedJobs ?? 0} done`),
            subtitle: (s) => `${s?.businessMetrics?.totalReviews ?? 0} quality reviews`,
        },
        {
            id: 'recurring_services',
            label: 'Recurring Services',
            icon: Repeat,
            href: '/settings/automations',
            tone: 'cyan',
            getValue: (s) => s?.businessMetrics?.activeAmcs ?? 0,
            subtitle: (s) => `${s?.businessMetrics?.activeAutomations ?? 0} active reminder rules`,
        },
    ],
    sidebarModules: [
        { label: 'Cleaning Bookings', href: '/service-requests', icon: Sparkles },
        { label: 'Quality & Checklists', href: '/reviews', icon: ClipboardCheck, adminOnly: true, feature: 'ratings_enabled' },
        { label: 'Recurring Services', href: '/settings/automations', icon: Repeat, adminOnly: true, feature: 'automation' },
    ],
    quickActions: [
        { label: 'New Cleaning Booking', href: '/service-requests/new', tone: 'purple' },
        { label: 'Assign Cleaning Crew', href: '/jobs', tone: 'blue' },
        { label: 'Recurring Plans', href: '/settings/automations', tone: 'cyan', adminOnly: true },
        { label: 'Customer Reviews', href: '/reviews', tone: 'amber', adminOnly: true },
    ],
};

export default cleaningConfig;

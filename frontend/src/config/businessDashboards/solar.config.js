import { Sun, Wrench, Activity, ClipboardCheck, Gauge, Layers } from 'lucide-react';

const countMatchingJobs = (summary, keywords) => {
    const list = summary?.businessMetrics?.jobsByCategory || [];
    return list
        .filter((item) => {
            const text = `${item.service_name || ''} ${item.category_name || ''}`.toLowerCase();
            return keywords.some((kw) => text.includes(kw));
        })
        .reduce((sum, item) => sum + (Number(item.job_count) || 0), 0);
};

export const solarConfig = {
    key: 'solar',
    name: 'Solar',
    tagline: 'Rooftop EPC installations, inverter health & site surveys',
    icon: Sun,
    accent: 'amber',
    badgeClass: 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800/80',
    headerGradient: 'from-amber-50 via-white to-orange-50/70 dark:from-slate-900 dark:via-slate-900 dark:to-amber-950/40',
    widgets: [
        {
            id: 'solar_installations',
            label: 'Solar Installation Projects',
            icon: Sun,
            href: '/jobs',
            tone: 'amber',
            getValue: (s) => countMatchingJobs(s, ['install', 'rooftop', 'epc', 'solar', 'kw']),
            subtitle: 'Active & scheduled EPC builds',
        },
        {
            id: 'panel_maintenance',
            label: 'Panel Maintenance',
            icon: Wrench,
            href: '/jobs',
            tone: 'sky',
            getValue: (s) => countMatchingJobs(s, ['clean', 'maint', 'panel', 'wash']),
            subtitle: 'Array cleaning & upkeep',
        },
        {
            id: 'inverter_monitoring',
            label: 'Inverter Monitoring',
            icon: Activity,
            href: '/customers',
            tone: 'emerald',
            getValue: (s) => s?.commonMetrics?.totalAssets ?? 0,
            subtitle: 'Registered solar & inverter assets',
        },
        {
            id: 'site_inspections',
            label: 'Site Inspections',
            icon: ClipboardCheck,
            href: '/service-requests',
            tone: 'blue',
            getValue: (s) => s?.commonMetrics?.openRequests ?? s?.openRequests ?? 0,
            subtitle: 'Pending site survey requests',
        },
        {
            id: 'system_performance',
            label: 'System Performance',
            icon: Gauge,
            href: '/reviews',
            tone: 'indigo',
            getValue: (s) => (s?.businessMetrics?.averageRating ? `${s.businessMetrics.averageRating} ★` : `${s?.commonMetrics?.completedJobs ?? 0} done`),
            subtitle: (s) => `${s?.businessMetrics?.activeAmcs ?? 0} active O&M contracts`,
        },
        {
            id: 'installation_progress',
            label: 'Installation Progress',
            icon: Layers,
            href: '/jobs',
            tone: 'violet',
            getValue: (s) => s?.commonMetrics?.activeJobs ?? 0,
            subtitle: (s) => `${s?.commonMetrics?.completedToday ?? 0} completed today`,
        },
    ],
    sidebarModules: [
        { label: 'Installation Projects', href: '/jobs', icon: Sun },
        { label: 'Panel & Asset Registry', href: '/customers', icon: Layers },
        { label: 'Site Inspections', href: '/service-requests', icon: ClipboardCheck },
    ],
    quickActions: [
        { label: 'Book Site Survey', href: '/service-requests/new', tone: 'amber' },
        { label: 'Manage Solar Projects', href: '/jobs', tone: 'blue' },
        { label: 'Create EPC Quotation', href: '/quotations/new', tone: 'emerald' },
        { label: 'Customer Assets', href: '/customers', tone: 'indigo' },
    ],
};

export default solarConfig;

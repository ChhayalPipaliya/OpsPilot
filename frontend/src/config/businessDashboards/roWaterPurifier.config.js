import { Droplets, Filter, Wrench, Bell, ShieldCheck, History } from 'lucide-react';

const countMatchingJobs = (summary, keywords) => {
    const list = summary?.businessMetrics?.jobsByCategory || [];
    return list
        .filter((item) => {
            const text = `${item.service_name || ''} ${item.category_name || ''}`.toLowerCase();
            return keywords.some((kw) => text.includes(kw));
        })
        .reduce((sum, item) => sum + (Number(item.job_count) || 0), 0);
};

export const roWaterPurifierConfig = {
    key: 'ro_water_purifier',
    name: 'RO / Water Purifier',
    tagline: 'Membrane & cartridge replacements, TDS tuning & AMC care',
    icon: Droplets,
    accent: 'cyan',
    badgeClass: 'bg-cyan-50 dark:bg-cyan-950/60 text-cyan-700 dark:text-cyan-300 border-cyan-200 dark:border-cyan-800/80',
    headerGradient: 'from-cyan-50 via-white to-sky-50/70 dark:from-slate-900 dark:via-slate-900 dark:to-cyan-950/40',
    widgets: [
        {
            id: 'filter_replacement',
            label: 'Filter Replacement',
            icon: Filter,
            href: '/inventory',
            tone: 'cyan',
            getValue: (s) => countMatchingJobs(s, ['filter', 'membrane', 'cartridge', 'tds']) || (s?.businessMetrics?.totalParts ?? 0),
            subtitle: (s) => `${s?.businessMetrics?.lowStockParts ?? 0} low-stock cartridges`,
        },
        {
            id: 'ro_installation',
            label: 'RO Installation',
            icon: Droplets,
            href: '/jobs',
            tone: 'blue',
            getValue: (s) => countMatchingJobs(s, ['install', 'ro ', 'purifier', 'setup']),
            subtitle: 'New purifier installations',
        },
        {
            id: 'water_purifier_repairs',
            label: 'Water Purifier Repairs',
            icon: Wrench,
            href: '/service-requests',
            tone: 'amber',
            getValue: (s) => s?.commonMetrics?.openRequests ?? s?.openRequests ?? 0,
            subtitle: 'Open pump, leak & TDS requests',
        },
        {
            id: 'service_reminders',
            label: 'Service Reminders',
            icon: Bell,
            href: '/settings/automations',
            tone: 'indigo',
            getValue: (s) => s?.businessMetrics?.activeAutomations ?? 0,
            subtitle: 'Automated filter-due rules',
        },
        {
            id: 'ro_amc_renewals',
            label: 'AMC Renewals',
            icon: ShieldCheck,
            href: '/settings/automations',
            tone: 'emerald',
            getValue: (s) => s?.businessMetrics?.expiringAmcs ?? 0,
            subtitle: (s) => `${s?.businessMetrics?.activeAmcs ?? 0} active RO AMCs`,
        },
        {
            id: 'customer_service_history',
            label: 'Customer Service History',
            icon: History,
            href: '/customers',
            tone: 'violet',
            getValue: (s) => s?.commonMetrics?.completedJobs ?? 0,
            subtitle: (s) => `${s?.commonMetrics?.totalCustomers ?? 0} purifier households`,
        },
    ],
    sidebarModules: [
        { label: 'Filter & Cartridge Stock', href: '/inventory', icon: Filter, adminOnly: true, feature: 'inventory_enabled' },
        { label: 'Service Reminders', href: '/settings/automations', icon: Bell, adminOnly: true, feature: 'automation' },
    ],
    quickActions: [
        { label: 'Log Filter Service', href: '/service-requests/new', tone: 'cyan' },
        { label: 'Schedule RO Visit', href: '/jobs', tone: 'blue' },
        { label: 'Check Filter Stock', href: '/inventory', tone: 'amber', adminOnly: true },
        { label: 'Customer Profiles', href: '/customers', tone: 'emerald' },
    ],
};

export default roWaterPurifierConfig;

import { Tv, Wrench, Package, History, Cpu, Snowflake } from 'lucide-react';

const countMatchingJobs = (summary, keywords) => {
    const list = summary?.businessMetrics?.jobsByCategory || [];
    return list
        .filter((item) => {
            const text = `${item.service_name || ''} ${item.category_name || ''}`.toLowerCase();
            return keywords.some((kw) => text.includes(kw));
        })
        .reduce((sum, item) => sum + (Number(item.job_count) || 0), 0);
};

export const applianceRepairConfig = {
    key: 'appliance_repair',
    name: 'Appliance Repair',
    tagline: 'Home appliance diagnostics, spare parts & multi-brand care',
    icon: Tv,
    accent: 'emerald',
    badgeClass: 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/80',
    headerGradient: 'from-emerald-50 via-white to-teal-50/70 dark:from-slate-900 dark:via-slate-900 dark:to-emerald-950/40',
    widgets: [
        {
            id: 'appliance_repair_jobs',
            label: 'Appliance Repair Jobs',
            icon: Wrench,
            href: '/jobs',
            tone: 'emerald',
            getValue: (s) => s?.commonMetrics?.activeJobs ?? 0,
            subtitle: (s) => `${s?.commonMetrics?.todayJobs ?? 0} scheduled today`,
        },
        {
            id: 'washing_machine_services',
            label: 'Washing Machine Services',
            icon: Cpu,
            href: '/jobs',
            tone: 'blue',
            getValue: (s) => countMatchingJobs(s, ['wash', 'drum', 'spin']),
            subtitle: 'Front-load & top-load repairs',
        },
        {
            id: 'refrigerator_services',
            label: 'Refrigerator Services',
            icon: Snowflake,
            href: '/jobs',
            tone: 'cyan',
            getValue: (s) => countMatchingJobs(s, ['fridge', 'refrigerator', 'freezer', 'cool']),
            subtitle: 'Thermostat, compressor & seal',
        },
        {
            id: 'ac_tv_repairs',
            label: 'AC / TV Repairs',
            icon: Tv,
            href: '/service-requests',
            tone: 'indigo',
            getValue: (s) => countMatchingJobs(s, ['tv', 'ac', 'microwave', 'oven']) || (s?.commonMetrics?.openRequests ?? 0),
            subtitle: 'Electronics & display service',
        },
        {
            id: 'spare_parts',
            label: 'Spare Parts',
            icon: Package,
            href: '/inventory',
            tone: 'amber',
            getValue: (s) => s?.businessMetrics?.totalParts ?? 0,
            subtitle: (s) => `${s?.businessMetrics?.lowStockParts ?? 0} low stock alerts`,
        },
        {
            id: 'repair_history',
            label: 'Repair History',
            icon: History,
            href: '/jobs',
            tone: 'violet',
            getValue: (s) => s?.commonMetrics?.completedJobs ?? 0,
            subtitle: (s) => `${s?.businessMetrics?.activeWarranties ?? 0} active warranties`,
        },
    ],
    sidebarModules: [
        { label: 'Appliance Registry', href: '/customers', icon: Tv },
        { label: 'Spare Parts Stock', href: '/inventory', icon: Package, adminOnly: true, feature: 'inventory_enabled' },
    ],
    quickActions: [
        { label: 'New Repair Ticket', href: '/service-requests/new', tone: 'emerald' },
        { label: 'Assign Technician', href: '/jobs', tone: 'blue' },
        { label: 'Manage Spare Parts', href: '/inventory', tone: 'amber', adminOnly: true },
        { label: 'Create Estimate', href: '/quotations/new', tone: 'indigo' },
    ],
};

export default applianceRepairConfig;

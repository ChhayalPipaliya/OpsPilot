import { Wind, Wrench, ShieldCheck, CalendarClock, Award, Cpu } from 'lucide-react';

const countMatchingJobs = (summary, keywords) => {
    const list = summary?.businessMetrics?.jobsByCategory || [];
    return list
        .filter((item) => {
            const text = `${item.service_name || ''} ${item.category_name || ''}`.toLowerCase();
            return keywords.some((kw) => text.includes(kw));
        })
        .reduce((sum, item) => sum + (Number(item.job_count) || 0), 0);
};

export const acHvacConfig = {
    key: 'ac_hvac',
    name: 'AC / HVAC',
    tagline: 'Cooling, ventilation, split & VRV climate operations',
    icon: Wind,
    accent: 'sky',
    badgeClass: 'bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-800/80',
    headerGradient: 'from-sky-50 via-white to-blue-50/70 dark:from-slate-900 dark:via-slate-900 dark:to-sky-950/40',
    widgets: [
        {
            id: 'ac_installations',
            label: 'AC Installation Jobs',
            icon: Wind,
            href: '/jobs',
            tone: 'sky',
            getValue: (s) => countMatchingJobs(s, ['install', 'split', 'vrv', 'duct']),
            subtitle: 'Split, window & VRV setups',
        },
        {
            id: 'ac_repairs',
            label: 'AC Repair Requests',
            icon: Wrench,
            href: '/service-requests',
            tone: 'amber',
            getValue: (s) => s?.commonMetrics?.openRequests ?? s?.openRequests ?? 0,
            subtitle: 'Open gas, PCB & cooling tickets',
        },
        {
            id: 'preventive_maintenance',
            label: 'Preventive Maintenance',
            icon: CalendarClock,
            href: '/jobs',
            tone: 'blue',
            getValue: (s) => countMatchingJobs(s, ['preventive', 'service', 'clean', 'coil', 'tune']),
            subtitle: 'Coil wash & seasonal tune-ups',
        },
        {
            id: 'amc_renewals',
            label: 'AMC Renewals',
            icon: ShieldCheck,
            href: '/settings/automations',
            tone: 'emerald',
            getValue: (s) => s?.businessMetrics?.expiringAmcs ?? 0,
            subtitle: (s) => `${s?.businessMetrics?.activeAmcs ?? 0} active contracts`,
        },
        {
            id: 'technician_performance',
            label: 'Technician Performance',
            icon: Award,
            href: '/reviews',
            tone: 'indigo',
            getValue: (s) => (s?.businessMetrics?.averageRating ? `${s.businessMetrics.averageRating} ★` : `${s?.commonMetrics?.completedToday ?? 0} today`),
            subtitle: (s) => `${s?.commonMetrics?.activeTechnicians ?? 0} active HVAC techs`,
        },
        {
            id: 'equipment_warranty',
            label: 'Equipment Warranty',
            icon: Cpu,
            href: '/customers',
            tone: 'violet',
            getValue: (s) => s?.businessMetrics?.activeWarranties ?? 0,
            subtitle: (s) => `${s?.commonMetrics?.totalAssets ?? 0} tracked AC units`,
        },
    ],
    sidebarModules: [
        { label: 'AMC & Renewals', href: '/settings/automations', icon: ShieldCheck, adminOnly: true, feature: 'automation' },
        { label: 'Equipment & Assets', href: '/customers', icon: Cpu },
        { label: 'Maintenance Schedule', href: '/jobs', icon: CalendarClock },
    ],
    quickActions: [
        { label: 'New AC Service Request', href: '/service-requests/new', tone: 'sky' },
        { label: 'Dispatch HVAC Job', href: '/jobs', tone: 'blue' },
        { label: 'Check Spare Parts', href: '/inventory', tone: 'amber', adminOnly: true },
        { label: 'Create Quotation', href: '/quotations/new', tone: 'emerald' },
    ],
};

export default acHvacConfig;

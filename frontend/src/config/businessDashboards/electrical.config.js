import { Zap, Wrench, ShieldAlert, AlertTriangle, Cpu, FolderKanban } from 'lucide-react';

const countMatchingJobs = (summary, keywords) => {
    const list = summary?.businessMetrics?.jobsByCategory || [];
    return list
        .filter((item) => {
            const text = `${item.service_name || ''} ${item.category_name || ''}`.toLowerCase();
            return keywords.some((kw) => text.includes(kw));
        })
        .reduce((sum, item) => sum + (Number(item.job_count) || 0), 0);
};

export const electricalConfig = {
    key: 'electrical',
    name: 'Electrical',
    tagline: 'Wiring projects, MCB panels, load testing & safety audits',
    icon: Zap,
    accent: 'amber',
    badgeClass: 'bg-yellow-50 dark:bg-yellow-950/60 text-yellow-800 dark:text-yellow-300 border-yellow-200 dark:border-yellow-800/80',
    headerGradient: 'from-yellow-50 via-white to-amber-50/70 dark:from-slate-900 dark:via-slate-900 dark:to-yellow-950/30',
    widgets: [
        {
            id: 'electrical_installation',
            label: 'Electrical Installation',
            icon: Zap,
            href: '/jobs',
            tone: 'amber',
            getValue: (s) => countMatchingJobs(s, ['install', 'panel', 'mcb', 'board', 'inverter']),
            subtitle: 'Switchboards, DBs & load setups',
        },
        {
            id: 'wiring_projects',
            label: 'Wiring Projects',
            icon: FolderKanban,
            href: '/jobs',
            tone: 'blue',
            getValue: (s) => countMatchingJobs(s, ['wiring', 'rewir', 'cable', 'phase']),
            subtitle: 'Residential & commercial rewiring',
        },
        {
            id: 'electrical_repairs',
            label: 'Electrical Repairs',
            icon: Wrench,
            href: '/jobs',
            tone: 'indigo',
            getValue: (s) => s?.commonMetrics?.activeJobs ?? 0,
            subtitle: (s) => `${s?.commonMetrics?.completedToday ?? 0} resolved today`,
        },
        {
            id: 'safety_inspections',
            label: 'Safety Inspections',
            icon: ShieldAlert,
            href: '/jobs',
            tone: 'emerald',
            getValue: (s) => countMatchingJobs(s, ['safety', 'audit', 'earth', 'inspect', 'test']),
            subtitle: 'Earthing & load compliance checks',
        },
        {
            id: 'equipment_maintenance',
            label: 'Equipment Maintenance',
            icon: Cpu,
            href: '/customers',
            tone: 'sky',
            getValue: (s) => s?.commonMetrics?.totalAssets ?? 0,
            subtitle: (s) => `${s?.businessMetrics?.totalParts ?? 0} electrical parts stocked`,
        },
        {
            id: 'emergency_requests',
            label: 'Emergency Requests',
            icon: AlertTriangle,
            href: '/service-requests',
            tone: 'rose',
            getValue: (s) => s?.businessMetrics?.emergencyRequests ?? 0,
            subtitle: (s) => `${s?.businessMetrics?.emergencyJobs ?? 0} urgent fault jobs`,
        },
    ],
    sidebarModules: [
        { label: 'Electrical Projects', href: '/jobs', icon: Zap },
        { label: 'Safety & Coverage', href: '/settings/service-area', icon: ShieldAlert },
    ],
    quickActions: [
        { label: 'Log Fault / Emergency', href: '/service-requests/new', tone: 'rose' },
        { label: 'Schedule Wiring Job', href: '/jobs', tone: 'amber' },
        { label: 'Check Electrical Parts', href: '/inventory', tone: 'blue', adminOnly: true },
        { label: 'Create Quote', href: '/quotations/new', tone: 'emerald' },
    ],
};

export default electricalConfig;

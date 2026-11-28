import { Wrench, Droplet, AlertTriangle, Package, CalendarClock, ClipboardList } from 'lucide-react';

const countMatchingJobs = (summary, keywords) => {
    const list = summary?.businessMetrics?.jobsByCategory || [];
    return list
        .filter((item) => {
            const text = `${item.service_name || ''} ${item.category_name || ''}`.toLowerCase();
            return keywords.some((kw) => text.includes(kw));
        })
        .reduce((sum, item) => sum + (Number(item.job_count) || 0), 0);
};

export const plumbingConfig = {
    key: 'plumbing',
    name: 'Plumbing',
    tagline: 'Pipe installations, leak detection, sanitary fittings & emergency dispatch',
    icon: Wrench,
    accent: 'blue',
    badgeClass: 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800/80',
    headerGradient: 'from-blue-50 via-white to-sky-50/70 dark:from-slate-900 dark:via-slate-900 dark:to-blue-950/40',
    widgets: [
        {
            id: 'plumbing_requests',
            label: 'Plumbing Requests',
            icon: ClipboardList,
            href: '/service-requests',
            tone: 'blue',
            getValue: (s) => s?.commonMetrics?.openRequests ?? s?.openRequests ?? 0,
            subtitle: 'Incoming tap, tank & drain requests',
        },
        {
            id: 'pipe_installation',
            label: 'Pipe Installation',
            icon: Wrench,
            href: '/jobs',
            tone: 'sky',
            getValue: (s) => countMatchingJobs(s, ['pipe', 'install', 'sanitary', 'fitting', 'tank']),
            subtitle: 'Piping & sanitary line projects',
        },
        {
            id: 'leakage_repairs',
            label: 'Leakage Repairs',
            icon: Droplet,
            href: '/jobs',
            tone: 'cyan',
            getValue: (s) => countMatchingJobs(s, ['leak', 'seepage', 'block', 'drain', 'repair']),
            subtitle: 'Leak arrest & unclogging jobs',
        },
        {
            id: 'emergency_jobs',
            label: 'Emergency Jobs',
            icon: AlertTriangle,
            href: '/jobs',
            tone: 'rose',
            getValue: (s) => s?.businessMetrics?.emergencyJobs ?? 0,
            subtitle: (s) => `${s?.businessMetrics?.emergencyRequests ?? 0} urgent requests`,
        },
        {
            id: 'material_tracking',
            label: 'Material Tracking',
            icon: Package,
            href: '/inventory',
            tone: 'amber',
            getValue: (s) => s?.businessMetrics?.totalParts ?? 0,
            subtitle: (s) => `${s?.businessMetrics?.lowStockParts ?? 0} low stock fittings`,
        },
        {
            id: 'technician_scheduling',
            label: 'Technician Scheduling',
            icon: CalendarClock,
            href: '/jobs',
            tone: 'emerald',
            getValue: (s) => s?.commonMetrics?.todayJobs ?? 0,
            subtitle: (s) => `${s?.commonMetrics?.activeTechnicians ?? 0} active plumbers`,
        },
    ],
    sidebarModules: [
        { label: 'Material & Fittings', href: '/inventory', icon: Package, adminOnly: true, feature: 'inventory_enabled' },
        { label: 'Emergency Queue', href: '/jobs', icon: AlertTriangle },
    ],
    quickActions: [
        { label: 'Log Leak Request', href: '/service-requests/new', tone: 'blue' },
        { label: 'Dispatch Emergency Job', href: '/jobs', tone: 'rose' },
        { label: 'Fittings Inventory', href: '/inventory', tone: 'amber', adminOnly: true },
        { label: 'Service Zones', href: '/settings/service-area', tone: 'emerald' },
    ],
};

export default plumbingConfig;

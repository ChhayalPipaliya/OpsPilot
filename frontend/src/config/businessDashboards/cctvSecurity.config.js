import { Video, Camera, HardDrive, ShieldAlert, ShieldCheck, FolderKanban } from 'lucide-react';

const countMatchingJobs = (summary, keywords) => {
    const list = summary?.businessMetrics?.jobsByCategory || [];
    return list
        .filter((item) => {
            const text = `${item.service_name || ''} ${item.category_name || ''}`.toLowerCase();
            return keywords.some((kw) => text.includes(kw));
        })
        .reduce((sum, item) => sum + (Number(item.job_count) || 0), 0);
};

export const cctvSecurityConfig = {
    key: 'cctv_security',
    name: 'CCTV / Security',
    tagline: 'IP camera deployments, DVR/NVR maintenance & site audits',
    icon: Video,
    accent: 'indigo',
    badgeClass: 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800/80',
    headerGradient: 'from-indigo-50 via-white to-slate-50 dark:from-slate-900 dark:via-slate-900 dark:to-indigo-950/40',
    widgets: [
        {
            id: 'cctv_installation',
            label: 'CCTV Installation',
            icon: Video,
            href: '/jobs',
            tone: 'indigo',
            getValue: (s) => countMatchingJobs(s, ['install', 'cctv', 'camera', 'ip ']),
            subtitle: 'New camera & cabling deployments',
        },
        {
            id: 'camera_maintenance',
            label: 'Camera Maintenance',
            icon: Camera,
            href: '/service-requests',
            tone: 'sky',
            getValue: (s) => s?.commonMetrics?.openRequests ?? s?.openRequests ?? 0,
            subtitle: 'Feed loss & lens alignment tickets',
        },
        {
            id: 'dvr_nvr_services',
            label: 'DVR / NVR Services',
            icon: HardDrive,
            href: '/jobs',
            tone: 'blue',
            getValue: (s) => countMatchingJobs(s, ['dvr', 'nvr', 'storage', 'hdd', 'network']),
            subtitle: 'Recorder & storage diagnostics',
        },
        {
            id: 'security_inspection',
            label: 'Security System Inspection',
            icon: ShieldAlert,
            href: '/customers',
            tone: 'amber',
            getValue: (s) => s?.commonMetrics?.totalAssets ?? 0,
            subtitle: 'Monitored cameras & recorders',
        },
        {
            id: 'warranty_tracking',
            label: 'Warranty Tracking',
            icon: ShieldCheck,
            href: '/customers',
            tone: 'emerald',
            getValue: (s) => s?.businessMetrics?.activeWarranties ?? 0,
            subtitle: (s) => `${s?.businessMetrics?.expiringWarranties ?? 0} expiring in 30 days`,
        },
        {
            id: 'installation_projects',
            label: 'Installation Projects',
            icon: FolderKanban,
            href: '/jobs',
            tone: 'violet',
            getValue: (s) => s?.commonMetrics?.activeJobs ?? 0,
            subtitle: (s) => `${s?.commonMetrics?.completedJobs ?? 0} completed projects`,
        },
    ],
    sidebarModules: [
        { label: 'Camera & Asset List', href: '/customers', icon: Camera },
        { label: 'Security Installations', href: '/jobs', icon: Video },
    ],
    quickActions: [
        { label: 'New Security Request', href: '/service-requests/new', tone: 'indigo' },
        { label: 'Dispatch CCTV Crew', href: '/jobs', tone: 'blue' },
        { label: 'Check Camera Parts', href: '/inventory', tone: 'amber', adminOnly: true },
        { label: 'Send Quote', href: '/quotations/new', tone: 'emerald' },
    ],
};

export default cctvSecurityConfig;

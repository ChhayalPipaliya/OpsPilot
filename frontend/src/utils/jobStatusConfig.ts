export interface JobStatusItem {
    label: string;
    shortLabel: string;
    color: string;
    bg: string;
    border: string;
    dotColor: string;
    pulse: boolean;
    isActive: boolean;
    isTerminal: boolean;
    description: string;
    step: number;
}

export const JOB_STATUS_CONFIG: Record<string, JobStatusItem> = {
    NEW: {
        label: 'Awaiting Dispatch',
        shortLabel: 'New',
        color: 'text-blue-700 dark:text-blue-300',
        bg: 'bg-blue-50 dark:bg-blue-950/60',
        border: 'border-blue-200 dark:border-blue-800/80',
        dotColor: 'bg-blue-600',
        pulse: false,
        isActive: true,
        isTerminal: false,
        description: 'Your request has been received and is awaiting dispatch.',
        step: 0,
    },
    SCHEDULED: {
        label: 'Scheduled',
        shortLabel: 'Scheduled',
        color: 'text-amber-800 dark:text-amber-300',
        bg: 'bg-amber-50 dark:bg-amber-950/60',
        border: 'border-amber-200 dark:border-amber-800/80',
        dotColor: 'bg-amber-500',
        pulse: true,
        isActive: true,
        isTerminal: false,
        description: 'Your service visit has been scheduled.',
        step: 1,
    },
    ASSIGNED: {
        label: 'Technician Assigned',
        shortLabel: 'Assigned',
        color: 'text-indigo-700 dark:text-indigo-300',
        bg: 'bg-indigo-50 dark:bg-indigo-950/60',
        border: 'border-indigo-200 dark:border-indigo-800/80',
        dotColor: 'bg-indigo-600',
        pulse: false,
        isActive: true,
        isTerminal: false,
        description: 'A technician has been assigned and will arrive at the scheduled time.',
        step: 2,
    },
    EN_ROUTE: {
        label: 'Technician On The Way',
        shortLabel: 'En Route',
        color: 'text-cyan-700 dark:text-cyan-300',
        bg: 'bg-cyan-50 dark:bg-cyan-950/60',
        border: 'border-cyan-200 dark:border-cyan-800/80',
        dotColor: 'bg-cyan-600',
        pulse: true,
        isActive: true,
        isTerminal: false,
        description: 'Your technician is on the way to your location.',
        step: 3,
    },
    ON_SITE: {
        label: 'Technician Arrived',
        shortLabel: 'On Site',
        color: 'text-violet-700 dark:text-violet-300',
        bg: 'bg-violet-50 dark:bg-violet-950/60',
        border: 'border-violet-200 dark:border-violet-800/80',
        dotColor: 'bg-violet-600',
        pulse: true,
        isActive: true,
        isTerminal: false,
        description: 'Your technician has arrived at the service location.',
        step: 4,
    },
    IN_PROGRESS: {
        label: 'Service In Progress',
        shortLabel: 'In Progress',
        color: 'text-orange-700 dark:text-orange-300',
        bg: 'bg-orange-50 dark:bg-orange-950/60',
        border: 'border-orange-200 dark:border-orange-800/80',
        dotColor: 'bg-orange-500',
        pulse: true,
        isActive: true,
        isTerminal: false,
        description: 'Your service is currently being performed.',
        step: 5,
    },
    AWAITING_CUSTOMER: {
        label: 'Waiting for You',
        shortLabel: 'Awaiting You',
        color: 'text-amber-800 dark:text-amber-300',
        bg: 'bg-amber-50 dark:bg-amber-950/60',
        border: 'border-amber-200 dark:border-amber-800/80',
        dotColor: 'bg-amber-500',
        pulse: true,
        isActive: true,
        isTerminal: false,
        description: 'The technician needs your attention or confirmation to proceed.',
        step: 6,
    },
    COMPLETED: {
        label: 'Service Completed',
        shortLabel: 'Completed',
        color: 'text-emerald-700 dark:text-emerald-300',
        bg: 'bg-emerald-50 dark:bg-emerald-950/60',
        border: 'border-emerald-200 dark:border-emerald-800/80',
        dotColor: 'bg-emerald-600',
        pulse: false,
        isActive: false,
        isTerminal: true,
        description: 'Your service has been completed successfully.',
        step: 7,
    },
    CANCELLED: {
        label: 'Service Cancelled',
        shortLabel: 'Cancelled',
        color: 'text-slate-600 dark:text-slate-300',
        bg: 'bg-slate-100 dark:bg-slate-800/80',
        border: 'border-slate-200 dark:border-slate-700',
        dotColor: 'bg-slate-400',
        pulse: false,
        isActive: false,
        isTerminal: true,
        description: 'This service job has been cancelled.',
        step: -1,
    },
};

export const JOB_LIFECYCLE_STEPS: string[] = [
    'NEW',
    'SCHEDULED',
    'ASSIGNED',
    'EN_ROUTE',
    'ON_SITE',
    'IN_PROGRESS',
    'AWAITING_CUSTOMER',
    'COMPLETED',
];

export function getJobStatusConfig(status?: string | null): JobStatusItem {
    const key = (status || 'NEW').toUpperCase();
    return (
        JOB_STATUS_CONFIG[key] || {
            label: key,
            shortLabel: key,
            color: 'text-slate-700',
            bg: 'bg-slate-100',
            border: 'border-slate-200',
            dotColor: 'bg-slate-400',
            pulse: false,
            isActive: false,
            isTerminal: false,
            description: '',
            step: -1,
        }
    );
}

export function getJobStatusBadgeClass(status?: string | null): string {
    const cfg = getJobStatusConfig(status);
    return `inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold font-mono ${cfg.bg} ${cfg.color} border ${cfg.border}`;
}

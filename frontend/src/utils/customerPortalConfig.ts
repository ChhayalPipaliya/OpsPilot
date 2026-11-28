import { Wind, Sun, Droplets, Video, Tv, Wrench, Zap, Sparkles, Shield, LucideIcon } from 'lucide-react';

export interface TradeConfig {
    key: string;
    name: string;
    icon: LucideIcon;
    color: string;
    badgeBg: string;
    description: string;
}

export const BUSINESS_TRADES: Record<string, TradeConfig> = {
    ac_hvac: {
        key: 'ac_hvac',
        name: 'AC / HVAC',
        icon: Wind,
        color: 'text-sky-600',
        badgeBg: 'bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-800/80',
        description: 'Cooling, ventilation, split & VRV maintenance',
    },
    solar: {
        key: 'solar',
        name: 'Solar',
        icon: Sun,
        color: 'text-amber-600',
        badgeBg: 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800/80',
        description: 'Rooftop EPC, inverters, panel cleaning & surveys',
    },
    ro_water_purifier: {
        key: 'ro_water_purifier',
        name: 'RO / Water Purifier',
        icon: Droplets,
        color: 'text-cyan-600',
        badgeBg: 'bg-cyan-50 dark:bg-cyan-950/60 text-cyan-700 dark:text-cyan-300 border-cyan-200 dark:border-cyan-800/80',
        description: 'Membranes, filters, TDS tuning & domestic AMC',
    },
    cctv_security: {
        key: 'cctv_security',
        name: 'CCTV / Security',
        icon: Video,
        color: 'text-indigo-600',
        badgeBg: 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800/80',
        description: 'IP cameras, DVR/NVR, PoE cabling & remote setup',
    },
    appliance_repair: {
        key: 'appliance_repair',
        name: 'Appliance Repair',
        icon: Tv,
        color: 'text-emerald-600',
        badgeBg: 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/80',
        description: 'Washing machines, refrigerators, microwave & parts',
    },
    plumbing: {
        key: 'plumbing',
        name: 'Plumbing',
        icon: Wrench,
        color: 'text-blue-600',
        badgeBg: 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800/80',
        description: 'Pipe joints, sanitary fittings, tanks & leak detection',
    },
    electrical: {
        key: 'electrical',
        name: 'Electrical',
        icon: Zap,
        color: 'text-yellow-600',
        badgeBg: 'bg-yellow-50 dark:bg-yellow-950/60 text-yellow-800 dark:text-yellow-300 border-yellow-200 dark:border-yellow-800/80',
        description: 'Wiring, MCBs, switchboards, load testing & safety',
    },
    cleaning: {
        key: 'cleaning',
        name: 'Cleaning',
        icon: Sparkles,
        color: 'text-purple-600',
        badgeBg: 'bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-800/80',
        description: 'Deep cleaning, floor scrubbing, sanitization & offices',
    },
};

export const getTradeConfig = (tradeKey?: string | null): TradeConfig => {
    if (tradeKey && BUSINESS_TRADES[tradeKey]) {
        return BUSINESS_TRADES[tradeKey];
    }
    return {
        key: tradeKey || 'field_service',
        name: tradeKey ? tradeKey.replace(/_/g, ' ').toUpperCase() : 'Field Service',
        icon: Shield,
        color: 'text-blue-600',
        badgeBg: 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800/80',
        description: 'Field operations and on-demand maintenance',
    };
};

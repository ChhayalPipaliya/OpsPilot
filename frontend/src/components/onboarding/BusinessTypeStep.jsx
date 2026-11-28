import React, { useState } from 'react';
import { Wind, Sun, Droplets, Video, Tv, Wrench, Zap, Sparkles, ArrowRight, ArrowLeft, CheckCircle2 } from 'lucide-react';
import { Button } from '../ui';

const TRADES = [
    { key: 'ac_hvac', name: 'AC / HVAC', icon: Wind, desc: 'Cooling, ventilation, split & VRV maintenance', count: '6 Default Services' },
    { key: 'solar', name: 'Solar', icon: Sun, desc: 'Rooftop EPC, inverters, panel cleaning & surveys', count: '6 Default Services' },
    { key: 'ro_water_purifier', name: 'RO / Water Purifier', icon: Droplets, desc: 'Membranes, filters, TDS tuning & domestic AMC', count: '6 Default Services' },
    { key: 'cctv_security', name: 'CCTV / Security', icon: Video, desc: 'IP cameras, DVR/NVR, PoE cabling & remote setup', count: '6 Default Services' },
    { key: 'appliance_repair', name: 'Appliance Repair', icon: Tv, desc: 'Washing machines, refrigerators, descaling & parts', count: '6 Default Services' },
    { key: 'plumbing', name: 'Plumbing', icon: Wrench, desc: 'Pipe joints, sanitary fittings, tanks & leaks', count: '6 Default Services' },
    { key: 'electrical', name: 'Electrical', icon: Zap, desc: 'Wiring, MCBs, switchboards, load testing & safety', count: '6 Default Services' },
    { key: 'cleaning', name: 'Cleaning', icon: Sparkles, desc: 'Deep cleaning, floor scrubbing, sofas & offices', count: '6 Default Services' },
];

export const BusinessTypeStep = ({ currentTradeKey, onNext, onBack, loading }) => {
    const [selectedKey, setSelectedKey] = useState(currentTradeKey || 'ac_hvac');

    const handleSubmit = (e) => {
        e.preventDefault();
        onNext(selectedKey);
    };

    return (
        <form onSubmit={handleSubmit} className="space-y-4 text-left">
            <div>
                <h3 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">Step 2: Industry Trade</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">OpsPilot configures default services, custom equipment fields, and workflow steps for your primary trade. You may switch this prior to finishing onboarding.</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                {TRADES.map((trade) => {
                    const Icon = trade.icon;
                    const isSelected = selectedKey === trade.key;

                    return (
                        <div key={trade.key} onClick={() => setSelectedKey(trade.key)}
                            className={`p-4 rounded-2xl border transition-all cursor-pointer relative flex flex-col justify-between text-left group ${isSelected ? 'bg-blue-50 border-blue-500 shadow-xl shadow-blue-500/10' : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'}`}
                        >
                            {isSelected && (
                                <div className="absolute top-3 right-3 text-blue-700 dark:text-blue-300"><CheckCircle2 className="w-5 h-5 fill-blue-500/20" /></div>
                            )}
                            <div className="space-y-3">
                                <div className={`w-10 h-10 rounded-xl flex items-center justify-center transition-colors ${isSelected ? 'bg-blue-600 text-white shadow-md shadow-blue-500/30' : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 group-hover:text-slate-900' }`}>
                                    <Icon className="w-5 h-5" />
                                </div>
                                <div>
                                    <h4 className="text-sm font-bold text-slate-900 dark:text-white tracking-tight">{trade.name}</h4>
                                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">{trade.desc}</p>
                                </div>
                            </div>
                            <div className="mt-4 pt-3 border-t border-slate-200 dark:border-slate-800">
                                <span className="text-[10px] font-mono text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/50 px-2 py-0.5 rounded border border-blue-200 dark:border-blue-800/70">{trade.count}</span>
                            </div>
                        </div>
                    );
                })}
            </div>
            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <Button type="button" variant="ghost" size="md" onClick={onBack} icon={ArrowLeft}>Back</Button>
                <Button type="submit" variant="primary" size="lg" loading={loading} iconRight={ArrowRight}>Confirm Trade & Load Services</Button>
            </div>
        </form>
    );
};

export default BusinessTypeStep;
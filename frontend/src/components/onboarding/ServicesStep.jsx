import React, { useState, useEffect } from 'react';
import { ArrowRight, ArrowLeft, Clock, IndianRupee } from 'lucide-react';
import { Button } from '../ui';

export const ServicesStep = ({ services = [], onNext, onBack, loading }) => {
    const [items, setItems] = useState([]);

    useEffect(() => {
        if (services && services.length > 0) {
            setItems(
                services.map((s) => ({
                    serviceId: s.service_id || s.id,
                    name: s.name || s.default_name,
                    defaultName: s.default_name || s.name,
                    categoryName: s.category_name || 'General',
                    duration: s.estimated_duration_minutes || 60,
                    price: s.price !== undefined ? s.price : s.base_price,
                    isEnabled: s.is_enabled !== undefined ? s.is_enabled : true,
                    description: s.description || '',
                }))
            );
        }
    }, [services]);
    const handleToggle = (index) => {
        setItems((prev) => prev.map((item, i) => (i === index ? { ...item, isEnabled: !item.isEnabled } : item)));
    };

    const handlePriceChange = (index, val) => {
        setItems((prev) => prev.map((item, i) => (i === index ? { ...item, price: val } : item)));
    };

    const handleNameChange = (index, val) => {
        setItems((prev) => prev.map((item, i) => (i === index ? { ...item, name: val } : item)));
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        const payload = items.map((item) => ({
            serviceId: item.serviceId,
            isEnabled: item.isEnabled,
            customPrice: parseFloat(item.price) || 0,
            customName: item.name !== item.defaultName ? item.name : undefined,
        }));
        onNext(payload);
    };

    return (
        <form onSubmit={handleSubmit} className="space-y-4 text-left">
            <div>
                <h3 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">Step 3: Service Catalog & Pricing</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Review default industry services. Toggle offerings on or off, and adjust base dispatch prices in INR.</p>
            </div>
            <div className="space-y-3">
                {items.map((svc, index) => (
                    <div key={svc.serviceId} className={`p-4 rounded-2xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${svc.isEnabled ? 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700' : 'bg-slate-50 dark:bg-slate-900/70 border-slate-900 opacity-60'}`}>
                        <div className="flex items-start gap-3 flex-1">
                            <input type="checkbox" checked={svc.isEnabled} onChange={() => handleToggle(index)} className="w-5 h-5 rounded border-slate-300 dark:border-slate-700 bg-white text-blue-600 focus:ring-blue-500 mt-1 cursor-pointer"/>
                            <div className="space-y-1">
                                <input type="text" value={svc.name} onChange={(e) => handleNameChange(index, e.target.value)} disabled={!svc.isEnabled} className="bg-transparent text-sm font-bold text-slate-900 dark:text-white focus:outline-none focus:border-b border-blue-500 w-full disabled:text-slate-500"/>
                                <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-1">{svc.description}</p>
                                <div className="flex items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400 pt-0.5">
                                    <span className="flex items-center gap-1 font-mono">
                                        <Clock className="w-3 h-3 text-slate-500 dark:text-slate-400" />
                                        {svc.duration} mins
                                    </span>
                                    <span>•</span>
                                    <span className="text-blue-700 dark:text-blue-300">{svc.categoryName}</span>
                                </div>
                            </div>
                        </div>
                        <div className="flex items-center gap-2 self-end sm:self-center">
                            <div className="relative">
                                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-500 dark:text-slate-400">
                                    <IndianRupee className="w-3.5 h-3.5" />
                                </div>
                                <input type="number" step="1" value={svc.price} onChange={(e) => handlePriceChange(index, e.target.value)} disabled={!svc.isEnabled} placeholder="0" className="w-28 pl-8 pr-3 py-2 rounded-xl bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-mono text-sm border border-slate-300 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-40"/>
                            </div>
                        </div>
                    </div>
                ))}
            </div>
            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <Button type="button" variant="ghost" size="md" onClick={onBack} icon={ArrowLeft}>Back</Button>
                <Button type="submit" variant="primary" size="lg" loading={loading} iconRight={ArrowRight}>Save Services & Continue</Button>
            </div>
        </form>
    );
};

export default ServicesStep;
import React, { useState } from 'react';
import { DynamicFieldRenderer } from './DynamicFieldRenderer';
import { Sliders, CheckCircle2, Sparkles } from 'lucide-react';
import { Button } from '../ui';

export const DynamicServiceForm = ({
    services = [],
    customFields = [],
    onSubmit,
    className = '',
}) => {
    const [selectedServiceId, setSelectedServiceId] = useState(
        services[0]?.id || ''
    );
    const [formData, setFormData] = useState({});
    const [submittedData, setSubmittedData] = useState(null);

    const selectedService = services.find((s) => s.id === selectedServiceId) || services[0];
    const applicableFields = customFields.filter(
        (f) => !f.service_id || (selectedService && f.service_id === selectedService.id)
    );

    const handleFieldChange = (key, val) => {
        setFormData((prev) => ({
            ...prev,
            [key]: val,
        }));
    };

    const handleServiceChange = (e) => {
        setSelectedServiceId(e.target.value);
        setFormData({});
        setSubmittedData(null);
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        setSubmittedData(formData);
        if (onSubmit) onSubmit({ service: selectedService, fields: formData });
    };

    return (
        <div className={`space-y-6 ${className}`}>
            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-left space-y-3">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <Sliders className="w-4 h-4 text-blue-700 dark:text-blue-300" />
                        <h4 className="text-sm font-semibold text-slate-900 dark:text-white">Select Service To Test Dynamic Schema</h4>
                    </div>
                    <span className="text-[11px] text-blue-700 dark:text-blue-300 font-mono">{applicableFields.length} Dynamic Fields</span>
                </div>
                <select value={selectedService?.id || ''} onChange={handleServiceChange}
                    className="w-full rounded-xl bg-white dark:bg-slate-900 text-slate-900 dark:text-white border border-slate-300 dark:border-slate-700 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
                >
                    {services.map((svc) => (
                        <option key={svc.id} value={svc.id}>{svc.name} — ₹{svc.price || svc.base_price} ({svc.estimated_duration_minutes || 60} mins)</option>
                    ))}
                </select>
                {selectedService?.description && (
                    <p className="text-xs text-slate-500 dark:text-slate-400">{selectedService.description}</p>
                )}
            </div>
            <form onSubmit={handleSubmit} className="space-y-4 text-left">
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-4">
                    <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
                        <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">Service Specific Fields (Rendered via DynamicFieldRenderer)</span>
                        <span className="text-[11px] px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/70 text-emerald-700 dark:text-emerald-300 font-medium">Live Schema</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        {applicableFields.map((field) => (
                            <DynamicFieldRenderer key={field.key} field={field} value={formData[field.key]} onChange={handleFieldChange} className={field.field_type === 'textarea' ? 'sm:col-span-2' : ''}/>
                        ))}
                    </div>
                    <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-end">
                        <Button type="submit" variant="primary" size="md" icon={Sparkles}>Test Collect Field Payload</Button>
                    </div>
                </div>
            </form>
            {submittedData && (
                <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-left space-y-2 animate-in fade-in duration-200">
                    <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Captured Dynamic JSON Payload (Stored in `jobs.custom_fields_data`):</span>
                    </div>
                    <pre className="p-3 rounded-xl bg-white dark:bg-slate-900 text-sky-700 font-mono text-xs overflow-x-auto border border-slate-200 dark:border-slate-800">{JSON.stringify(submittedData, null, 2)}</pre>
                </div>
            )}
        </div>
    );
};

export default DynamicServiceForm;
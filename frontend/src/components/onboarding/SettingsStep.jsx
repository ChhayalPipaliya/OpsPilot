import React, { useState } from 'react';
import { Phone, Mail, ArrowRight, ArrowLeft } from 'lucide-react';
import { Input, Button } from '../ui';

export const SettingsStep = ({ initialSettings, onNext, onBack, loading }) => {
    const [formData, setFormData] = useState({
        currency: initialSettings?.currency || 'INR',
        timezone: initialSettings?.timezone || 'Asia/Kolkata',
        dateFormat: initialSettings?.date_format || 'DD/MM/YYYY',
        businessEmail: initialSettings?.business_email || '',
        businessPhone: initialSettings?.business_phone || '',
        addressLine1: initialSettings?.address_line1 || '',
        city: initialSettings?.city || '',
        state: initialSettings?.state || '',
        postalCode: initialSettings?.postal_code || '',
    });

    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData((prev) => ({ ...prev, [name]: value }));
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        onNext(formData);
    };

    return (
        <form onSubmit={handleSubmit} className="space-y-4 text-left">
            <div>
                <h3 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">Step 4: Regional & Dispatch Preferences</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Set up localized billing currency, operational timezone, and customer invoice header details.</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1.5 text-left">
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 tracking-wide">Billing Currency <span className="text-red-700 dark:text-red-300">*</span></label>
                    <select name="currency" value={formData.currency} onChange={handleChange}
                        className="w-full rounded-xl bg-white dark:bg-slate-900 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-800 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
                    >
                        <option value="INR">INR (₹ - Indian Rupee)</option>
                        <option value="USD">USD ($ - US Dollar)</option>
                        <option value="AED">AED (د.إ - UAE Dirham)</option>
                    </select>
                </div>
                <div className="space-y-1.5 text-left">
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 tracking-wide">Operational Timezone <span className="text-red-700 dark:text-red-300">*</span></label>
                    <select name="timezone" value={formData.timezone} onChange={handleChange}
                        className="w-full rounded-xl bg-white dark:bg-slate-900 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-800 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
                    >
                        <option value="Asia/Kolkata">Asia/Kolkata (IST +5:30)</option>
                        <option value="Asia/Dubai">Asia/Dubai (GST +4:00)</option>
                        <option value="UTC">UTC (+0:00)</option>
                    </select>
                </div>
                <div className="space-y-1.5 text-left">
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 tracking-wide">Date Display Format</label>
                    <select name="dateFormat" value={formData.dateFormat} onChange={handleChange}
                        className="w-full rounded-xl bg-white dark:bg-slate-900 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-800 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
                    >
                        <option value="DD/MM/YYYY">DD/MM/YYYY (Indian Standard)</option>
                        <option value="YYYY-MM-DD">YYYY-MM-DD (ISO)</option>
                        <option value="MM/DD/YYYY">MM/DD/YYYY (US)</option>
                    </select>
                </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input label="Customer Care / Dispatch Email" name="businessEmail" type="email" value={formData.businessEmail} onChange={handleChange} icon={Mail} placeholder="support@company.com"/>
                <Input label="Customer Helpline Phone" name="businessPhone" value={formData.businessPhone} onChange={handleChange} icon={Phone} placeholder="+91 (Toll-Free / Direct)"/>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Input label="Operating City" name="city" value={formData.city} onChange={handleChange} placeholder="e.g. Mumbai"/>
                <Input label="State / Province" name="state" value={formData.state} onChange={handleChange} placeholder="e.g. Maharashtra"/>
                <Input label="Postal Code (PIN)" name="postalCode" value={formData.postalCode} onChange={handleChange} placeholder="e.g. 400001"/>
            </div>
            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <Button type="button" variant="ghost" size="md" onClick={onBack} icon={ArrowLeft}>Back</Button>
                <Button type="submit" variant="primary" size="lg" loading={loading} iconRight={ArrowRight}>Save Preferences & Review</Button>
            </div>
        </form>
    );
};

export default SettingsStep;
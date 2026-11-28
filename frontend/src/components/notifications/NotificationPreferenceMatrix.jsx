import React, { useState, useEffect } from 'react';
import { Mail, MessageSquare, Smartphone, Bell, Check, Loader2 } from 'lucide-react';
import { Card, Button } from '../ui';
import notificationService from '../../services/notificationService';

const EVENTS = [
    { key: 'JOB_SCHEDULED', label: 'Job Scheduled', desc: 'When service job is created or scheduled with a technician' },
    { key: 'TECHNICIAN_EN_ROUTE', label: 'Technician En Route', desc: 'When technician starts journey to customer site' },
    { key: 'CUSTOMER_APPROVAL_REQUESTED', label: 'Approval Required', desc: 'When OTP or customer service signoff is requested' },
    { key: 'JOB_COMPLETED', label: 'Job Completed', desc: 'When job is finished with digital service report link' },
    { key: 'PAYMENT_DUE', label: 'Payment Due', desc: 'Upcoming or overdue invoice payment reminders' },
    { key: 'PAYMENT_CAPTURED', label: 'Payment Received', desc: 'Successful receipt and invoice settlement confirmation' },
    { key: 'WARRANTY_EXPIRING', label: 'Warranty Expiring', desc: 'Equipment warranty renewal reminders (30/14/7/1 days)' },
    { key: 'AMC_DUE', label: 'AMC Renewal Due', desc: 'Annual maintenance contract expiry and visit reminders' },
];

const CHANNELS = [
    { key: 'WHATSAPP', label: 'WhatsApp', icon: MessageSquare, color: 'text-emerald-700' },
    { key: 'EMAIL', label: 'Email', icon: Mail, color: 'text-blue-700' },
    { key: 'SMS', label: 'SMS', icon: Smartphone, color: 'text-amber-800' },
    { key: 'IN_APP', label: 'In-App', icon: Bell, color: 'text-purple-700' },
];

export const NotificationPreferenceMatrix = () => {
    const [preferences, setPreferences] = useState({});
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [savedSuccess, setSavedSuccess] = useState(false);

    useEffect(() => {
        loadPreferences();
    }, []);

    const loadPreferences = async () => {
        try {
            setLoading(true);
            const res = await notificationService.getPreferences();
            const prefMap = {};
            (res.data || []).forEach((p) => {
                prefMap[`${p.event_key}_${p.channel}`] = p.is_enabled;
            });
            setPreferences(prefMap);
        } catch (err) {
            console.error('Failed to load preferences:', err);
        } finally {
            setLoading(false);
        }
    };

    const togglePreference = (eventKey, channel) => {
        const key = `${eventKey}_${channel}`;
        setPreferences((prev) => ({
            ...prev,
            [key]: prev[key] === undefined ? false : !prev[key],
        }));
    };

    const handleSave = async () => {
        try {
            setSaving(true);
            setSavedSuccess(false);
            const payload = [];
            EVENTS.forEach((e) => {
                CHANNELS.forEach((c) => {
                    const key = `${e.key}_${c.key}`;
                    const isEnabled = preferences[key] !== false;
                    payload.push({
                        eventKey: e.key,
                        channel: c.key,
                        isEnabled,
                    });
                });
            });

            await notificationService.updatePreferences(payload);
            setSavedSuccess(true);
            setTimeout(() => setSavedSuccess(false), 3000);
        } catch (err) {
            console.error('Failed to update preferences:', err);
        } finally {
            setSaving(false);
        }
    };

    if (loading) {
        return (
            <div className="py-8 flex justify-center items-center text-slate-500 dark:text-slate-400">
                <Loader2 className="w-6 h-6 animate-spin mr-2" />Loading notification matrix...
            </div>
        );
    }
    return (
        <Card className="p-4 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 space-y-4 text-left">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
                <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white font-heading">Multi-Channel Communication Matrix</h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Configure automated outbound channels for client events and internal team alerts.</p>
                </div>
                <Button variant="primary" size="sm" onClick={handleSave} disabled={saving} className="text-xs shrink-0">
                    {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin mr-1" /> : <Check className="w-3.5 h-3.5 mr-1" />}
                    {savedSuccess ? 'Preferences Saved!' : 'Save Preferences'}
                </Button>
            </div>
            <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                    <thead>
                        <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                            <th className="py-3 px-3 font-semibold">Business Event</th>
                            {CHANNELS.map((ch) => {
                                const Icon = ch.icon;
                                return (
                                    <th key={ch.key} className="py-3 px-3 text-center font-semibold">
                                        <div className="flex items-center justify-center gap-1.5">
                                            <Icon className={`w-3.5 h-3.5 ${ch.color}`} />
                                            <span>{ch.label}</span>
                                        </div>
                                    </th>
                                );
                            })}
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                        {EVENTS.map((ev) => (
                            <tr key={ev.key} className="hover:bg-slate-50 dark:hover:bg-slate-800/60 transition">
                                <td className="py-3.5 px-3">
                                    <div className="font-semibold text-slate-800 dark:text-slate-100">{ev.label}</div>
                                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{ev.desc}</div>
                                </td>
                                {CHANNELS.map((ch) => {
                                    const key = `${ev.key}_${ch.key}`;
                                    const isEnabled = preferences[key] !== false;
                                    return (
                                        <td key={ch.key} className="py-3.5 px-3 text-center">
                                            <button type="button" onClick={() => togglePreference(ev.key, ch.key)} title={`${isEnabled ? 'Disable' : 'Enable'} ${ch.label} for ${ev.label}`}
                                                className={`w-9 h-5 inline-flex items-center rounded-full transition-colors p-0.5 cursor-pointer ${isEnabled ? 'bg-blue-600' : 'bg-slate-100 dark:bg-slate-800' }`}
                                            >
                                                <span className={`w-4 h-4 rounded-full bg-white transition-transform ${isEnabled ? 'translate-x-4' : 'translate-x-0' }`} />
                                            </button>
                                        </td>
                                    );
                                })}
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </Card>
    );
};

export default NotificationPreferenceMatrix;
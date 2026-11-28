import React, { useState } from 'react';
import { Moon, Clock, Globe, Check } from 'lucide-react';
import { Card, Button, Badge } from '../../components/ui';
import { NotificationPreferenceMatrix } from '../../components/notifications/NotificationPreferenceMatrix';
import { useAuth } from '../../context/AuthContext';

export const NotificationSettings = () => {
    const { organization } = useAuth();
    const [quietHours, setQuietHours] = useState({
        enabled: true,
        start: '21:00',
        end: '08:00',
        timezone: organization?.timezone || 'Asia/Kolkata',
    });
    const [saved, setSaved] = useState(false);

    const handleSaveQuietHours = (e) => {
        e.preventDefault();
        setSaved(true);
        setTimeout(() => setSaved(false), 3000);
    };

    return (
        <div className="mx-auto px-4 sm:px-6 pt-6 pb-16 space-y-4 text-left">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
                <div>
                    <h1 className="text-xl font-extrabold text-slate-900 dark:text-white font-heading tracking-tight">Notification Preferences & Delivery Rules</h1>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Manage outbound messaging channels, business hours, and notification schedules.</p>
                </div>
                <div className="flex items-center gap-2">
                    <Badge variant="outline" className="text-xs text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800/70 bg-blue-50 dark:bg-blue-950/50">
                        <Globe className="w-3 h-3 mr-1" />Timezone: {quietHours.timezone}
                    </Badge>
                </div>
            </div>
            <NotificationPreferenceMatrix />
            <Card className="p-4 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 space-y-4">
                <div className="flex items-center gap-2.5 pb-3 border-b border-slate-200 dark:border-slate-800">
                    <div className="w-8 h-8 rounded-lg bg-indigo-600/20 text-indigo-400 flex items-center justify-center">
                        <Moon className="w-4 h-4" />
                    </div>
                    <div>
                        <h3 className="text-sm font-bold text-slate-900 dark:text-white font-heading">Quiet Hours & Customer Contact Policies</h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Prevent non-urgent automated messages during evening or night hours.</p>
                    </div>
                </div>
                <form onSubmit={handleSaveQuietHours} className="space-y-4 text-xs">
                    <div className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-950 rounded-xl border border-slate-200 dark:border-slate-800">
                        <div>
                            <div className="font-semibold text-slate-800 dark:text-slate-100">Enforce Quiet Hours Window</div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">Outbound customer notifications during this window will be held in queue until the morning window.</div>
                        </div>
                        <button type="button" onClick={() => setQuietHours({ ...quietHours, enabled: !quietHours.enabled })}
                            className={`w-9 h-5 inline-flex items-center rounded-full transition-colors p-0.5 cursor-pointer ${quietHours.enabled ? 'bg-blue-600' : 'bg-slate-100 dark:bg-slate-800' }`}
                        >
                            <span className={`w-4 h-4 rounded-full bg-white transition-transform ${quietHours.enabled ? 'translate-x-4' : 'translate-x-0' }`} />
                        </button>
                    </div>

                    {quietHours.enabled && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div className="space-y-1">
                                <label className="font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                                    <Clock className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />Quiet Hours Start (Evening)
                                </label>
                                <input type="time" value={quietHours.start} onChange={(e) => setQuietHours({ ...quietHours, start: e.target.value })}
                                    className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                                />
                            </div>
                            <div className="space-y-1">
                                <label className="font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                                    <Clock className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />Quiet Hours End (Morning)
                                </label>
                                <input type="time" value={quietHours.end} onChange={(e) => setQuietHours({ ...quietHours, end: e.target.value })}
                                    className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                                />
                            </div>
                        </div>
                    )}
                    <div className="flex justify-end pt-2">
                        <Button variant="secondary" size="sm" type="submit" className="text-xs">
                            <Check className="w-3.5 h-3.5 mr-1" />
                            {saved ? 'Schedule Saved!' : 'Save Quiet Hours'}
                        </Button>
                    </div>
                </form>
            </Card>
        </div>
    );
};

export default NotificationSettings;
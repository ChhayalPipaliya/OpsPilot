import React, { useState, useEffect } from "react";
import { Settings, Save, RefreshCw } from "lucide-react";
import { platformService } from "../../../services/platformService";
import { Button, Alert } from "../../../components/ui";

export const PlatformSettings = () => {
    const [settings, setSettings] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [successMsg, setSuccessMsg] = useState(null);
    const [savingKey, setSavingKey] = useState(null);
    const [formValues, setFormValues] = useState({});

    const fetchSettings = async () => {
        setLoading(true);
        setError(null);
        try {
            const res = await platformService.getSettings();
            const list = res.data || [];
            setSettings(list);

            const map = {};
            list.forEach((item) => {
                map[item.key] = typeof item.value === "object" ? JSON.stringify(item.value, null, 2) : item.value;
            });
            setFormValues(map);
        } catch (err) {
            setError(err.message || "Failed to load platform settings");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchSettings();
    }, []);

    const handleSave = async (key) => {
        setSavingKey(key);
        setError(null);
        setSuccessMsg(null);
        try {
            let val = formValues[key];
            if (
                typeof val === "string" &&
                (val.startsWith("{") || val.startsWith("[") || val.startsWith('"'))
            ) {
                try {
                    val = JSON.parse(val);
                } catch  { }
            } else if (!isNaN(Number(val)) && val !== "") {
                val = Number(val);
            }

            await platformService.updateSetting({ key, value: val });
            setSuccessMsg(`Setting "${key}" updated successfully.`);
            fetchSettings();
        } catch (err) {
            setError(err.message || `Failed to update setting ${key}`);
        } finally {
            setSavingKey(null);
        }
    };

    return (
        <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
                        <Settings className="w-6 h-6 text-violet-700 dark:text-violet-300" />Platform Configuration
                    </h1>
                    <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">Global system parameters, trial durations, feature flags, and administrative controls.</p>
                </div>
                <Button variant="outline" size="sm" onClick={fetchSettings} iconLeft={RefreshCw} loading={loading}>Refresh</Button>
            </div>
            {error && (
                <Alert variant="error" onClose={() => setError(null)}>{error}</Alert>
            )}
            {successMsg && (
                <Alert variant="success" onClose={() => setSuccessMsg(null)}>{successMsg}</Alert>
            )}
            {loading ? (
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-12 text-center text-gray-500 dark:text-slate-400">
                    <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-violet-700 dark:text-violet-300" />Loading platform settings...
                </div>
            ) : settings.length === 0 ? (
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-12 text-center text-gray-500 dark:text-slate-400">No platform settings found in the database.</div>
            ) : (
                <div className="space-y-4">
                    {settings.map((item) => (
                        <div key={item.key} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 hover:border-slate-300 transition-colors">
                            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                                <div className="space-y-1 max-w-md">
                                    <span className="font-mono text-xs text-violet-700 dark:text-violet-300 font-semibold uppercase tracking-wider">{item.key}</span>
                                    <p className="text-sm text-slate-700 dark:text-slate-200">{item.description || "System configuration parameter."}</p>
                                    {item.updated_at && (
                                        <span className="text-[11px] text-gray-500 dark:text-slate-400 block">Last updated: {new Date(item.updated_at).toLocaleString()}</span>
                                    )}
                                </div>
                                <div className="flex-1 max-w-lg space-y-2">
                                    {typeof item.value === "boolean" || formValues[item.key] === "true" || formValues[item.key] === "false" ? (
                                        <div className="flex items-center gap-3">
                                            <label className="flex items-center gap-2 text-sm text-slate-900 dark:text-white cursor-pointer">
                                                <input type="checkbox" className="rounded border-slate-300 dark:border-slate-700 text-violet-600 bg-slate-50 dark:bg-slate-950 focus:ring-violet-500"
                                                    checked={ formValues[item.key] === true || formValues[item.key] === "true"}
                                                    onChange={(e) =>
                                                        setFormValues({
                                                            ...formValues,
                                                            [item.key]: e.target.checked,
                                                        })
                                                    }
                                                />
                                                <span>Enabled</span>
                                            </label>
                                        </div>
                                    ) : typeof item.value === "object" ? (
                                        <textarea rows="3" value={formValues[item.key] || ""}
                                            onChange={(e) =>
                                                setFormValues({
                                                    ...formValues,
                                                    [item.key]: e.target.value,
                                                })
                                            }
                                            className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg p-2.5 font-mono text-xs text-emerald-700 dark:text-emerald-300 focus:outline-none focus:border-violet-500"
                                        />
                                    ) : (
                                        <input type="text"
                                            value={
                                                formValues[item.key] !== undefined ? formValues[item.key] : ""
                                            }
                                            onChange={(e) =>
                                                setFormValues({
                                                    ...formValues,
                                                    [item.key]: e.target.value,
                                                })
                                            }
                                            className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-violet-500"
                                        />
                                    )}
                                    <div className="flex justify-end">
                                        <Button variant="primary" size="sm" loading={savingKey === item.key} onClick={() => handleSave(item.key)} iconLeft={Save} className="bg-violet-600 hover:bg-violet-500 border-none text-xs">
                                            Save Key
                                        </Button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};

export default PlatformSettings;

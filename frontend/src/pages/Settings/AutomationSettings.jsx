import React, { useState, useEffect } from "react";
import { Layers, Sliders, Plus, Edit2, Trash2 } from "lucide-react";
import { Card, Button, Badge } from "../../components/ui";
import { TemplateEditor } from "../../components/notifications/TemplateEditor";
import { FeatureGate } from "../../components/subscription/FeatureGate";
import notificationService from "../../services/notificationService";

export const AutomationSettings = () => {
    const [activeTab, setActiveTab] = useState("rules");
    const [rules, setRules] = useState([]);
    const [templates, setTemplates] = useState([]);
    const [loading, setLoading] = useState(true);
    const [isRuleModalOpen, setIsRuleModalOpen] = useState(false);
    const [isTemplateModalOpen, setIsTemplateModalOpen] = useState(false);
    const [selectedTemplate, setSelectedTemplate] = useState(null);
    const [saving, setSaving] = useState(false);
    const [newRule, setNewRule] = useState({
        name: "",
        eventKey: "JOB_SCHEDULED",
        channel: "WHATSAPP",
        delaySeconds: 0,
        templateId: "",
        isEnabled: true,
    });

    useEffect(() => {
        loadData();
    }, []);

    const loadData = async () => {
        try {
            setLoading(true);
            const [rulesRes, templatesRes] = await Promise.all([
                notificationService.listRules(),
                notificationService.listTemplates(),
            ]);
            setRules(rulesRes.data || []);
            setTemplates(templatesRes.data || []);
        } catch (err) {
            console.error("Failed to load automation data:", err);
        } finally {
            setLoading(false);
        }
    };

    const handleToggleRule = async (rule) => {
        try {
            const updated = await notificationService.updateRule(rule.id, {
                isEnabled: !rule.is_enabled,
            });
            setRules((prev) =>
                prev.map((r) => r.id === rule.id ? { ...r, is_enabled: updated.data.is_enabled } : r ),
            );
        } catch (err) {
            console.error("Failed to toggle rule:", err);
        }
    };

    const handleDeleteRule = async (id) => {
        if (!window.confirm("Are you sure you want to remove this automation rule?"))
            return;
        try {
            await notificationService.deleteRule(id);
            setRules((prev) => prev.filter((r) => r.id !== id));
        } catch (err) {
            console.error("Failed to delete rule:", err);
        }
    };

    const handleSaveRule = async (e) => {
        e.preventDefault();
        try {
            setSaving(true);
            const res = await notificationService.createRule(newRule);
            setRules((prev) => [...prev, res.data]);
            setIsRuleModalOpen(false);
            setNewRule({
                name: "",
                eventKey: "JOB_SCHEDULED",
                channel: "WHATSAPP",
                delaySeconds: 0,
                templateId: "",
                isEnabled: true,
            });
        } catch (err) {
            alert(err.message || "Failed to create automation rule.");
        } finally {
            setSaving(false);
        }
    };

    const handleSaveTemplate = async (templateData) => {
        try {
            setSaving(true);
            if (selectedTemplate?.id && selectedTemplate.organization_id) {
                const res = await notificationService.updateTemplate(
                    selectedTemplate.id,
                    templateData,
                );
                setTemplates((prev) =>
                    prev.map((t) => (t.id === selectedTemplate.id ? res.data : t)),
                );
            } else {
                const res = await notificationService.createTemplate({
                    ...templateData,
                    key: selectedTemplate ? selectedTemplate.key : templateData.key,
                });
                setTemplates((prev) => [res.data, ...prev]);
            }
            setIsTemplateModalOpen(false);
            setSelectedTemplate(null);
        } catch (err) {
            alert(err.message || "Failed to save template.");
        } finally {
            setSaving(false);
        }
    };

    const getChannelBadge = (ch) => {
        switch (ch?.toUpperCase()) {
            case "WHATSAPP":
                return (
                    <Badge variant="success" className="text-[10px]">WhatsApp</Badge>
                );
            case "EMAIL":
                return (
                    <Badge variant="primary" className="text-[10px]">Email</Badge>
                );
            case "SMS":
                return (
                    <Badge variant="warning" className="text-[10px]">SMS</Badge>
                );
            default:
                return (
                    <Badge variant="outline" className="text-[10px]">In-App</Badge>
                );
        }
    };

    return (
        <div className="mx-auto px-4 sm:px-6 pt-6 pb-16 space-y-4 text-left">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
                <div>
                    <h1 className="text-xl font-extrabold text-slate-900 dark:text-white font-heading tracking-tight">Automation & Template Engine</h1>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Configure event triggers, delivery delays, and message templates across communication channels.</p>
                </div>
                <div className="flex items-center gap-2">
                    {activeTab === "rules" ? (
                        <Button variant="primary" size="sm" onClick={() => setIsRuleModalOpen(true)} className="text-xs">
                            <Plus className="w-3.5 h-3.5 mr-1" />New Automation Rule
                        </Button>
                    ) : (
                        <Button variant="primary" size="sm" className="text-xs"
                            onClick={() => {
                                setSelectedTemplate(null);
                                setIsTemplateModalOpen(true);
                            }}
                        >
                            <Plus className="w-3.5 h-3.5 mr-1" />New Custom Template
                        </Button>
                    )}
                </div>
            </div>
            <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800">
                <button type="button" onClick={() => setActiveTab("rules")}
                    className={`px-4 py-2.5 text-xs font-semibold border-b-2 transition flex items-center gap-1.5 cursor-pointer ${activeTab === "rules"
                        ? "border-blue-500 text-blue-700"
                        : "border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                    }`}
                >
                    <Sliders className="w-3.5 h-3.5" />Automation Rules ({rules.length})
                </button>
                <button type="button" onClick={() => setActiveTab("templates")}
                    className={`px-4 py-2.5 text-xs font-semibold border-b-2 transition flex items-center gap-1.5 cursor-pointer ${activeTab === "templates"
                        ? "border-blue-500 text-blue-700"
                        : "border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                    }`}
                >
                    <Layers className="w-3.5 h-3.5" />Message Templates ({templates.length})
                </button>
            </div>
            {activeTab === "rules" && (
                <FeatureGate feature="automation" featureName="Automation & Rules Engine" requiredPlan="Business">
                    <Card className="overflow-hidden border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs border-collapse">
                                <thead>
                                    <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-950">
                                        <th className="py-3 px-3.5 font-semibold">Rule Name</th>
                                        <th className="py-3 px-3.5 font-semibold">Trigger Event</th>
                                        <th className="py-3 px-3.5 font-semibold">Channel</th>
                                        <th className="py-3 px-3.5 font-semibold">Delay</th>
                                        <th className="py-3 px-3.5 font-semibold text-center">Status</th>
                                        <th className="py-3 px-3.5 text-right font-semibold">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                                    {rules.length === 0 ? (
                                        <tr><td colSpan={6} className="py-8 text-center text-slate-500 dark:text-slate-400 text-xs">No automation rules configured.</td></tr>
                                    ) : (
                                        rules.map((r) => (
                                            <tr key={r.id} className="hover:bg-slate-100 dark:hover:bg-slate-800 transition">
                                                <td className="py-3 px-3.5 font-semibold text-slate-900 dark:text-white">
                                                    {r.name}
                                                    {r.template_name && (
                                                        <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">Template: {r.template_name}</div>
                                                    )}
                                                </td>
                                                <td className="py-3 px-3.5 font-mono text-[11px] text-slate-700 dark:text-slate-200">{r.event_key}</td>
                                                <td className="py-3 px-3.5">{getChannelBadge(r.channel)}</td>
                                                <td className="py-3 px-3.5 text-slate-500 dark:text-slate-400 font-mono text-[11px]">
                                                    {r.delay_seconds > 0 ? `${r.delay_seconds}s (${r.delay_seconds / 3600}h)` : "Instant (0s)"}
                                                </td>
                                                <td className="py-3 px-3.5 text-center">
                                                    <button type="button" onClick={() => handleToggleRule(r)}
                                                        className={`w-8 h-4.5 inline-flex items-center rounded-full transition-colors p-0.5 cursor-pointer ${r.is_enabled ? "bg-blue-600" : "bg-slate-100 dark:bg-slate-800"}`}
                                                    >
                                                        <span className={`w-3.5 h-3.5 rounded-full bg-white transition-transform ${r.is_enabled ? "translate-x-3.5" : "translate-x-0"}`}/>
                                                    </button>
                                                </td>
                                                <td className="py-3 px-3.5 text-right">
                                                    <button type="button" onClick={() => handleDeleteRule(r.id)} className="p-1 text-slate-500 dark:text-slate-400 hover:text-red-700 transition" title="Remove rule">
                                                        <Trash2 className="w-3.5 h-3.5" />
                                                    </button>
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </Card>
                </FeatureGate>
            )}
            {activeTab === "templates" && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {templates.map((tpl) => (
                        <Card key={tpl.id} className="p-4 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 space-y-3 flex flex-col justify-between">
                            <div className="space-y-2">
                                <div className="flex items-start justify-between gap-2">
                                    <div>
                                        <h3 className="text-xs font-bold text-slate-900 dark:text-white">{tpl.name}</h3>
                                        <div className="flex items-center gap-1.5 mt-1">
                                            {getChannelBadge(tpl.channel)}
                                            <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400">{tpl.key}</span>
                                            {!tpl.organization_id && (
                                                <span className="text-[9px] bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 px-1.5 py-0.5 rounded border border-slate-300 dark:border-slate-700">System Default</span>
                                            )}
                                        </div>
                                    </div>
                                    <Button variant="ghost" size="sm" className="text-xs text-blue-700 dark:text-blue-300 hover:text-blue-700 -mr-2 -mt-1"
                                        onClick={() => {
                                            setSelectedTemplate(tpl);
                                            setIsTemplateModalOpen(true);
                                        }}
                                    >
                                        <Edit2 className="w-3.5 h-3.5 mr-1" />Customize
                                    </Button>
                                </div>
                                {tpl.subject && (
                                    <div className="text-[11px] font-medium text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-950 p-2 rounded-lg border border-slate-200 dark:border-slate-800">
                                        <span className="text-slate-500 dark:text-slate-400 mr-1">Subject:</span>{tpl.subject}
                                    </div>
                                )}
                                <div className="text-xs text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-950 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 font-sans leading-relaxed line-clamp-3">{tpl.body}</div>
                            </div>
                            <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400 font-mono">
                                <span>Variables:{" "}{Array.isArray(tpl.variables) ? tpl.variables.length : 0} tags</span>
                                <span>Updated:{" "}
                                    {new Date(tpl.updated_at || tpl.created_at).toLocaleDateString()}
                                </span>
                            </div>
                        </Card>
                    ))}
                </div>
            )}
            {isRuleModalOpen && (
                <div className="fixed inset-0 z-50 bg-slate-50 dark:bg-slate-950 backdrop-blur-xs flex items-center justify-center p-4">
                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-md w-full p-4 space-y-4 shadow-2xl text-left">
                        <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
                            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Create Automation Rule</h3>
                            <button type="button" onClick={() => setIsRuleModalOpen(false)} className="text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white">✕</button>
                        </div>
                        <form onSubmit={handleSaveRule} className="space-y-3 text-xs">
                            <div className="space-y-1">
                                <label className="font-semibold text-slate-700 dark:text-slate-200">Rule Name</label>
                                <input type="text" value={newRule.name} placeholder="e.g. Completed Job WhatsApp Followup"
                                    onChange={(e) =>
                                        setNewRule({ ...newRule, name: e.target.value })
                                    }
                                    className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500" required
                                />
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                <div className="space-y-1">
                                    <label className="font-semibold text-slate-700 dark:text-slate-200">Trigger Event</label>
                                    <select value={newRule.eventKey} className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                                        onChange={(e) =>
                                            setNewRule({ ...newRule, eventKey: e.target.value })
                                        }
                                    >
                                        <option value="JOB_SCHEDULED">Job Scheduled</option>
                                        <option value="TECHNICIAN_EN_ROUTE">Technician En Route</option>
                                        <option value="CUSTOMER_APPROVAL_REQUESTED">Approval Requested</option>
                                        <option value="JOB_COMPLETED">Job Completed</option>
                                        <option value="PAYMENT_CAPTURED">Payment Received</option>
                                        <option value="PAYMENT_DUE">Payment Due Reminder</option>
                                        <option value="WARRANTY_EXPIRING">Warranty Expiring</option>
                                        <option value="AMC_DUE">AMC Renewal Due</option>
                                    </select>
                                </div>
                                <div className="space-y-1">
                                    <label className="font-semibold text-slate-700 dark:text-slate-200">Channel</label>
                                    <select value={newRule.channel} className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                                        onChange={(e) =>
                                            setNewRule({ ...newRule, channel: e.target.value })
                                        }
                                    >
                                        <option value="WHATSAPP">WhatsApp</option>
                                        <option value="EMAIL">Email</option>
                                        <option value="SMS">SMS</option>
                                        <option value="IN_APP">In-App</option>
                                    </select>
                                </div>
                            </div>
                            <div className="space-y-1">
                                <label className="font-semibold text-slate-700 dark:text-slate-200">Delay (seconds)</label>
                                <input type="number" min="0" value={newRule.delaySeconds} placeholder="0 for instant execution"
                                    onChange={(e) =>
                                        setNewRule({
                                            ...newRule,
                                            delaySeconds: parseInt(e.target.value, 10) || 0,
                                        })
                                    }
                                    className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                                />
                            </div>
                            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                                <Button variant="ghost" size="sm" type="button" onClick={() => setIsRuleModalOpen(false)} className="text-xs">Cancel</Button>
                                <Button variant="primary" size="sm" type="submit" disabled={saving} className="text-xs">
                                    {saving ? "Creating..." : "Create Rule"}
                                </Button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
            {isTemplateModalOpen && (
                <div className="fixed inset-0 z-50 bg-slate-50 dark:bg-slate-950 backdrop-blur-xs flex items-center justify-center p-4">
                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-2xl w-full p-4 space-y-4 shadow-2xl text-left max-h-[90vh] overflow-y-auto">
                        <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
                            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                                {selectedTemplate ? `Customize Template: ${selectedTemplate.name}` : "New Notification Template"}
                            </h3>
                            <button type="button" className="text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                                onClick={() => {
                                    setIsTemplateModalOpen(false);
                                    setSelectedTemplate(null);
                                }}
                            >
                                ✕
                            </button>
                        </div>
                        <TemplateEditor template={selectedTemplate} onSave={handleSaveTemplate} saving={saving}
                            onCancel={() => {
                                setIsTemplateModalOpen(false);
                                setSelectedTemplate(null);
                            }}
                        />
                    </div>
                </div>
            )}
        </div>
    );
};

export default AutomationSettings;
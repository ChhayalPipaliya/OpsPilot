import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
    MessageCircle,
    CheckCircle2,
    AlertCircle,
    Eye,
    EyeOff,
    Bot,
    Sparkles,
    Unplug,
    MessageSquare,
    Save,
    Loader2,
    BarChart3,
    Globe,
    FileText,
    LayoutDashboard,
    Plus,
    Trash2,
} from 'lucide-react';
import { Card, Button, Badge } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import whatsappService from '../../services/whatsappService';
import notificationService from '../../services/notificationService';

const DEFAULT_BOT_CONFIG = {
    greetingMessage: 'Hello! Welcome to our service desk. How can we help you today?',
    handoffMessage: 'Connecting you to our support team. A representative will reply shortly.',
    businessHours: { start: '09:00', end: '19:00' },
    supportedLanguages: ['en', 'gu', 'hi'],
    bookingPolicy: 'Bookings are confirmed subject to technician availability.',
    cancellationPolicy: 'Free cancellation up to 2 hours before the scheduled slot.',
    faqs: [],
    allowBooking: true,
    allowQuotation: true,
    allowInvoices: true,
    allowPayments: true,
    allowHumanHandover: true,
};

const TABS = [
    { id: 'overview', label: 'Overview & Analytics', icon: LayoutDashboard },
    { id: 'connection', label: 'Connection', icon: MessageCircle },
    { id: 'bot', label: 'Bot & Languages', icon: Bot },
    { id: 'automation', label: 'Automation & Templates', icon: FileText },
];

export const WhatsAppSettings = () => {
    const { user } = useAuth();
    const isOwner = user?.role === 'OWNER';
    const isAdmin = ['OWNER', 'ADMIN'].includes(user?.role);

    const [activeTab, setActiveTab] = useState('overview');
    const [loading, setLoading] = useState(true);
    const [account, setAccount] = useState(null);
    const [sampleConfig, setSampleConfig] = useState(null);
    const [telemetry, setTelemetry] = useState(null);
    const [analytics, setAnalytics] = useState(null);
    const [templates, setTemplates] = useState([]);

    const [statusMsg, setStatusMsg] = useState(null);
    const [errorMsg, setErrorMsg] = useState(null);
    const [submitting, setSubmitting] = useState(false);
    const [confirmDisconnect, setConfirmDisconnect] = useState(false);

    // Test message state
    const [showTestForm, setShowTestForm] = useState(false);
    const [testPhone, setTestPhone] = useState('');
    const [testMessage, setTestMessage] = useState('Hello from OpsPilot WhatsApp Cloud API!');
    const [sendingTest, setSendingTest] = useState(false);

    // Connect form state
    const [showToken, setShowToken] = useState(false);
    const [connectForm, setConnectForm] = useState({
        wabaId: '',
        phoneNumberId: '',
        accessToken: '',
        displayPhoneNumber: '',
        verifiedName: '',
    });

    // Settings form state
    const [botEnabled, setBotEnabled] = useState(true);
    const [aiEnabled, setAiEnabled] = useState(true);
    const [botConfig, setBotConfig] = useState(DEFAULT_BOT_CONFIG);
    const [newFaq, setNewFaq] = useState({ question: '', answer: '' });

    const loadAll = async () => {
        setLoading(true);
        setErrorMsg(null);
        try {
            const [accRes, analyticsRes, tplRes] = await Promise.all([
                whatsappService.getAccount(),
                whatsappService.getAnalytics().catch(() => null),
                notificationService.listTemplates({ channel: 'WHATSAPP' }).catch(() => null),
            ]);
            const payload = accRes?.data?.data || accRes?.data || {};
            const acc = payload.account || null;
            setAccount(acc);
            setSampleConfig(payload.sampleConfig || null);
            setTelemetry(payload.telemetry || null);
            setAnalytics(analyticsRes?.data?.data?.analytics || analyticsRes?.data?.analytics || null);
            const tpls = tplRes?.data?.data?.templates || tplRes?.data?.templates || [];
            setTemplates(Array.isArray(tpls) ? tpls : []);

            if (acc) {
                setBotEnabled(acc.botEnabled ?? true);
                setAiEnabled(acc.aiEnabled ?? true);
                setBotConfig({ ...DEFAULT_BOT_CONFIG, ...(acc.botConfig || {}) });
            }
        } catch (err) {
            setErrorMsg(err?.response?.data?.message || 'Failed to load WhatsApp configuration.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadAll();
    }, []);

    const handleConnect = async (e) => {
        e.preventDefault();
        setSubmitting(true);
        setErrorMsg(null);
        setStatusMsg(null);
        try {
            await whatsappService.connectAccount({
                wabaId: connectForm.wabaId.trim(),
                phoneNumberId: connectForm.phoneNumberId.trim(),
                accessToken: connectForm.accessToken.trim(),
                displayPhoneNumber: connectForm.displayPhoneNumber.trim() || undefined,
                verifiedName: connectForm.verifiedName.trim() || undefined,
            });
            setConnectForm({ wabaId: '', phoneNumberId: '', accessToken: '', displayPhoneNumber: '', verifiedName: '' });
            setStatusMsg('WhatsApp Business account connected successfully.');
            await loadAll();
        } catch (err) {
            setErrorMsg(err?.response?.data?.message || 'Failed to connect WhatsApp Business account.');
        } finally {
            setSubmitting(false);
        }
    };

    const handleSaveSettings = async (e) => {
        e.preventDefault();
        setSubmitting(true);
        setErrorMsg(null);
        setStatusMsg(null);
        try {
            const res = await whatsappService.updateSettings({
                botEnabled,
                aiEnabled,
                botConfig,
            });
            const updated = res?.data?.data?.account || res?.data?.account;
            if (updated) {
                setAccount(updated);
                setBotConfig({ ...DEFAULT_BOT_CONFIG, ...(updated.botConfig || {}) });
            }
            setStatusMsg('WhatsApp bot, language, and automation settings saved.');
        } catch (err) {
            setErrorMsg(err?.response?.data?.message || 'Failed to update WhatsApp settings.');
        } finally {
            setSubmitting(false);
        }
    };

    const handleDisconnect = async () => {
        setSubmitting(true);
        setErrorMsg(null);
        setStatusMsg(null);
        try {
            await whatsappService.disconnectAccount();
            setAccount(null);
            setConfirmDisconnect(false);
            setStatusMsg('WhatsApp Business account disconnected.');
        } catch (err) {
            setErrorMsg(err?.response?.data?.message || 'Failed to disconnect account.');
        } finally {
            setSubmitting(false);
        }
    };

    const handleSendTestMessage = async (e) => {
        e.preventDefault();
        if (!testPhone.trim() || sendingTest) return;
        setSendingTest(true);
        setErrorMsg(null);
        setStatusMsg(null);
        try {
            const res = await whatsappService.sendTestMessage(testPhone.trim(), testMessage.trim());
            const result = res?.data?.data || res?.data || {};
            setStatusMsg(`Test message ${result.status || 'SENT'} to ${testPhone.trim()} (ID: ${result.messageId || 'N/A'}).`);
            setShowTestForm(false);
            await loadAll();
        } catch (err) {
            setErrorMsg(err?.response?.data?.message || 'Failed to send test WhatsApp message.');
        } finally {
            setSendingTest(false);
        }
    };

    const toggleCapability = (key) => {
        setBotConfig((prev) => ({ ...prev, [key]: !prev[key] }));
    };

    const toggleLanguage = (lang) => {
        setBotConfig((prev) => {
            const current = Array.isArray(prev.supportedLanguages) ? prev.supportedLanguages : ['en'];
            const exists = current.includes(lang);
            if (exists && current.length === 1) return prev; // keep at least one language
            return {
                ...prev,
                supportedLanguages: exists ? current.filter((l) => l !== lang) : [...current, lang],
            };
        });
    };

    const addFaq = () => {
        if (!newFaq.question.trim() || !newFaq.answer.trim()) return;
        setBotConfig((prev) => ({
            ...prev,
            faqs: [...(prev.faqs || []), { question: newFaq.question.trim(), answer: newFaq.answer.trim() }],
        }));
        setNewFaq({ question: '', answer: '' });
    };

    const removeFaq = (idx) => {
        setBotConfig((prev) => ({
            ...prev,
            faqs: (prev.faqs || []).filter((_, i) => i !== idx),
        }));
    };

    return (
        <div className="mx-auto px-4 sm:px-6 pt-5 pb-12 space-y-4 text-left">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
                <div>
                    <h1 className="text-xl font-extrabold text-slate-900 dark:text-white font-heading tracking-tight flex items-center gap-2">
                        <MessageCircle className="w-5 h-5 text-emerald-500" />
                        WhatsApp Business & AI Management
                    </h1>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                        Manage your Meta Cloud API connection, AI bot configuration, languages, templates, and analytics.
                    </p>
                </div>
                <div className="flex items-center gap-2">
                    <Link to="/whatsapp/inbox">
                        <Button variant="secondary" size="sm" className="text-xs">
                            <MessageSquare className="w-3.5 h-3.5 mr-1.5" />
                            Customer Inbox
                        </Button>
                    </Link>
                </div>
            </div>

            {/* Navigation Tabs */}
            <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-200 dark:border-slate-800 pb-2" role="tablist" aria-label="WhatsApp Management Sections">
                {TABS.map((tab) => {
                    const Icon = tab.icon;
                    const active = activeTab === tab.id;
                    return (
                        <button
                            key={tab.id}
                            type="button"
                            role="tab"
                            aria-selected={active}
                            onClick={() => setActiveTab(tab.id)}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                                active
                                    ? 'bg-blue-600 text-white'
                                    : 'bg-slate-100 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                            }`}
                        >
                            <Icon className="w-3.5 h-3.5" />
                            {tab.label}
                        </button>
                    );
                })}
            </div>

            <div role="status" aria-live="polite" className="space-y-2">
                {statusMsg && (
                    <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/70 text-emerald-800 dark:text-emerald-200 text-xs font-medium">
                        <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-500" />
                        <span>{statusMsg}</span>
                    </div>
                )}
                {errorMsg && (
                    <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800/70 text-red-800 dark:text-red-200 text-xs font-medium">
                        <AlertCircle className="w-4 h-4 shrink-0 text-red-500" />
                        <span>{errorMsg}</span>
                    </div>
                )}
            </div>

            {loading ? (
                <Card className="p-8 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 flex items-center justify-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <Loader2 className="w-4 h-4 animate-spin" /> Loading WhatsApp workspace...
                </Card>
            ) : (
                <>
                    {/* OVERVIEW & ANALYTICS TAB */}
                    {activeTab === 'overview' && (
                        <div className="space-y-4">
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                                <Card className="p-4 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800">
                                    <div className="text-[11px] text-slate-500 dark:text-slate-400">Connection Status</div>
                                    <div className="mt-1 flex items-center gap-2">
                                        <Badge className={account?.status === 'CONNECTED' ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300' : 'bg-slate-200 text-slate-700'}>
                                            {account?.status === 'CONNECTED' ? 'CONNECTED' : 'NOT CONNECTED'}
                                        </Badge>
                                        <span className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">
                                            {account?.displayPhoneNumber || ''}
                                        </span>
                                    </div>
                                </Card>
                                <Card className="p-4 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800">
                                    <div className="text-[11px] text-slate-500 dark:text-slate-400">Total Conversations</div>
                                    <div className="text-xl font-extrabold text-slate-900 dark:text-white mt-0.5">
                                        {analytics?.conversations?.total_conversations ?? 0}
                                    </div>
                                    <div className="text-[11px] text-amber-600 dark:text-amber-400">
                                        {analytics?.conversations?.open_handovers ?? 0} awaiting human reply
                                    </div>
                                </Card>
                                <Card className="p-4 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800">
                                    <div className="text-[11px] text-slate-500 dark:text-slate-400">Messages Processed</div>
                                    <div className="text-xl font-extrabold text-slate-900 dark:text-white mt-0.5">
                                        {analytics?.messages?.total_messages ?? 0}
                                    </div>
                                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                        {analytics?.messages?.inbound_messages ?? 0} in · {analytics?.messages?.outbound_messages ?? 0} out
                                    </div>
                                </Card>
                                <Card className="p-4 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800">
                                    <div className="text-[11px] text-slate-500 dark:text-slate-400">WhatsApp Bookings</div>
                                    <div className="text-xl font-extrabold text-slate-900 dark:text-white mt-0.5">
                                        {analytics?.bookings ?? 0}
                                    </div>
                                    <div className="text-[11px] text-emerald-600 dark:text-emerald-400">
                                        {analytics?.handovers?.resolved_count ?? 0} handovers resolved
                                    </div>
                                </Card>
                            </div>

                            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                                <Card className="p-3.5 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800">
                                    <div className="text-[11px] text-slate-500 dark:text-slate-400">Delivery Rate</div>
                                    <div className="text-lg font-bold text-slate-900 dark:text-white mt-0.5">
                                        {analytics?.metrics?.messageDeliveryRate ?? 0}%
                                    </div>
                                </Card>
                                <Card className="p-3.5 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800">
                                    <div className="text-[11px] text-slate-500 dark:text-slate-400">Booking Conversion</div>
                                    <div className="text-lg font-bold text-slate-900 dark:text-white mt-0.5">
                                        {analytics?.metrics?.bookingConversionRate ?? 0}%
                                    </div>
                                </Card>
                                <Card className="p-3.5 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800">
                                    <div className="text-[11px] text-slate-500 dark:text-slate-400">Avg Handover Response</div>
                                    <div className="text-lg font-bold text-slate-900 dark:text-white mt-0.5">
                                        {analytics?.metrics?.avgResponseTimeSeconds ?? 0}s
                                    </div>
                                </Card>
                                <Card className="p-3.5 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800">
                                    <div className="text-[11px] text-slate-500 dark:text-slate-400">Failed Messages</div>
                                    <div className="text-lg font-bold text-red-600 dark:text-red-400 mt-0.5">
                                        {analytics?.metrics?.failedMessages ?? 0}
                                    </div>
                                </Card>
                            </div>

                            <Card className="p-4 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 space-y-3">
                                <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                                    <BarChart3 className="w-4 h-4 text-blue-500" />
                                    AI Intent Distribution
                                </div>
                                {!analytics?.intents?.length ? (
                                    <p className="text-xs text-slate-500 dark:text-slate-400">
                                        No AI intent executions recorded yet.
                                    </p>
                                ) : (
                                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                                        {analytics.intents.map((row) => (
                                            <div key={row.intent} className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs">
                                                <span className="font-semibold text-slate-800 dark:text-slate-100">{row.intent}</span>
                                                <Badge variant="outline" className="text-[11px]">{row.count}</Badge>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </Card>
                        </div>
                    )}

                    {/* CONNECTION TAB */}
                    {activeTab === 'connection' && (
                        !account || account.status !== 'CONNECTED' ? (
                            <Card className="p-5 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 space-y-4">
                                <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
                                    <div>
                                        <h2 className="text-sm font-bold text-slate-900 dark:text-white font-heading">
                                            Connect Meta WhatsApp Cloud API
                                        </h2>
                                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                                            Each organization uses its own isolated WhatsApp Business Account (WABA).
                                        </p>
                                    </div>
                                    <Badge variant="outline" className="text-[11px] bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                                        Not Connected
                                    </Badge>
                                </div>

                                {!isOwner ? (
                                    <p className="text-xs text-slate-500 dark:text-slate-400">
                                        Only the Organization Owner can connect a WhatsApp Business number.
                                    </p>
                                ) : (
                                    <form onSubmit={handleConnect} method="POST" className="space-y-4 text-xs" aria-label="Connect WhatsApp Business Account">
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                            <div className="space-y-1">
                                                <label htmlFor="wa-waba-id" className="block font-semibold text-slate-700 dark:text-slate-200">
                                                    WABA ID <span aria-hidden="true" className="text-red-500">*</span>
                                                </label>
                                                <input
                                                    id="wa-waba-id"
                                                    name="wabaId"
                                                    type="text"
                                                    required
                                                    autoCorrect="off"
                                                    autoCapitalize="none"
                                                    spellCheck={false}
                                                    value={connectForm.wabaId}
                                                    onChange={(e) => setConnectForm({ ...connectForm, wabaId: e.target.value })}
                                                    placeholder="e.g. 109876543210987"
                                                    className="w-full min-h-[42px] bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                                                />
                                            </div>
                                            <div className="space-y-1">
                                                <label htmlFor="wa-phone-id" className="block font-semibold text-slate-700 dark:text-slate-200">
                                                    Phone Number ID <span aria-hidden="true" className="text-red-500">*</span>
                                                </label>
                                                <input
                                                    id="wa-phone-id"
                                                    name="phoneNumberId"
                                                    type="text"
                                                    required
                                                    autoCorrect="off"
                                                    autoCapitalize="none"
                                                    spellCheck={false}
                                                    value={connectForm.phoneNumberId}
                                                    onChange={(e) => setConnectForm({ ...connectForm, phoneNumberId: e.target.value })}
                                                    placeholder="e.g. 234567890123456"
                                                    className="w-full min-h-[42px] bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                                                />
                                            </div>
                                            <div className="space-y-1">
                                                <label htmlFor="wa-display-phone" className="block font-semibold text-slate-700 dark:text-slate-200">
                                                    Display Phone Number
                                                </label>
                                                <input
                                                    id="wa-display-phone"
                                                    name="displayPhoneNumber"
                                                    type="tel"
                                                    autoComplete="tel"
                                                    value={connectForm.displayPhoneNumber}
                                                    onChange={(e) => setConnectForm({ ...connectForm, displayPhoneNumber: e.target.value })}
                                                    placeholder="+91 98765 43210"
                                                    className="w-full min-h-[42px] bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                                                />
                                            </div>
                                            <div className="space-y-1">
                                                <label htmlFor="wa-verified-name" className="block font-semibold text-slate-700 dark:text-slate-200">
                                                    Verified Business Name
                                                </label>
                                                <input
                                                    id="wa-verified-name"
                                                    name="verifiedName"
                                                    type="text"
                                                    value={connectForm.verifiedName}
                                                    onChange={(e) => setConnectForm({ ...connectForm, verifiedName: e.target.value })}
                                                    placeholder="e.g. Apex Cooling Services"
                                                    className="w-full min-h-[42px] bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                                                />
                                            </div>
                                        </div>

                                        <div className="space-y-1">
                                            <label htmlFor="wa-access-token" className="block font-semibold text-slate-700 dark:text-slate-200">
                                                Meta Permanent Access Token <span aria-hidden="true" className="text-red-500">*</span>
                                            </label>
                                            <div className="relative">
                                                <input
                                                    id="wa-access-token"
                                                    name="accessToken"
                                                    type={showToken ? 'text' : 'password'}
                                                    required
                                                    autoComplete="off"
                                                    aria-describedby="wa-token-help"
                                                    value={connectForm.accessToken}
                                                    onChange={(e) => setConnectForm({ ...connectForm, accessToken: e.target.value })}
                                                    placeholder="EAAG..."
                                                    className="w-full min-h-[42px] bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl pl-3 pr-10 py-2 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                                                />
                                                <button
                                                    type="button"
                                                    aria-pressed={showToken}
                                                    aria-label={showToken ? 'Hide access token' : 'Show access token'}
                                                    onClick={() => setShowToken(!showToken)}
                                                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
                                                >
                                                    {showToken ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                                </button>
                                            </div>
                                            <p id="wa-token-help" className="text-[11px] text-slate-500 dark:text-slate-400">
                                                Encrypted at rest with AES-256-GCM before storage. Never returned in API responses.
                                            </p>
                                        </div>

                                        <div className="flex justify-end pt-2">
                                            <Button type="submit" disabled={submitting} className="text-xs">
                                                {submitting ? <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" /> : <MessageCircle className="w-3.5 h-3.5 mr-1.5" />}
                                                Connect WhatsApp
                                            </Button>
                                        </div>
                                    </form>
                                )}
                            </Card>
                        ) : (
                            <Card className="p-4 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 space-y-4">
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                    <div className="flex items-center gap-3">
                                        <div className="w-10 h-10 rounded-xl bg-emerald-500/15 text-emerald-500 flex items-center justify-center shrink-0">
                                            <MessageCircle className="w-5 h-5" />
                                        </div>
                                        <div>
                                            <div className="flex items-center gap-2">
                                                <span className="text-sm font-bold text-slate-900 dark:text-white">
                                                    {account.verifiedName || account.displayPhoneNumber || 'Connected WhatsApp Business'}
                                                </span>
                                                <Badge className="bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border-emerald-500/30 text-[10px]">
                                                    CONNECTED
                                                </Badge>
                                            </div>
                                            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                                                Phone Number ID: {account.phoneNumberId}
                                            </div>
                                        </div>
                                    </div>

                                    <div className="flex flex-wrap items-center gap-2">
                                        {isAdmin && (
                                            <Button
                                                type="button"
                                                variant="secondary"
                                                size="sm"
                                                onClick={() => setShowTestForm((prev) => !prev)}
                                                className="text-xs"
                                            >
                                                <MessageSquare className="w-3.5 h-3.5 mr-1.5" />
                                                Test Message
                                            </Button>
                                        )}

                                        {isOwner && (
                                            confirmDisconnect ? (
                                                <>
                                                    <Button
                                                        type="button"
                                                        variant="danger"
                                                        size="sm"
                                                        disabled={submitting}
                                                        onClick={handleDisconnect}
                                                        className="text-xs"
                                                    >
                                                        Confirm Disconnect
                                                    </Button>
                                                    <Button
                                                        type="button"
                                                        variant="ghost"
                                                        size="sm"
                                                        onClick={() => setConfirmDisconnect(false)}
                                                        className="text-xs"
                                                    >
                                                        Cancel
                                                    </Button>
                                                </>
                                            ) : (
                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    size="sm"
                                                    onClick={() => setConfirmDisconnect(true)}
                                                    className="text-xs text-red-600 dark:text-red-400 border-red-200 dark:border-red-900/60"
                                                >
                                                    <Unplug className="w-3.5 h-3.5 mr-1.5" />
                                                    Disconnect WhatsApp
                                                </Button>
                                            )
                                        )}
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-3 border-t border-slate-200 dark:border-slate-800 text-xs">
                                    <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                                        <div className="text-[11px] text-slate-500 dark:text-slate-400">Connected WhatsApp Number</div>
                                        <div className="font-semibold text-slate-900 dark:text-white mt-0.5">{account.displayPhoneNumber || 'Not specified'}</div>
                                    </div>
                                    <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                                        <div className="text-[11px] text-slate-500 dark:text-slate-400">WhatsApp Business Account ID</div>
                                        <div className="font-semibold text-slate-900 dark:text-white mt-0.5 truncate">{account.wabaId}</div>
                                    </div>
                                    <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                                        <div className="text-[11px] text-slate-500 dark:text-slate-400">Connection Date</div>
                                        <div className="font-semibold text-slate-900 dark:text-white mt-0.5">
                                            {account.connectedAt ? new Date(account.connectedAt).toLocaleString() : 'N/A'}
                                        </div>
                                    </div>
                                    <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                                        <div className="text-[11px] text-slate-500 dark:text-slate-400">Webhook Status</div>
                                        <div className="font-semibold text-slate-900 dark:text-white mt-0.5">
                                            {telemetry?.webhookStatus || 'CONFIGURED'}
                                            {telemetry?.lastWebhookAt ? ` · ${new Date(telemetry.lastWebhookAt).toLocaleString()}` : ''}
                                        </div>
                                    </div>
                                    <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 sm:col-span-2">
                                        <div className="text-[11px] text-slate-500 dark:text-slate-400">Last Successful Message</div>
                                        <div className="font-semibold text-slate-900 dark:text-white mt-0.5 truncate">
                                            {telemetry?.lastSuccessfulMessageAt
                                                ? `${new Date(telemetry.lastSuccessfulMessageAt).toLocaleString()} — ${telemetry.lastSuccessfulMessagePreview || ''}`
                                                : 'No outbound messages sent yet'}
                                        </div>
                                    </div>
                                </div>

                                {showTestForm && isAdmin && (
                                    <form onSubmit={handleSendTestMessage} method="POST" className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-3 text-xs">
                                        <div className="font-semibold text-slate-800 dark:text-slate-100">Send Test WhatsApp Message</div>
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                            <div className="space-y-1">
                                                <label htmlFor="wa-test-phone" className="block font-medium text-slate-700 dark:text-slate-300">
                                                    Recipient Phone <span aria-hidden="true" className="text-red-500">*</span>
                                                </label>
                                                <input
                                                    id="wa-test-phone"
                                                    name="to"
                                                    type="tel"
                                                    required
                                                    value={testPhone}
                                                    onChange={(e) => setTestPhone(e.target.value)}
                                                    placeholder="+91 98765 43210"
                                                    className="w-full min-h-[40px] bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-1.5 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                                                />
                                            </div>
                                            <div className="space-y-1">
                                                <label htmlFor="wa-test-msg" className="block font-medium text-slate-700 dark:text-slate-300">
                                                    Message Body
                                                </label>
                                                <input
                                                    id="wa-test-msg"
                                                    name="message"
                                                    type="text"
                                                    value={testMessage}
                                                    onChange={(e) => setTestMessage(e.target.value)}
                                                    className="w-full min-h-[40px] bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-1.5 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                                                />
                                            </div>
                                        </div>
                                        <div className="flex justify-end gap-2">
                                            <Button type="button" variant="ghost" size="sm" onClick={() => setShowTestForm(false)} className="text-xs">
                                                Cancel
                                            </Button>
                                            <Button type="submit" size="sm" disabled={sendingTest} className="text-xs">
                                                {sendingTest ? <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" /> : <MessageCircle className="w-3.5 h-3.5 mr-1.5" />}
                                                Send Test Message
                                            </Button>
                                        </div>
                                    </form>
                                )}
                            </Card>
                        )
                    )}

                    {/* BOT & LANGUAGES TAB */}
                    {activeTab === 'bot' && isAdmin && (
                        <Card className="p-5 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 space-y-4">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
                                <div className="flex items-center gap-2.5">
                                    <div className="w-8 h-8 rounded-lg bg-blue-600/15 text-blue-500 flex items-center justify-center">
                                        <Bot className="w-4 h-4" />
                                    </div>
                                    <div>
                                        <div className="flex items-center gap-2">
                                            <h2 className="text-sm font-bold text-slate-900 dark:text-white font-heading">
                                                Bot Configuration & Languages
                                            </h2>
                                            <Badge variant="outline" className="text-[10px]">
                                                v{botConfig.configVersion || 1}
                                            </Badge>
                                        </div>
                                        <p className="text-xs text-slate-500 dark:text-slate-400">
                                            Configure welcome messages, languages, policies, business hours, and FAQs.
                                        </p>
                                    </div>
                                </div>
                                {sampleConfig && (
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        onClick={() => setBotConfig({ ...DEFAULT_BOT_CONFIG, ...botConfig, ...sampleConfig })}
                                        className="text-xs"
                                    >
                                        Load Business Template
                                    </Button>
                                )}
                            </div>

                            {!account || account.status !== 'CONNECTED' ? (
                                <p className="text-xs text-slate-500 dark:text-slate-400">
                                    Connect a WhatsApp Business number first in the Connection tab to save bot settings.
                                </p>
                            ) : (
                                <form onSubmit={handleSaveSettings} className="space-y-4 text-xs" aria-label="WhatsApp Bot Configuration">
                                    <fieldset className="space-y-2">
                                        <legend className="font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                                            <Globe className="w-3.5 h-3.5 text-blue-500" /> Supported Languages
                                        </legend>
                                        <div className="flex flex-wrap gap-2.5 pt-1">
                                            {[
                                                { code: 'en', label: 'English (en)' },
                                                { code: 'gu', label: 'ગુજરાતી (gu)' },
                                                { code: 'hi', label: 'हिन्दी (hi)' },
                                            ].map((lang) => (
                                                <label
                                                    key={lang.code}
                                                    className="flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 cursor-pointer"
                                                >
                                                    <input
                                                        type="checkbox"
                                                        checked={(botConfig.supportedLanguages || ['en']).includes(lang.code)}
                                                        onChange={() => toggleLanguage(lang.code)}
                                                        className="w-4 h-4 accent-blue-600"
                                                    />
                                                    <span className="font-medium text-slate-700 dark:text-slate-200">{lang.label}</span>
                                                </label>
                                            ))}
                                        </div>
                                    </fieldset>

                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        <div className="space-y-1">
                                            <label htmlFor="wa-greeting-msg" className="block font-semibold text-slate-700 dark:text-slate-200">
                                                Welcome Message
                                            </label>
                                            <textarea
                                                id="wa-greeting-msg"
                                                name="greetingMessage"
                                                rows={3}
                                                value={botConfig.greetingMessage}
                                                onChange={(e) => setBotConfig({ ...botConfig, greetingMessage: e.target.value })}
                                                className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                                            />
                                        </div>

                                        <div className="space-y-1">
                                            <label htmlFor="wa-handoff-msg" className="block font-semibold text-slate-700 dark:text-slate-200">
                                                Human Handover Message
                                            </label>
                                            <textarea
                                                id="wa-handoff-msg"
                                                name="handoffMessage"
                                                rows={3}
                                                value={botConfig.handoffMessage}
                                                onChange={(e) => setBotConfig({ ...botConfig, handoffMessage: e.target.value })}
                                                className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                                            />
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        <div className="space-y-1">
                                            <label htmlFor="wa-booking-policy" className="block font-semibold text-slate-700 dark:text-slate-200">
                                                Booking Policy
                                            </label>
                                            <textarea
                                                id="wa-booking-policy"
                                                name="bookingPolicy"
                                                rows={2}
                                                value={botConfig.bookingPolicy || ''}
                                                onChange={(e) => setBotConfig({ ...botConfig, bookingPolicy: e.target.value })}
                                                className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                                            />
                                        </div>
                                        <div className="space-y-1">
                                            <label htmlFor="wa-cancel-policy" className="block font-semibold text-slate-700 dark:text-slate-200">
                                                Cancellation Policy
                                            </label>
                                            <textarea
                                                id="wa-cancel-policy"
                                                name="cancellationPolicy"
                                                rows={2}
                                                value={botConfig.cancellationPolicy || ''}
                                                onChange={(e) => setBotConfig({ ...botConfig, cancellationPolicy: e.target.value })}
                                                className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                                            />
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        <div className="space-y-1">
                                            <label htmlFor="wa-hours-start" className="block font-semibold text-slate-700 dark:text-slate-200">
                                                Business Hours Start
                                            </label>
                                            <input
                                                id="wa-hours-start"
                                                type="time"
                                                value={botConfig.businessHours?.start || '09:00'}
                                                onChange={(e) => setBotConfig({
                                                    ...botConfig,
                                                    businessHours: { ...(botConfig.businessHours || {}), start: e.target.value },
                                                })}
                                                className="w-full min-h-[40px] bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-1.5 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                                            />
                                        </div>
                                        <div className="space-y-1">
                                            <label htmlFor="wa-hours-end" className="block font-semibold text-slate-700 dark:text-slate-200">
                                                Business Hours End
                                            </label>
                                            <input
                                                id="wa-hours-end"
                                                type="time"
                                                value={botConfig.businessHours?.end || '19:00'}
                                                onChange={(e) => setBotConfig({
                                                    ...botConfig,
                                                    businessHours: { ...(botConfig.businessHours || {}), end: e.target.value },
                                                })}
                                                className="w-full min-h-[40px] bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-1.5 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                                            />
                                        </div>
                                    </div>

                                    {/* Approved FAQs */}
                                    <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                                        <div className="font-semibold text-slate-700 dark:text-slate-200">Approved FAQs</div>
                                        <div className="space-y-2">
                                            {(botConfig.faqs || []).map((faq, idx) => (
                                                <div key={idx} className="flex items-start justify-between gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                                                    <div>
                                                        <div className="font-semibold text-slate-800 dark:text-slate-100">Q: {faq.question}</div>
                                                        <div className="text-slate-600 dark:text-slate-300 mt-0.5">A: {faq.answer}</div>
                                                    </div>
                                                    <button
                                                        type="button"
                                                        aria-label="Remove FAQ"
                                                        onClick={() => removeFaq(idx)}
                                                        className="p-1 text-red-500 hover:text-red-700"
                                                    >
                                                        <Trash2 className="w-3.5 h-3.5" />
                                                    </button>
                                                </div>
                                            ))}
                                        </div>
                                        <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
                                            <input
                                                type="text"
                                                placeholder="FAQ keyword/question"
                                                value={newFaq.question}
                                                onChange={(e) => setNewFaq({ ...newFaq, question: e.target.value })}
                                                className="sm:col-span-2 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-1.5 text-slate-900 dark:text-white"
                                            />
                                            <input
                                                type="text"
                                                placeholder="Approved answer"
                                                value={newFaq.answer}
                                                onChange={(e) => setNewFaq({ ...newFaq, answer: e.target.value })}
                                                className="sm:col-span-2 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-1.5 text-slate-900 dark:text-white"
                                            />
                                            <Button type="button" variant="secondary" size="sm" onClick={addFaq} className="text-xs">
                                                <Plus className="w-3.5 h-3.5 mr-1" /> Add FAQ
                                            </Button>
                                        </div>
                                    </div>

                                    <div className="flex justify-end pt-2">
                                        <Button type="submit" disabled={submitting} className="text-xs">
                                            {submitting ? <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" /> : <Save className="w-3.5 h-3.5 mr-1.5" />}
                                            Save Bot Settings
                                        </Button>
                                    </div>
                                </form>
                            )}
                        </Card>
                    )}

                    {/* AUTOMATION & TEMPLATES TAB */}
                    {activeTab === 'automation' && isAdmin && (
                        <div className="space-y-4">
                            <Card className="p-5 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 space-y-4">
                                <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
                                    <div>
                                        <h2 className="text-sm font-bold text-slate-900 dark:text-white font-heading">
                                            Automation & Self-Service Controls
                                        </h2>
                                        <p className="text-xs text-slate-500 dark:text-slate-400">
                                            Toggle automated WhatsApp replies, AI intent fallback, and customer self-service workflows.
                                        </p>
                                    </div>
                                    <Link to="/settings/automations">
                                        <Button type="button" variant="outline" size="sm" className="text-xs">
                                            Manage Workflow Rules
                                        </Button>
                                    </Link>
                                </div>

                                <form onSubmit={handleSaveSettings} className="space-y-4 text-xs">
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                        <label className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 cursor-pointer">
                                            <div>
                                                <div className="font-semibold text-slate-800 dark:text-slate-100">Enable WhatsApp Bot</div>
                                                <div className="text-[11px] text-slate-500 dark:text-slate-400">Auto-respond to inbound customer messages</div>
                                            </div>
                                            <input
                                                type="checkbox"
                                                name="botEnabled"
                                                checked={botEnabled}
                                                onChange={(e) => setBotEnabled(e.target.checked)}
                                                className="w-4 h-4 accent-blue-600"
                                            />
                                        </label>

                                        <label className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 cursor-pointer">
                                            <div>
                                                <div className="font-semibold text-slate-800 dark:text-slate-100 flex items-center gap-1">
                                                    <Sparkles className="w-3.5 h-3.5 text-amber-500" /> AI Intent Fallback
                                                </div>
                                                <div className="text-[11px] text-slate-500 dark:text-slate-400">Use AI when rule-based keywords are ambiguous</div>
                                            </div>
                                            <input
                                                type="checkbox"
                                                name="aiEnabled"
                                                checked={aiEnabled}
                                                onChange={(e) => setAiEnabled(e.target.checked)}
                                                className="w-4 h-4 accent-blue-600"
                                            />
                                        </label>
                                    </div>

                                    <fieldset className="space-y-2">
                                        <legend className="font-semibold text-slate-700 dark:text-slate-200">
                                            Enabled Self-Service Intents
                                        </legend>
                                        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 pt-1">
                                            {[
                                                { key: 'allowBooking', label: 'Service Booking' },
                                                { key: 'allowQuotation', label: 'Quotations' },
                                                { key: 'allowInvoices', label: 'Invoices' },
                                                { key: 'allowPayments', label: 'Payments' },
                                                { key: 'allowHumanHandover', label: 'Human Support' },
                                            ].map((item) => (
                                                <label
                                                    key={item.key}
                                                    className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 cursor-pointer"
                                                >
                                                    <input
                                                        type="checkbox"
                                                        checked={!!botConfig[item.key]}
                                                        onChange={() => toggleCapability(item.key)}
                                                        className="w-4 h-4 accent-blue-600"
                                                    />
                                                    <span className="font-medium text-slate-700 dark:text-slate-200">{item.label}</span>
                                                </label>
                                            ))}
                                        </div>
                                    </fieldset>

                                    {account?.status === 'CONNECTED' && (
                                        <div className="flex justify-end">
                                            <Button type="submit" disabled={submitting} className="text-xs">
                                                <Save className="w-3.5 h-3.5 mr-1.5" /> Save Automation Settings
                                            </Button>
                                        </div>
                                    )}
                                </form>
                            </Card>

                            <Card className="p-5 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 space-y-3">
                                <div className="flex items-center justify-between">
                                    <h3 className="text-sm font-bold text-slate-900 dark:text-white font-heading">
                                        WhatsApp Message Templates
                                    </h3>
                                    <Badge variant="outline" className="text-[11px]">{templates.length} Templates</Badge>
                                </div>
                                {templates.length === 0 ? (
                                    <p className="text-xs text-slate-500 dark:text-slate-400">
                                        No WhatsApp notification templates configured yet.
                                    </p>
                                ) : (
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                                        {templates.map((tpl) => (
                                            <div key={tpl.id} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                                                <div className="flex items-center justify-between gap-2">
                                                    <span className="font-bold text-slate-900 dark:text-white">{tpl.name}</span>
                                                    <Badge className="text-[10px]">{tpl.event_key || 'WHATSAPP'}</Badge>
                                                </div>
                                                <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-1 line-clamp-2">
                                                    {tpl.body_template}
                                                </p>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </Card>
                        </div>
                    )}
                </>
            )}
        </div>
    );
};

export default WhatsAppSettings;

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
    MessageSquare,
    Search,
    Send,
    CheckCircle2,
    AlertCircle,
    Settings,
    RefreshCw,
    User,
    Loader2,
} from 'lucide-react';
import { Card, Button, Badge } from '../../components/ui';
import whatsappService from '../../services/whatsappService';

export const WhatsAppInbox = () => {
    const [conversations, setConversations] = useState([]);
    const [loadingList, setLoadingList] = useState(true);
    const [stateFilter, setStateFilter] = useState('ALL');
    const [searchQuery, setSearchQuery] = useState('');

    const [selectedId, setSelectedId] = useState(null);
    const [activeConv, setActiveConv] = useState(null);
    const [messages, setMessages] = useState([]);
    const [loadingMsgs, setLoadingMsgs] = useState(false);

    const [replyText, setReplyText] = useState('');
    const [sending, setSending] = useState(false);
    const [resolving, setResolving] = useState(false);
    const [errorMsg, setErrorMsg] = useState(null);
    const messagesEndRef = useRef(null);

    const fetchConversations = async () => {
        setLoadingList(true);
        setErrorMsg(null);
        try {
            const params = stateFilter !== 'ALL' ? { state: stateFilter } : {};
            const res = await whatsappService.listConversations(params);
            const list = res?.data?.data?.conversations || res?.data?.conversations || [];
            setConversations(list);
            if (!selectedId && list.length > 0) {
                setSelectedId(list[0].id);
            }
        } catch (err) {
            setErrorMsg(err?.response?.data?.message || 'Failed to load WhatsApp conversations.');
        } finally {
            setLoadingList(false);
        }
    };

    const fetchMessages = async (convId) => {
        if (!convId) return;
        setLoadingMsgs(true);
        setErrorMsg(null);
        try {
            const res = await whatsappService.getConversationMessages(convId);
            const data = res?.data?.data || res?.data || {};
            setActiveConv(data.conversation || null);
            setMessages(data.messages || []);
        } catch (err) {
            setErrorMsg(err?.response?.data?.message || 'Failed to load conversation messages.');
        } finally {
            setLoadingMsgs(false);
        }
    };

    useEffect(() => {
        fetchConversations();
    }, [stateFilter]);

    useEffect(() => {
        if (selectedId) {
            fetchMessages(selectedId);
        } else {
            setActiveConv(null);
            setMessages([]);
        }
    }, [selectedId]);

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages.length]);

    const filteredConversations = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        if (!q) return conversations;
        return conversations.filter(
            (c) =>
                (c.customer_name || '').toLowerCase().includes(q) ||
                (c.customer_phone || '').toLowerCase().includes(q) ||
                (c.last_message_content || '').toLowerCase().includes(q)
        );
    }, [conversations, searchQuery]);

    const handleSendReply = async (e) => {
        e.preventDefault();
        if (!selectedId || !replyText.trim() || sending) return;
        setSending(true);
        setErrorMsg(null);
        try {
            await whatsappService.sendAgentReply(selectedId, replyText.trim());
            setReplyText('');
            await Promise.all([fetchMessages(selectedId), fetchConversations()]);
        } catch (err) {
            setErrorMsg(err?.response?.data?.message || 'Failed to send WhatsApp reply.');
        } finally {
            setSending(false);
        }
    };

    const handleResolve = async () => {
        if (!selectedId || resolving) return;
        setResolving(true);
        setErrorMsg(null);
        try {
            await whatsappService.resolveConversation(selectedId);
            await Promise.all([fetchMessages(selectedId), fetchConversations()]);
        } catch (err) {
            setErrorMsg(err?.response?.data?.message || 'Failed to resolve conversation.');
        } finally {
            setResolving(false);
        }
    };

    const handleReplyKeyDown = (e) => {
        if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent?.isComposing) {
            e.preventDefault();
            handleSendReply(e);
        }
    };

    const renderStateBadge = (conv) => {
        if (conv.consent_status === 'OPTED_OUT') {
            return <Badge className="text-[10px] bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300">OPTED OUT</Badge>;
        }
        if (conv.state === 'HUMAN_HANDOVER') {
            return <Badge className="text-[10px] bg-amber-500/15 text-amber-600 dark:text-amber-300 border-amber-500/30">HUMAN HANDOVER</Badge>;
        }
        return <Badge className="text-[10px] bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border-emerald-500/30">BOT ACTIVE</Badge>;
    };

    return (
        <div className="mx-auto px-4 sm:px-6 pt-5 pb-8 space-y-4 text-left">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
                <div>
                    <h1 className="text-xl font-extrabold text-slate-900 dark:text-white font-heading tracking-tight flex items-center gap-2">
                        <MessageSquare className="w-5 h-5 text-emerald-500" />
                        WhatsApp Handover Inbox
                    </h1>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                        Monitor customer bot conversations and reply directly when human support is requested.
                    </p>
                </div>
                <div className="flex items-center gap-2">
                    <Button type="button" variant="outline" size="sm" onClick={fetchConversations} className="text-xs">
                        <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${loadingList ? 'animate-spin' : ''}`} />
                        Refresh
                    </Button>
                    <Link to="/settings/whatsapp">
                        <Button variant="secondary" size="sm" className="text-xs">
                            <Settings className="w-3.5 h-3.5 mr-1.5" />
                            Bot Settings
                        </Button>
                    </Link>
                </div>
            </div>

            {errorMsg && (
                <div role="alert" className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800/70 text-red-800 dark:text-red-200 text-xs font-medium">
                    <AlertCircle className="w-4 h-4 shrink-0 text-red-500" />
                    <span>{errorMsg}</span>
                </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 min-h-[540px]">
                {/* Left Pane: Conversation List */}
                <Card className="lg:col-span-4 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden">
                    <div className="p-3 border-b border-slate-200 dark:border-slate-800 space-y-2.5">
                        <search>
                            <div className="relative">
                                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                                <input
                                    type="search"
                                    aria-label="Search WhatsApp conversations"
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    placeholder="Search phone or customer..."
                                    className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl pl-8 pr-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                                />
                            </div>
                        </search>

                        <div className="flex items-center gap-1.5">
                            {[
                                { key: 'ALL', label: 'All' },
                                { key: 'HUMAN_HANDOVER', label: 'Handover' },
                                { key: 'IDLE', label: 'Bot Active' },
                            ].map((tab) => (
                                <button
                                    key={tab.key}
                                    type="button"
                                    onClick={() => setStateFilter(tab.key)}
                                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                                        stateFilter === tab.key
                                            ? 'bg-blue-600 text-white'
                                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                                    }`}
                                >
                                    {tab.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/80 max-h-[480px]">
                        {loadingList && conversations.length === 0 ? (
                            <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400 flex items-center justify-center gap-2">
                                <Loader2 className="w-4 h-4 animate-spin" /> Loading conversations...
                            </div>
                        ) : filteredConversations.length === 0 ? (
                            <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                                No WhatsApp conversations found.
                            </div>
                        ) : (
                            filteredConversations.map((conv) => {
                                const isSelected = conv.id === selectedId;
                                return (
                                    <button
                                        key={conv.id}
                                        type="button"
                                        onClick={() => setSelectedId(conv.id)}
                                        className={`w-full text-left p-3 transition-colors cursor-pointer ${
                                            isSelected
                                                ? 'bg-blue-50 dark:bg-blue-950/40 border-l-2 border-l-blue-600'
                                                : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                                        }`}
                                    >
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                                                {conv.customer_name || conv.customer_phone}
                                            </span>
                                            {renderStateBadge(conv)}
                                        </div>
                                        <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                                            {conv.customer_phone}
                                        </div>
                                        {conv.last_message_content && (
                                            <p className="text-[11px] text-slate-600 dark:text-slate-300 truncate mt-1">
                                                {conv.last_message_content}
                                            </p>
                                        )}
                                    </button>
                                );
                            })
                        )}
                    </div>
                </Card>

                {/* Right Pane: Thread & Reply */}
                <Card className="lg:col-span-8 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden">
                    {!selectedId || !activeConv ? (
                        <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-slate-500 dark:text-slate-400 text-xs">
                            <MessageSquare className="w-8 h-8 mb-2 opacity-40" />
                            Select a WhatsApp conversation to view messages and reply.
                        </div>
                    ) : (
                        <>
                            <div className="p-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                <div className="flex items-center gap-2.5">
                                    <div className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300">
                                        <User className="w-4 h-4" />
                                    </div>
                                    <div>
                                        <div className="flex items-center gap-2">
                                            <span className="text-xs font-bold text-slate-900 dark:text-white">
                                                {activeConv.customer_name || activeConv.customer_phone}
                                            </span>
                                            {renderStateBadge(activeConv)}
                                        </div>
                                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                            {activeConv.customer_phone}
                                        </div>
                                    </div>
                                </div>

                                {activeConv.state === 'HUMAN_HANDOVER' && (
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="secondary"
                                        disabled={resolving}
                                        onClick={handleResolve}
                                        className="text-xs"
                                    >
                                        {resolving ? <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5 mr-1.5 text-emerald-500" />}
                                        Resolve & Resume Bot
                                    </Button>
                                )}
                            </div>

                            <div className="flex-1 overflow-y-auto p-4 space-y-2.5 bg-slate-50/70 dark:bg-slate-950/60 max-h-[380px]">
                                {loadingMsgs ? (
                                    <div className="text-center text-xs text-slate-500 dark:text-slate-400 py-8 flex items-center justify-center gap-2">
                                        <Loader2 className="w-4 h-4 animate-spin" /> Loading messages...
                                    </div>
                                ) : messages.length === 0 ? (
                                    <div className="text-center text-xs text-slate-500 dark:text-slate-400 py-8">
                                        No messages in this thread yet.
                                    </div>
                                ) : (
                                    messages.map((msg) => {
                                        const isOutbound = msg.direction === 'OUTBOUND';
                                        return (
                                            <div key={msg.id} className={`flex ${isOutbound ? 'justify-end' : 'justify-start'}`}>
                                                <div
                                                    className={`max-w-[78%] rounded-2xl px-3.5 py-2 text-xs whitespace-pre-wrap break-words ${
                                                        isOutbound
                                                            ? 'bg-blue-600 text-white rounded-br-sm'
                                                            : 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-bl-sm'
                                                    }`}
                                                >
                                                    <div>{msg.content}</div>
                                                    <div className={`text-[10px] mt-1 flex items-center gap-1.5 ${isOutbound ? 'text-blue-100 justify-end' : 'text-slate-400'}`}>
                                                        <span>
                                                            {msg.created_at
                                                                ? new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                                                                : ''}
                                                        </span>
                                                        {isOutbound && msg.status && <span>· {msg.status}</span>}
                                                    </div>
                                                </div>
                                            </div>
                                        );
                                    })
                                )}
                                <div ref={messagesEndRef} />
                            </div>

                            <form onSubmit={handleSendReply} className="p-3 border-t border-slate-200 dark:border-slate-800 flex items-end gap-2">
                                <div className="flex-1">
                                    <label htmlFor="wa-agent-reply" className="sr-only">
                                        Reply to customer
                                    </label>
                                    <textarea
                                        id="wa-agent-reply"
                                        name="message"
                                        rows={2}
                                        value={replyText}
                                        onChange={(e) => setReplyText(e.target.value)}
                                        onKeyDown={handleReplyKeyDown}
                                        placeholder={
                                            activeConv.consent_status === 'OPTED_OUT'
                                                ? 'Customer has opted out of WhatsApp messages'
                                                : 'Type a WhatsApp reply... (Press Enter to send)'
                                        }
                                        disabled={activeConv.consent_status === 'OPTED_OUT'}
                                        className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50"
                                    />
                                </div>
                                <Button
                                    type="submit"
                                    disabled={sending || !replyText.trim() || activeConv.consent_status === 'OPTED_OUT'}
                                    className="text-xs min-h-[42px]"
                                >
                                    {sending ? <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" /> : <Send className="w-3.5 h-3.5 mr-1.5" />}
                                    Send
                                </Button>
                            </form>
                        </>
                    )}
                </Card>
            </div>
        </div>
    );
};

export default WhatsAppInbox;

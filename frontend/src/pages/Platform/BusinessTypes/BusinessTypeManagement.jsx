import React, { useState, useEffect } from 'react';
import { Cpu, AlertTriangle, RefreshCw, Power, Building2, Plus, X, Sparkles } from 'lucide-react';
import { platformService } from '../../../services/platformService';
import { Button, Alert } from '../../../components/ui';

const AddBusinessTypeModal = ({ onClose, onSuccess }) => {
    const [name, setName] = useState('');
    const [key, setKey] = useState('');
    const [description, setDescription] = useState('');
    const [services, setServices] = useState(['General Inspection & Assessment', 'Standard Service & Repair', 'Comprehensive AMC Maintenance']);
    const [newService, setNewService] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);

    const handleNameChange = (val) => {
        setName(val);
        const autoKey = val.toLowerCase().replace(/[\s\W-]+/g, '_').replace(/^_+|_+$/g, '');
        setKey(autoKey);
    };

    const handleAddService = () => {
        if (newService.trim()) {
            setServices([...services, newService.trim()]);
            setNewService('');
        }
    };

    const handleRemoveService = (index) => {
        setServices(services.filter((_, i) => i !== index));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!name.trim()) {
            setError('Please enter a business type name.');
            return;
        }

        setLoading(true);
        setError(null);

        try {
            await platformService.createBusinessType({
                name: name.trim(),
                key: key.trim() || undefined,
                description: description.trim() || undefined,
                starterServices: services,
            });
            onSuccess(name.trim());
        } catch (err) {
            setError(err?.response?.data?.message || err.message || 'Failed to create business type');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs animate-in fade-in duration-200">
            <div className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden">
                <div className="flex items-center justify-between px-4 pt-5 pb-4 border-b border-slate-200 dark:border-slate-800">
                    <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-violet-600/20 flex items-center justify-center">
                            <Cpu className="w-4 h-4 text-violet-700 dark:text-violet-300" />
                        </div>
                        <div>
                            <h3 className="text-base font-semibold text-slate-900 dark:text-white">Add New Business Vertical</h3>
                            <p className="text-xs text-slate-500 dark:text-slate-400">Configure a new industry profile for onboarding</p>
                        </div>
                    </div>
                    <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors">
                        <X className="w-4 h-4" />
                    </button>
                </div>
                <form onSubmit={handleSubmit} className="p-4 space-y-4 max-h-[80vh] overflow-y-auto">
                    {error && (
                        <div className="flex items-center gap-2 p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-300 text-xs">
                            <AlertTriangle className="w-4 h-4 shrink-0" />
                            <span>{error}</span>
                        </div>
                    )}
                    <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 uppercase tracking-wider mb-1.5">Vertical Name <span className="text-red-700 dark:text-red-300">*</span></label>
                        <input type="text" value={name} onChange={(e) => handleNameChange(e.target.value)} placeholder="e.g. Elevator & Escalator Care" required
                            className="w-full bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-4 py-2.5 text-sm text-slate-900 dark:text-white placeholder-gray-500 focus:outline-none focus:border-violet-500"
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 uppercase tracking-wider mb-1.5">Unique Key / Code</label>
                        <input type="text" value={key} onChange={(e) => setKey(e.target.value)} placeholder="e.g. elevator_escalator" required
                            className="w-full bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-4 py-2.5 text-sm font-mono text-violet-700 dark:text-violet-300 placeholder-gray-500 focus:outline-none focus:border-violet-500"
                        />
                        <p className="text-[11px] text-gray-500 dark:text-slate-400 mt-1">Used internally for custom fields, blueprints, and routing.</p>
                    </div>
                    <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 uppercase tracking-wider mb-1.5">Description</label>
                        <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} placeholder="Briefly describe what services and field workflows this vertical covers..."
                            className="w-full bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-4 py-2.5 text-sm text-slate-900 dark:text-white placeholder-gray-500 focus:outline-none focus:border-violet-500 resize-none"
                        />
                    </div>
                    <div>
                        <div className="flex items-center justify-between mb-1.5">
                            <label className="text-xs font-semibold text-slate-700 dark:text-slate-200 uppercase tracking-wider flex items-center gap-1.5"><Sparkles className="w-3.5 h-3.5 text-violet-700 dark:text-violet-300" /> Starter Services</label>
                            <span className="text-[10px] text-slate-500 dark:text-slate-400">Pre-seeded catalog</span>
                        </div>
                        <div className="space-y-1.5 mb-2">
                            {services.map((srv, idx) => ( 
                                <div key={idx} className="flex items-center justify-between px-3 py-1.5 rounded-lg bg-slate-100/80 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 text-xs text-slate-900 dark:text-white">
                                    <span>{srv}</span>
                                    <button type="button" onClick={() => handleRemoveService(idx)} className="text-gray-500 dark:text-slate-400 hover:text-red-700 p-1">
                                        <X className="w-3.5 h-3.5" />
                                    </button>
                                </div>
                            ))}
                        </div>
                        <div className="flex gap-2">
                            <input type="text" value={newService} onChange={(e) => setNewService(e.target.value)} placeholder="Add custom service name..." onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleAddService(); } }}
                                className="flex-1 bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-1.5 text-xs text-slate-900 dark:text-white placeholder-gray-500 focus:outline-none focus:border-violet-500"
                            />
                            <button type="button" onClick={handleAddService} className="px-3 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-gray-700 border border-slate-300 dark:border-slate-700 rounded-xl text-xs text-slate-800 dark:text-slate-100">Add</button>
                        </div>
                    </div>
                    <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
                        <button type="button" onClick={onClose} className="px-4 py-2 text-sm text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white">Cancel</button>
                        <Button type="submit" variant="primary" loading={loading} iconLeft={Plus} className="bg-violet-600 hover:bg-violet-700 text-white">Create Vertical</Button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export const BusinessTypeManagement = () => {
    const [types, setTypes] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [successMsg, setSuccessMsg] = useState(null);
    const [actionLoading, setActionLoading] = useState(null);
    const [showAddModal, setShowAddModal] = useState(false);

    const fetchTypes = async () => {
        setLoading(true);
        setError(null);
        try {
            const res = await platformService.getBusinessTypes();
            setTypes(res.data || []);
        } catch (err) {
            setError(err.message || 'Failed to load business types');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchTypes();
    }, []);

    const handleToggle = async (bt) => {
        const nextState = !bt.is_active;
        setActionLoading(bt.id);
        setError(null);
        setSuccessMsg(null);
        try {
            await platformService.updateBusinessType(bt.id, { isActive: nextState });
            setSuccessMsg(`Business type "${bt.name}" ${nextState ? 'activated' : 'deactivated'} successfully.`);
            fetchTypes();
        } catch (err) {
            setError(err.message || 'Failed to update business type');
        } finally {
            setActionLoading(null);
        }
    };

    return (
        <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
                        <Cpu className="w-6 h-6 text-violet-700 dark:text-violet-300" />Vertical Industry Profiles
                    </h1>
                    <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">Manage supported service verticals, terminology engines, and onboardable business types.</p>
                </div>
                <div className="flex items-center gap-2.5">
                    <Button variant="primary" size="sm" onClick={() => setShowAddModal(true)} iconLeft={Plus} className="bg-violet-600 hover:bg-violet-500 text-white">Add Business Type</Button>
                    <Button variant="outline" size="sm" onClick={fetchTypes} iconLeft={RefreshCw} loading={loading}>Refresh</Button>
                </div>
            </div>
            {error && (<Alert variant="error" onClose={() => setError(null)}>{error}</Alert>)}
            {successMsg && (<Alert variant="success" onClose={() => setSuccessMsg(null)}>{successMsg}</Alert>)}
            {loading ? (
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-12 text-center text-gray-500 dark:text-slate-400">
                    <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-violet-700 dark:text-violet-300" />Loading business verticals...
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {types.map((bt) => {
                        const orgCount = parseInt(bt.org_count ?? bt.organization_count ?? 0, 10);
                        return (
                            <div key={bt.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col justify-between hover:border-slate-300 transition-colors" >
                                <div>
                                    <div className="flex items-start justify-between gap-2">
                                        <div>
                                            <h3 className="font-semibold text-slate-900 dark:text-white text-base">{bt.name}</h3>
                                            <span className="text-xs font-mono text-violet-700 dark:text-violet-300">{bt.key}</span>
                                        </div>
                                        <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${bt.is_active || bt.isActive ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-300 dark:border-slate-700' }`}>
                                            {bt.is_active || bt.isActive ? 'Active' : 'Inactive'}
                                        </span>
                                    </div>
                                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-2 line-clamp-2">{bt.description || 'Industry-specific workflows, custom fields, and checklist templates.'}</p>
                                </div>
                                <div className="pt-4 mt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
                                    <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                                        <Building2 className="w-3.5 h-3.5 text-gray-500 dark:text-slate-400" />
                                        <span className="font-medium text-slate-900 dark:text-white">{orgCount}</span> organization{orgCount === 1 ? '' : 's'}
                                    </div>
                                    <Button variant={(bt.is_active || bt.isActive) ? 'outline' : 'primary'} size="sm" loading={actionLoading === bt.id} onClick={() => handleToggle(bt)} iconLeft={Power}
                                        className={!(bt.is_active || bt.isActive) ? 'bg-emerald-600 hover:bg-emerald-500 text-white border-none text-xs' : 'text-xs text-slate-500 dark:text-slate-400 hover:text-rose-700'}
                                    >
                                        {(bt.is_active || bt.isActive) ? 'Deactivate' : 'Activate'}
                                    </Button>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
            {showAddModal && (
                <AddBusinessTypeModal
                    onClose={() => setShowAddModal(false)}
                    onSuccess={(createdName) => {
                        setShowAddModal(false);
                        setSuccessMsg(`Business vertical "${createdName}" created successfully.`);
                        fetchTypes();
                    }}
                />
            )}
        </div>
    );
};

export default BusinessTypeManagement;
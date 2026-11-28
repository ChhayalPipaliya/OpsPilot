import React, { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Activity, ArrowLeft, Plus, User, Package, Wrench } from "lucide-react";
import { Card, Button, Input, Loader, Alert } from "../../components/ui";
import { DynamicFieldRenderer } from "../../components/dynamic/DynamicFieldRenderer";
import { CustomerFormModal } from "../../components/operations";
import customerService from "../../services/customerService";
import serviceRequestService from "../../services/serviceRequestService";
import { configService } from "../../services/configService";

export const ServiceRequestCreate = () => {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const prefillCustomerId = searchParams.get("customerId") || "";
    const [config, setConfig] = useState(null);
    const [customers, setCustomers] = useState([]);
    const [customerAssets, setCustomerAssets] = useState([]);
    const [loadingConfig, setLoadingConfig] = useState(true);
    const [customerId, setCustomerId] = useState(prefillCustomerId);
    const [assetId, setAssetId] = useState("");
    const [serviceId, setServiceId] = useState("");
    const [title, setTitle] = useState("");
    const [description, setDescription] = useState("");
    const [priority, setPriority] = useState("MEDIUM");
    const [customFieldsData, setCustomFieldsData] = useState({});
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState(null);
    const [fieldErrors, setFieldErrors] = useState({});
    const [isCustomerModalOpen, setIsCustomerModalOpen] = useState(false);

    useEffect(() => {
        loadInitialData();
    }, []);

    useEffect(() => {
        if (customerId) {
            loadCustomerAssets(customerId);
        } else {
            setCustomerAssets([]);
            setAssetId("");
        }
    }, [customerId]);

    const loadInitialData = async () => {
        try {
            setLoadingConfig(true);
            setError(null);

            const [cfg, custList] = await Promise.all([
                configService.getBusinessConfig(),
                customerService.listCustomers({ limit: 50 }),
            ]);

            setConfig(cfg);
            const custItems = Array.isArray(custList.data)
                ? custList.data
                : Array.isArray(custList.data?.data)
                    ? custList.data.data
                    : Array.isArray(custList.data?.items)
                        ? custList.data.items
                        : Array.isArray(custList.data?.customers)
                            ? custList.data.customers
                            : Array.isArray(custList.items)
                                ? custList.items
                                : [];
            setCustomers(custItems);

            if (prefillCustomerId) {
                setCustomerId(prefillCustomerId);
            }

            const enabledServices = cfg?.services || [];
            if (enabledServices.length > 0 && !serviceId) {
                setServiceId(enabledServices[0].id);
            }
        } catch (err) {
            setError(err.message || "Failed to initialize request creator.");
        } finally {
            setLoadingConfig(false);
        }
    };

    const loadCustomerAssets = async (cId) => {
        try {
            const res = await customerService.listCustomerAssets(cId);
            const list = res.data || res || [];
            setCustomerAssets(list);
            if (list.length > 0) {
                setAssetId(list[0].id);
            } else {
                setAssetId("");
            }
        } catch {
            setCustomerAssets([]);
        }
    };

    const selectedService = config?.services?.find((s) => s.id === serviceId);
    const relevantFields = (config?.customFields || []).filter((f) => {
        return !f.service_id || f.service_id === serviceId;
    });

    const handleCustomFieldChange = (key, value) => {
        setCustomFieldsData((prev) => ({
            ...prev,
            [key]: value,
        }));
        if (fieldErrors[key]) {
            setFieldErrors((prev) => {
                const next = { ...prev };
                delete next[key];
                return next;
            });
        }
    };

    const handleCustomerCreated = (newCust) => {
        setCustomers((prev) => [newCust, ...prev]);
        setCustomerId(newCust.id);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        if (!customerId) {
            setError("Please select a customer.");
            return;
        }
        if (!serviceId) {
            setError("Please select a service type.");
            return;
        }
        if (!title.trim()) {
            setError("Please provide an issue summary/title.");
            return;
        }

        try {
            setSubmitting(true);
            setError(null);
            setFieldErrors({});

            const payload = {
                customerId,
                serviceId,
                assetId: assetId || undefined,
                title: title.trim(),
                description: description.trim() || undefined,
                priority,
                customFieldsData,
            };

            const res = await serviceRequestService.createRequest(payload);
            const created = res.data || res;
            navigate(`/service-requests/${created.id}`);
        } catch (err) {
            setError(err.message || "Failed to create service request.");
            if (err.errors) {
                setFieldErrors(err.errors);
            }
        } finally {
            setSubmitting(false);
        }
    };

    if (loadingConfig) {
        return (
            <div className="min-h-[75vh] flex flex-col items-center justify-center space-y-3">
                <Loader size="lg" />
                <p className="text-xs text-slate-500 dark:text-slate-400">Loading service catalog and fields...</p>
            </div>
        );
    }

    return (
        <div className="mx-auto px-4 sm:px-6 pt-6 pb-16 space-y-4 text-left">
            <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
                <div className="flex items-center gap-3">
                    <Button variant="ghost" size="sm" onClick={() => navigate("/service-requests")} className="text-xs text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white -ml-2">
                        <ArrowLeft className="w-4 h-4 mr-1" />Back
                    </Button>
                    <span className="text-slate-700 dark:text-slate-200">|</span>
                    <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
                        <Activity className="w-5 h-5 text-emerald-700 dark:text-emerald-300" />New Service Request
                    </h1>
                </div>
                <span className="text-xs text-slate-500 dark:text-slate-400 bg-white dark:bg-slate-900 px-3 py-1 rounded-lg border border-slate-200 dark:border-slate-800">Industry:{" "}
                    <strong className="text-blue-700 dark:text-blue-300">{config?.businessType?.name}</strong>
                </span>
            </div>
            {error && <Alert type="error" message={error} />}
            <form onSubmit={handleSubmit} className="space-y-4">
                <Card className="p-4 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 space-y-4">
                    <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800">
                        <h2 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                            <User className="w-4 h-4 text-purple-700" />1. Customer Information
                        </h2>
                        <Button type="button" variant="outline" size="sm" onClick={() => setIsCustomerModalOpen(true)} className="text-xs">
                            <Plus className="w-3.5 h-3.5 mr-1" />New Customer
                        </Button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">Select Customer <span className="text-red-700 dark:text-red-300">*</span></label>
                            <select value={customerId} onChange={(e) => setCustomerId(e.target.value)} required
                                className="w-full rounded-xl bg-white dark:bg-slate-900 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-800 hover:border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500"
                            >
                                <option value="">-- Choose Customer --</option>
                                {customers.map((c) => (
                                    <option key={c.id} value={c.id}>{c.name} ({c.phone})</option>
                                ))}
                            </select>
                        </div>
                        <div>
                            <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">Linked Equipment / Asset (Optional)</label>
                            <select value={assetId} onChange={(e) => setAssetId(e.target.value)} disabled={!customerId || customerAssets.length === 0}
                                className="w-full rounded-xl bg-white dark:bg-slate-900 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-800 hover:border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 disabled:opacity-50"
                            >
                                <option value="">-- None / Unlinked Service Call --</option>
                                {customerAssets.map((a) => (
                                    <option key={a.id} value={a.id}>{a.name} {a.brand ? `(${a.brand})` : ""}</option>
                                ))}
                            </select>
                            {customerId && customerAssets.length === 0 && (
                                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">No registered assets for this customer.</p>
                            )}
                        </div>
                    </div>
                </Card>
                <Card className="p-4 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 space-y-4">
                    <h2 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2 pb-2 border-b border-slate-200 dark:border-slate-800">
                        <Wrench className="w-4 h-4 text-blue-700 dark:text-blue-300" />2. Service Category & Issue
                    </h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">Requested Service <span className="text-red-700 dark:text-red-300">*</span></label>
                            <select value={serviceId} onChange={(e) => setServiceId(e.target.value)} required
                                className="w-full rounded-xl bg-white dark:bg-slate-900 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-800 hover:border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500"
                            >
                                {(config?.services || []).map((s) => (
                                    <option key={s.id} value={s.id}>{s.name} (₹{s.price || s.base_price || 0})</option>
                                ))}
                            </select>
                        </div>
                        <div>
                            <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">Priority Level</label>
                            <select value={priority} onChange={(e) => setPriority(e.target.value)}
                                className="w-full rounded-xl bg-white dark:bg-slate-900 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-800 hover:border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500"
                            >
                                <option value="LOW">Low</option>
                                <option value="MEDIUM">Medium</option>
                                <option value="HIGH">High</option>
                                <option value="URGENT">Urgent</option>
                            </select>
                        </div>
                    </div>
                    <div>
                        <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">Issue Summary / Request Title{" "}
                            <span className="text-red-700 dark:text-red-300">*</span>
                        </label>
                        <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. AC not blowing cold air, Water filter choke alarm, Solar inverter red light" required/>
                    </div>
                    <div>
                        <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">Detailed Description / Customer Complaint</label>
                        <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={3} placeholder="Provide symptoms, customer availability, error codes displayed on panel..."
                            className="w-full rounded-xl bg-white dark:bg-slate-900 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-800 hover:border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 placeholder:text-slate-600"
                        />
                    </div>
                </Card>
                {relevantFields.length > 0 && (
                    <Card className="p-4 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 space-y-4">
                        <div className="pb-2 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                            <div>
                                <h2 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                                    <Package className="w-4 h-4 text-emerald-700 dark:text-emerald-300" /> 3. {config?.businessType?.name} Specific Technical Data
                                </h2>
                                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">Dynamic parameters tailored for {config?.businessType?.name}.</p>
                            </div>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            {relevantFields.map((field) => (
                                <DynamicFieldRenderer key={field.key} field={field} value={customFieldsData[field.key]} onChange={handleCustomFieldChange} error={fieldErrors[field.key]}/>
                            ))}
                        </div>
                    </Card>
                )}
                <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
                    <Button type="button" variant="ghost" onClick={() => navigate("/service-requests")} disabled={submitting}>Cancel</Button>
                    <Button type="submit" variant="primary" loading={submitting}>Create Service Request</Button>
                </div>
            </form>
            <CustomerFormModal isOpen={isCustomerModalOpen} onClose={() => setIsCustomerModalOpen(false)} onSaved={handleCustomerCreated}/>
        </div>
    );
};

export default ServiceRequestCreate;
import React, { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Phone, Mail, MapPin, Package, Wrench, Activity, Plus, Edit2, ArrowLeft, MessageSquare, ShieldCheck, FileCheck2, CheckCircle2 } from "lucide-react";
import { Card, Button, Badge, Loader, Alert } from "../../components/ui";
import { StatusBadge, PriorityBadge, CustomerFormModal, AssetModal } from "../../components/operations";
import { WarrantyModal } from "../../components/operations/WarrantyModal";
import { AmcModal } from "../../components/operations/AmcModal";
import customerService from "../../services/customerService";
import serviceRequestService from "../../services/serviceRequestService";
import jobService from "../../services/jobService";
import warrantyService from "../../services/warrantyService";
import amcService from "../../services/amcService";
import notificationService from "../../services/notificationService";

export const CustomerDetails = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const [customer, setCustomer] = useState(null);
    const [assets, setAssets] = useState([]);
    const [requests, setRequests] = useState([]);
    const [jobs, setJobs] = useState([]);
    const [warranties, setWarranties] = useState([]);
    const [amcs, setAmcs] = useState([]);
    const [communications, setCommunications] = useState([]);
    const [activeTab, setActiveTab] = useState("assets");
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [isEditCustomerOpen, setIsEditCustomerOpen] = useState(false);
    const [isAssetModalOpen, setIsAssetModalOpen] = useState(false);
    const [selectedAsset, setSelectedAsset] = useState(null);
    const [isWarrantyModalOpen, setIsWarrantyModalOpen] = useState(false);
    const [isAmcModalOpen, setIsAmcModalOpen] = useState(false);
    const [selectedCoverageAsset, setSelectedCoverageAsset] = useState(null);

    useEffect(() => {
        fetchCustomerData();
    }, [id]);

    const fetchCustomerData = async () => {
        try {
            setLoading(true);
            setError(null);

            const [custRes, assetsRes, reqsRes, jobsRes, commsRes, warrRes, amcRes] =
                await Promise.all([
                    customerService.getCustomerById(id),
                    customerService.listCustomerAssets(id),
                    serviceRequestService.listRequests({ customerId: id, limit: 20 }),
                    jobService.listJobs({ customerId: id, limit: 20 }),
                    notificationService
                        .getCustomerCommunications(id)
                        .catch(() => ({ data: [] })),
                    warrantyService
                        .listWarranties({ limit: 50 })
                        .catch(() => ({ items: [] })),
                    amcService
                        .listAmcs({ customerId: id, limit: 50 })
                        .catch(() => ({ items: [] })),
                ]);

            setCustomer(custRes.data || custRes);
            const assetList = Array.isArray(assetsRes.data)
                ? assetsRes.data
                : Array.isArray(assetsRes.data?.data)
                    ? assetsRes.data.data
                    : Array.isArray(assetsRes.data?.items)
                        ? assetsRes.data.items
                        : Array.isArray(assetsRes.items)
                            ? assetsRes.items
                            : Array.isArray(assetsRes)
                                ? assetsRes
                                : [];
            setAssets(assetList);

            const reqList = Array.isArray(reqsRes.data)
                ? reqsRes.data
                : Array.isArray(reqsRes.data?.data)
                    ? reqsRes.data.data
                    : Array.isArray(reqsRes.data?.items)
                        ? reqsRes.data.items
                        : Array.isArray(reqsRes.data?.requests)
                            ? reqsRes.data.requests
                            : Array.isArray(reqsRes.items)
                                ? reqsRes.items
                                : [];
            setRequests(reqList);

            const jobList = Array.isArray(jobsRes.data)
                ? jobsRes.data
                : Array.isArray(jobsRes.data?.data)
                    ? jobsRes.data.data
                    : Array.isArray(jobsRes.data?.items)
                        ? jobsRes.data.items
                        : Array.isArray(jobsRes.data?.jobs)
                            ? jobsRes.data.jobs
                            : Array.isArray(jobsRes.items)
                                ? jobsRes.items
                                : [];
            setJobs(jobList);

            setCommunications(commsRes.data || []);
            const allWarranties = warrRes.items || warrRes.data || [];
            const assetIds = new Set(assetList.map((a) => a.id));
            setWarranties(allWarranties.filter((w) => assetIds.has(w.asset_id)));
            setAmcs(amcRes.items || amcRes.data || []);
        } catch (err) {
            setError(err.message || "Failed to load customer profile.");
        } finally {
            setLoading(false);
        }
    };

    const handleAssetSaved = () => {
        customerService.listCustomerAssets(id).then((res) => {
            setAssets(res.data || res || []);
        });
    };

    const handleCustomerSaved = (updated) => {
        setCustomer(updated);
    };

    if (loading) {
        return (
            <div className="min-h-[75vh] flex flex-col items-center justify-center space-y-3">
                <Loader size="lg" />
                <p className="text-xs text-slate-500 dark:text-slate-400">Loading customer account...</p>
            </div>
        );
    }

    if (!customer) {
        return (
            <div className="max-w-4xl mx-auto px-4 pt-6 text-center">
                <Alert type="error" message="Customer not found or was removed." />
                <Button variant="secondary" onClick={() => navigate("/customers")} className="mt-4 text-xs">Back to Directory</Button>
            </div>
        );
    }

    return (
        <div className="mx-auto px-4 sm:px-6 pt-6 pb-16 space-y-4 text-left">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
                <div className="flex items-center gap-3">
                    <Button variant="ghost" size="sm" onClick={() => navigate("/customers")} className="text-xs text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white -ml-2">
                        <ArrowLeft className="w-4 h-4 mr-1" />Back to Directory
                    </Button>
                    <span className="text-slate-700 dark:text-slate-200">|</span>
                    <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">ID: {customer.id.slice(0, 8)}</span>
                </div>
                <div className="flex items-center gap-2.5">
                    <Button variant="outline" size="sm" onClick={() => setIsEditCustomerOpen(true)} className="text-xs">
                        <Edit2 className="w-3.5 h-3.5 mr-1.5" />Edit Profile
                    </Button>
                    <Button variant="primary" size="sm" className="text-xs"
                        onClick={() => navigate(`/service-requests/new?customerId=${customer.id}`)}
                    >
                        <Plus className="w-3.5 h-3.5 mr-1.5" />Create Request
                    </Button>
                </div>
            </div>
            {error && <Alert type="error" message={error} />}
            <Card className="p-4 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 space-y-4">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                        <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2.5">
                            <span className="w-9 h-9 rounded-xl bg-purple-500/10 text-purple-400 border border-purple-500/30 flex items-center justify-center font-bold text-sm">
                                {customer.name.slice(0, 2).toUpperCase()}
                            </span>
                            {customer.name}
                        </h1>
                        <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-slate-500 dark:text-slate-400 mt-2">
                            <span className="flex items-center gap-1.5">
                                <Phone className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                                <strong className="text-slate-800 dark:text-slate-100">{customer.phone}</strong>
                            </span>
                            {customer.email && (
                                <span className="flex items-center gap-1.5">
                                    <Mail className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />{customer.email}
                                </span>
                            )}
                            {customer.city && (
                                <span className="flex items-center gap-1.5">
                                    <MapPin className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                                    {customer.address_line1 ? `${customer.address_line1}, ` : ""} {customer.city}
                                </span>
                            )}
                        </div>
                    </div>
                    <div className="flex items-center gap-4 text-xs shrink-0 border-t sm:border-t-0 pt-3 sm:pt-0 border-slate-200 dark:border-slate-800">
                        <div className="text-center px-3 py-1.5 bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800">
                            <div className="text-base font-bold text-blue-700 dark:text-blue-300">{assets.length}</div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 uppercase tracking-wider">Equipment</div>
                        </div>
                        <div className="text-center px-3 py-1.5 bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800">
                            <div className="text-base font-bold text-emerald-700 dark:text-emerald-300">{requests.length}</div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 uppercase tracking-wider">Requests</div>
                        </div>
                        <div className="text-center px-3 py-1.5 bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800">
                            <div className="text-base font-bold text-purple-700">{jobs.length}</div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 uppercase tracking-wider">Jobs</div>
                        </div>
                    </div>
                </div>
                {customer.notes && (
                    <div className="p-3 bg-slate-50 dark:bg-slate-950 rounded-xl border border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                        <span className="font-medium text-slate-700 dark:text-slate-200">Customer Notes: </span>{customer.notes}
                    </div>
                )}
            </Card>
            <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800">
                <button onClick={() => setActiveTab("assets")}
                    className={`px-4 py-2.5 text-xs font-semibold border-b-2 transition flex items-center gap-1.5 ${activeTab === "assets"
                        ? "border-blue-500 text-blue-700"
                        : "border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                    }`}
                >
                    <Package className="w-3.5 h-3.5" />Equipment / Assets ({assets.length})
                </button>
                <button onClick={() => setActiveTab("requests")}
                    className={`px-4 py-2.5 text-xs font-semibold border-b-2 transition flex items-center gap-1.5 ${activeTab === "requests"
                        ? "border-blue-500 text-blue-700"
                        : "border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                    }`}
                >
                    <Activity className="w-3.5 h-3.5" />Service Requests ({requests.length})
                </button>
                <button onClick={() => setActiveTab("jobs")}
                    className={`px-4 py-2.5 text-xs font-semibold border-b-2 transition flex items-center gap-1.5 cursor-pointer ${activeTab === "jobs"
                        ? "border-blue-500 text-blue-700"
                        : "border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                    }`}
                >
                    <Wrench className="w-3.5 h-3.5" />Dispatched Jobs ({jobs.length})
                </button>
                <button onClick={() => setActiveTab("coverage")}
                    className={`px-4 py-2.5 text-xs font-semibold border-b-2 transition flex items-center gap-1.5 cursor-pointer ${activeTab === "coverage"
                        ? "border-blue-500 text-blue-700"
                        : "border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                    }`}
                >
                    <ShieldCheck className="w-3.5 h-3.5" />Warranties & AMCs ({warranties.length + amcs.length})
                </button>
                <button onClick={() => setActiveTab("communications")}
                    className={`px-4 py-2.5 text-xs font-semibold border-b-2 transition flex items-center gap-1.5 cursor-pointer ${activeTab === "communications"
                        ? "border-blue-500 text-blue-700"
                        : "border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                    }`}
                >
                    <MessageSquare className="w-3.5 h-3.5" />Communication History ({communications.length})
                </button>
            </div>
            {activeTab === "assets" && (
                <div className="space-y-4">
                    <div className="flex items-center justify-between">
                        <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Registered Customer Assets</h2>
                        <Button variant="secondary" size="sm" className="text-xs"
                            onClick={() => {
                                setSelectedAsset(null);
                                setIsAssetModalOpen(true);
                            }}
                        >
                            <Plus className="w-3.5 h-3.5 mr-1" />Add Equipment
                        </Button>
                    </div>
                    {assets.length === 0 ? (
                        <Card className="p-5 text-center bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800">
                            <Package className="w-8 h-8 text-slate-600 dark:text-slate-300 mx-auto mb-2" />
                            <p className="text-sm font-medium text-slate-700 dark:text-slate-200">No equipment recorded yet</p>
                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Add client AC units, solar arrays, water purifiers, or appliances.</p>
                            <Button variant="primary" size="sm" className="mt-3 text-xs"
                                onClick={() => {
                                    setSelectedAsset(null);
                                    setIsAssetModalOpen(true);
                                }}
                            >
                                Register Equipment
                            </Button>
                        </Card>
                    ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {assets.map((asset) => (
                                <Card key={asset.id} className="p-4 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 space-y-3">
                                    <div className="flex items-start justify-between">
                                        <div>
                                            <h3 className="text-sm font-bold text-slate-900 dark:text-white">{asset.name}</h3>
                                            <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                                                {asset.brand && (
                                                    <span className="font-medium text-slate-700 dark:text-slate-200">{asset.brand}{" "}</span>
                                                )}
                                                {asset.model && <span>({asset.model})</span>}
                                            </div>
                                        </div>
                                        <Button variant="ghost" size="sm" className="text-xs text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                                            onClick={() => {
                                                setSelectedAsset(asset);
                                                setIsAssetModalOpen(true);
                                            }}
                                        >
                                            <Edit2 className="w-3 h-3" />
                                        </Button>
                                    </div>
                                    <div className="space-y-1 text-xs text-slate-500 dark:text-slate-400">
                                        {asset.serial_number && (
                                            <div>Serial:{" "}<span className="font-mono text-slate-700 dark:text-slate-200">{asset.serial_number}</span></div>
                                        )}
                                        {asset.installation_date && (
                                            <div>
                                                Installed:{" "}
                                                <span className="text-slate-700 dark:text-slate-200">
                                                    {new Date(asset.installation_date).toLocaleDateString()}
                                                </span>
                                            </div>
                                        )}
                                    </div>
                                    {asset.specifications &&
                                        Object.keys(asset.specifications).length > 0 && (
                                            <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
                                                <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">Specs</div>
                                                <div className="flex flex-wrap gap-1.5">
                                                    {Object.entries(asset.specifications).map(
                                                        ([k, v]) => (
                                                            <span key={k} className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[11px] text-slate-700 dark:text-slate-200">
                                                                {k}:{" "}<strong className="text-slate-900 dark:text-white">{String(v)}</strong>
                                                            </span>
                                                        ),
                                                    )}
                                                </div>
                                            </div>
                                        )}
                                </Card>
                            ))}
                        </div>
                    )}
                </div>
            )}
            {activeTab === "requests" && (
                <div className="space-y-3">
                    {requests.length === 0 ? (
                        <Card className="p-5 text-center bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800">
                            <Activity className="w-8 h-8 text-slate-600 dark:text-slate-300 mx-auto mb-2" />
                            <p className="text-sm font-medium text-slate-700 dark:text-slate-200">No service requests for this customer</p>
                        </Card>
                    ) : (
                        requests.map((req) => (
                            <Card key={req.id} onClick={() => navigate(`/service-requests/${req.id}`)}
                                className="p-4 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/80 transition cursor-pointer"
                            >
                                <div className="flex items-center justify-between">
                                    <div className="space-y-1">
                                        <div className="flex items-center gap-2">
                                            <span className="font-mono text-xs font-semibold text-emerald-700 dark:text-emerald-300">{req.request_number}</span>
                                            <StatusBadge status={req.status} />
                                            <PriorityBadge priority={req.priority} />
                                        </div>
                                        <div className="text-sm font-medium text-slate-800 dark:text-slate-100">{req.title}</div>
                                        <div className="text-xs text-slate-500 dark:text-slate-400">
                                            Service:{" "}
                                            <strong className="text-slate-700 dark:text-slate-200">{req.service_name}</strong>
                                            {req.created_at && ` • ${new Date(req.created_at).toLocaleDateString()}`}
                                        </div>
                                    </div>
                                    <Button variant="secondary" size="sm" className="text-xs">View</Button>
                                </div>
                            </Card>
                        ))
                    )}
                </div>
            )}
            {activeTab === "jobs" && (
                <div className="space-y-3">
                    {jobs.length === 0 ? (
                        <Card className="p-5 text-center bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800">
                            <Wrench className="w-8 h-8 text-slate-600 dark:text-slate-300 mx-auto mb-2" />
                            <p className="text-sm font-medium text-slate-700 dark:text-slate-200">No jobs dispatched yet</p>
                        </Card>
                    ) : (
                        jobs.map((job) => (
                            <Card key={job.id} onClick={() => navigate(`/jobs/${job.id}`)}
                                className="p-4 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/80 transition cursor-pointer"
                            >
                                <div className="flex items-center justify-between">
                                    <div className="space-y-1">
                                        <div className="flex items-center gap-2">
                                            <span className="font-mono text-xs font-semibold text-blue-700 dark:text-blue-300">{job.job_number}</span>
                                            <StatusBadge status={job.status} />
                                            <PriorityBadge priority={job.priority} />
                                        </div>
                                        <div className="text-sm font-medium text-slate-800 dark:text-slate-100">{job.title || job.service_name}</div>
                                        <div className="text-xs text-slate-500 dark:text-slate-400">
                                            {job.technician_name && (
                                                <span>
                                                    Tech:{" "}
                                                    <strong className="text-slate-700 dark:text-slate-200">{job.technician_name}</strong>{" "}
                                                    •{" "}
                                                </span>
                                            )}
                                            {job.scheduled_at && (
                                                <span>
                                                    Scheduled:{" "}
                                                    {new Date(job.scheduled_at).toLocaleString()}
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                    <Button variant="secondary" size="sm" className="text-xs">View</Button>
                                </div>
                            </Card>
                        ))
                    )}
                </div>
            )}
            {activeTab === "coverage" && (
                <div className="space-y-4">
                    <div className="space-y-3">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <ShieldCheck className="w-4 h-4 text-blue-700 dark:text-blue-300" />
                                <h3 className="text-sm font-bold text-slate-900 dark:text-white">Equipment Warranties ({warranties.length})</h3>
                            </div>
                            <Button variant="secondary" size="sm" disabled={assets.length === 0} className="text-xs"
                                onClick={() => {
                                    setSelectedCoverageAsset(assets[0]);
                                    setIsWarrantyModalOpen(true);
                                }}
                            >
                                <Plus className="w-3.5 h-3.5 mr-1" />
                                Register Warranty
                            </Button>
                        </div>
                        {warranties.length === 0 ? (
                            <Card className="p-4 text-center bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">No active warranties recorded for this customer's equipment.</Card>
                        ) : (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                {warranties.map((w) => (
                                    <Card key={w.id} className="p-4 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 space-y-2">
                                        <div className="flex items-start justify-between gap-2">
                                            <div>
                                                <div className="font-semibold text-slate-900 dark:text-white text-xs">{w.asset_name || "Asset"}</div>
                                                <div className="text-[10px] text-blue-700 dark:text-blue-300 font-mono mt-0.5">{w.warranty_type} COVERAGE</div>
                                            </div>
                                            <Badge className="text-[10px]"
                                                variant={
                                                    w.status === "ACTIVE"
                                                        ? "success"
                                                        : w.status === "EXPIRING"
                                                            ? "warning"
                                                            : "outline"
                                                }
                                            >
                                                {w.status}
                                            </Badge>
                                        </div>
                                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                            Valid: {new Date(w.start_date).toLocaleDateString()}{" "}
                                            &rarr;{" "}
                                            <strong className="text-slate-800 dark:text-slate-100">{new Date(w.end_date).toLocaleDateString()}</strong>
                                        </div>
                                        {w.terms && (
                                            <div className="text-[10px] text-slate-500 dark:text-slate-400 line-clamp-2 bg-slate-50 dark:bg-slate-950 p-2 rounded border border-slate-200 dark:border-slate-800">{w.terms}</div>
                                        )}
                                    </Card>
                                ))}
                            </div>
                        )}
                    </div>
                    <div className="space-y-3 pt-4 border-t border-slate-200 dark:border-slate-800">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <FileCheck2 className="w-4 h-4 text-emerald-700 dark:text-emerald-300" />
                                <h3 className="text-sm font-bold text-slate-900 dark:text-white">Annual Maintenance Contracts (AMC) ({amcs.length})</h3>
                            </div>
                            <Button variant="secondary" size="sm" disabled={assets.length === 0} className="text-xs"
                                onClick={() => {
                                    setSelectedCoverageAsset(assets[0]);
                                    setIsAmcModalOpen(true);
                                }}
                            >
                                <Plus className="w-3.5 h-3.5 mr-1" />
                                New AMC Contract
                            </Button>
                        </div>
                        {amcs.length === 0 ? (
                            <Card className="p-4 text-center bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">No active AMC contracts linked to this customer.</Card>
                        ) : (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                {amcs.map((amc) => (
                                    <Card key={amc.id} className="p-4 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 space-y-2">
                                        <div className="flex items-start justify-between gap-2">
                                            <div>
                                                <div className="font-mono text-xs font-bold text-emerald-700 dark:text-emerald-300">{amc.contract_number}</div>
                                                <div className="text-[11px] text-slate-700 dark:text-slate-200 mt-0.5">{amc.asset_name || "Equipment"}</div>
                                            </div>
                                            <Badge className="text-[10px]"
                                                variant={
                                                    amc.status === "ACTIVE"
                                                        ? "success"
                                                        : amc.status === "EXPIRING"
                                                            ? "warning"
                                                            : "outline"
                                                }
                                            >
                                                {amc.status}
                                            </Badge>
                                        </div>
                                        <div className="grid grid-cols-2 gap-2 bg-slate-50 dark:bg-slate-950 p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 text-[11px]">
                                            <div>
                                                <span className="text-slate-500 dark:text-slate-400 text-[10px] block">Visits Used</span>
                                                <span className="font-bold text-slate-800 dark:text-slate-100">{amc.visits_used} / {amc.visits_included}</span>
                                            </div>
                                            <div>
                                                <span className="text-slate-500 dark:text-slate-400 text-[10px] block">Visits Left</span>
                                                <span className="font-bold text-emerald-700 dark:text-emerald-300">
                                                    {amc.visits_remaining ?? amc.visits_included - amc.visits_used}{" "}
                                                    remaining
                                                </span>
                                            </div>
                                        </div>
                                        <div className="text-[10px] text-slate-500 dark:text-slate-400">
                                            Period: {new Date(amc.start_date).toLocaleDateString()}{" "}
                                            &rarr; {new Date(amc.end_date).toLocaleDateString()}
                                        </div>
                                    </Card>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            )}
            {activeTab === "communications" && (
                <div className="space-y-3">
                    <div className="flex items-center justify-between">
                        <h3 className="text-sm font-bold text-slate-900 dark:text-white">Outbound Communications & Deliveries</h3>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">{communications.length} records</span>
                    </div>
                    {communications.length === 0 ? (
                        <Card className="p-5 text-center bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">No recorded message deliveries for this customer yet.</Card>
                    ) : (
                        <div className="space-y-2.5">
                            {communications.map((c) => (
                                <Card key={c.id} className="p-3.5 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 text-xs">
                                    <div className="flex items-center gap-3 min-w-0">
                                        <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0">
                                            {c.channel === "WHATSAPP" ? (
                                                <MessageSquare className="w-4 h-4 text-emerald-700 dark:text-emerald-300" />
                                            ) : c.channel === "EMAIL" ? (
                                                <Mail className="w-4 h-4 text-blue-700 dark:text-blue-300" />
                                            ) : (
                                                <Smartphone className="w-4 h-4 text-amber-800 dark:text-amber-300" />
                                            )}
                                        </div>
                                        <div className="min-w-0">
                                            <div className="font-semibold text-slate-900 dark:text-white truncate">{c.event_key?.replace(/_/g, " ") || "Notification"}</div>
                                            <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-2 mt-0.5">
                                                <span className="font-mono text-slate-500 dark:text-slate-400">{c.recipient}</span>
                                                <span>•</span>
                                                <span className="text-slate-500 dark:text-slate-400">{c.channel}</span>
                                                {c.provider?.includes("mock") && (
                                                    <span className="text-[9px] text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/50 px-1 rounded border border-amber-200 dark:border-amber-800/70">Demo delivery</span>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                    <div className="text-right shrink-0">
                                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 px-2 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-800/70">
                                            <CheckCircle2 className="w-3 h-3" />
                                            {c.status}
                                        </span>
                                        <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-1">
                                            {new Date(c.created_at).toLocaleDateString([], {
                                                month: "short",
                                                day: "numeric",
                                                hour: "2-digit",
                                                minute: "2-digit",
                                            })}
                                        </div>
                                    </div>
                                </Card>
                            ))}
                        </div>
                    )}
                </div>
            )}
            <WarrantyModal isOpen={isWarrantyModalOpen} onClose={() => setIsWarrantyModalOpen(false)} asset={selectedCoverageAsset || assets[0]} onSaved={fetchCustomerData}/>
            <AmcModal isOpen={isAmcModalOpen} onClose={() => setIsAmcModalOpen(false)} asset={selectedCoverageAsset || assets[0]} customerId={customer.id} onSaved={fetchCustomerData}/>
            <CustomerFormModal isOpen={isEditCustomerOpen} onClose={() => setIsEditCustomerOpen(false)} customer={customer} onSaved={handleCustomerSaved}/>
            <AssetModal isOpen={isAssetModalOpen} customerId={customer.id} asset={selectedAsset} onSaved={handleAssetSaved}
                onClose={() => {
                    setIsAssetModalOpen(false);
                    setSelectedAsset(null);
                }}
            />
        </div>
    );
};

export default CustomerDetails;
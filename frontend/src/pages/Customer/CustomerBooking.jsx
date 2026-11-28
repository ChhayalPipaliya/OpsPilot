import React, { useState, useEffect, useRef, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { Clock, MapPin, Phone, FileText, CheckCircle2, AlertCircle, ArrowLeft, Wrench, Send, Calendar, Search, Sparkles, Filter } from "lucide-react";
import { customerPortalService } from "../../services/customerPortalService";
import { getTradeConfig } from "../../utils/customerPortalConfig";
import { Button, Loader, Modal, Alert } from "../../components/ui";
import { Map as MapLibreMap, Marker, NavigationControl, setWorkerUrl } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import mapWorkerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";

if (typeof window !== "undefined" && setWorkerUrl && mapWorkerUrl) {
    setWorkerUrl(mapWorkerUrl);
}

export const CustomerBooking = () => {
    const navigate = useNavigate();

    const [profile, setProfile] = useState(null);
    const [services, setServices] = useState([]);
    const [loadingData, setLoadingData] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState(null);
    const [submittedRequest, setSubmittedRequest] = useState(null);

    const [formData, setFormData] = useState({
        serviceId: "",
        title: "",
        description: "",
        serviceAddress: "",
        preferredDate: "",
        preferredTime: "Morning (09:00 AM - 12:00 PM)",
        contactPhone: "",
        customerNotes: "",
        priority: "MEDIUM",
    });

    const [serviceSearch, setServiceSearch] = useState("");
    const [selectedCategory, setSelectedCategory] = useState("ALL");

    const availableCategories = useMemo(() => {
        const cats = new Set();
        services.forEach((s) => {
            const catName = s.category_name || s.categoryName;
            if (catName) cats.add(catName);
        });
        return ["ALL", ...Array.from(cats)];
    }, [services]);

    const filteredServices = useMemo(() => {
        return services.filter((srv) => {
            const catName = srv.category_name || srv.categoryName || "";
            const matchesCategory = selectedCategory === "ALL" || catName === selectedCategory;
            const q = serviceSearch.toLowerCase().trim();
            const matchesSearch =
                !q ||
                srv.name?.toLowerCase().includes(q) ||
                srv.description?.toLowerCase().includes(q) ||
                catName.toLowerCase().includes(q);
            return matchesCategory && matchesSearch;
        });
    }, [services, selectedCategory, serviceSearch]);

    const selectedServiceObj = useMemo(() => {
        return services.find((s) => s.id === formData.serviceId);
    }, [services, formData.serviceId]);

    const handleChange = (field, value) => {
        setFormData((prev) => ({ ...prev, [field]: value }));
    };

    useEffect(() => {
        const loadInitialData = async () => {
            setLoadingData(true);
            setError(null);
            try {
                const [profileRes, servicesRes] = await Promise.all([
                    customerPortalService.getProfile(),
                    customerPortalService.getServices(),
                ]);

                setProfile(profileRes);
                setServices(servicesRes || []);

                const initialAddress = [profileRes?.address, profileRes?.city, profileRes?.state, profileRes?.postalCode]
                    .filter(Boolean)
                    .join(", ");

                setFormData((prev) => ({
                    ...prev,
                    serviceAddress: initialAddress || "",
                    contactPhone: profileRes?.phone || "",
                    serviceId: servicesRes?.length > 0 ? servicesRes[0].id : "",
                }));
            } catch (err) {
                setError(err.message || "Unable to load booking configuration.");
            } finally {
                setLoadingData(false);
            }
        };
        loadInitialData();
    }, []);

    const [coordinates, setCoordinates] = useState({ lat: null, lng: null });
    const [areaStatus, setAreaStatus] = useState({
        checking: false,
        verified: false,
        mode: null,
        distanceKm: null,
        radiusKm: null,
        providerBaseSet: true,
    });

    const [isMapModalOpen, setIsMapModalOpen] = useState(false);
    const [searchQuery, setSearchQuery] = useState("");
    const [searching, setSearching] = useState(false);
    const [tempCoords, setTempCoords] = useState({ lat: 23.0225, lng: 72.5714 });
    const [tempAddress, setTempAddress] = useState("");

    const mapContainerRef = useRef(null);
    const mapInstanceRef = useRef(null);
    const markerInstanceRef = useRef(null);

    useEffect(() => {
        if (coordinates.lat == null || coordinates.lng == null) {
            setAreaStatus({ checking: false, verified: false, mode: null, distanceKm: null, radiusKm: null, providerBaseSet: true });
            return;
        }

        setAreaStatus((prev) => ({ ...prev, checking: true }));
        const timer = setTimeout(async () => {
            try {
                const res = await customerPortalService.checkArea(coordinates.lat, coordinates.lng);
                const data = res?.data || res;
                setAreaStatus({
                    checking: false,
                    verified: true,
                    mode: data.mode,
                    distanceKm: data.distanceKm,
                    radiusKm: data.radiusKm,
                    providerBaseSet: data.providerBaseSet,
                });
            } catch {
                setAreaStatus({ checking: false, verified: false, mode: null, distanceKm: null, radiusKm: null, providerBaseSet: true });
            }
        }, 500);

        return () => clearTimeout(timer);
    }, [coordinates.lat, coordinates.lng]);

    useEffect(() => {
        if (!formData.serviceAddress || formData.serviceAddress.trim().length < 3) {
            return;
        }

        const timer = setTimeout(async () => {
            try {
                const resp = await fetch(
                    `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(formData.serviceAddress)}&limit=1`
                );
                const results = await resp.json();
                if (results && results.length > 0) {
                    const lat = parseFloat(results[0].lat);
                    const lng = parseFloat(results[0].lon);
                    if (!isNaN(lat) && !isNaN(lng)) {
                        setCoordinates({ lat, lng });
                    }
                }
            } catch { }
        }, 500);

        return () => clearTimeout(timer);
    }, [formData.serviceAddress]);

    const handleOpenMap = () => {
        const initLat = coordinates.lat || 23.0225;
        const initLng = coordinates.lng || 72.5714;
        setTempCoords({ lat: initLat, lng: initLng });
        setTempAddress(formData.serviceAddress || "");
        setSearchQuery(formData.serviceAddress || "");
        setIsMapModalOpen(true);
    };

    useEffect(() => {
        if (!isMapModalOpen) {
            if (mapInstanceRef.current) {
                mapInstanceRef.current.remove();
                mapInstanceRef.current = null;
            }
            markerInstanceRef.current = null;
            return;
        }

        const timer = setTimeout(() => {
            if (!mapContainerRef.current) return;

            const map = new MapLibreMap({
                container: mapContainerRef.current,
                style: "https://tiles.openfreemap.org/styles/liberty",
                center: [tempCoords.lng, tempCoords.lat],
                zoom: 13,
            });

            map.addControl(new NavigationControl({ showCompass: true }), "top-right");

            const markerEl = document.createElement("div");
            markerEl.className = "flex items-center justify-center w-8 h-8 rounded-full bg-blue-600 text-white shadow-lg border-2 border-white cursor-pointer";
            markerEl.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>`;

            const marker = new Marker({ element: markerEl, draggable: true })
                .setLngLat([tempCoords.lng, tempCoords.lat])
                .addTo(map);

            marker.on("dragend", async () => {
                const lngLat = marker.getLngLat();
                setTempCoords({ lat: lngLat.lat, lng: lngLat.lng });
                try {
                    const resp = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lngLat.lat}&lon=${lngLat.lng}` );
                    const data = await resp.json();
                    if (data?.display_name) setTempAddress(data.display_name);
                } catch {}
            });

            map.on("click", async (e) => {
                const { lng, lat } = e.lngLat;
                marker.setLngLat([lng, lat]);
                setTempCoords({ lat, lng });
                try {
                    const resp = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`);
                    const data = await resp.json();
                    if (data?.display_name) setTempAddress(data.display_name);
                } catch {}
            });

            mapInstanceRef.current = map;
            markerInstanceRef.current = marker;
        }, 150);

        return () => clearTimeout(timer);
    }, [isMapModalOpen]);

    const handleSearchAddress = async (e) => {
        if (e) e.preventDefault();
        if (!searchQuery.trim()) return;

        try {
            setSearching(true);
            const resp = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(searchQuery)}&limit=1`);
            const results = await resp.json();
            if (results && results.length > 0) {
                const item = results[0];
                const lat = parseFloat(item.lat);
                const lng = parseFloat(item.lon);
                setTempCoords({ lat, lng });
                setTempAddress(item.display_name);

                if (mapInstanceRef.current && markerInstanceRef.current) {
                    mapInstanceRef.current.flyTo({ center: [lng, lat], zoom: 14 });
                    markerInstanceRef.current.setLngLat([lng, lat]);
                }
            }
        } catch {} finally {
            setSearching(false);
        }
    };

    const handleConfirmLocation = () => {
        setCoordinates({ lat: tempCoords.lat, lng: tempCoords.lng });
        if (tempAddress) {
            setFormData((prev) => ({ ...prev, serviceAddress: tempAddress }));
        }
        setIsMapModalOpen(false);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError(null);

        if (!formData.serviceId) {
            setError("Please select a service.");
            return;
        }

        if (!formData.description || formData.description.trim().length < 3) {
            setError("Please provide a description of the issue (at least 3 characters).");
            return;
        }

        if (!formData.serviceAddress || !formData.serviceAddress.trim()) {
            setError("Service address is required.");
            return;
        }

        setSubmitting(true);
        try {
            const selectedService = services.find((s) => s.id === formData.serviceId);
            const reqData = {
                serviceId: formData.serviceId,
                title: formData.title.trim() || `${selectedService?.name || "Service"} Request`,
                description: formData.description.trim(),
                serviceAddress: formData.serviceAddress.trim(),
                preferredDate: formData.preferredDate || null,
                preferredTime: formData.preferredTime || null,
                contactPhone: formData.contactPhone.trim() || null,
                customerNotes: formData.customerNotes.trim() || null,
                priority: formData.priority,
                latitude: coordinates.lat,
                longitude: coordinates.lng,
            };

            const created = await customerPortalService.createRequest(reqData);
            setSubmittedRequest(created);
        } catch (err) {
            setError(err.message || "Failed to submit service request. Please check your inputs and retry.");
        } finally {
            setSubmitting(false);
        }
    };

    if (loadingData) {
        return (
            <div className="flex flex-col items-center justify-center min-h-[360px] space-y-3">
                <Loader size="lg" />
                <p className="text-xs text-slate-500 dark:text-slate-400">Preparing booking form...</p>
            </div>
        );
    }

    const trade = getTradeConfig(profile?.organization?.businessType);
    const TradeIcon = trade.icon;

    if (submittedRequest) {
        return (
            <div className="max-w-xl mx-auto space-y-4 pt-4">
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-4 sm:p-5 text-center space-y-5 shadow-2xl backdrop-blur-sm">
                    <div className="w-16 h-16 rounded-3xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center mx-auto shadow-lg shadow-emerald-500/10">
                        <CheckCircle2 className="w-8 h-8" />
                    </div>
                    <div className="space-y-2">
                        <span className="text-[11px] font-mono uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/70 font-semibold">Request Received</span>
                        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight font-heading">Service Request Confirmed!</h1>
                        <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto leading-relaxed"> Your service request has been logged. Our dispatch operations team with{" "}
                            <strong className="text-slate-800 dark:text-slate-100">
                                {profile?.organization?.name}
                            </strong>{" "}will review and schedule your service.
                        </p>
                    </div>
                    <div className="p-4 bg-white/80 dark:bg-slate-900/80 rounded-2xl border border-slate-200 dark:border-slate-800 text-left text-xs space-y-2.5">
                        <div className="flex items-center justify-between py-1 border-b border-slate-900">
                            <span className="text-slate-500 dark:text-slate-400">Request Number</span>
                            <span className="font-mono font-bold text-blue-700 dark:text-blue-300">{submittedRequest.request_number}</span>
                        </div>
                        <div className="flex items-center justify-between py-1 border-b border-slate-900">
                            <span className="text-slate-500 dark:text-slate-400">Service</span>
                            <span className="font-semibold text-slate-800 dark:text-slate-100">{submittedRequest.title}</span>
                        </div>
                        <div className="flex items-center justify-between py-1 border-b border-slate-900">
                            <span className="text-slate-500 dark:text-slate-400">Status</span>
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800/70 font-mono">{submittedRequest.status}</span>
                        </div>
                        {formData.preferredDate && (
                            <div className="flex items-center justify-between py-1 border-b border-slate-900">
                                <span className="text-slate-500 dark:text-slate-400">Preferred Date</span>
                                <span className="text-slate-700 dark:text-slate-200">{formData.preferredDate}</span>
                            </div>
                        )}
                        <div className="flex items-center justify-between py-1">
                            <span className="text-slate-500 dark:text-slate-400">Service Location</span>
                            <span className="text-slate-700 dark:text-slate-200 truncate [200px]">{formData.serviceAddress}</span>
                        </div>
                    </div>
                    <div className="pt-2 flex flex-col sm:flex-row gap-3">
                        <Button variant="primary" size="sm" onClick={() => navigate("/customer/requests")}
                            className="flex-1 text-xs font-semibold py-2.5 flex items-center justify-center gap-1.5 shadow-lg shadow-blue-600/20"
                        >
                            <FileText className="w-3.5 h-3.5" />View My Requests
                        </Button>
                        <Button variant="secondary" size="sm" className="flex-1 text-xs font-semibold py-2.5"
                            onClick={() => {
                                setSubmittedRequest(null);
                                setFormData((prev) => ({
                                    ...prev,
                                    title: "",
                                    description: "",
                                    customerNotes: "",
                                }));
                            }}
                        >
                            Book Another Service
                        </Button>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="space-y-4 mx-auto pb-12">
            <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                    <Button variant="outline" size="sm" onClick={() => navigate("/customer")} className="px-2.5 py-1.5 text-xs text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white">
                        <ArrowLeft className="w-3.5 h-3.5 mr-1" />Dashboard
                    </Button>
                    <div>
                        <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white font-heading">Book a Service</h1>
                        <p className="text-xs text-slate-500 dark:text-slate-400">Submit a service or maintenance request with{" "}
                            <strong className="text-slate-700 dark:text-slate-200">{profile?.organization?.name}</strong>
                        </p>
                    </div>
                </div>
                <span className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${trade.badgeBg}`}>
                    <TradeIcon className="w-3.5 h-3.5" />{trade.name}
                </span>
            </div>
            {error && (
                <div className="p-4 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800/70 rounded-2xl flex items-start gap-3 text-red-700 dark:text-red-300 text-xs">
                    <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5 text-red-700 dark:text-red-300" />
                    <span>{error}</span>
                </div>
            )}
            <form onSubmit={handleSubmit} className="space-y-4">
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-4 space-y-4 shadow-xl">
                    <div className="flex items-center gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
                        <div className="p-2 rounded-xl bg-blue-500/10 text-blue-400"><Wrench className="w-4 h-4" /></div>
                        <div>
                            <h2 className="text-sm font-bold text-slate-900 dark:text-white">1. Select Required Service</h2>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">Choose from available catalog services</p>
                        </div>
                    </div>
                    <div className="space-y-3">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                            <label className="text-xs font-medium text-slate-700 dark:text-slate-200 block">
                                Service Catalog <span className="text-red-700 dark:text-red-300">*</span>
                                {services.length > 0 && (
                                    <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono ml-2">
                                        ({filteredServices.length} of {services.length} available)
                                    </span>
                                )}
                            </label>
                            <div className="relative w-full sm:w-64">
                                <Search className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                                <input
                                    type="text"
                                    value={serviceSearch}
                                    onChange={(e) => setServiceSearch(e.target.value)}
                                    placeholder="Search services (e.g. Filter, AC, Repair)..."
                                    className="w-full bg-white/80 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 rounded-xl pl-8 pr-7 py-1.5 text-xs text-slate-800 dark:text-slate-100 placeholder-slate-500 focus:outline-none focus:border-blue-500 transition-colors"
                                />
                                {serviceSearch && (
                                    <button
                                        type="button"
                                        onClick={() => setServiceSearch("")}
                                        className="text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white absolute right-2.5 top-1/2 -translate-y-1/2 text-xs"
                                    >
                                        ✕
                                    </button>
                                )}
                            </div>
                        </div>

                        {availableCategories.length > 2 && (
                            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
                                {availableCategories.map((cat) => (
                                    <button
                                        type="button"
                                        key={cat}
                                        onClick={() => setSelectedCategory(cat)}
                                        className={`px-3 py-1 rounded-full text-xs font-medium transition-all whitespace-nowrap ${
                                            selectedCategory === cat
                                                ? "bg-blue-600 text-white shadow-md shadow-blue-600/30 font-semibold"
                                                : "bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:border-slate-300 dark:hover:border-slate-700"
                                        }`}
                                    >
                                        {cat === "ALL" ? `All Services (${services.length})` : cat}
                                    </button>
                                ))}
                            </div>
                        )}

                        {selectedServiceObj && (
                            <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-950/50 border border-blue-500/40 flex items-center justify-between text-xs shadow-sm">
                                <div className="flex items-center gap-2 min-w-0">
                                    <div className="p-1.5 rounded-lg bg-blue-500/20 text-blue-400 shrink-0">
                                        <CheckCircle2 className="w-4 h-4" />
                                    </div>
                                    <div className="min-w-0">
                                        <span className="text-[10px] text-blue-700 dark:text-blue-300 font-mono uppercase tracking-wider block">Selected Service</span>
                                        <span className="text-slate-900 dark:text-white font-bold truncate block">{selectedServiceObj.name}</span>
                                    </div>
                                </div>
                                <div className="text-right shrink-0">
                                    {selectedServiceObj.price > 0 && (
                                        <span className="font-bold text-slate-900 dark:text-white block text-sm">₹{Number(selectedServiceObj.price).toFixed(2)}</span>
                                    )}
                                    <span className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">
                                        {selectedServiceObj.estimated_duration_minutes ? `⏱ ~${selectedServiceObj.estimated_duration_minutes} mins` : "Standard visit"}
                                    </span>
                                </div>
                            </div>
                        )}

                        {filteredServices.length > 0 ? (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[380px] overflow-y-auto pr-1">
                                {filteredServices.map((srv) => {
                                    const isSelected = formData.serviceId === srv.id;
                                    return (
                                        <div
                                            key={srv.id}
                                            onClick={() => handleChange("serviceId", srv.id)}
                                            className={`p-3.5 rounded-xl border text-left cursor-pointer transition-all ${
                                                isSelected
                                                    ? "bg-blue-50 dark:bg-blue-950/60 border-blue-500 dark:border-blue-400 shadow-md shadow-blue-500/20 ring-1 ring-blue-500 dark:ring-blue-400"
                                                    : "bg-slate-50 dark:bg-slate-900/70 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 hover:bg-white dark:hover:bg-slate-800"
                                            }`}
                                        >
                                            <div className="flex items-start justify-between gap-2">
                                                <div className="min-w-0">
                                                    <span className="text-xs font-bold text-slate-900 dark:text-white block truncate">{srv.name}</span>
                                                    {srv.category_name && (
                                                        <span className="text-[10px] text-blue-700 dark:text-blue-300 block font-mono">{srv.category_name}</span>
                                                    )}
                                                </div>
                                                <div className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 mt-0.5 ${
                                                    isSelected ? "bg-blue-600 border-blue-500 text-white" : "border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                                                }`}>
                                                    {isSelected && <CheckCircle2 className="w-3.5 h-3.5" />}
                                                </div>
                                            </div>
                                            {srv.description && (
                                                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 line-clamp-2 leading-relaxed">{srv.description}</p>
                                            )}
                                            <div className="mt-2.5 pt-2 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400 font-mono">
                                                <span>⏱ {srv.estimated_duration_minutes ? `${srv.estimated_duration_minutes} mins` : "Standard"}</span>
                                                {srv.price > 0 ? (
                                                    <span className="font-bold text-emerald-700 dark:text-emerald-300 text-xs">₹{Number(srv.price).toFixed(2)}</span>
                                                ) : (
                                                    <span className="text-slate-500 dark:text-slate-400">Free Inspection / Quote</span>
                                                )}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        ) : (
                            <div className="p-4 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-center space-y-2">
                                <Search className="w-6 h-6 text-slate-600 dark:text-slate-300 mx-auto" />
                                <p className="text-xs text-slate-700 dark:text-slate-200 font-semibold">No services found matching "{serviceSearch}"</p>
                                <p className="text-[11px] text-slate-500 dark:text-slate-400">Try searching with a different term or clear the filter.</p>
                                <button
                                    type="button"
                                    onClick={() => { setServiceSearch(""); setSelectedCategory("ALL"); }}
                                    className="px-3 py-1 rounded-lg bg-blue-600/20 text-blue-400 border border-blue-500/30 text-xs font-medium hover:bg-blue-600/30 transition-colors"
                                >
                                    Clear Filters
                                </button>
                            </div>
                        )}
                    </div>
                </div>
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-4 space-y-4 shadow-xl">
                    <div className="flex items-center gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
                        <div className="p-2 rounded-xl bg-amber-500/10 text-amber-400"><FileText className="w-4 h-4" /></div>
                        <div>
                            <h2 className="text-sm font-bold text-slate-900 dark:text-white">2. Problem Description</h2>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">Describe the symptoms or maintenance required</p>
                        </div>
                    </div>
                    <div className="space-y-4 text-xs">
                        <div>
                            <label className="text-xs font-medium text-slate-700 dark:text-slate-200 block mb-1.5">Describe the issue or requirements{" "}
                                <span className="text-red-700 dark:text-red-300">*</span>
                            </label>
                            <textarea rows={4} required value={formData.description} onChange={(e) => handleChange("description", e.target.value)} placeholder="E.g. Unit is not cooling effectively and makes a buzzing noise when switched on..."
                                className="w-full bg-white/80 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 rounded-xl p-3 text-slate-800 dark:text-slate-100 text-xs placeholder-slate-500 focus:outline-none focus:border-blue-500 transition-colors resize-none"
                            />
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                                <label className="text-xs font-medium text-slate-700 dark:text-slate-200 block mb-1.5">Request Title (Optional)</label>
                                <input type="text" value={formData.title} onChange={(e) => handleChange("title", e.target.value)} placeholder="Leave empty for auto-generated title"
                                    className="w-full bg-white/80 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 text-slate-800 dark:text-slate-100 text-xs placeholder-slate-500 focus:outline-none focus:border-blue-500 transition-colors"
                                />
                            </div>
                            <div>
                                <label className="text-xs font-medium text-slate-700 dark:text-slate-200 block mb-1.5">Urgency / Priority</label>
                                <select value={formData.priority} onChange={(e) => handleChange("priority", e.target.value)}
                                    className="w-full bg-white/80 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 text-slate-800 dark:text-slate-100 text-xs focus:outline-none focus:border-blue-500 transition-colors"
                                >
                                    <option value="LOW">Low (Routine Checkup)</option>
                                    <option value="MEDIUM">Medium (Standard Request)</option>
                                    <option value="HIGH">High (Urgent Attention)</option>
                                    <option value="URGENT">Emergency / Critical</option>
                                </select>
                            </div>
                        </div>
                    </div>
                </div>
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-4 space-y-4 shadow-xl">
                    <div className="flex items-center gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
                        <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-400"><MapPin className="w-4 h-4" /></div>
                        <div>
                            <h2 className="text-sm font-bold text-slate-900 dark:text-white">3. Location & Schedule</h2>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">Where and when should the technician arrive?</p>
                        </div>
                    </div>
                    <div className="space-y-4 text-xs">
                        <div>
                            <div className="flex items-center justify-between mb-1.5">
                                <label className="text-xs font-medium text-slate-700 dark:text-slate-200 block">
                                    Service Delivery Address <span className="text-red-700 dark:text-red-300">*</span>
                                </label>
                                <button type="button" onClick={handleOpenMap} className="text-[11px] text-blue-700 dark:text-blue-300 hover:text-blue-700 font-medium flex items-center gap-1 transition-colors">
                                    <MapPin className="w-3 h-3" /> Pin on Map
                                </button>
                            </div>
                            <input type="text" required value={formData.serviceAddress} onChange={(e) => handleChange("serviceAddress", e.target.value)} placeholder="Apartment / Villa / Office address, landmark"
                                className="w-full bg-white/80 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2.5 text-slate-800 dark:text-slate-100 text-xs placeholder-slate-500 focus:outline-none focus:border-blue-500 transition-colors"
                            />
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                                <label className="text-xs font-medium text-slate-700 dark:text-slate-200 block mb-1.5 flex items-center gap-1.5">
                                    <Calendar className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" /> Preferred Date (Optional)
                                </label>
                                <input type="date" value={formData.preferredDate} min={new Date().toISOString().split("T")[0]}
                                    onChange={(e) =>
                                        handleChange("preferredDate", e.target.value)
                                    }
                                    className="w-full bg-white/80 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 text-slate-800 dark:text-slate-100 text-xs focus:outline-none focus:border-blue-500 transition-colors"
                                />
                            </div>
                            <div>
                                <label className="text-xs font-medium text-slate-700 dark:text-slate-200 block mb-1.5 flex items-center gap-1.5">
                                    <Clock className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" /> Preferred Time Slot
                                </label>
                                <select value={formData.preferredTime}
                                    onChange={(e) =>
                                        handleChange("preferredTime", e.target.value)
                                    }
                                    className="w-full bg-white/80 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 text-slate-800 dark:text-slate-100 text-xs focus:outline-none focus:border-blue-500 transition-colors"
                                >
                                    <option value="Morning (09:00 AM - 12:00 PM)">Morning (09:00 AM - 12:00 PM)</option>
                                    <option value="Afternoon (12:00 PM - 04:00 PM)">Afternoon (12:00 PM - 04:00 PM)</option>
                                    <option value="Evening (04:00 PM - 07:00 PM)">Evening (04:00 PM - 07:00 PM)</option>
                                    <option value="Anytime">Anytime during business hours</option>
                                </select>
                            </div>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                                <label className="text-xs font-medium text-slate-700 dark:text-slate-200 block mb-1.5 flex items-center gap-1.5"><Phone className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" /> Contact Phone</label>
                                <input type="tel" value={formData.contactPhone} onChange={(e) => handleChange("contactPhone", e.target.value)} placeholder="+91 98765 43210"
                                    className="w-full bg-white/80 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 text-slate-800 dark:text-slate-100 text-xs placeholder-slate-500 focus:outline-none focus:border-blue-500 transition-colors"
                                />
                            </div>
                            <div>
                                <label className="text-xs font-medium text-slate-700 dark:text-slate-200 block mb-1.5">Access / Parking Instructions</label>
                                <input type="text" value={formData.customerNotes} placeholder="E.g. Call at security gate, 4th floor"
                                    onChange={(e) =>
                                        handleChange("customerNotes", e.target.value)
                                    }
                                    className="w-full bg-white/80 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 text-slate-800 dark:text-slate-100 text-xs placeholder-slate-500 focus:outline-none focus:border-blue-500 transition-colors"
                                />
                            </div>
                        </div>
                    </div>
                </div>
                <div className="pt-1">
                    {areaStatus.checking ? (
                        <div className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2">
                            <Loader size="sm" />
                            <span>Checking service area coverage...</span>
                        </div>
                    ) : areaStatus.verified ? (
                        !areaStatus.providerBaseSet ? (
                            <div className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2">
                                Location not verified — owner will confirm serviceability.
                            </div>
                        ) : areaStatus.mode === "AUTO" ? (
                            <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-400 font-medium flex items-center gap-2">
                                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-700 dark:text-emerald-300" />
                                <span>✓ Within service area — {areaStatus.distanceKm} km</span>
                            </div>
                        ) : areaStatus.mode === "APPROVAL" ? (
                            <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-400 font-medium flex items-center gap-2">
                                <AlertCircle className="w-4 h-4 shrink-0 text-amber-800 dark:text-amber-300" />
                                <span>⚠ Outside service area — {areaStatus.distanceKm} km. Owner approval needed first.</span>
                            </div>
                        ) : areaStatus.mode === "BLOCKED" ? (
                            <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-400 font-medium flex items-center gap-2">
                                <span className="text-sm font-bold text-rose-700 dark:text-rose-300">✖</span>
                                <span>Outside service area — {areaStatus.distanceKm} km (max {areaStatus.radiusKm} km). Please choose a closer provider.</span>
                            </div>
                        ) : null
                    ) : (
                        <div className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2">
                            Location not verified — owner will confirm serviceability.
                        </div>
                    )}
                </div>

                {error && <Alert type="error" message={error} />}

                <div className="flex items-center justify-end gap-3 pt-2">
                    <Button type="button" variant="secondary" size="sm" onClick={() => navigate("/customer")} disabled={submitting} className="text-xs px-4 py-2.5">Cancel</Button>
                    <Button type="submit" variant="primary" size="sm" disabled={submitting || (areaStatus.verified && areaStatus.mode === "BLOCKED")} className="text-xs font-semibold px-4 py-2.5 flex items-center gap-2 shadow-lg shadow-blue-600/20">
                        {submitting ? (
                            <>
                                <Loader size="sm" />
                                Submitting Request...
                            </>
                        ) : (
                            <>
                                <Send className="w-3.5 h-3.5" />
                                Confirm & Book Service
                            </>
                        )}
                    </Button>
                </div>
            </form>
            <Modal isOpen={isMapModalOpen} onClose={() => setIsMapModalOpen(false)} title="Select Service Location on Map" maxWidth="max-w-3xl">
                <div className="space-y-4">
                    <form onSubmit={handleSearchAddress} className="flex gap-2">
                        <div className="relative flex-1">
                            <Search className="w-4 h-4 text-slate-500 dark:text-slate-400 absolute left-3 top-3" />
                            <input type="text" placeholder="Search landmark, building, street, or city..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)}
                                className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl pl-9 pr-3 py-2 text-xs text-slate-800 dark:text-slate-100 placeholder-slate-500 focus:outline-none focus:border-blue-500"
                            />
                        </div>
                        <Button type="submit" variant="secondary" size="sm" disabled={searching} className="text-xs shrink-0">
                            {searching ? <Loader size="sm" /> : "Search"}
                        </Button>
                    </form>
                    <div className="relative w-full h-[360px] rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                        <div ref={mapContainerRef} className="w-full h-full" />
                    </div>
                    <div className="p-3 bg-white/80 dark:bg-slate-900/80 rounded-xl border border-slate-200 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-200 space-y-1">
                        <div className="font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                            <MapPin className="w-3.5 h-3.5 text-blue-700 dark:text-blue-300" />
                            Selected Pin Location:
                        </div>
                        <p className="text-slate-500 dark:text-slate-400 text-[11px] truncate">
                            {tempAddress || "Click anywhere on the map or drag the pin to set your service address."}
                        </p>
                        <p className="font-mono text-[10px] text-cyan-700">
                            Lat: {tempCoords.lat.toFixed(5)}, Lng: {tempCoords.lng.toFixed(5)}
                        </p>
                    </div>
                    <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                        <Button variant="ghost" size="sm" onClick={() => setIsMapModalOpen(false)} className="text-xs text-slate-500 dark:text-slate-400">
                            Cancel
                        </Button>
                        <Button variant="primary" size="sm" onClick={handleConfirmLocation} className="text-xs bg-blue-600 hover:bg-blue-500 text-white">
                            Confirm Location
                        </Button>
                    </div>
                </div>
            </Modal>
        </div>
    );
};

export default CustomerBooking;
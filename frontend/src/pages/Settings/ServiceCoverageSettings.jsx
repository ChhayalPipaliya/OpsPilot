import React, { useState, useEffect, useRef } from "react";
import { MapPin, CheckCircle2, AlertTriangle, Navigation, HelpCircle, Info, Search, ExternalLink, Save, Compass, Plus, Minus, Maximize2} from "lucide-react";
import { Card, Button, Loader, Alert, Modal } from "../../components/ui";
import organizationService from "../../services/organizationService";
import { Map as MapLibreMap, Marker, NavigationControl, setWorkerUrl } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import mapWorkerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";

if (typeof window !== "undefined" && setWorkerUrl && mapWorkerUrl) {
    setWorkerUrl(mapWorkerUrl);
}

const createGeoJSONCircle = (center, radiusKm, points = 64) => {
    if (!center || isNaN(center[0]) || isNaN(center[1]) || !radiusKm) {
        return { type: "FeatureCollection", features: [] };
    }
    const [lng, lat] = center;
    const coords = [];
    const latRad = (lat * Math.PI) / 180;
    const lngRad = (lng * Math.PI) / 180;
    const dRad = radiusKm / 6371;

    for (let i = 0; i < points; i++) {
        const bearing = (i * 360) / points;
        const bearingRad = (bearing * Math.PI) / 180;

        const pLatRad = Math.asin(
            Math.sin(latRad) * Math.cos(dRad) +
            Math.cos(latRad) * Math.sin(dRad) * Math.cos(bearingRad)
        );

        const pLngRad = lngRad + Math.atan2(
            Math.sin(bearingRad) * Math.sin(dRad) * Math.cos(latRad),
            Math.cos(dRad) - Math.sin(latRad) * Math.sin(pLatRad)
        );

        coords.push([(pLngRad * 180) / Math.PI, (pLatRad * 180) / Math.PI]);
    }
    coords.push(coords[0]); 
    return {
        type: "Feature",
        properties: { radiusKm },
        geometry: {
            type: "Polygon",
            coordinates: [coords],
        },
    };
};

const getCircleBounds = (coordinates) => {
    if (!coordinates || coordinates.length === 0) return null;
    let minLng = 180, maxLng = -180, minLat = 90, maxLat = -90;
    coordinates.forEach(([lng, lat]) => {
        if (lng < minLng) minLng = lng;
        if (lng > maxLng) maxLng = lng;
        if (lat < minLat) minLat = lat;
        if (lat > maxLat) maxLat = lat;
    });
    return [[minLng, minLat], [maxLng, maxLat]];
};

export const ServiceCoverageSettings = () => {
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState(null);
    const [successMessage, setSuccessMessage] = useState(null);
    const [serviceRadiusKm, setServiceRadiusKm] = useState(25);
    const [distanceMethod, setDistanceMethod] = useState("STRAIGHT_LINE");
    const [allowApprovalZone, setAllowApprovalZone] = useState(true);
    const [baseAddress, setBaseAddress] = useState("");
    const [baseLatitude, setBaseLatitude] = useState(null);
    const [baseLongitude, setBaseLongitude] = useState(null);
    const [locationSet, setLocationSet] = useState(false);
    const [routingProviderConfigured, setRoutingProviderConfigured] = useState(false);
    const [isMapModalOpen, setIsMapModalOpen] = useState(false);
    const [searchQuery, setSearchQuery] = useState("");
    const [searching, setSearching] = useState(false);
    const [tempCoords, setTempCoords] = useState({ lat: 23.0225, lng: 72.5714 });
    const [tempAddress, setTempAddress] = useState("");
    const [sliderTouchedWithoutLocation, setSliderTouchedWithoutLocation] = useState(false);

    const mapContainerRef = useRef(null);
    const mapInstanceRef = useRef(null);
    const markerInstanceRef = useRef(null);

    useEffect(() => {
        fetchSettings();
    }, []);

    const fetchSettings = async () => {
        try {
            setLoading(true);
            setError(null);
            const res = await organizationService.getServiceArea();
            const data = res.data || res;
            setServiceRadiusKm(Number(data.serviceRadiusKm) || 25);
            setDistanceMethod(data.distanceMethod || "STRAIGHT_LINE");
            setAllowApprovalZone(data.allowApprovalZone ?? true);
            setBaseAddress(data.baseAddress || "");
            setBaseLatitude(data.baseLatitude !== null ? Number(data.baseLatitude) : null);
            setBaseLongitude(data.baseLongitude !== null ? Number(data.baseLongitude) : null);
            setLocationSet(Boolean(data.locationSet));
            setRoutingProviderConfigured(Boolean(data.routingProviderConfigured));
        } catch (err) {
            setError(err.message || "Failed to load service coverage settings.");
        } finally {
            setLoading(false);
        }
    };

    const handleSave = async (e) => {
        if (e) e.preventDefault();
        try {
            setSaving(true);
            setError(null);
            setSuccessMessage(null);

            const payload = {
                serviceRadiusKm: Number(serviceRadiusKm),
                distanceMethod,
                allowApprovalZone,
                baseAddress: baseAddress || null,
                baseLatitude: baseLatitude !== null ? Number(baseLatitude) : null,
                baseLongitude: baseLongitude !== null ? Number(baseLongitude) : null,
            };

            const res = await organizationService.updateServiceArea(payload);
            const data = res.data || res;

            setLocationSet(Boolean(data.locationSet));
            setSuccessMessage("Service coverage settings updated successfully.");
            setTimeout(() => setSuccessMessage(null), 4000);
        } catch (err) {
            setError(err.message || "Failed to save settings.");
        } finally {
            setSaving(false);
        }
    };

    const handleOpenMap = () => {
        const initLat = baseLatitude !== null ? Number(baseLatitude) : 23.0225;
        const initLng = baseLongitude !== null ? Number(baseLongitude) : 72.5714;
        setTempCoords({ lat: initLat, lng: initLng });
        setTempAddress(baseAddress || "");
        setSearchQuery(baseAddress || "");
        setIsMapModalOpen(true);
    };

    const updateMapRadiusLayers = (map, centerLngLat, radiusKm, approvalZoneActive) => {
        if (!map) return null;
        try {
            const circleData = createGeoJSONCircle(centerLngLat, radiusKm);
            const bounds = getCircleBounds(circleData.geometry?.coordinates?.[0]);

            const mainSource = map.getSource ? map.getSource("service-radius-source") : null;
            if (mainSource && mainSource.setData) {
                mainSource.setData(circleData);
            } else if (map.addSource) {
                map.addSource("service-radius-source", {
                    type: "geojson",
                    data: circleData,
                });

                if (map.addLayer) {
                    map.addLayer({
                        id: "service-radius-fill",
                        type: "fill",
                        source: "service-radius-source",
                        paint: {
                            "fill-color": "#2563eb",
                            "fill-opacity": 0.22,
                        },
                    });

                    map.addLayer({
                        id: "service-radius-stroke",
                        type: "line",
                        source: "service-radius-source",
                        paint: {
                            "line-color": "#1d4ed8",
                            "line-width": 2.5,
                            "line-opacity": 0.9,
                        },
                    });
                }
            }

            if (approvalZoneActive) {
                const approvalCircleData = createGeoJSONCircle(centerLngLat, Math.round(radiusKm * 1.5));
                const appSource = map.getSource ? map.getSource("approval-radius-source") : null;
                if (appSource && appSource.setData) {
                    appSource.setData(approvalCircleData);
                } else if (map.addSource) {
                    map.addSource("approval-radius-source", {
                        type: "geojson",
                        data: approvalCircleData,
                    });

                    if (map.addLayer) {
                        map.addLayer(
                            {
                                id: "approval-radius-fill",
                                type: "fill",
                                source: "approval-radius-source",
                                paint: {
                                    "fill-color": "#f59e0b",
                                    "fill-opacity": 0.08,
                                },
                            },
                            "service-radius-fill"
                        );

                        map.addLayer({
                            id: "approval-radius-stroke",
                            type: "line",
                            source: "approval-radius-source",
                            paint: {
                                "line-color": "#d97706",
                                "line-width": 1.8,
                                "line-dasharray": [3, 2],
                                "line-opacity": 0.75,
                            },
                        });
                    }
                }
            } else {
                if (map.getLayer && map.getLayer("approval-radius-stroke")) map.removeLayer("approval-radius-stroke");
                if (map.getLayer && map.getLayer("approval-radius-fill")) map.removeLayer("approval-radius-fill");
                if (map.getSource && map.getSource("approval-radius-source")) map.removeSource("approval-radius-source");
            }

            return bounds;
        } catch (e) {
            console.warn("MapLibre layer update skipped:", e);
            return null;
        }
    };

    const fitRadiusOnMap = (map, center, radius) => {
        if (!map || !map.fitBounds) return;
        const circleData = createGeoJSONCircle(center, radius);
        const bounds = getCircleBounds(circleData.geometry?.coordinates?.[0]);
        if (bounds) {
            map.fitBounds(bounds, { padding: 45, maxZoom: 13, duration: 600 });
        }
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
                zoom: 10,
            });

            map.addControl(new NavigationControl({ showCompass: true }), "top-right");

            const markerEl = document.createElement("div");
            markerEl.className = "flex items-center justify-center w-9 h-9 rounded-full bg-blue-600 text-white shadow-xl border-2 border-white cursor-pointer hover:scale-110 transition-transform";
            markerEl.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>`;

            const marker = new Marker({ element: markerEl, draggable: true })
                .setLngLat([tempCoords.lng, tempCoords.lat])
                .addTo(map);

            map.on("load", () => {
                const bounds = updateMapRadiusLayers(map, [tempCoords.lng, tempCoords.lat], serviceRadiusKm, allowApprovalZone);
                if (bounds && map.fitBounds) {
                    map.fitBounds(bounds, { padding: 50, maxZoom: 13, duration: 700 });
                }
            });

            marker.on("dragend", async () => {
                const lngLat = marker.getLngLat();
                setTempCoords({ lat: lngLat.lat, lng: lngLat.lng });
                updateMapRadiusLayers(map, [lngLat.lng, lngLat.lat], serviceRadiusKm, allowApprovalZone);
                await reverseGeocode(lngLat.lat, lngLat.lng);
            });

            map.on("click", async (e) => {
                const { lng, lat } = e.lngLat;
                marker.setLngLat([lng, lat]);
                setTempCoords({ lat, lng });
                updateMapRadiusLayers(map, [lng, lat], serviceRadiusKm, allowApprovalZone);
                await reverseGeocode(lat, lng);
            });

            mapInstanceRef.current = map;
            markerInstanceRef.current = marker;
        }, 150);

        return () => clearTimeout(timer);
    }, [isMapModalOpen]);

    const reverseGeocode = async (lat, lng) => {
        try {
            const resp = await fetch(
                `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`
            );
            const data = await resp.json();
            if (data && data.display_name) {
                setTempAddress(data.display_name);
            }
        } catch { }
    };

    const handleSearchAddress = async (e) => {
        if (e) e.preventDefault();
        if (!searchQuery.trim()) return;

        try {
            setSearching(true);
            const resp = await fetch(
                `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(searchQuery)}&limit=1`
            );
            const results = await resp.json();
            if (results && results.length > 0) {
                const item = results[0];
                const lat = parseFloat(item.lat);
                const lng = parseFloat(item.lon);
                setTempCoords({ lat, lng });
                setTempAddress(item.display_name);

                if (mapInstanceRef.current && markerInstanceRef.current) {
                    markerInstanceRef.current.setLngLat([lng, lat]);
                    const bounds = updateMapRadiusLayers(mapInstanceRef.current, [lng, lat], serviceRadiusKm, allowApprovalZone);
                    if (bounds && mapInstanceRef.current.fitBounds) {
                        mapInstanceRef.current.fitBounds(bounds, { padding: 50, maxZoom: 13, duration: 800 });
                    } else {
                        mapInstanceRef.current.flyTo({ center: [lng, lat], zoom: 10 });
                    }
                }
            }
        } catch { } finally {
            setSearching(false);
        }
    };

    const handleConfirmLocation = () => {
        setBaseLatitude(tempCoords.lat);
        setBaseLongitude(tempCoords.lng);
        setBaseAddress(tempAddress || `Lat: ${tempCoords.lat.toFixed(4)}, Lng: ${tempCoords.lng.toFixed(4)}`);
        setLocationSet(true);
        setSliderTouchedWithoutLocation(false);
        setIsMapModalOpen(false);
    };

    const minKm = 5;
    const maxKm = 100;
    const sliderPercentage = Math.min(100, Math.max(0, ((serviceRadiusKm - minKm) / (maxKm - minKm)) * 100));

    if (loading) {
        return (
            <div className="min-h-[75vh] flex flex-col items-center justify-center space-y-3">
                <Loader size="lg" />
                <p className="text-xs text-slate-500 dark:text-slate-400">Loading coverage settings...</p>
            </div>
        );
    }

    return (
        <div className="mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-20 space-y-4 text-left">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
                <div>
                    <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
                        Service Coverage Settings
                    </h1>
                    <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
                        Define your operational service center, coverage radius, and booking distance validation rules.
                    </p>
                </div>
                <Button 
                    variant="primary" 
                    disabled={saving} 
                    onClick={handleSave}
                    className="text-xs px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold flex items-center gap-2 shadow-md shadow-blue-600/20 shrink-0 self-start sm:self-auto cursor-pointer"
                >
                    {saving ? <Loader size="sm" /> : <Save className="w-4 h-4" />}
                    <span>{saving ? "Saving..." : "Save Changes"}</span>
                </Button>
            </div>
            {error && <Alert type="error" message={error} />}
            {successMessage && <Alert type="success" message={successMessage} />}
            {sliderTouchedWithoutLocation && !locationSet && (
                <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center gap-3 text-xs text-amber-700 dark:text-amber-300">
                    <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" />
                    <span>Please set your company service center location below to strictly enforce distance limits on customer bookings.</span>
                </div>
            )}
            <Card className="p-4 sm:p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                        <div className="flex items-center gap-2">
                            <h2 className="text-base font-bold text-slate-900 dark:text-white">
                                Maximum service distance
                            </h2>
                            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-800">
                                Active Radius
                            </span>
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                            Customer bookings beyond this distance will require manual approval or be automatically blocked.
                        </p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0 self-start sm:self-auto">
                        <div className="flex items-center border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden bg-slate-50 dark:bg-slate-800">
                            <button
                                type="button"
                                onClick={() => {
                                    setServiceRadiusKm((prev) => Math.max(5, prev - 5));
                                    if (!locationSet) setSliderTouchedWithoutLocation(true);
                                    if (mapInstanceRef.current) {
                                        updateMapRadiusLayers(mapInstanceRef.current, [tempCoords.lng, tempCoords.lat], Math.max(5, serviceRadiusKm - 5), allowApprovalZone);
                                    }
                                }}
                                className="px-2.5 py-1 text-sm font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                                title="Decrease 5 km"
                            >
                                <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="px-3 py-1 text-xs font-bold font-mono text-blue-600 dark:text-blue-400 bg-white dark:bg-slate-900 min-w-[48px] text-center border-x border-slate-200 dark:border-slate-700">
                                {serviceRadiusKm}
                            </span>
                            <button type="button" className="px-2.5 py-1 text-sm font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer" title="Increase 5 km"
                                onClick={() => {
                                    setServiceRadiusKm((prev) => Math.min(100, prev + 5));
                                    if (!locationSet) setSliderTouchedWithoutLocation(true);
                                    if (mapInstanceRef.current) {
                                        updateMapRadiusLayers(mapInstanceRef.current, [tempCoords.lng, tempCoords.lat], Math.min(100, serviceRadiusKm + 5), allowApprovalZone);
                                    }
                                }}
                            >
                                <Plus className="w-3.5 h-3.5" />
                            </button>
                        </div>
                        <div className="text-right">
                            <span className="text-3xl font-black text-blue-600 dark:text-blue-400 font-mono tracking-tight">
                                {serviceRadiusKm}
                            </span>
                            <span className="text-sm font-bold text-slate-400 dark:text-slate-500 ml-1">km</span>
                        </div>
                    </div>
                </div>
                <div className="space-y-2 pt-2">
                    <div className="relative w-full flex items-center">
                        <input type="range" min="5" max="100" step="1" value={serviceRadiusKm} className="w-full h-2.5 rounded-lg appearance-none cursor-pointer accent-blue-600 focus:outline-none dark:bg-slate-800"
                            onChange={(e) => {
                                const newRadius = Number(e.target.value);
                                setServiceRadiusKm(newRadius);
                                if (!locationSet) {
                                    setSliderTouchedWithoutLocation(true);
                                }
                                if (mapInstanceRef.current) {
                                    updateMapRadiusLayers(mapInstanceRef.current, [tempCoords.lng, tempCoords.lat], newRadius, allowApprovalZone);
                                }
                            }}
                            style={{
                                background: `linear-gradient(to right, #2563eb 0%, #2563eb ${sliderPercentage}%, #e2e8f0 ${sliderPercentage}%, #e2e8f0 100%)`
                            }}
                        />
                    </div>
                    <div className="relative w-full h-5 text-[11px] font-mono text-slate-400 dark:text-slate-500 select-none">
                        <span style={{ left: "0%" }} className={`absolute transform -translate-x-0 cursor-pointer transition-colors ${serviceRadiusKm === 5 ? "text-blue-600 dark:text-blue-400 font-bold" : "hover:text-slate-700 dark:hover:text-slate-300"}`}
                            onClick={() => {
                                setServiceRadiusKm(5);
                                if (mapInstanceRef.current) updateMapRadiusLayers(mapInstanceRef.current, [tempCoords.lng, tempCoords.lat], 5, allowApprovalZone);
                            }}
                        >
                            5 km
                        </span>
                        <span 
                            style={{ left: `${((25 - 5) / 95) * 100}%` }} 
                            onClick={() => {
                                setServiceRadiusKm(25);
                                if (mapInstanceRef.current) updateMapRadiusLayers(mapInstanceRef.current, [tempCoords.lng, tempCoords.lat], 25, allowApprovalZone);
                            }}
                            className={`absolute transform -translate-x-1/2 cursor-pointer transition-colors ${serviceRadiusKm === 25 ? "text-blue-600 dark:text-blue-400 font-bold" : "hover:text-slate-700 dark:hover:text-slate-300"}`}
                        >
                            25 km
                        </span>
                        <span 
                            style={{ left: `${((50 - 5) / 95) * 100}%` }} 
                            onClick={() => {
                                setServiceRadiusKm(50);
                                if (mapInstanceRef.current) updateMapRadiusLayers(mapInstanceRef.current, [tempCoords.lng, tempCoords.lat], 50, allowApprovalZone);
                            }}
                            className={`absolute transform -translate-x-1/2 cursor-pointer transition-colors ${serviceRadiusKm === 50 ? "text-blue-600 dark:text-blue-400 font-bold" : "hover:text-slate-700 dark:hover:text-slate-300"}`}
                        >
                            50 km
                        </span>
                        <span 
                            style={{ left: `${((75 - 5) / 95) * 100}%` }} 
                            onClick={() => {
                                setServiceRadiusKm(75);
                                if (mapInstanceRef.current) updateMapRadiusLayers(mapInstanceRef.current, [tempCoords.lng, tempCoords.lat], 75, allowApprovalZone);
                            }}
                            className={`absolute transform -translate-x-1/2 cursor-pointer transition-colors ${serviceRadiusKm === 75 ? "text-blue-600 dark:text-blue-400 font-bold" : "hover:text-slate-700 dark:hover:text-slate-300"}`}
                        >
                            75 km
                        </span>
                        <span 
                            style={{ left: "100%" }} 
                            onClick={() => {
                                setServiceRadiusKm(100);
                                if (mapInstanceRef.current) updateMapRadiusLayers(mapInstanceRef.current, [tempCoords.lng, tempCoords.lat], 100, allowApprovalZone);
                            }}
                            className={`absolute transform -translate-x-full cursor-pointer transition-colors ${serviceRadiusKm === 100 ? "text-blue-600 dark:text-blue-400 font-bold" : "hover:text-slate-700 dark:hover:text-slate-300"}`}
                        >
                            100 km
                        </span>
                    </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                    <span className="text-xs text-slate-500 dark:text-slate-400 font-medium mr-1">Quick Select:</span>
                    {[10, 25, 40, 50, 75, 100].map((km) => (
                        <button key={km} type="button"
                            onClick={() => {
                                setServiceRadiusKm(km);
                                if (!locationSet) setSliderTouchedWithoutLocation(true);
                                if (mapInstanceRef.current) {
                                    updateMapRadiusLayers(mapInstanceRef.current, [tempCoords.lng, tempCoords.lat], km, allowApprovalZone);
                                }
                            }}
                            className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                                serviceRadiusKm === km ? "bg-blue-600 text-white shadow-xs shadow-blue-600/30 scale-105" : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
                            }`}
                        >
                            {km} km
                        </button>
                    ))}
                </div>
                <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800">
                    <div className="flex items-center justify-between text-xs mb-2.5">
                        <span className="font-semibold text-slate-700 dark:text-slate-300">Coverage Zone Breakdown:</span>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                            {allowApprovalZone ? "3-Zone Enforcement Active" : "Strict Single-Zone Active"}
                        </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                        <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/80 dark:border-emerald-800/80">
                            <div className="flex items-center gap-1.5 font-bold text-emerald-700 dark:text-emerald-400">
                                <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                                <span>Auto-Approved Zone</span>
                            </div>
                            <p className="text-[11px] text-emerald-800 dark:text-emerald-300 font-mono mt-0.5">0 – {serviceRadiusKm} km</p>
                            <p className="text-[10px] text-emerald-600/80 dark:text-emerald-400/80 mt-0.5">Instant booking confirmed</p>
                        </div>
                        {allowApprovalZone ? (
                            <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200/80 dark:border-amber-800/80">
                                <div className="flex items-center gap-1.5 font-bold text-amber-700 dark:text-amber-400">
                                    <span className="w-2 h-2 rounded-full bg-amber-500"></span>
                                    <span>Admin Review Zone</span>
                                </div>
                                <p className="text-[11px] text-amber-800 dark:text-amber-300 font-mono mt-0.5">{serviceRadiusKm} – {Math.round(serviceRadiusKm * 1.5)} km</p>
                                <p className="text-[10px] text-amber-600/80 dark:text-amber-400/80 mt-0.5">Requires dispatcher approval</p>
                            </div>
                        ) : (
                            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700 opacity-60">
                                <div className="flex items-center gap-1.5 font-bold text-slate-500 dark:text-slate-400">
                                    <span className="w-2 h-2 rounded-full bg-slate-400"></span>
                                    <span>Review Zone (Off)</span>
                                </div>
                                <p className="text-[10px] text-slate-400 mt-0.5">Approval zone disabled</p>
                            </div>
                        )}
                        <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200/80 dark:border-rose-800/80">
                            <div className="flex items-center gap-1.5 font-bold text-rose-700 dark:text-rose-400">
                                <span className="w-2 h-2 rounded-full bg-rose-500"></span>
                                <span>Restricted Outside Zone</span>
                            </div>
                            <p className="text-[11px] text-rose-800 dark:text-rose-300 font-mono mt-0.5">&gt; {allowApprovalZone ? Math.round(serviceRadiusKm * 1.5) : serviceRadiusKm} km</p>
                            <p className="text-[10px] text-rose-600/80 dark:text-rose-400/80 mt-0.5">Customer booking blocked</p>
                        </div>
                    </div>
                </div>
            </Card>
            <div className="space-y-3">
                <div>
                    <h2 className="text-base font-bold text-slate-900 dark:text-white">Distance calculation</h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Choose how OpsPilot calculates the distance between customer addresses and your workshop.</p>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    <div onClick={() => setDistanceMethod("STRAIGHT_LINE")}
                        className={`p-4 sm:p-5 rounded-2xl border cursor-pointer transition-all ${
                            distanceMethod === "STRAIGHT_LINE" ? "bg-blue-50/80 dark:bg-blue-950/40 border-blue-500 shadow-sm" : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700"
                        }`}
                    >
                        <div className="flex items-start gap-3">
                            <input type="radio" name="distanceMethod" checked={distanceMethod === "STRAIGHT_LINE"} onChange={() => setDistanceMethod("STRAIGHT_LINE")} className="mt-1 text-blue-600 focus:ring-blue-500 cursor-pointer"/>
                            <div className="space-y-1">
                                <div className="font-semibold text-sm text-slate-900 dark:text-white flex items-center gap-1.5">
                                    <Compass className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                                    Straight-line distance (GPS)
                                </div>
                                <p className="text-xs text-slate-500 dark:text-slate-400">Fast, free, ~30% optimistic (Haversine formula)</p>
                            </div>
                        </div>
                    </div>
                    <div
                        onClick={() => {
                            if (routingProviderConfigured) {
                                setDistanceMethod("ROAD");
                            }
                        }}
                        className={`p-4 sm:p-5 rounded-2xl border transition-all ${
                            !routingProviderConfigured
                                ? "bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-800 opacity-70 cursor-not-allowed"
                                : distanceMethod === "ROAD"
                                ? "bg-blue-50/80 dark:bg-blue-950/40 border-blue-500 shadow-sm cursor-pointer"
                                : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 cursor-pointer"
                        }`}
                    >
                        <div className="flex items-start gap-3">
                            <input className="mt-1 text-blue-600 focus:ring-blue-500 cursor-pointer" type="radio" name="distanceMethod" checked={distanceMethod === "ROAD"} disabled={!routingProviderConfigured}
                                onChange={() => {
                                    if (routingProviderConfigured) setDistanceMethod("ROAD");
                                }}
                            />
                            <div className="space-y-1">
                                <div className="font-semibold text-sm text-slate-900 dark:text-white flex items-center gap-1.5">
                                    <Navigation className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
                                    Road distance (travel route)
                                </div>
                                <p className="text-xs text-slate-500 dark:text-slate-400">Accurate actual driving km via map routing provider</p>
                                {!routingProviderConfigured && (
                                    <div className="pt-1.5 flex items-center gap-1.5 text-[11px] text-amber-700 dark:text-amber-400">
                                        <HelpCircle className="w-3.5 h-3.5 shrink-0" />
                                        <span>Requires routing provider key</span>
                                        <a href="https://docs.opspilot.dev/routing" target="_blank" rel="noreferrer" className="text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-0.5 ml-1"onClick={(e) => e.stopPropagation()}>
                                            Docs <ExternalLink className="w-2.5 h-2.5" />
                                        </a>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            </div>
            <div className="space-y-3">
                <h2 className="text-base font-bold text-slate-900 dark:text-white">Company service location</h2>
                <Card className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-start sm:items-center gap-3">
                        {locationSet && baseAddress ? (
                            <div className="p-2.5 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-600 dark:text-emerald-400 shrink-0">
                                <CheckCircle2 className="w-5 h-5" />
                            </div>
                        ) : (
                            <div className="p-2.5 rounded-xl bg-amber-100 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 text-amber-600 dark:text-amber-400 shrink-0">
                                <AlertTriangle className="w-5 h-5" />
                            </div>
                        )}
                        <div className="space-y-0.5">
                            <div className="text-sm font-semibold text-slate-900 dark:text-white">
                                {locationSet && baseAddress ? baseAddress : "Not set — bookings currently unlimited"}
                            </div>
                            {locationSet && baseLatitude && baseLongitude && (
                                <div className="text-xs font-mono text-slate-500 dark:text-slate-400">
                                    Coordinates: {Number(baseLatitude).toFixed(4)}, {Number(baseLongitude).toFixed(4)} • Service Radius: {serviceRadiusKm} km
                                </div>
                            )}
                            {!locationSet && (
                                <div className="text-xs text-slate-500 dark:text-slate-400">
                                    Bookings from any distance will be accepted until your base pin is set.
                                </div>
                            )}
                        </div>
                    </div>
                    <Button
                        variant="secondary"
                        size="sm"
                        onClick={handleOpenMap}
                        className="text-xs shrink-0 self-start sm:self-auto cursor-pointer flex items-center gap-1.5"
                    >
                        <MapPin className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                        {locationSet ? "View / Change Location on Map" : "Set Location on Map"}
                    </Button>
                </Card>
            </div>
            <Card className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs">
                <div className="flex items-center justify-between gap-4">
                    <div>
                        <h2 className="text-sm font-bold text-slate-900 dark:text-white">Extended Approval Zone (3-Zone Enforcement)</h2>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                            When enabled, bookings between {serviceRadiusKm} km and {Math.round(serviceRadiusKm * 1.5)} km are held for owner/admin review. Beyond that, bookings are automatically blocked.
                        </p>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer shrink-0">
                        <input className="sr-only peer" type="checkbox" checked={allowApprovalZone} 
                            onChange={(e) => {
                                const checked = e.target.checked;
                                setAllowApprovalZone(checked);
                                if (mapInstanceRef.current) {
                                    updateMapRadiusLayers(mapInstanceRef.current, [tempCoords.lng, tempCoords.lat], serviceRadiusKm, checked);
                                }
                            }} 
                        />
                        <div className="w-11 h-6 bg-slate-200 dark:bg-slate-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
                    </label>
                </div>
            </Card>
            <div className="p-4 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900/60 flex items-start gap-3">
                <Info className="w-5 h-5 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
                <p className="text-xs text-blue-700 dark:text-blue-300 leading-relaxed">
                    <strong>Recommended:</strong> Road distance gives realistic travel-based eligibility. Requires routing provider API.
                </p>
            </div>
            <div className="pt-4 flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-slate-200 dark:border-slate-800">
                <p className="text-xs text-slate-400 dark:text-slate-500">
                    Changes apply immediately to customer booking eligibility checks.
                </p>
                <Button variant="primary" disabled={saving} onClick={handleSave} className="text-xs px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold flex items-center gap-2 shadow-md shadow-blue-600/20 cursor-pointer w-full sm:w-auto justify-center">
                    {saving ? <Loader size="sm" /> : <Save className="w-4 h-4" />}
                    <span>{saving ? "Saving..." : "Save Service Area Settings"}</span>
                </Button>
            </div>
            <Modal isOpen={isMapModalOpen} onClose={() => setIsMapModalOpen(false)} title="Set Company Service Location" maxWidth="max-w-3xl">
                <div className="space-y-4">
                    <div className="space-y-2">
                        <form onSubmit={handleSearchAddress} className="flex gap-2">
                            <div className="relative flex-1">
                                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                                <input 
                                    type="text" 
                                    placeholder="Search city, address, or landmark (e.g. Surat, Ahmedabad)..." 
                                    value={searchQuery} 
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl pl-9 pr-3 py-2 text-xs text-slate-800 dark:text-slate-200 placeholder-slate-400 focus:outline-none focus:border-blue-500"
                                />
                            </div>
                            <Button type="submit" variant="secondary" size="sm" disabled={searching} className="text-xs shrink-0 cursor-pointer">
                                {searching ? <Loader size="sm" /> : "Search"}
                            </Button>
                        </form>
                    </div>
                    <div className="relative w-full h-[400px] rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 shadow-inner">
                        <div ref={mapContainerRef} className="w-full h-full" />
                        <div className="absolute top-3 left-3 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md px-3 py-2 rounded-xl border border-slate-200/90 dark:border-slate-700 shadow-lg flex flex-wrap items-center gap-2.5 z-10 text-xs select-none">
                            <div className="flex items-center gap-1.5 font-bold text-blue-600 dark:text-blue-400">
                                <span className="w-3 h-3 rounded-full bg-blue-600/30 border-2 border-blue-600"></span>
                                <span>Radius: {serviceRadiusKm} km</span>
                            </div>
                            {allowApprovalZone && (
                                <div className="flex items-center gap-1.5 font-semibold text-amber-600 dark:text-amber-400 pl-2 border-l border-slate-200 dark:border-slate-700">
                                    <span className="w-3 h-3 rounded-full border-2 border-dashed border-amber-500 bg-amber-500/20"></span>
                                    <span>Review: {Math.round(serviceRadiusKm * 1.5)} km</span>
                                </div>
                            )}
                            <button type="button" onClick={() => fitRadiusOnMap(mapInstanceRef.current, [tempCoords.lng, tempCoords.lat], serviceRadiusKm)} title="Zoom to fit the full coverage circle"
                                className="ml-1 inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-lg border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer"
                            >
                                <Maximize2 className="w-3 h-3 text-blue-600 dark:text-blue-400" />
                                <span>Fit Circle</span>
                            </button>
                        </div>
                    </div>
                    <div className="p-3.5 bg-slate-50 dark:bg-slate-800/80 rounded-xl border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-300 space-y-1.5">
                        <div className="flex items-center justify-between">
                            <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                                <MapPin className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                                <span>Selected Center Location</span>
                            </div>
                            <span className="font-mono text-[11px] font-bold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/60 px-2 py-0.5 rounded-md border border-blue-200 dark:border-blue-800">
                                ⭕ {serviceRadiusKm} km coverage circle active
                            </span>
                        </div>
                        <p className="text-slate-600 dark:text-slate-300 text-[11px] leading-relaxed">
                            {tempAddress || "Click anywhere on the map or drag the blue pin to change the center of your service area."}
                        </p>
                        <p className="font-mono text-[10px] text-slate-400 dark:text-slate-500">
                            Coordinates: Lat {tempCoords.lat.toFixed(5)}, Lng {tempCoords.lng.toFixed(5)}
                        </p>
                    </div>
                    <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-700">
                        <Button variant="ghost" size="sm" onClick={() => setIsMapModalOpen(false)} className="text-xs text-slate-500 dark:text-slate-400 cursor-pointer">
                            Cancel
                        </Button>
                        <Button variant="primary" size="sm" onClick={handleConfirmLocation} className="text-xs bg-blue-600 hover:bg-blue-700 text-white cursor-pointer flex items-center gap-1.5">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Confirm Location ({serviceRadiusKm} km Radius)</span>
                        </Button>
                    </div>
                </div>
            </Modal>
        </div>
    );
};

export default ServiceCoverageSettings;
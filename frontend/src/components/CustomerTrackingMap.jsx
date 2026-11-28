import React, { useEffect, useRef } from 'react';
import { Map as MapLibreMap, Marker, Popup, NavigationControl, LngLatBounds, setWorkerUrl } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import mapWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';

if (typeof window !== 'undefined' && setWorkerUrl && mapWorkerUrl) {
    setWorkerUrl(mapWorkerUrl);
}

const parseCoordinate = (coord) => {
    if (!coord) return null;
    const lat = typeof coord.latitude === 'number' ? coord.latitude : parseFloat(coord.latitude);
    const lng = typeof coord.longitude === 'number' ? coord.longitude : parseFloat(coord.longitude);

    if (isNaN(lat) || isNaN(lng)) return null;
    if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
    return { latitude: lat, longitude: lng };
};

const technicianSvg = `
<div class="relative flex items-center justify-center w-10 h-10 transition-transform duration-200 hover:scale-110 origin-center pointer-events-auto">
    <div class="absolute inset-0 bg-blue-500 rounded-full animate-ping opacity-40 pointer-events-none"></div>
    <div class="relative flex items-center justify-center w-10 h-10 bg-gradient-to-tr from-blue-600 to-cyan-500 text-white rounded-full shadow-lg border-2 border-white pointer-events-none">
        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
            <path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1 .4-1 1v7c0 .6.4 1 1 1h1"></path>
            <circle cx="7" cy="17" r="2"></circle>
            <path d="M9 17h6"></path>
            <circle cx="17" cy="17" r="2"></circle>
        </svg>
    </div>
</div>
`;

const serviceSvg = `
<div class="relative flex items-center justify-center w-10 h-10 transition-transform duration-200 hover:scale-110 origin-center pointer-events-auto">
    <div class="flex items-center justify-center w-10 h-10 bg-gradient-to-tr from-emerald-600 to-teal-400 text-white rounded-full shadow-lg border-2 border-white pointer-events-none">
        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
            <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path>
            <polyline points="9 22 9 12 15 12 15 22"></polyline>
        </svg>
    </div>
</div>
`;

const ROUTE_SOURCE_ID = 'tracking-route-source';
const ROUTE_CASING_LAYER_ID = 'tracking-route-casing';
const ROUTE_LINE_LAYER_ID = 'tracking-route-line';
const ROUTE_DASH_LAYER_ID = 'tracking-route-dash';

const getCachedRoute = (key) => {
    try {
        const stored = sessionStorage.getItem(`opspilot_route_${key}`);
        if (stored) return JSON.parse(stored);
    } catch  {}
    return null;
};

const setCachedRoute = (key, coords) => {
    try {
        sessionStorage.setItem(`opspilot_route_${key}`, JSON.stringify(coords));
    } catch  {}
};

async function fetchDrivingRoute(startPos, endPos, externalSignal) {
    const coordsStr = `${startPos[0]},${startPos[1]};${endPos[0]},${endPos[1]}`;
    const primaryUrl = `https://routing.openstreetmap.de/routed-car/route/v1/driving/${coordsStr}?overview=full&geometries=geojson`;
    const fallbackUrl = `https://router.project-osrm.org/route/v1/driving/${coordsStr}?overview=full&geometries=geojson`;

    const tryFetch = async (url, timeoutMs = 7000) => {
        const timeoutController = new AbortController();
        const timeoutId = setTimeout(() => timeoutController.abort(), timeoutMs);

        const onExternalAbort = () => timeoutController.abort();
        if (externalSignal) {
            externalSignal.addEventListener('abort', onExternalAbort, { once: true });
        }

        try {
            const res = await fetch(url, { signal: timeoutController.signal });
            if (!res.ok) throw new Error(`Routing HTTP ${res.status}`);
            const data = await res.json();
            const coordinates = data?.routes?.[0]?.geometry?.coordinates;
            if (coordinates && Array.isArray(coordinates) && coordinates.length > 1) {
                return coordinates;
            }
            throw new Error('No coordinates in routing response');
        } finally {
            clearTimeout(timeoutId);
            if (externalSignal) {
                externalSignal.removeEventListener('abort', onExternalAbort);
            }
        }
    };

    try {
        return await tryFetch(primaryUrl, 7000);
    } catch (err) {
        if (externalSignal?.aborted) throw err;
        try {
            return await tryFetch(fallbackUrl, 8000);
        } catch (fallbackErr) {
            throw fallbackErr;
        }
    }
}

function applyRouteToMap(map, coordinates) {
    if (!map) return;
    if (!coordinates || coordinates.length < 2) {
        try {
            if (map.isStyleLoaded()) {
                const existingSource = map.getSource(ROUTE_SOURCE_ID);
                if (existingSource) {
                    existingSource.setData({
                        type: 'Feature',
                        properties: {},
                        geometry: { type: 'LineString', coordinates: [] },
                    });
                }
            }
        } catch  {}
        return;
    }

    const geojson = {
        type: 'Feature',
        properties: {},
        geometry: {
            type: 'LineString',
            coordinates,
        },
    };

    const addOrUpdateLayers = () => {
        try {
            if (!map.isStyleLoaded()) return;

            const existingSource = map.getSource(ROUTE_SOURCE_ID);
            if (existingSource) {
                existingSource.setData(geojson);
            } else {
                map.addSource(ROUTE_SOURCE_ID, {
                    type: 'geojson',
                    data: geojson,
                });
            }

            if (!map.getLayer(ROUTE_CASING_LAYER_ID)) {
                map.addLayer({
                    id: ROUTE_CASING_LAYER_ID,
                    type: 'line',
                    source: ROUTE_SOURCE_ID,
                    layout: {
                        'line-join': 'round',
                        'line-cap': 'round',
                    },
                    paint: {
                        'line-color': '#1e3a8a',
                        'line-width': 8,
                        'line-opacity': 0.7,
                        'line-blur': 1,
                    },
                });
            }

            if (!map.getLayer(ROUTE_LINE_LAYER_ID)) {
                map.addLayer({
                    id: ROUTE_LINE_LAYER_ID,
                    type: 'line',
                    source: ROUTE_SOURCE_ID,
                    layout: {
                        'line-join': 'round',
                        'line-cap': 'round',
                    },
                    paint: {
                        'line-color': '#2563eb',
                        'line-width': 5,
                        'line-opacity': 0.95,
                    },
                });
            }

            if (!map.getLayer(ROUTE_DASH_LAYER_ID)) {
                map.addLayer({
                    id: ROUTE_DASH_LAYER_ID,
                    type: 'line',
                    source: ROUTE_SOURCE_ID,
                    layout: {
                        'line-join': 'round',
                        'line-cap': 'round',
                    },
                    paint: {
                        'line-color': '#38bdf8',
                        'line-width': 2.5,
                        'line-dasharray': [2, 2],
                        'line-opacity': 0.9,
                    },
                });
            }
        } catch (err) {
            console.warn('[Map Route] Layer apply warning:', err.message);
        }
    };

    if (map.isStyleLoaded()) {
        addOrUpdateLayers();
    } else {
        map.once('load', addOrUpdateLayers);
        map.once('styledata', addOrUpdateLayers);
    }
}

export default function CustomerTrackingMap({
    technicianLocation,
    serviceLocation,
    routeCoordinates,
    technicianName = 'Technician',
    serviceAddress = '',
    height = '360px',
}) {
    const mapContainerRef = useRef(null);
    const mapInstanceRef = useRef(null);
    const techMarkerRef = useRef(null);
    const serviceMarkerRef = useRef(null);
    const routeCoordsRef = useRef(null);
    const lastFetchKeyRef = useRef(null);
    const fetchAbortRef = useRef(null);
    const serviceCoords = parseCoordinate(serviceLocation);
    const techCoords = parseCoordinate(technicianLocation);

    const fitToRouteOrPoints = (coords, servicePos, techPos) => {
        if (!mapInstanceRef.current) return;
        try {
            const bounds = new LngLatBounds();
            if (coords && coords.length > 1) {
                coords.forEach((pt) => {
                    if (Array.isArray(pt) && pt.length >= 2 && !isNaN(pt[0]) && !isNaN(pt[1])) {
                        bounds.extend(pt);
                    }
                });
            } else {
                if (servicePos) bounds.extend(servicePos);
                if (techPos) bounds.extend(techPos);
            }
            if (!bounds.isEmpty()) {
                mapInstanceRef.current.fitBounds(bounds, {
                    padding: { top: 60, bottom: 60, left: 60, right: 60 },
                    maxZoom: 15,
                    duration: 600,
                });
            }
        } catch (err) {
            console.warn('[Map Route] fitBounds warning:', err);
        }
    };

    useEffect(() => {
        if (!mapContainerRef.current) return;
        if (!mapInstanceRef.current) {
            const initialCenter = techCoords
                ? [techCoords.longitude, techCoords.latitude]
                : serviceCoords
                ? [serviceCoords.longitude, serviceCoords.latitude]
                : [72.8311, 21.1702];

            const map = new MapLibreMap({
                container: mapContainerRef.current,
                style: 'https://tiles.openfreemap.org/styles/liberty',
                center: initialCenter,
                zoom: 13,
                attributionControl: false,
            });

            map.addControl(
                new NavigationControl({ showCompass: false }),
                'bottom-right'
            );

            map.on('load', () => {
                map.resize();
                if (routeCoordsRef.current && routeCoordsRef.current.length > 1) {
                    applyRouteToMap(map, routeCoordsRef.current);
                }
            });

            map.on('styledata', () => {
                try {
                    if (routeCoordsRef.current && routeCoordsRef.current.length > 1 && map.isStyleLoaded() && !map.getSource(ROUTE_SOURCE_ID)) {
                        applyRouteToMap(map, routeCoordsRef.current);
                    }
                } catch  {}
            });
            mapInstanceRef.current = map;
        }

        const resizeTimer = setTimeout(() => {
            if (mapInstanceRef.current) {
                mapInstanceRef.current.resize();
            }
        }, 300);

        return () => {
            clearTimeout(resizeTimer);
        };
    }, []);

    useEffect(() => {
        const map = mapInstanceRef.current;
        if (!map) return;

        if (!serviceCoords) return;
        const servicePos = [serviceCoords.longitude, serviceCoords.latitude];
        const servicePopupHtml = `
            <div style="font-family: inherit;">
                <div style="font-weight: 700; font-size: 12px; color: #0f172a; margin-bottom: 2px;">Service Location</div>
                <div style="font-size: 11px; color: #64748b; margin-bottom: 4px;">${serviceAddress || 'Customer Address'}</div>
                <div style="font-size: 10px; font-weight: 600; color: #059669; font-family: monospace;">
                    ${serviceCoords.latitude.toFixed(4)}° N, ${serviceCoords.longitude.toFixed(4)}° E
                </div>
            </div>
        `;

        if (!serviceMarkerRef.current) {
            const el = document.createElement('div');
            el.className = 'w-10 h-10 cursor-pointer';
            el.innerHTML = serviceSvg;

            const popup = new Popup({ offset: 22, closeButton: false }).setHTML(servicePopupHtml);
            el.addEventListener('mouseenter', () => {
                if (mapInstanceRef.current) popup.addTo(mapInstanceRef.current);
            });
            el.addEventListener('mouseleave', () => {
                popup.remove();
            });

            serviceMarkerRef.current = new Marker({ element: el, anchor: 'center' })
                .setLngLat(servicePos)
                .setPopup(popup)
                .addTo(map);
        } else {
            serviceMarkerRef.current.setLngLat(servicePos);
            if (serviceMarkerRef.current.getPopup()) {
                serviceMarkerRef.current.getPopup().setHTML(servicePopupHtml);
            }
        }

        if (techCoords) {
            const techPos = [techCoords.longitude, techCoords.latitude];
            const techPopupHtml = `
                <div style="font-family: inherit;">
                    <div style="font-weight: 700; font-size: 12px; color: #0f172a; margin-bottom: 2px;">${technicianName}</div>
                    <div style="font-size: 11px; color: #2563eb; font-weight: 500; margin-bottom: 4px;">On the way • Live GPS</div>
                    <div style="font-size: 10px; font-weight: 600; color: #0284c7; font-family: monospace;">
                        ${techCoords.latitude.toFixed(4)}° N, ${techCoords.longitude.toFixed(4)}° E
                    </div>
                </div>
            `;

            if (!techMarkerRef.current) {
                const el = document.createElement('div');
                el.className = 'w-10 h-10 cursor-pointer';
                el.innerHTML = technicianSvg;

                const popup = new Popup({ offset: 22, closeButton: false }).setHTML(techPopupHtml);
                el.addEventListener('mouseenter', () => {
                    if (mapInstanceRef.current) popup.addTo(mapInstanceRef.current);
                });
                el.addEventListener('mouseleave', () => {
                    popup.remove();
                });

                techMarkerRef.current = new Marker({ element: el, anchor: 'center' })
                    .setLngLat(techPos)
                    .setPopup(popup)
                    .addTo(map);
            } else {
                techMarkerRef.current.setLngLat(techPos);
                if (techMarkerRef.current.getPopup()) {
                    techMarkerRef.current.getPopup().setHTML(techPopupHtml);
                }
            }

            const routeKey = `${techPos[0].toFixed(5)},${techPos[1].toFixed(5)}->${servicePos[0].toFixed(5)},${servicePos[1].toFixed(5)}`;
            let readyRoadRoute = null;
            if (Array.isArray(routeCoordinates) && routeCoordinates.length > 1) {
                readyRoadRoute = routeCoordinates;
            } else {
                const cachedCoords = getCachedRoute(routeKey);
                if (cachedCoords && cachedCoords.length > 1) {
                    readyRoadRoute = cachedCoords;
                }
            }

            if (readyRoadRoute && readyRoadRoute.length > 1) {
                setCachedRoute(routeKey, readyRoadRoute);
                routeCoordsRef.current = readyRoadRoute;
                applyRouteToMap(map, readyRoadRoute);
                fitToRouteOrPoints(readyRoadRoute, servicePos, techPos);
            } else {
                fitToRouteOrPoints(null, servicePos, techPos);

                if (lastFetchKeyRef.current !== routeKey) {
                    lastFetchKeyRef.current = routeKey;

                    if (fetchAbortRef.current) {
                        fetchAbortRef.current.abort();
                    }
                    const abortController = new AbortController();
                    fetchAbortRef.current = abortController;

                    fetchDrivingRoute(techPos, servicePos, abortController.signal)
                        .then((roadCoords) => {
                            if (roadCoords && roadCoords.length > 1) {
                                setCachedRoute(routeKey, roadCoords);
                                routeCoordsRef.current = roadCoords;
                                applyRouteToMap(map, roadCoords);
                                fitToRouteOrPoints(roadCoords, servicePos, techPos);
                            }
                        })
                        .catch((err) => {
                            if (err.name !== 'AbortError') {
                                console.warn('[Routing] Driving road route fetch warning:', err.message);
                            }
                        });
                }
            }
        } else {
            if (techMarkerRef.current) {
                techMarkerRef.current.remove();
                techMarkerRef.current = null;
            }
            routeCoordsRef.current = null;
            applyRouteToMap(map, []);
            map.easeTo({ center: servicePos, zoom: 14, duration: 800 });
        }
    }, [
        serviceCoords?.latitude,
        serviceCoords?.longitude,
        techCoords?.latitude,
        techCoords?.longitude,
        routeCoordinates,
        technicianName,
        serviceAddress,
    ]);

    useEffect(() => {
        return () => {
            if (fetchAbortRef.current) {
                fetchAbortRef.current.abort();
            }
            if (mapInstanceRef.current) {
                mapInstanceRef.current.remove();
                mapInstanceRef.current = null;
                techMarkerRef.current = null;
                serviceMarkerRef.current = null;
            }
        };
    }, []);

    return (
        <div className="relative w-full rounded-2xl overflow-hidden border border-slate-300 dark:border-slate-700 shadow-inner bg-white dark:bg-slate-900">
            <style>{`
                .maplibregl-popup-content {
                    background: rgba(255, 255, 255, 0.98) !important;
                    border: 1px solid #cbd5e1 !important;
                    border-radius: 0.75rem !important;
                    padding: 0.65rem 0.85rem !important;
                    box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.12), 0 4px 6px -2px rgba(0, 0, 0, 0.05) !important;
                }
                .maplibregl-popup-anchor-top .maplibregl-popup-tip {
                    border-bottom-color: #ffffff !important;
                }
                .maplibregl-popup-anchor-bottom .maplibregl-popup-tip {
                    border-top-color: #ffffff !important;
                }
                .maplibregl-popup-anchor-left .maplibregl-popup-tip {
                    border-right-color: #ffffff !important;
                }
                .maplibregl-popup-anchor-right .maplibregl-popup-tip {
                    border-left-color: #ffffff !important;
                }
                .maplibregl-ctrl-group {
                    background: rgba(255, 255, 255, 0.95) !important;
                    border: 1px solid #cbd5e1 !important;
                    border-radius: 0.5rem !important;
                    overflow: hidden;
                    box-shadow: 0 2px 4px rgba(0, 0, 0, 0.06) !important;
                }
                .maplibregl-ctrl-group button {
                    border-bottom: 1px solid #e2e8f0 !important;
                }
                .maplibregl-ctrl-group button:last-child {
                    border-bottom: none !important;
                }
                .maplibregl-ctrl-group button:hover {
                    background-color: #f1f5f9 !important;
                }
            `}</style>
            <div ref={mapContainerRef} style={{ height, minHeight: '260px' }} className="w-full z-0"/>
            <div className="absolute top-3 left-3 z-10 flex items-center gap-2 px-3 py-1.5 rounded-full bg-white dark:bg-slate-900 backdrop-blur-md border border-slate-300 dark:border-slate-700 shadow-md">
                <span className="relative flex h-2.5 w-2.5">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
                </span>
                <span className="text-xs font-semibold text-slate-800 dark:text-slate-100 uppercase tracking-wider">Live GPS Tracking</span>
            </div>
            <div className="absolute bottom-2 left-2 z-10 flex items-center gap-1.5 px-2 py-0.5 rounded bg-white dark:bg-slate-900 backdrop-blur-sm border border-slate-200 dark:border-slate-800 text-[10px] text-slate-500 dark:text-slate-400">
                <span>Map by</span>
                <a href="https://openfreemap.org" target="_blank" rel="noopener noreferrer" className="text-blue-700 dark:text-blue-300 hover:text-blue-700 font-semibold" >OpenFreeMap</a>
                <span>© OpenStreetMap</span>
            </div>
        </div>
    );
}
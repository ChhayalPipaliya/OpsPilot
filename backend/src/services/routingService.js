const env = require('../config/env');
const logger = require('../utils/logger');

const routeCache = new Map();
const distanceCache = new Map();

class RoutingService {
    isRoutingProviderConfigured() {
        return Boolean(env.ROUTING?.API_KEY || process.env.ROUTING_API_KEY || process.env.MAPBOX_API_KEY);
    }

    async getDrivingDistance(startLng, startLat, endLng, endLat) {
        if (!startLng || !startLat || !endLng || !endLat) {
            return null;
        }

        const cacheKey = `${Number(startLng).toFixed(5)},${Number(startLat).toFixed(5)}->${Number(endLng).toFixed(5)},${Number(endLat).toFixed(5)}`;
        if (distanceCache.has(cacheKey)) {
            return distanceCache.get(cacheKey);
        }

        const coordsStr = `${startLng},${startLat};${endLng},${endLat}`;
        const providers = [];

        const apiKey = env.ROUTING?.API_KEY || process.env.ROUTING_API_KEY || process.env.MAPBOX_API_KEY;
        if (apiKey) {
            providers.push(
                `https://api.mapbox.com/directions/v5/mapbox/driving/${coordsStr}?access_token=${apiKey}&overview=false`
            );
        }

        providers.push(
            `https://routing.openstreetmap.de/routed-car/route/v1/driving/${coordsStr}?overview=false`,
            `https://router.project-osrm.org/route/v1/driving/${coordsStr}?overview=false`
        );

        for (const url of providers) {
            try {
                const controller = new AbortController();
                const timeoutId = setTimeout(() => controller.abort(), 4000);

                const response = await fetch(url, { signal: controller.signal });
                clearTimeout(timeoutId);

                if (response.ok) {
                    const data = await response.json();
                    const route = data?.routes?.[0];
                    if (route && typeof route.distance === 'number') {
                        const distanceMeters = route.distance;
                        const distanceKm = parseFloat((distanceMeters / 1000).toFixed(2));
                        const result = {
                            distanceMeters,
                            distanceKm,
                            durationSeconds: route.duration || null,
                        };

                        if (distanceCache.size > 500) {
                            const firstKey = distanceCache.keys().next().value;
                            distanceCache.delete(firstKey);
                        }
                        distanceCache.set(cacheKey, result);
                        return result;
                    }
                }
            } catch (err) {
                logger.warn(`Routing distance fetch error: ${err.message}`);
            }
        }
        return null;
    }

    async getDrivingRoute(startLng, startLat, endLng, endLat) {
        if (!startLng || !startLat || !endLng || !endLat) {
            return null;
        }

        const cacheKey = `${Number(startLng).toFixed(5)}, ${Number(startLat).toFixed(5)} -> ${Number(endLng).toFixed(5)}, ${Number(endLat).toFixed(5)}`;
        if (routeCache.has(cacheKey)) {
            return routeCache.get(cacheKey);
        }

        const coordsStr = `${startLng},${startLat};${endLng},${endLat}`;
        const providers = [
            `https://routing.openstreetmap.de/routed-car/route/v1/driving/${coordsStr}?overview=full&geometries=geojson`,
            `https://router.project-osrm.org/route/v1/driving/${coordsStr}?overview=full&geometries=geojson`,
        ];

        for (const url of providers) {
            try {
                const controller = new AbortController();
                const timeoutId = setTimeout(() => controller.abort(), 4000);

                const response = await fetch(url, { signal: controller.signal });
                clearTimeout(timeoutId);

                if (response.ok) {
                    const data = await response.json();
                    const coordinates = data?.routes?.[0]?.geometry?.coordinates;
                    if (Array.isArray(coordinates) && coordinates.length > 1) {
                        if (routeCache.size > 200) {
                            const firstKey = routeCache.keys().next().value;
                            routeCache.delete(firstKey);
                        }
                        routeCache.set(cacheKey, coordinates);
                        return coordinates;
                    }
                }
            } catch (err) {}
        }
        return null;
    }
}

module.exports = new RoutingService();
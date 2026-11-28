const env = require('../config/env');

export function isValidCoordinate(lat: any, lon: any): boolean {
    if (lat === null || lat === undefined || lon === null || lon === undefined) {
        return false;
    }
    const numLat = typeof lat === 'number' ? lat : parseFloat(lat);
    const numLon = typeof lon === 'number' ? lon : parseFloat(lon);

    if (Number.isNaN(numLat) || Number.isNaN(numLon)) {
        return false;
    }
    return numLat >= -90 && numLat <= 90 && numLon >= -180 && numLon <= 180;
}

export function calculateHaversineDistance(lat1: any, lon1: any, lat2: any, lon2: any): number | null {
    if (!isValidCoordinate(lat1, lon1) || !isValidCoordinate(lat2, lon2)) {
        return null;
    }

    const R = 6371000;
    const toRad = (deg: number) => (deg * Math.PI) / 180;

    const phi1 = toRad(parseFloat(lat1));
    const phi2 = toRad(parseFloat(lat2));
    const deltaPhi = toRad(parseFloat(lat2) - parseFloat(lat1));
    const deltaLambda = toRad(parseFloat(lon2) - parseFloat(lon1));
    const a = Math.sin(deltaPhi / 2) * Math.sin(deltaPhi / 2) + Math.cos(phi1) * Math.cos(phi2) * Math.sin(deltaLambda / 2) * Math.sin(deltaLambda / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    return Math.round(R * c);
}

export function calculateEstimatedTravelMinutes(
    distanceMeters: number | null | undefined,
    avgSpeedKmh: number = env.CUSTOMER_TRACKING?.AVG_SPEED_KMH || 30
): number | null {
    if (typeof distanceMeters !== 'number' || distanceMeters < 0 || Number.isNaN(distanceMeters)) {
        return null;
    }
    if (distanceMeters === 0) {
        return 0;
    }

    const speedKmh = avgSpeedKmh > 0 ? avgSpeedKmh : 30;
    const speedMetersPerMinute = (speedKmh * 1000) / 60;
    const estimatedMinutes = Math.max(1, Math.round(distanceMeters / speedMetersPerMinute));
    return estimatedMinutes;
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = { isValidCoordinate, calculateHaversineDistance, calculateEstimatedTravelMinutes };
}

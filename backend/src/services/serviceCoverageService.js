const { query } = require('../config/db');
const { getRedisClient } = require('../config/redis');
const routingService = require('./routingService');
const { isValidCoordinate, calculateHaversineDistance } = require('../utils/geo');
const { ValidationError, NotFoundError, OutOfServiceAreaError } = require('../utils/errors');
const logger = require('../utils/logger');

class ServiceCoverageService {
    async getServiceAreaSettings(organizationId) {
        const { rows } = await query(
            `SELECT id, name, base_address, base_latitude, base_longitude, 
                    service_radius_km, distance_method, allow_approval_zone
             FROM organizations
             WHERE id = $1`,
            [organizationId]
        );

        if (rows.length === 0) {
            throw new NotFoundError('Organization not found.');
        }

        const org = rows[0];
        const locationSet = Boolean(org.base_latitude !== null && org.base_longitude !== null);
        const routingProviderConfigured = routingService.isRoutingProviderConfigured();

        return {
            baseAddress: org.base_address || null,
            baseLatitude: org.base_latitude !== null ? parseFloat(org.base_latitude) : null,
            baseLongitude: org.base_longitude !== null ? parseFloat(org.base_longitude) : null,
            serviceRadiusKm: org.service_radius_km !== null ? parseFloat(org.service_radius_km) : 25,
            distanceMethod: org.distance_method || 'STRAIGHT_LINE',
            allowApprovalZone: org.allow_approval_zone !== false,
            locationSet,
            routingProviderConfigured,
        };
    }

    async updateServiceAreaSettings(organizationId, payload, userId = null) {
        const current = await this.getServiceAreaSettings(organizationId);

        let {
            baseAddress = current.baseAddress,
            baseLatitude = current.baseLatitude,
            baseLongitude = current.baseLongitude,
            serviceRadiusKm = current.serviceRadiusKm,
            distanceMethod = current.distanceMethod,
            allowApprovalZone = current.allowApprovalZone,
        } = payload;

        const radiusNum = parseFloat(serviceRadiusKm);
        if (Number.isNaN(radiusNum) || radiusNum < 5 || radiusNum > 100) {
            throw new ValidationError('Maximum service distance must be between 5 km and 100 km.');
        }

        const normMethod = String(distanceMethod).toUpperCase().trim();
        if (!['STRAIGHT_LINE', 'ROAD'].includes(normMethod)) {
            throw new ValidationError('Distance calculation method must be STRAIGHT_LINE or ROAD.');
        }

        if (baseLatitude !== null && baseLatitude !== undefined && baseLongitude !== null && baseLongitude !== undefined) {
            const lat = parseFloat(baseLatitude);
            const lng = parseFloat(baseLongitude);
            if (!isValidCoordinate(lat, lng)) {
                throw new ValidationError('Invalid base location coordinates.');
            }
            baseLatitude = lat;
            baseLongitude = lng;
        } else {
            baseLatitude = null;
            baseLongitude = null;
        }

        const { rows } = await query(
            `UPDATE organizations SET
                base_address = $1,
                base_latitude = $2,
                base_longitude = $3,
                service_radius_km = $4,
                distance_method = $5,
                allow_approval_zone = $6,
                updated_at = NOW()
             WHERE id = $7
             RETURNING id, name, base_address, base_latitude, base_longitude,
                       service_radius_km, distance_method, allow_approval_zone`,
            [
                baseAddress ? String(baseAddress).trim() : null,
                baseLatitude,
                baseLongitude,
                radiusNum,
                normMethod,
                Boolean(allowApprovalZone),
                organizationId,
            ]
        );

        const updated = rows[0];
        try {
            await query(
                `UPDATE organization_marketplace_profiles SET service_radius_km = $1, updated_at = NOW() WHERE organization_id = $2`,
                [radiusNum, organizationId]
            );
        } catch (syncErr) {
            logger.warn(`Failed to sync marketplace profile radius for org ${organizationId}: ${syncErr.message}`);
        }
        try {
            const redis = getRedisClient();
            if (redis) {
                const keys = await redis.keys(`cov:${organizationId}:*`);
                if (keys && keys.length > 0) {
                    await redis.del(...keys);
                }
            }
        } catch (e) {
            logger.warn(`Failed to invalidate redis coverage keys for org ${organizationId}: ${e.message}`);
        }

        return {
            baseAddress: updated.base_address || null,
            baseLatitude: updated.base_latitude !== null ? parseFloat(updated.base_latitude) : null,
            baseLongitude: updated.base_longitude !== null ? parseFloat(updated.base_longitude) : null,
            serviceRadiusKm: parseFloat(updated.service_radius_km),
            distanceMethod: updated.distance_method,
            allowApprovalZone: updated.allow_approval_zone !== false,
            locationSet: Boolean(updated.base_latitude !== null && updated.base_longitude !== null),
            routingProviderConfigured: routingService.isRoutingProviderConfigured(),
        };
    }

    async checkArea({ organizationId, latitude, longitude }) {
        const { rows } = await query(
            `SELECT base_address, base_latitude, base_longitude, service_radius_km, 
                    distance_method, allow_approval_zone
             FROM organizations
             WHERE id = $1`,
            [organizationId]
        );

        if (rows.length === 0) {
            throw new NotFoundError('Organization not found.');
        }

        const org = rows[0];
        const radiusKm = org.service_radius_km !== null ? parseFloat(org.service_radius_km) : 25;
        const methodSetting = org.distance_method || 'STRAIGHT_LINE';
        const allowApproval = org.allow_approval_zone !== false;
        const baseAddress = org.base_address || null;

        if (org.base_latitude === null || org.base_longitude === null) {
            return {
                distanceKm: null,
                radiusKm,
                method: methodSetting,
                mode: 'AUTO',
                providerBaseSet: false,
                baseAddress,
            };
        }

        const baseLat = parseFloat(org.base_latitude);
        const baseLng = parseFloat(org.base_longitude);
        const targetLat = parseFloat(latitude);
        const targetLng = parseFloat(longitude);

        if (!isValidCoordinate(targetLat, targetLng)) {
            return {
                distanceKm: null,
                radiusKm,
                method: methodSetting,
                mode: 'AUTO',
                providerBaseSet: true,
                baseAddress,
            };
        }

        let distanceKm = null;
        let returnMethod = methodSetting;

        if (methodSetting === 'ROAD') {
            const lat3dp = targetLat.toFixed(3);
            const lng3dp = targetLng.toFixed(3);
            const cacheKey = `cov:${organizationId}:${lat3dp}:${lng3dp}`;
            let cached = null;

            try {
                const redis = getRedisClient();
                if (redis) {
                    cached = await redis.get(cacheKey);
                }
            } catch (err) {
                logger.warn(`Redis get error for coverage key ${cacheKey}: ${err.message}`);
            }

            if (cached !== null && cached !== undefined) {
                distanceKm = parseFloat(cached);
                returnMethod = 'ROAD';
            } else {
                let roadResult = null;
                try {
                    roadResult = await routingService.getDrivingDistance(baseLng, baseLat, targetLng, targetLat);
                } catch (err) {
                    logger.warn(`Road distance provider call failed: ${err.message}`);
                }

                if (roadResult && typeof roadResult.distanceKm === 'number') {
                    distanceKm = roadResult.distanceKm;
                    returnMethod = 'ROAD';

                    try {
                        const redis = getRedisClient();
                        if (redis) {
                            await redis.set(cacheKey, distanceKm.toString(), 'EX', 86400); // 24h
                        }
                    } catch (err) {
                        logger.warn(`Redis set error for coverage key ${cacheKey}: ${err.message}`);
                    }
                } else {
                    const haversineMeters = calculateHaversineDistance(baseLat, baseLng, targetLat, targetLng);
                    distanceKm = parseFloat(((haversineMeters / 1000) * 1.3).toFixed(2));
                    returnMethod = 'STRAIGHT_LINE_FALLBACK';

                    try {
                        const redis = getRedisClient();
                        if (redis) {
                            await redis.set(cacheKey, distanceKm.toString(), 'EX', 86400); // 24h
                        }
                    } catch (err) {
                        logger.warn(`Redis set error for coverage fallback key ${cacheKey}: ${err.message}`);
                    }
                }
            }
        } else {
            const haversineMeters = calculateHaversineDistance(baseLat, baseLng, targetLat, targetLng);
            distanceKm = parseFloat((haversineMeters / 1000).toFixed(2));
            returnMethod = 'STRAIGHT_LINE';
        }

        let mode = 'BLOCKED';
        if (distanceKm <= radiusKm) {
            mode = 'AUTO';
        } else if (distanceKm <= radiusKm * 1.5 && allowApproval) {
            mode = 'APPROVAL';
        } else {
            mode = 'BLOCKED';
        }

        return {
            distanceKm,
            radiusKm,
            method: returnMethod,
            mode,
            providerBaseSet: true,
            baseAddress,
        };
    }

    async checkAreaPublic({ organizationId, latitude, longitude }) {
        if (latitude === null || latitude === undefined || longitude === null || longitude === undefined || latitude === '' || longitude === '') {
            throw new ValidationError('Latitude and longitude coordinates are required.');
        }
        const lat = parseFloat(latitude);
        const lng = parseFloat(longitude);
        if (!isValidCoordinate(lat, lng)) {
            throw new ValidationError('Invalid latitude or longitude coordinates provided.');
        }

        const check = await this.checkArea({ organizationId, latitude: lat, longitude: lng });
        if (!check.providerBaseSet) {
            return {
                inArea: false,
                mode: 'BLOCKED',
                radiusKm: check.radiusKm,
                distanceKm: null,
                providerBaseSet: false,
            };
        }

        return {
            inArea: check.mode !== 'BLOCKED',
            mode: check.mode,
            radiusKm: check.radiusKm,
            distanceKm: check.distanceKm,
            providerBaseSet: true,
        };
    }

    async enforceBookingCoverage({ organizationId, latitude, longitude, isMarketplace = false }) {
        if (isMarketplace) {
            if (latitude === null || latitude === undefined || longitude === null || longitude === undefined || latitude === '' || longitude === '') {
                throw new ValidationError('Latitude and longitude coordinates are mandatory for marketplace bookings.');
            }
            const lat = parseFloat(latitude);
            const lng = parseFloat(longitude);
            if (!isValidCoordinate(lat, lng)) {
                throw new ValidationError('Invalid latitude or longitude coordinates provided.');
            }

            const check = await this.checkArea({ organizationId, latitude: lat, longitude: lng });
            if (!check.providerBaseSet) {
                throw new ValidationError('Provider does not have a base location configured and is not bookable via the marketplace.');
            }
            if (check.mode !== 'AUTO') {
                throw new OutOfServiceAreaError(
                    `This location is outside the provider's service area (${check.distanceKm} km away, max radius ${check.radiusKm} km).`
                );
            }
            return check;
        }

        try {
            const check = await this.checkArea({ organizationId, latitude, longitude });
            if (check.mode === 'BLOCKED') {
                const targetName = check.baseAddress || 'our service center';
                throw new OutOfServiceAreaError(
                    `This location is outside our service area (${check.distanceKm} km away). We currently serve within ${check.radiusKm} km of ${targetName}.`
                );
            }
            return check;
        } catch (err) {
            if (err instanceof OutOfServiceAreaError) {
                throw err;
            }
            logger.warn(`Service area check encountered non-fatal error: ${err.message}. Defaulting to allow.`);
            return {
                distanceKm: null,
                radiusKm: 25,
                method: 'STRAIGHT_LINE',
                mode: 'AUTO',
                providerBaseSet: false,
            };
        }
    }

    async notifyOutOfAreaRequest({ organizationId, requestId, distanceKm }) {
        try {
            const { rows: adminRows } = await query(
                `SELECT id FROM users
                 WHERE organization_id = $1 
                   AND role IN ('OWNER', 'ADMIN')
                   AND status = 'ACTIVE'`,
                [organizationId]
            );

            for (const admin of adminRows) {
                await query(
                    `INSERT INTO in_app_notifications (
                        organization_id, user_id, type, title, message, entity_type, entity_id, is_read, created_at
                     ) VALUES ($1, $2, 'SERVICE_REQUEST_OUT_OF_AREA', 'Out-of-Area Service Request', $3, 'SERVICE_REQUEST', $4, false, NOW())`,
                    [
                        organizationId,
                        admin.id,
                        `New out-of-area request (${distanceKm} km)`,
                        requestId,
                    ]
                );
            }
        } catch (err) {
            logger.warn(`Failed to create out-of-area notification for request ${requestId}: ${err.message}`);
        }
    }

    async calculateDistance({ method, startLat, startLng, endLat, endLng }) {
        if (method === 'ROAD') {
            try {
                const roadResult = await routingService.getDrivingDistance(startLng, startLat, endLng, endLat);
                if (roadResult && typeof roadResult.distanceKm === 'number') {
                    return { distanceKm: roadResult.distanceKm, method: 'ROAD' };
                }
            } catch (err) {
                logger.warn(`Road routing provider failed: ${err.message}`);
            }

            const meters = calculateHaversineDistance(startLat, startLng, endLat, endLng);
            const km = meters / 1000;
            return {
                distanceKm: parseFloat((km * 1.3).toFixed(2)),
                method: 'STRAIGHT_LINE_FALLBACK',
            };
        }

        const meters = calculateHaversineDistance(startLat, startLng, endLat, endLng);
        return {
            distanceKm: parseFloat((meters / 1000).toFixed(2)),
            method: 'STRAIGHT_LINE',
        };
    }
}

module.exports = new ServiceCoverageService();
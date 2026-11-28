import acHvacConfig from './acHvac.config';
import solarConfig from './solar.config';
import roWaterPurifierConfig from './roWaterPurifier.config';
import cctvSecurityConfig from './cctvSecurity.config';
import applianceRepairConfig from './applianceRepair.config';
import plumbingConfig from './plumbing.config';
import electricalConfig from './electrical.config';
import cleaningConfig from './cleaning.config';

export const BUSINESS_DASHBOARD_CONFIGS = {
    ac_hvac: acHvacConfig,
    solar: solarConfig,
    ro_water_purifier: roWaterPurifierConfig,
    ro_purifier: roWaterPurifierConfig,
    cctv_security: cctvSecurityConfig,
    appliance_repair: applianceRepairConfig,
    plumbing: plumbingConfig,
    electrical: electricalConfig,
    cleaning: cleaningConfig,
};

export const getBusinessDashboardConfig = (businessType) => {
    const normalized = typeof businessType === 'string'
        ? businessType.trim().toLowerCase()
        : businessType?.key?.trim?.().toLowerCase?.();

    if (normalized && BUSINESS_DASHBOARD_CONFIGS[normalized]) {
        return BUSINESS_DASHBOARD_CONFIGS[normalized];
    }

    return acHvacConfig;
};

export default BUSINESS_DASHBOARD_CONFIGS;

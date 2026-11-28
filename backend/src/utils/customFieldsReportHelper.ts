export const POST_SERVICE_FIELD_KEYS: string[] = [
    'output_tds',
    'membrane_efficiency_percent',
    'final_running_pressure',
    'post_service_temp',
    'voc_compliance_passed',
    'final_system_test_passed',
    'active_alarms_cleared',
    'post_service_leak_check',
    'inverter_ac_output_kw',
    'grid_export_confirmed',
    'final_safety_status',
    'post_service_rpm',
    'final_temperature_c',
    'air_flow_cfm',
    'final_pressure',
    'final_voltage',
];

export const ON_SITE_FIELD_KEYS: string[] = [
    'current_pressure',
    'required_pressure',
    'standing_pressure_psi',
    'serial_number',
    'material_required',
    'safety_check_required',
];

export const READOUT_FIELD_KEYS: string[] = [
    ...POST_SERVICE_FIELD_KEYS,
    ...ON_SITE_FIELD_KEYS,
];

export function formatFieldValue(val: any, field: any = null): string {
    if (val === undefined || val === null || val === '') {
        return 'Not Recorded';
    }

    if (typeof val === 'boolean') {
        return val ? 'Yes' : 'No';
    }
    if (field && field.field_type === 'boolean') {
        if (val === true || val === 'true') return 'Yes';
        if (val === false || val === 'false') return 'No';
    }

    if (Array.isArray(val)) {
        if (val.length === 0) return 'Not Recorded';
        if (field && field.options && Array.isArray(field.options)) {
            return val
                .map((item) => {
                    const matched = field.options.find((opt: any) => {
                        if (typeof opt === 'object' && opt !== null) {
                            return opt.value === item || opt.label === item;
                        }
                        return String(opt) === String(item);
                    });
                    return matched && typeof matched === 'object' ? matched.label || matched.value : item;
                })
                .join(', ');
        }
        return val.join(', ');
    }

    if (field && field.field_type === 'select' && Array.isArray(field.options)) {
        const matched = field.options.find((opt: any) => {
            if (typeof opt === 'object' && opt !== null) {
                return opt.value === val || opt.label === val;
            }
            return String(opt) === String(val);
        });

        if (matched && typeof matched === 'object') {
            return matched.label || matched.value;
        }
    }

    if (field && field.field_type === 'date' && typeof val === 'string') {
        const d = new Date(val);
        if (!isNaN(d.getTime())) {
            return val.includes('T') ? d.toLocaleDateString('en-IN') : val;
        }
    }

    return String(val);
}

export interface NormalizeReportParams {
    fieldDefinitions?: any[];
    customFieldsData?: Record<string, any>;
    bookingData?: Record<string, any>;
}

export function normalizeCustomFieldsForReport({
    fieldDefinitions = [],
    customFieldsData = {},
    bookingData = {},
}: NormalizeReportParams = {}) {
    const allFields: any[] = [];
    const bookingFields: any[] = [];
    const technicianFields: any[] = [];
    const postServiceFields: any[] = [];
    const onSiteMeasurementFields: any[] = [];
    const knownKeys = new Set<string>();

    const currentValues = customFieldsData && typeof customFieldsData === 'object' ? customFieldsData : {};
    const initialBooking = bookingData && typeof bookingData === 'object' ? bookingData : {};

    for (const def of fieldDefinitions) {
        knownKeys.add(def.key);

        const rawValue = currentValues[def.key] !== undefined
            ? currentValues[def.key]
            : (initialBooking[def.key] !== undefined ? initialBooking[def.key] : def.default_value);

        const hasValue = rawValue !== undefined && rawValue !== null && rawValue !== '';
        const formattedValue = formatFieldValue(rawValue, def);

        const isPostService = def.field_stage === 'POST_SERVICE' || POST_SERVICE_FIELD_KEYS.includes(def.key);
        const isOnSite = def.field_stage === 'TECHNICIAN' || (ON_SITE_FIELD_KEYS.includes(def.key) && !isPostService);
        const isTechnician = isPostService || isOnSite || def.field_stage === 'TECHNICIAN';

        let category = 'BOOKING';
        if (isPostService) category = 'POST_SERVICE';
        else if (isTechnician) category = 'TECHNICIAN';

        const normalized = {
            key: def.key,
            label: def.name || def.key,
            fieldType: def.field_type,
            rawValue: hasValue ? rawValue : null,
            formattedValue,
            hasValue,
            category,
            fieldStage: def.field_stage || (isPostService ? 'POST_SERVICE' : isTechnician ? 'TECHNICIAN' : 'REQUEST'),
            placeholder: def.placeholder || null,
            options: def.options || [],
            sortOrder: def.sort_order || 0,
        };

        allFields.push(normalized);
        if (isPostService) {
            postServiceFields.push(normalized);
            technicianFields.push(normalized);
        } else if (isOnSite) {
            onSiteMeasurementFields.push(normalized);
            technicianFields.push(normalized);
        } else {
            bookingFields.push(normalized);
        }
    }

    for (const [k, v] of Object.entries(currentValues)) {
        if (!knownKeys.has(k) && v !== undefined && v !== null && v !== '') {
            const isPostService = POST_SERVICE_FIELD_KEYS.includes(k);
            const isOnSite = ON_SITE_FIELD_KEYS.includes(k);
            const isTech = isPostService || isOnSite;

            const normalized = {
                key: k,
                label: k.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
                fieldType: typeof v === 'boolean' ? 'boolean' : typeof v === 'number' ? 'number' : 'text',
                rawValue: v,
                formattedValue: formatFieldValue(v),
                hasValue: true,
                category: isPostService ? 'POST_SERVICE' : isTech ? 'TECHNICIAN' : 'BOOKING',
                fieldStage: isPostService ? 'POST_SERVICE' : isTech ? 'TECHNICIAN' : 'REQUEST',
                options: [],
                sortOrder: 99,
            };

            allFields.push(normalized);
            if (isPostService) {
                postServiceFields.push(normalized);
                technicianFields.push(normalized);
            } else if (isOnSite) {
                onSiteMeasurementFields.push(normalized);
                technicianFields.push(normalized);
            } else {
                bookingFields.push(normalized);
            }
        }
    }

    const comparisons: any[] = [];
    const inputTds = allFields.find((f) => f.key === 'tds_level' && f.hasValue);
    const outputTds = allFields.find((f) => f.key === 'output_tds' && f.hasValue);
    if (inputTds && outputTds) {
        const inVal = parseFloat(inputTds.rawValue);
        const outVal = parseFloat(outputTds.rawValue);
        if (!isNaN(inVal) && !isNaN(outVal) && inVal > 0) {
            const reduction = (((inVal - outVal) / inVal) * 100).toFixed(1);
            comparisons.push({
                metric: 'TDS Reduction',
                initialLabel: 'Input TDS',
                initialValue: `${inVal} ppm`,
                finalLabel: 'Output TDS',
                finalValue: `${outVal} ppm`,
                differential: `${reduction}% reduction`,
                status: outVal <= 150 ? 'PASS' : 'ATTENTION',
            });
        }
    }

    const standingPressure = allFields.find((f) => f.key === 'standing_pressure_psi' && f.hasValue);
    const runningPressure = allFields.find((f) => f.key === 'final_running_pressure' && f.hasValue);
    if (standingPressure && runningPressure) {
        comparisons.push({
            metric: 'Refrigerant Pressure Delta',
            initialLabel: 'Standing Pressure',
            initialValue: `${standingPressure.rawValue} PSI`,
            finalLabel: 'Running Pressure',
            finalValue: `${runningPressure.rawValue} PSI`,
            differential: `${standingPressure.rawValue} -> ${runningPressure.rawValue} PSI`,
            status: 'PASS',
        });
    }

    return {
        allFields,
        bookingFields,
        technicianFields,
        postServiceFields,
        onSiteMeasurementFields,
        comparisons,
    };
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        READOUT_FIELD_KEYS,
        POST_SERVICE_FIELD_KEYS,
        ON_SITE_FIELD_KEYS,
        formatFieldValue,
        normalizeCustomFieldsForReport,
    };
}

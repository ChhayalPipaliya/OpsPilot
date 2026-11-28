import { query } from '../config/db';
import { ValidationError } from './errors';

export interface ValidateCustomFieldsOptions {
    rejectUnknownKeys?: boolean;
    newKeysOnly?: string[];
    allowPartial?: boolean;
    stage?: string | null;
}

export const validateCustomFieldsData = async (
    organizationId: string,
    serviceId: string | null | undefined,
    customFieldsData: Record<string, any> = {},
    options: ValidateCustomFieldsOptions = {}
): Promise<Record<string, any>> => {
    if (!customFieldsData || typeof customFieldsData !== 'object') {
        customFieldsData = {};
    }

    const orgResult = await query(
        `SELECT business_type_id FROM organizations WHERE id = $1`,
        [organizationId]
    );
    if (orgResult.rows.length === 0) {
        throw new ValidationError('Organization not found.');
    }
    const businessTypeId = orgResult.rows[0].business_type_id;
    const fieldsResult = await query(
        `SELECT cf.id, cf.key, cf.name, cf.field_type, cf.is_required, cf.options,
            cf.field_stage, cf.default_value
        FROM custom_fields cf
        WHERE cf.business_type_id = $2
            AND (cf.service_id = $1 OR cf.service_id IS NULL)
        ORDER BY cf.sort_order ASC`,
        [serviceId, businessTypeId]
    );

    const fieldDefs = fieldsResult.rows;
    const allowedKeys = new Set(fieldDefs.map((f: any) => f.key));
    const errors: Record<string, string> = {};

    if (options.rejectUnknownKeys) {
        const keysToCheck = options.newKeysOnly && Array.isArray(options.newKeysOnly)
            ? options.newKeysOnly
            : Object.keys(customFieldsData);
        const unknownKeys = keysToCheck.filter((k) => !allowedKeys.has(k));
        if (unknownKeys.length > 0) {
            throw new ValidationError(
                `Unknown or unauthorized custom field key(s): ${unknownKeys.join(', ')}`
            );
        }
    }

    const validated: Record<string, any> = { ...customFieldsData };
    const stage = options.stage || (options.allowPartial ? null : 'REQUEST');

    for (const field of fieldDefs) {
        const val = customFieldsData[field.key];
        const isPresent = val !== undefined && val !== null && String(val).trim() !== '';

        let isEffectiveRequired = false;
        if (!options.allowPartial && field.is_required) {
            if (!stage || stage === 'ALL') {
                isEffectiveRequired = true;
            } else if (stage === 'REQUEST' && (field.field_stage === 'REQUEST' || !field.field_stage)) {
                isEffectiveRequired = true;
            } else if (stage === 'POST_SERVICE' && field.field_stage === 'POST_SERVICE') {
                isEffectiveRequired = true;
            } else if (stage === 'TECHNICIAN' && field.field_stage === 'TECHNICIAN') {
                isEffectiveRequired = true;
            }
        }

        if (isEffectiveRequired && !isPresent) {
            errors[field.key] = `${field.name} is required.`;
            continue;
        }

        if (!isPresent) continue;
        switch (field.field_type) {
            case 'number': {
                const num = Number(val);
                if (isNaN(num) || typeof val === 'boolean') {
                    errors[field.key] = `${field.name} must be a valid number.`;
                } else {
                    validated[field.key] = num;
                }
                break;
            }

            case 'decimal': {
                const dec = parseFloat(val);
                if (isNaN(dec) || typeof val === 'boolean') {
                    errors[field.key] = `${field.name} must be a valid decimal number.`;
                } else {
                    validated[field.key] = dec;
                }
                break;
            }

            case 'boolean': {
                if (typeof val === 'boolean') {
                    validated[field.key] = val;
                } else if (val === 'true' || val === true) {
                    validated[field.key] = true;
                } else if (val === 'false' || val === false) {
                    validated[field.key] = false;
                } else {
                    errors[field.key] = `${field.name} must be true or false.`;
                }
                break;
            }

            case 'select': {
                const allowedOptions = Array.isArray(field.options) ? field.options : [];
                if (allowedOptions.length > 0 && !allowedOptions.includes(String(val))) {
                    errors[field.key] = `${field.name} must be one of: ${allowedOptions.join(', ')}`;
                } else {
                    validated[field.key] = String(val);
                }
                break;
            }

            case 'multi_select': {
                const allowedOptions = Array.isArray(field.options) ? field.options : [];
                if (!Array.isArray(val)) {
                    errors[field.key] = `${field.name} must be an array of selected options.`;
                } else {
                    const invalid = val.filter((item) => !allowedOptions.includes(item));
                    if (invalid.length > 0) {
                        errors[field.key] = `Invalid option(s) in ${field.name}: ${invalid.join(', ')}`;
                    } else {
                        validated[field.key] = val;
                    }
                }
                break;
            }

            case 'date': {
                const d = new Date(val);
                if (isNaN(d.getTime())) {
                    errors[field.key] = `${field.name} must be a valid date.`;
                }
                break;
            }

            case 'email': {
                const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
                if (!emailRegex.test(String(val))) {
                    errors[field.key] = `${field.name} must be a valid email address.`;
                }
                break;
            }

            case 'phone': {
                const phoneClean = String(val).replace(/[\s\-()]/g, '');
                if (phoneClean.length < 7 || phoneClean.length > 15) {
                    errors[field.key] = `${field.name} must be a valid phone number.`;
                }
                break;
            }

            default:
                validated[field.key] = String(val);
        }
    }

    if (Object.keys(errors).length > 0) {
        const firstMessage = Object.values(errors)[0] || 'Dynamic custom field validation failed.';
        const err = new ValidationError(firstMessage);
        (err as any).details = errors;
        throw err;
    }
    return validated;
};

export const validatePostServiceFields = async (
    organizationId: string,
    serviceId: string | null | undefined,
    customFieldsData: Record<string, any> = {}
): Promise<{ isValid: boolean; validated?: Record<string, any>; errors?: Record<string, string> }> => {
    if (!customFieldsData || typeof customFieldsData !== 'object') {
        customFieldsData = {};
    }

    const orgResult = await query(
        `SELECT business_type_id FROM organizations WHERE id = $1`,
        [organizationId]
    );
    if (orgResult.rows.length === 0) {
        throw new ValidationError('Organization not found.');
    }

    const businessTypeId = orgResult.rows[0].business_type_id;
    const fieldsResult = await query(
        `SELECT cf.id, cf.key, cf.name, cf.field_type, cf.is_required, cf.options,
            cf.field_stage, cf.default_value
        FROM custom_fields cf
        WHERE cf.business_type_id = $2
            AND (cf.service_id = $1 OR cf.service_id IS NULL)
            AND cf.field_stage = 'POST_SERVICE'
        ORDER BY cf.sort_order ASC`,
        [serviceId, businessTypeId]
    );

    const postServiceDefs = fieldsResult.rows;
    if (postServiceDefs.length === 0) {
        return { isValid: true, errors: {} };
    }

    const errors: Record<string, string> = {};
    const validated: Record<string, any> = {};

    for (const field of postServiceDefs) {
        const val = customFieldsData[field.key];
        const isPresent = val !== undefined && val !== null && String(val).trim() !== '';

        if (field.is_required && !isPresent) {
            errors[field.key] = `Post-service readings are incomplete. Please enter ${field.name} before completing this job.`;
            continue;
        }

        if (!isPresent) continue;
        switch (field.field_type) {
            case 'number': {
                const num = Number(val);
                if (isNaN(num) || typeof val === 'boolean') {
                    errors[field.key] = `Invalid numeric post-service reading for ${field.name}.`;
                } else {
                    validated[field.key] = num;
                }
                break;
            }

            case 'decimal': {
                const dec = parseFloat(val);
                if (isNaN(dec) || typeof val === 'boolean') {
                    errors[field.key] = `Invalid decimal post-service reading for ${field.name}.`;
                } else {
                    validated[field.key] = dec;
                }
                break;
            }

            case 'select': {
                const allowedOptions = Array.isArray(field.options) ? field.options : [];
                if (allowedOptions.length > 0 && !allowedOptions.includes(String(val))) {
                    errors[field.key] = `Invalid option for ${field.name}: must be one of: ${allowedOptions.join(', ')}`;
                } else {
                    validated[field.key] = String(val);
                }
                break;
            }

            default:
                validated[field.key] = String(val);
        }
    }

    if (Object.keys(errors).length > 0) {
        const firstMessage = Object.values(errors)[0] || 'Post-service readings validation failed.';
        const err = new ValidationError(firstMessage);
        (err as any).details = errors;
        throw err;
    }

    return { isValid: true, validated };
};

if (typeof module !== 'undefined' && module.exports) {
    module.exports = { validateCustomFieldsData, validatePostServiceFields };
}

const { query } = require('../config/db');
const { ValidationError, NotFoundError } = require('../utils/errors');
const logger = require('../utils/logger');
const fieldValidator = require('../utils/fieldValidator');

function handleTdsCheck(step, ctx) {
    const config = step.configuration || {};
    const data = ctx.customFieldsData || {};
    const fieldDefs = ctx.customFields || [];

    let targetKeys = config.required_fields || config.fields;
    if (!targetKeys || !Array.isArray(targetKeys) || targetKeys.length === 0) {
        const discovered = fieldDefs.filter(f =>
            f.key.toLowerCase().includes('tds') ||
            (f.name && f.name.toLowerCase().includes('tds'))
        ).map(f => f.key);
        const defaults = ['tds_level', 'input_tds', 'output_tds'];
        targetKeys = Array.from(new Set([...discovered, ...defaults]));
    }

    const readings = {};
    const missingKeys = [];
    const invalidKeys = [];

    const strictlyRequiredKeys = config.required_fields ||
        fieldDefs.filter(f => f.is_required && targetKeys.includes(f.key)).map(f => f.key);

    for (const key of targetKeys) {
        const val = data[key];
        if (val !== undefined && val !== null && String(val).trim() !== '') {
            const num = Number(val);
            if (isNaN(num) || typeof val === 'boolean') {
                invalidKeys.push(key);
            } else {
                readings[key] = num;
            }
        } else if (strictlyRequiredKeys.includes(key)) {
            missingKeys.push(key);
        }
    }

    if (strictlyRequiredKeys.length === 0 && Object.keys(readings).length === 0 && invalidKeys.length === 0) {
        const anyTds = Object.keys(data).find(k =>
            k.toLowerCase().includes('tds') && data[k] !== undefined && data[k] !== null && String(data[k]).trim() !== ''
        );
        if (!anyTds) {
            missingKeys.push('tds_reading');
        }
    }

    if (invalidKeys.length > 0) {
        return {
            isCompleted: false,
            status: 'FAIL',
            reason: `Invalid numeric value for TDS field(s): ${invalidKeys.join(', ')}`,
            details: { readings, invalidKeys, missingKeys },
        };
    }

    if (missingKeys.length > 0) {
        return {
            isCompleted: false,
            status: 'INCOMPLETE',
            reason: `Missing required TDS measurement(s): ${missingKeys.join(', ')}`,
            details: { readings, missingKeys },
        };
    }

    if (config.max_output_tds !== undefined && readings.output_tds !== undefined) {
        if (readings.output_tds > config.max_output_tds) {
            return {
                isCompleted: false,
                status: 'FAIL',
                reason: `Output TDS (${readings.output_tds} ppm) exceeds maximum limit of ${config.max_output_tds} ppm`,
                details: { readings, maxAllowed: config.max_output_tds },
            };
        }
    }

    return {
        isCompleted: true,
        status: 'PASS',
        details: { readings, verified: true },
    };
}

function handlePressureCheck(step, ctx) {
    const config = step.configuration || {};
    const data = ctx.customFieldsData || {};
    const fieldDefs = ctx.customFields || [];

    let targetKeys = config.required_fields || config.fields;
    if (!targetKeys || !Array.isArray(targetKeys) || targetKeys.length === 0) {
        const discovered = fieldDefs.filter(f =>
            f.key.toLowerCase().includes('pressure') ||
            (f.name && f.name.toLowerCase().includes('pressure'))
        ).map(f => f.key);
        const defaults = ['current_pressure', 'required_pressure', 'target_pressure', 'standing_pressure', 'running_pressure', 'pressure', 'final_pressure', 'final_running_pressure', 'standing_pressure_psi'];
        targetKeys = Array.from(new Set([...discovered, ...defaults]));
    }

    const readings = {};
    const missingKeys = [];
    const invalidKeys = [];

    const strictlyRequiredKeys = config.required_fields || fieldDefs.filter(f => f.is_required && f.field_stage !== 'POST_SERVICE' && targetKeys.includes(f.key)).map(f => f.key);

    for (const key of targetKeys) {
        const val = data[key];
        if (val !== undefined && val !== null && String(val).trim() !== '') {
            let num = Number(val);
            if (isNaN(num) && typeof val === 'string') {
                const match = val.match(/^([0-9]+(?:\.[0-9]+)?)/);
                if (match) num = Number(match[1]);
            }
            if (isNaN(num) || typeof val === 'boolean') {
                invalidKeys.push(key);
            } else {
                readings[key] = num;
            }
        } else if (strictlyRequiredKeys.includes(key)) {
            missingKeys.push(key);
        }
    }

    if (strictlyRequiredKeys.length === 0 && Object.keys(readings).length === 0 && invalidKeys.length === 0) {
        const anyPressure = Object.keys(data).find(k =>
            k.toLowerCase().includes('pressure') && data[k] !== undefined && data[k] !== null && String(data[k]).trim() !== ''
        );
        if (!anyPressure) {
            missingKeys.push('pressure_reading');
        }
    }

    if (invalidKeys.length > 0) {
        return {
            isCompleted: false,
            status: 'FAIL',
            reason: `Invalid numeric value for pressure field(s): ${invalidKeys.join(', ')}`,
            details: { readings, invalidKeys, missingKeys },
        };
    }

    if (missingKeys.length > 0) {
        return {
            isCompleted: false,
            status: 'INCOMPLETE',
            reason: `Missing required pressure measurement(s): ${missingKeys.join(', ')}`,
            details: { readings, missingKeys },
        };
    }

    if (config.min_pressure !== undefined) {
        const primary = readings.current_pressure !== undefined ? readings.current_pressure : Object.values(readings)[0];
        if (primary < config.min_pressure) {
            return {
                isCompleted: false,
                status: 'FAIL',
                reason: `Pressure (${primary}) below minimum required threshold of ${config.min_pressure}`,
                details: { readings, minRequired: config.min_pressure },
            };
        }
    }

    if (config.max_pressure !== undefined) {
        const primary = readings.current_pressure !== undefined ? readings.current_pressure : Object.values(readings)[0];
        if (primary > config.max_pressure) {
            return {
                isCompleted: false,
                status: 'FAIL',
                reason: `Pressure (${primary}) exceeds maximum allowed threshold of ${config.max_pressure}`,
                details: { readings, maxAllowed: config.max_pressure },
            };
        }
    }

    return {
        isCompleted: true,
        status: 'PASS',
        details: { readings, verified: true },
    };
}

function handleSafetyTest(step, ctx) {
    const config = step.configuration || {};
    const data = ctx.customFieldsData || {};
    const fieldDefs = ctx.customFields || [];

    let targetKeys = config.required_fields || config.fields;
    if (!targetKeys || !Array.isArray(targetKeys) || targetKeys.length === 0) {
        const discovered = fieldDefs.filter(f =>
            f.key.toLowerCase().includes('safety') ||
            f.key.toLowerCase().includes('resistance') ||
            f.key.toLowerCase().includes('earth') ||
            f.key.toLowerCase().includes('voltage') ||
            (f.name && (f.name.toLowerCase().includes('safety') || f.name.toLowerCase().includes('earth')))
        ).map(f => f.key);
        const defaults = ['safety_status', 'safety_result', 'inspection_result', 'earth_resistance', 'voltage', 'safety_check_required', 'final_safety_status', 'final_voltage', 'voc_compliance_passed'];
        targetKeys = Array.from(new Set([...discovered, ...defaults]));
    }

    const readings = {};
    const missingKeys = [];
    const strictlyRequiredKeys = config.required_fields || fieldDefs.filter(f => f.is_required && f.field_stage !== 'POST_SERVICE' && targetKeys.includes(f.key)).map(f => f.key);

    let hasExplicitFail = false;
    let failReason = null;

    for (const [key, val] of Object.entries(data)) {
        if (val !== undefined && val !== null) {
            const strVal = String(val).trim().toUpperCase();
            if (['FAIL', 'FAILED', 'REJECTED', 'UNSAFE', 'DANGER'].includes(strVal) || (key.toLowerCase().includes('safety') && val === false)) {
                hasExplicitFail = true;
                failReason = `Safety inspection explicitly failed on ${key}: ${val}`;
                break;
            }
        }
    }

    if (hasExplicitFail) {
        return {
            isCompleted: false,
            status: 'FAIL',
            reason: failReason || 'Safety test inspection failed.',
            details: { readings, failed: true },
        };
    }

    for (const key of targetKeys) {
        const val = data[key];
        if (val !== undefined && val !== null && String(val).trim() !== '') {
            readings[key] = val;
        } else if (strictlyRequiredKeys.includes(key)) {
            missingKeys.push(key);
        }
    }

    if (strictlyRequiredKeys.length === 0 && Object.keys(readings).length === 0) {
        const anySafety = Object.keys(data).find(k =>
            (k.toLowerCase().includes('safety') || k.toLowerCase().includes('earth') || k.toLowerCase().includes('voltage')) &&
            data[k] !== undefined &&
            data[k] !== null &&
            String(data[k]).trim() !== ''
        );
        if (!anySafety) {
            missingKeys.push('safety_test_result');
        }
    }

    if (missingKeys.length > 0) {
        return {
            isCompleted: false,
            status: 'INCOMPLETE',
            reason: `Missing required safety verification input: ${missingKeys.join(', ')}`,
            details: { readings, missingKeys },
        };
    }

    if (config.max_earth_resistance !== undefined && readings.earth_resistance !== undefined) {
        const r = Number(readings.earth_resistance);
        if (!isNaN(r) && r > config.max_earth_resistance) {
            return {
                isCompleted: false,
                status: 'FAIL',
                reason: `Earth resistance (${r} ohms) exceeds safety limit of ${config.max_earth_resistance} ohms.`,
                details: { readings, maxAllowed: config.max_earth_resistance },
            };
        }
    }

    return {
        isCompleted: true,
        status: 'PASS',
        details: { readings, verified: true },
    };
}

const STEP_HANDLERS = {
    request: (step, ctx) => ({
        isCompleted: true,
        status: 'PASS',
        details: { requested: true },
    }),

    scheduling: (step, ctx) => ({
        isCompleted: true,
        status: 'PASS',
        details: { scheduled: true },
    }),

    assignment: (step, ctx) => {
        const isAssigned = !!ctx.job.technician_id;
        return {
            isCompleted: isAssigned,
            status: isAssigned ? 'PASS' : 'INCOMPLETE',
            details: { assigned: isAssigned, technicianId: ctx.job.technician_id },
        };
    },

    technician_arrival: (step, ctx) => {
        const isArrived = ctx.hasArrivalEvent || ['ON_SITE', 'IN_PROGRESS', 'AWAITING_CUSTOMER', 'COMPLETED'].includes(ctx.job.status);
        return {
            isCompleted: isArrived,
            status: isArrived ? 'PASS' : 'INCOMPLETE',
            details: {
                hasLocation: ctx.hasArrivalEvent,
                lastLocation: ctx.locRes.rows[0] || null,
            },
        };
    },

    before_photo: (step, ctx) => {
        const config = step.configuration || {};
        const minBefore = config.min_photos !== undefined ? config.min_photos : (step.is_required ? 1 : 0);
        const currentBefore = ctx.mediaCounts['BEFORE'] || 0;
        const isCompleted = currentBefore >= minBefore;
        return {
            isCompleted,
            status: isCompleted ? 'PASS' : 'INCOMPLETE',
            details: { current: currentBefore, required: minBefore },
        };
    },

    diagnosis: (step, ctx) => {
        const hasDiag = !!(ctx.executionRecord && ctx.executionRecord.diagnosis && ctx.executionRecord.diagnosis.trim().length > 0);
        return {
            isCompleted: hasDiag,
            status: hasDiag ? 'PASS' : 'INCOMPLETE',
            details: { present: hasDiag },
        };
    },

    work: (step, ctx) => {
        const hasWork = !!(ctx.executionRecord && ctx.executionRecord.work_performed && ctx.executionRecord.work_performed.trim().length > 0);
        return {
            isCompleted: hasWork,
            status: hasWork ? 'PASS' : 'INCOMPLETE',
            details: { present: hasWork },
        };
    },

    parts: (step, ctx) => {
        const config = step.configuration || {};
        const minParts = config.min_parts || 0;
        const isCompleted = ctx.partsCount >= minParts;
        return {
            isCompleted,
            status: isCompleted ? 'PASS' : 'INCOMPLETE',
            details: { count: ctx.partsCount, required: minParts },
        };
    },

    after_photo: (step, ctx) => {
        const config = step.configuration || {};
        const minAfter = config.min_photos !== undefined ? config.min_photos : (step.is_required ? 1 : 0);
        const currentAfter = ctx.mediaCounts['AFTER'] || 0;
        const isCompleted = currentAfter >= minAfter;
        return {
            isCompleted,
            status: isCompleted ? 'PASS' : 'INCOMPLETE',
            details: { current: currentAfter, required: minAfter },
        };
    },

    customer_approval: (step, ctx) => {
        return {
            isCompleted: ctx.isCustomerApproved,
            status: ctx.isCustomerApproved ? 'PASS' : 'INCOMPLETE',
            details: {
                approved: ctx.isCustomerApproved,
                status: ctx.approvalRecord?.status || 'NOT_REQUESTED',
            },
        };
    },

    otp_verification: (step, ctx) => {
        return {
            isCompleted: ctx.isCustomerApproved,
            status: ctx.isCustomerApproved ? 'PASS' : 'INCOMPLETE',
            details: {
                approved: ctx.isCustomerApproved,
                status: ctx.approvalRecord?.status || 'NOT_REQUESTED',
            },
        };
    },

    completion: (step, ctx) => {
        const isCompleted = ctx.job.status === 'COMPLETED';
        return {
            isCompleted,
            status: isCompleted ? 'PASS' : 'INCOMPLETE',
            details: { status: ctx.job.status },
        };
    },

    tds_check: (step, ctx) => handleTdsCheck(step, ctx),
    pressure_check: (step, ctx) => handlePressureCheck(step, ctx),
    safety_test: (step, ctx) => handleSafetyTest(step, ctx),
};

class WorkflowExecutionService {
    async getWorkflowForJob({ organizationId, jobId }) {
        const jobRes = await query(
            `SELECT j.id, j.organization_id, j.service_id, j.status, j.technician_id,
                j.custom_fields_data, o.business_type_id
            FROM jobs j
            JOIN organizations o ON o.id = j.organization_id
            WHERE j.id = $1 AND j.organization_id = $2`,
            [jobId, organizationId]
        );

        if (jobRes.rows.length === 0) {
            throw new NotFoundError('Job not found.');
        }

        const job = jobRes.rows[0];
        let tplRes = null;
        if (job.service_id) {
            tplRes = await query(
                `SELECT id, name FROM workflow_templates
                WHERE service_id = $1 AND is_active = true
                ORDER BY version DESC LIMIT 1`,
                [job.service_id]
            );
        }

        if (!tplRes || tplRes.rows.length === 0) {
            tplRes = await query(
                `SELECT id, name FROM workflow_templates
                WHERE business_type_id = $1 AND is_active = true
                ORDER BY is_default DESC, version DESC LIMIT 1`,
                [job.business_type_id]
            );
        }

        let steps = [];
        if (tplRes && tplRes.rows.length > 0) {
            const templateId = tplRes.rows[0].id;
            const stepsRes = await query(
                `SELECT id, step_key, step_name, step_type, sort_order, is_required, configuration
                FROM workflow_steps
                WHERE workflow_template_id = $1
                ORDER BY sort_order ASC`,
                [templateId]
            );
            steps = stepsRes.rows;
        }

        if (steps.length === 0) {
            steps = [
                { step_key: 'assignment', step_name: 'Technician Assignment', step_type: 'assignment', is_required: true },
                { step_key: 'technician_arrival', step_name: 'Technician Arrival', step_type: 'technician_arrival', is_required: true },
                { step_key: 'before_photo', step_name: 'Before Evidence', step_type: 'before_photo', is_required: true, configuration: { min_photos: 1 } },
                { step_key: 'diagnosis', step_name: 'System Diagnosis', step_type: 'diagnosis', is_required: true },
                { step_key: 'work', step_name: 'Work Performed', step_type: 'work', is_required: true },
                { step_key: 'after_photo', step_name: 'After Evidence', step_type: 'after_photo', is_required: true, configuration: { min_photos: 1 } },
                { step_key: 'customer_approval', step_name: 'Customer Approval & OTP', step_type: 'customer_approval', is_required: true },
                { step_key: 'completion', step_name: 'Job Completion', step_type: 'completion', is_required: true },
            ];
        }

        let customFields = [];
        if (job.business_type_id) {
            const cfRes = await query(
                `SELECT cf.id, cf.key, cf.name, cf.field_type, cf.is_required, cf.options,
                    cf.default_value, cf.sort_order, cf.service_id, cf.field_stage
                FROM custom_fields cf
                WHERE cf.business_type_id = $1
                    AND (cf.service_id = $2 OR cf.service_id IS NULL)
                ORDER BY cf.sort_order ASC, cf.id ASC`,
                [job.business_type_id, job.service_id || null]
            );
            customFields = cfRes.rows;
        }

        return { job, steps, customFields };
    }

    async getExecutionProgress({ organizationId, jobId }) {
        const { job, steps, customFields } = await this.getWorkflowForJob({ organizationId, jobId });

        const [locRes, mediaRes, execRes, partsRes, approvalRes] = await Promise.all([
            query(
                `SELECT event_type, latitude, longitude, captured_at FROM job_location_events
                WHERE job_id = $1 AND organization_id = $2
                ORDER BY captured_at DESC`,
                [jobId, organizationId]
            ),
            query(
                `SELECT stage, COUNT(*)::int as count FROM job_media
                WHERE job_id = $1 AND organization_id = $2
                GROUP BY stage`,
                [jobId, organizationId]
            ),
            query(
                `SELECT * FROM job_execution_records
                WHERE job_id = $1 AND organization_id = $2`,
                [jobId, organizationId]
            ),
            query(
                `SELECT COUNT(*)::int as count FROM job_parts_used
                WHERE job_id = $1 AND organization_id = $2`,
                [jobId, organizationId]
            ),
            query(
                `SELECT status, approved_at FROM job_customer_approvals
                WHERE job_id = $1 AND organization_id = $2`,
                [jobId, organizationId]
            ),
        ]);

        const mediaCounts = {};
        for (const row of mediaRes.rows) {
            mediaCounts[row.stage] = parseInt(row.count, 10);
        }

        const hasArrivalEvent = locRes.rows.some(
            (ev) => ev.event_type === 'ARRIVAL' || ev.event_type === 'ON_SITE'
        );
        const executionRecord = execRes.rows[0] || null;
        const partsCount = parseInt(partsRes.rows[0]?.count || 0, 10);
        const isCustomerApproved = approvalRes.rows[0]?.status === 'APPROVED';

        const context = {
            organizationId,
            jobId,
            job,
            customFields: customFields || [],
            customFieldsData: job.custom_fields_data || {},
            hasArrivalEvent,
            executionRecord,
            partsCount,
            isCustomerApproved,
            approvalRecord: approvalRes.rows[0] || null,
            locRes,
            mediaRes,
            mediaCounts,
        };

        const completedSteps = [];
        const missingRequiredSteps = [];
        const stepDetails = {};

        for (const step of steps) {
            let handlerKey = step.step_type;
            if (['tds_check', 'pressure_check', 'safety_test'].includes(step.step_key)) {
                handlerKey = step.step_key;
            } else if (!STEP_HANDLERS[handlerKey] && STEP_HANDLERS[step.step_key]) {
                handlerKey = step.step_key;
            }

            let stepResult = null;
            if (handlerKey && STEP_HANDLERS[handlerKey]) {
                stepResult = STEP_HANDLERS[handlerKey](step, context);
            } else {
                stepResult = {
                    isCompleted: false,
                    status: 'UNSUPPORTED_STEP',
                    unsupported: true,
                    reason: `Unsupported workflow step type: ${step.step_type || step.step_key}`,
                    details: { unsupported: true, type: step.step_type, key: step.step_key },
                };
            }

            stepDetails[step.step_key] = {
                ...(stepResult.details || {}),
                status: stepResult.status,
                reason: stepResult.reason || null,
            };

            if (stepResult.isCompleted) {
                completedSteps.push(step.step_key);
            } else if (step.is_required) {
                missingRequiredSteps.push(step.step_key);
            }
        }

        let currentStep = 'COMPLETED';
        for (const step of steps) {
            if (!completedSteps.includes(step.step_key)) {
                currentStep = step.step_key;
                break;
            }
        }

        const requiredPostServiceFields = (customFields || []).filter(
            (cf) => cf.field_stage === 'POST_SERVICE' && cf.is_required
        );
        const missingPostServiceFields = [];
        for (const cf of requiredPostServiceFields) {
            const val = (job.custom_fields_data || {})[cf.key];
            if (val === undefined || val === null || String(val).trim() === '') {
                missingPostServiceFields.push({ key: cf.key, name: cf.name || cf.key });
            }
        }

        const canComplete = missingRequiredSteps.filter((k) => k !== 'completion').length === 0 && missingPostServiceFields.length === 0;
        return {jobId, status: job.status, currentStep, completedSteps, missingRequiredSteps, missingPostServiceFields, canComplete, stepDetails, steps };
    }

    async validateCompletion({ organizationId, jobId }) {
        const progress = await this.getExecutionProgress({ organizationId, jobId });
        const outstanding = progress.missingRequiredSteps.filter((step) => step !== 'completion');

        if (outstanding.length > 0) {
            const stepNames = progress.steps
                .filter((s) => outstanding.includes(s.step_key))
                .map((s) => s.step_name || s.step_key)
                .join(', ');

            throw new ValidationError(
                `Cannot complete job. Missing required workflow step(s): ${stepNames}.`
            );
        }

        const { job } = await this.getWorkflowForJob({ organizationId, jobId });
        await fieldValidator.validatePostServiceFields(
            organizationId,
            job.service_id,
            job.custom_fields_data || {}
        );

        return true;
    }
}

module.exports = new WorkflowExecutionService();
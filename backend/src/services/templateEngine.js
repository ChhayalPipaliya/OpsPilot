const ALLOWED_VARIABLES = new Set(['customer.name', 'customer.phone', 'customer.email', 'business.name', 'service.name', 'job.number', 'job.scheduled_date',
    'job.scheduled_time', 'technician.name', 'invoice.number', 'invoice.amount_due', 'payment.receipt_number', 'payment.amount', 'asset.name',
    'warranty.expiry_date', 'amc.expiry_date', 'amc.visits_remaining', 'service_report.url',
]);

const VARIABLE_REGEX = /\{\{\s*([a-zA-Z0-9_.]+)\s*\}\}/g;
const extractVariables = (text) => {
    if (!text || typeof text !== 'string') return [];
    const matches = [];
    let match;
    const regex = new RegExp(VARIABLE_REGEX.source, 'g');
    while ((match = regex.exec(text)) !== null) {
        matches.push(match[1].trim());
    }
    return [...new Set(matches)];
};

const validateTemplate = ({ channel, subject, body }) => {
    const errors = [];

    if (!body || typeof body !== 'string' || body.trim().length === 0) {
        errors.push('Template body is required.');
        return { valid: false, errors, variables: [] };
    }

    if (channel === 'EMAIL' && (!subject || typeof subject !== 'string' || subject.trim().length === 0)) {
        errors.push('Email templates require a non-empty subject.');
    }

    const allText = `${subject || ''} ${body}`;
    const foundVars = extractVariables(allText);

    const disallowed = foundVars.filter((v) => !ALLOWED_VARIABLES.has(v));
    if (disallowed.length > 0) {
        errors.push(`Unsupported variables detected: ${disallowed.join(', ')}. Only allowlisted variables may be used.`);
    }

    if (channel === 'SMS') {
        if (body.length > 320) {
            errors.push('SMS template exceeds maximum permissible length (320 characters).');
        }
    }

    return {
        valid: errors.length === 0,
        errors,
        variables: foundVars,
    };
};

const resolvePath = (context, path) => {
    if (!context || typeof context !== 'object') return '';
    const parts = path.split('.');
    let current = context;
    for (const part of parts) {
        if (current === null || current === undefined || typeof current !== 'object') {
            return '';
        }
        current = current[part];
    }
    if (current === null || current === undefined) return '';
    return String(current);
};

const renderString = (template, context = {}) => {
    if (!template || typeof template !== 'string') return '';
    return template.replace(VARIABLE_REGEX, (match, varName) => {
        const trimmed = varName.trim();
        if (!ALLOWED_VARIABLES.has(trimmed)) {
            return '';
        }
        const val = resolvePath(context, trimmed);
        return val !== undefined && val !== null ? val : '';
    });
};

const renderTemplate = (template, context = {}) => {
    return {
        subject: template.subject ? renderString(template.subject, context) : '',
        body: renderString(template.body, context),
    };
};

module.exports = { ALLOWED_VARIABLES: Array.from(ALLOWED_VARIABLES), extractVariables, validateTemplate, renderString, renderTemplate };
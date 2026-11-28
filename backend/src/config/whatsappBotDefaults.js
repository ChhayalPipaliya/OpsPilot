const { ValidationError } = require('../utils/errors');
const { BUSINESS_BOOKING_FIELDS } = require('./whatsappBookingFields');

const ALLOWED_LANGUAGES = new Set(['en', 'gu', 'hi']);

const SAMPLE_BOT_CONFIGS = {
    ac_hvac: {
        greetingMessage: 'Welcome to our AC & HVAC Service Desk! How can we keep your space cool today?',
        handoffMessage: 'Connecting you to our HVAC specialist. We will reply shortly.',
        businessHours: { start: '09:00', end: '20:00', days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] },
        supportedLanguages: ['en', 'gu', 'hi'],
        bookingPolicy: 'Technician visit confirmed based on slot availability. Inspection charges apply if repair is declined.',
        cancellationPolicy: 'Free cancellation or rescheduling up to 2 hours before the scheduled slot.',
        requiredFields: BUSINESS_BOOKING_FIELDS.ac_hvac.map((f) => f.key),
        optionalFields: ['floor_number', 'parking_notes'],
        faqs: [
            { question: 'gas refill cost', answer: 'AC gas refilling starts from ₹2,499 depending on tonnage and refrigerant type.' },
            { question: 'warranty on repair', answer: 'All AC repairs carry a 30-day service warranty.' },
        ],
    },
    solar: {
        greetingMessage: 'Welcome to our Solar Energy Desk! Ask us about rooftop solar cleaning, inverter repair, or installation.',
        handoffMessage: 'Connecting you to our Solar engineer. Please hold on.',
        businessHours: { start: '09:00', end: '18:30', days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] },
        supportedLanguages: ['en', 'gu', 'hi'],
        bookingPolicy: 'Site survey or maintenance slots are scheduled during daylight hours.',
        cancellationPolicy: 'Reschedule or cancel free of charge up to 4 hours before visit.',
        requiredFields: BUSINESS_BOOKING_FIELDS.solar.map((f) => f.key),
        optionalFields: ['inverter_brand'],
        faqs: [
            { question: 'panel cleaning frequency', answer: 'We recommend solar panel cleaning every 15–30 days for optimal generation.' },
        ],
    },
    ro_water_purifier: {
        greetingMessage: 'Welcome to our RO Water Purifier Support! Need filter change, TDS check, or repair?',
        handoffMessage: 'Connecting you to our RO technician.',
        businessHours: { start: '09:00', end: '19:30', days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] },
        supportedLanguages: ['en', 'gu', 'hi'],
        bookingPolicy: 'Genuine spare parts and TDS testing included in standard service visits.',
        cancellationPolicy: 'Free cancellation up to 2 hours prior to visit.',
        requiredFields: BUSINESS_BOOKING_FIELDS.ro_water_purifier.map((f) => f.key),
        optionalFields: ['tds_reading'],
        faqs: [
            { question: 'filter change interval', answer: 'Sediment and carbon filters should be replaced every 6–12 months.' },
        ],
    },
    cctv_security: {
        greetingMessage: 'Welcome to our CCTV & Security Systems Desk! Book camera installation, DVR setup, or maintenance.',
        handoffMessage: 'Connecting you to our Security Systems engineer.',
        businessHours: { start: '09:30', end: '19:00', days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] },
        supportedLanguages: ['en', 'gu', 'hi'],
        bookingPolicy: 'Installation bookings include cabling assessment and mobile app viewing setup.',
        cancellationPolicy: 'Cancel or reschedule up to 3 hours before appointment.',
        requiredFields: BUSINESS_BOOKING_FIELDS.cctv_security.map((f) => f.key),
        optionalFields: ['dvr_channels'],
        faqs: [
            { question: 'mobile view setup', answer: 'Yes, our technician configures mobile app remote viewing during installation.' },
        ],
    },
    appliance_repair: {
        greetingMessage: 'Welcome to our Home Appliance Repair Desk! We service washing machines, refrigerators, microwaves, and more.',
        handoffMessage: 'Connecting you to our Appliance Repair coordinator.',
        businessHours: { start: '09:00', end: '20:00', days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] },
        supportedLanguages: ['en', 'gu', 'hi'],
        bookingPolicy: 'Doorstep diagnosis with upfront estimate before spare part replacement.',
        cancellationPolicy: 'Free cancellation up to 2 hours before arrival.',
        requiredFields: BUSINESS_BOOKING_FIELDS.appliance_repair.map((f) => f.key),
        optionalFields: ['warranty_status'],
        faqs: [
            { question: 'spare parts warranty', answer: 'Replaced OEM spare parts include a 90-day warranty.' },
        ],
    },
    plumbing: {
        greetingMessage: 'Welcome to our Plumbing Services Desk! Report leaks, blockages, or fixture installations.',
        handoffMessage: 'Connecting you to our Plumbing dispatch team.',
        businessHours: { start: '08:00', end: '20:00', days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] },
        supportedLanguages: ['en', 'gu', 'hi'],
        bookingPolicy: 'Emergency leakages are prioritized for earliest available slot.',
        cancellationPolicy: 'Free cancellation up to 1 hour before scheduled visit.',
        requiredFields: BUSINESS_BOOKING_FIELDS.plumbing.map((f) => f.key),
        optionalFields: ['urgency'],
        faqs: [
            { question: 'emergency leak', answer: 'Reply "Book plumbing" with your address for priority dispatch.' },
        ],
    },
    electrical: {
        greetingMessage: 'Welcome to our Electrical Services Desk! Book certified electricians for wiring, MCB, or appliance points.',
        handoffMessage: 'Connecting you to our Electrical support desk.',
        businessHours: { start: '08:30', end: '20:00', days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] },
        supportedLanguages: ['en', 'gu', 'hi'],
        bookingPolicy: 'All electrical work is performed by licensed technicians following safety standards.',
        cancellationPolicy: 'Free cancellation up to 2 hours before slot.',
        requiredFields: BUSINESS_BOOKING_FIELDS.electrical.map((f) => f.key),
        optionalFields: ['phase_type'],
        faqs: [
            { question: 'mcb tripping', answer: 'Turn off heavy appliances and book an electrician for load & short-circuit inspection.' },
        ],
    },
    cleaning: {
        greetingMessage: 'Welcome to our Deep Cleaning Desk! Book home, sofa, kitchen, or office sanitization.',
        handoffMessage: 'Connecting you to our Cleaning supervisor.',
        businessHours: { start: '08:00', end: '19:00', days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] },
        supportedLanguages: ['en', 'gu', 'hi'],
        bookingPolicy: 'Eco-friendly chemicals and equipment are brought by our crew.',
        cancellationPolicy: 'Free cancellation up to 4 hours before scheduled cleaning.',
        requiredFields: BUSINESS_BOOKING_FIELDS.cleaning.map((f) => f.key),
        optionalFields: ['furnished_status'],
        faqs: [
            { question: 'cleaning supplies', answer: 'Our team brings all required machines and eco-safe cleaning solutions.' },
        ],
    },
};

function getSampleBotConfig(businessTypeKey) {
    const key = String(businessTypeKey || 'ac_hvac').trim().toLowerCase();
    return SAMPLE_BOT_CONFIGS[key] || SAMPLE_BOT_CONFIGS.ac_hvac;
}

function validateBotConfig(rawConfig) {
    if (!rawConfig || typeof rawConfig !== 'object' || Array.isArray(rawConfig)) {
        throw new ValidationError('botConfig must be a valid JSON object.');
    }

    const errors = {};

    if (rawConfig.supportedLanguages !== undefined) {
        if (!Array.isArray(rawConfig.supportedLanguages) || rawConfig.supportedLanguages.length === 0) {
            errors.supportedLanguages = 'supportedLanguages must be a non-empty array.';
        } else if (rawConfig.supportedLanguages.some((l) => !ALLOWED_LANGUAGES.has(l))) {
            errors.supportedLanguages = 'supportedLanguages may only contain en, gu, hi.';
        }
    }

    if (rawConfig.businessHours !== undefined) {
        const bh = rawConfig.businessHours;
        const timeRe = /^([01]\d|2[0-3]):[0-5]\d$/;
        if (!bh || typeof bh !== 'object' || !timeRe.test(bh.start || '') || !timeRe.test(bh.end || '')) {
            errors.businessHours = 'businessHours must include valid HH:MM start and end times.';
        }
    }

    if (rawConfig.faqs !== undefined) {
        if (!Array.isArray(rawConfig.faqs) || rawConfig.faqs.length > 20) {
            errors.faqs = 'faqs must be an array of at most 20 items.';
        } else if (rawConfig.faqs.some((f) => !f || typeof f.question !== 'string' || !f.question.trim() || typeof f.answer !== 'string' || !f.answer.trim())) {
            errors.faqs = 'Each FAQ must have non-empty question and answer strings.';
        }
    }

    if (rawConfig.requiredFields !== undefined && !Array.isArray(rawConfig.requiredFields)) {
        errors.requiredFields = 'requiredFields must be an array of field keys.';
    }
    if (rawConfig.optionalFields !== undefined && !Array.isArray(rawConfig.optionalFields)) {
        errors.optionalFields = 'optionalFields must be an array of field keys.';
    }

    if (Object.keys(errors).length > 0) {
        throw new ValidationError('Invalid WhatsApp bot configuration.', errors);
    }

    return true;
}

module.exports = {
    SAMPLE_BOT_CONFIGS,
    getSampleBotConfig,
    validateBotConfig,
};

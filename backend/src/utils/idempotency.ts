import crypto from 'crypto';

export interface BookingPayload {
    organizationId?: string | null;
    serviceId?: string | null;
    preferredDate?: string | Date | null;
    preferredTimeSlot?: string | null;
    serviceAddress?: string | null;
    contactPhone?: string | null;
    customerNotes?: string | null;
}

export function normalizeDate(dateInput: any): string | null {
    if (!dateInput) return null;

    if (typeof dateInput === 'string') {
        const trimmed = dateInput.trim();
        const dateMatch = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})/);
        if (dateMatch) {
            return `${dateMatch[1]}-${dateMatch[2]}-${dateMatch[3]}`;
        }
    }

    if (dateInput instanceof Date && !isNaN(dateInput.getTime())) {
        const year = dateInput.getFullYear();
        const month = String(dateInput.getMonth() + 1).padStart(2, '0');
        const day = String(dateInput.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
    }
    return null;
}

export function canonicalizeBookingPayload({
    organizationId,
    serviceId,
    preferredDate,
    preferredTimeSlot,
    serviceAddress,
    contactPhone,
    customerNotes,
}: BookingPayload): Record<string, string> {
    const canonical = {
        contactPhone: contactPhone ? String(contactPhone).trim().replace(/\s+/g, ' ') : '',
        customerNotes: customerNotes ? String(customerNotes).trim() : '',
        organizationId: organizationId ? String(organizationId).trim().toLowerCase() : '',
        preferredDate: normalizeDate(preferredDate) || '',
        preferredTimeSlot: preferredTimeSlot ? String(preferredTimeSlot).trim().toUpperCase() : '',
        serviceAddress: serviceAddress ? String(serviceAddress).trim().replace(/\s+/g, ' ') : '',
        serviceId: serviceId ? String(serviceId).trim().toLowerCase() : '',
    };

    return canonical;
}

export function computeRequestHash(canonicalPayload: Record<string, any>): string {
    const serialized = JSON.stringify(canonicalPayload);
    return crypto.createHash('sha256').update(serialized).digest('hex');
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = { normalizeDate, canonicalizeBookingPayload, computeRequestHash };
}

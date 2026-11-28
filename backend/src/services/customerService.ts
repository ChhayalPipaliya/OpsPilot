const { query } = require('../config/db');
const { NotFoundError, ValidationError } = require('../utils/errors');

export interface CustomerListOptions {
    organizationId: string;
    search?: string;
    customerType?: string;
    page?: number | string;
    limit?: number | string;
    sort?: string;
    order?: string;
}

export interface CustomerInputData {
    name: string;
    phone: string;
    email?: string | null;
    customerType?: string;
    addressLine1?: string | null;
    city?: string | null;
    state?: string | null;
    postalCode?: string | null;
    notes?: string | null;
}

function formatCustomer(row: any) {
    if (!row) return row;
    return {
        ...row,
        id: row.id,
        name: row.name,
        phone: row.phone,
        email: row.email,
        notes: row.notes,
        city: row.city,
        state: row.state,
        organizationId: row.organization_id ?? row.organizationId,
        organization_id: row.organization_id ?? row.organizationId,
        customerType: row.customer_type ?? row.customerType,
        customer_type: row.customer_type ?? row.customerType,
        addressLine1: row.address_line1 ?? row.addressLine1,
        address_line1: row.address_line1 ?? row.addressLine1,
        postalCode: row.postal_code ?? row.postalCode,
        postal_code: row.postal_code ?? row.postalCode,
        isArchived: row.is_archived ?? row.isArchived,
        is_archived: row.is_archived ?? row.isArchived,
        createdAt: row.created_at ?? row.createdAt,
        created_at: row.created_at ?? row.createdAt,
        updatedAt: row.updated_at ?? row.updatedAt,
        updated_at: row.updated_at ?? row.updatedAt,
    };
}

export const listCustomers = async ({
    organizationId,
    search = '',
    customerType = '',
    page = 1,
    limit = 20,
    sort = 'created_at',
    order = 'DESC',
}: CustomerListOptions) => {
    if (!organizationId) throw new ValidationError('Organization ID is required.');

    const pageNum = Math.max(1, parseInt(String(page), 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(String(limit), 10) || 20));
    const offset = (pageNum - 1) * limitNum;

    const conditions = ['c.organization_id = $1', 'c.is_archived = false'];
    const params: any[] = [organizationId];

    if (search && search.trim() !== '') {
        params.push(`%${search.trim()}%`);
        const pIdx = params.length;
        conditions.push(`(c.name ILIKE $${pIdx} OR c.phone ILIKE $${pIdx} OR c.email ILIKE $${pIdx} OR c.city ILIKE $${pIdx})`);
    }

    if (customerType && customerType.trim() !== '') {
        params.push(customerType.trim().toLowerCase());
        conditions.push(`LOWER(c.customer_type) = $${params.length}`);
    }

    const whereSql = conditions.join(' AND ');
    const countRes = await query(
        `SELECT COUNT(*)::int as total FROM customers c WHERE ${whereSql}`,
        params
    );
    const total = countRes.rows[0]?.total || 0;
    const totalPages = Math.ceil(total / limitNum) || 1;

    const sortMap: Record<string, string> = {
        name: 'c.name',
        created_at: 'c.created_at',
        city: 'c.city',
        customer_type: 'c.customer_type',
    };
    const sortCol = sortMap[sort] || 'c.created_at';
    const sortDir = String(order).toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

    params.push(limitNum);
    const limitIdx = params.length;
    params.push(offset);
    const offsetIdx = params.length;

    const { rows } = await query(
        `SELECT 
            c.*,
            (SELECT COUNT(*)::int FROM assets a WHERE a.customer_id = c.id AND a.is_archived = FALSE AND a.organization_id = $1) as asset_count,
            (SELECT COUNT(*)::int FROM jobs j WHERE j.customer_id = c.id AND j.organization_id = $1) as job_count,
            (SELECT COUNT(*)::int FROM service_requests sr WHERE sr.customer_id = c.id AND sr.organization_id = $1) as request_count
        FROM customers c
        WHERE ${whereSql}
        ORDER BY ${sortCol} ${sortDir}
        LIMIT $${limitIdx} OFFSET $${offsetIdx}`,
        params
    );

    const formatted = rows.map(formatCustomer);
    return {
        data: formatted,
        items: formatted,
        pagination: {
            page: pageNum,
            limit: limitNum,
            total,
            totalPages,
        },
    };
};

export const getCustomerById = async ({
    organizationId,
    customerId,
}: {
    organizationId: string;
    customerId: string;
}) => {
    if (!organizationId) throw new ValidationError('Organization ID is required.');
    if (!customerId) throw new NotFoundError('Customer not found.');

    const res = await query(
        `SELECT 
            c.*,
            (SELECT COUNT(*)::text FROM assets a WHERE a.customer_id = c.id AND a.is_archived = FALSE AND a.organization_id = $1) as total_assets,
            (SELECT COUNT(*)::text FROM service_requests sr WHERE sr.customer_id = c.id AND sr.status NOT IN ('CONVERTED', 'CANCELLED', 'CLOSED') AND sr.organization_id = $1) as open_requests,
            (SELECT COUNT(*)::text FROM jobs j WHERE j.customer_id = c.id AND j.status NOT IN ('COMPLETED', 'CANCELLED') AND j.organization_id = $1) as active_jobs,
            (SELECT COUNT(*)::text FROM jobs j WHERE j.customer_id = c.id AND j.status = 'COMPLETED' AND j.organization_id = $1) as completed_jobs
        FROM customers c
        WHERE c.id = $2 AND c.organization_id = $1 AND c.is_archived = false
        LIMIT 1`,
        [organizationId, customerId]
    );

    if (res.rows.length === 0) {
        throw new NotFoundError('Customer not found.');
    }

    return formatCustomer(res.rows[0]);
};

export const createCustomer = async ({
    organizationId,
    data,
}: {
    organizationId: string;
    data: CustomerInputData;
}) => {
    if (!organizationId) throw new ValidationError('Organization ID is required.');
    const { name, phone, email, customerType = 'residential', addressLine1, city, state, postalCode, notes } = data;

    if (!name || !name.trim()) {
        throw new ValidationError('Customer name is required.');
    }
    if (!phone || !phone.trim()) {
        throw new ValidationError('Customer phone is required.');
    }

    const planLimitService = require('./planLimitService');
    await planLimitService.enforceLimit(organizationId, 'max_customers');

    const res = await query(
        `INSERT INTO customers (
            organization_id, name, phone, email, customer_type, address_line1,
            city, state, postal_code, notes, created_at, updated_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, NOW(), NOW())
        RETURNING *`,
        [
            organizationId,
            name.trim(),
            phone.trim(),
            email ? email.trim() : null,
            customerType ? customerType.toLowerCase() : 'residential',
            addressLine1 ? addressLine1.trim() : null,
            city ? city.trim() : null,
            state ? state.trim() : null,
            postalCode ? postalCode.trim() : null,
            notes ? notes.trim() : null,
        ]
    );

    return formatCustomer(res.rows[0]);
};

export const updateCustomer = async ({
    organizationId,
    customerId,
    data,
}: {
    organizationId: string;
    customerId: string;
    data: Partial<CustomerInputData>;
}) => {
    if (!organizationId) throw new ValidationError('Organization ID is required.');
    const existing = await getCustomerById({ organizationId, customerId });

    const name = data.name !== undefined ? data.name.trim() : existing.name;
    const phone = data.phone !== undefined ? data.phone.trim() : existing.phone;
    const email = data.email !== undefined ? (data.email ? data.email.trim() : null) : existing.email;
    const customerType = data.customerType !== undefined ? data.customerType.toLowerCase() : existing.customer_type;
    const addressLine1 = data.addressLine1 !== undefined ? (data.addressLine1 ? data.addressLine1.trim() : null) : existing.address_line1;
    const city = data.city !== undefined ? (data.city ? data.city.trim() : null) : existing.city;
    const state = data.state !== undefined ? (data.state ? data.state.trim() : null) : existing.state;
    const postalCode = data.postalCode !== undefined ? (data.postalCode ? data.postalCode.trim() : null) : existing.postal_code;
    const notes = data.notes !== undefined ? (data.notes ? data.notes.trim() : null) : existing.notes;

    const res = await query(
        `UPDATE customers
         SET name = $1, phone = $2, email = $3, customer_type = $4, address_line1 = $5,
             city = $6, state = $7, postal_code = $8, notes = $9, updated_at = NOW()
         WHERE id = $10 AND organization_id = $11
         RETURNING *`,
        [name, phone, email, customerType, addressLine1, city, state, postalCode, notes, customerId, organizationId]
    );

    return formatCustomer(res.rows[0]);
};

export const archiveCustomer = async ({
    organizationId,
    customerId,
}: {
    organizationId: string;
    customerId: string;
}) => {
    if (!organizationId) throw new ValidationError('Organization ID is required.');
    await getCustomerById({ organizationId, customerId });

    const res = await query(
        `UPDATE customers SET is_archived = true, updated_at = NOW() WHERE id = $1 AND organization_id = $2 RETURNING id`,
        [customerId, organizationId]
    );

    return { success: true, id: res.rows[0].id };
};

export default { listCustomers, getCustomerById, createCustomer, updateCustomer, archiveCustomer };
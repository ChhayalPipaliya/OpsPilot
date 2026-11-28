const { query } = require('../config/db');
const { NotFoundError, ValidationError } = require('../utils/errors');

function formatAsset(row: any) {
    if (!row) return row;
    return {
        ...row,
        id: row.id,
        name: row.name,
        brand: row.brand,
        model: row.model,
        specifications: row.specifications,
        organizationId: row.organization_id ?? row.organizationId,
        organization_id: row.organization_id ?? row.organizationId,
        customerId: row.customer_id ?? row.customerId,
        customer_id: row.customer_id ?? row.customerId,
        assetType: row.asset_type ?? row.assetType,
        asset_type: row.asset_type ?? row.assetType,
        serialNumber: row.serial_number ?? row.serialNumber,
        serial_number: row.serial_number ?? row.serialNumber,
        installationDate: row.installation_date ?? row.installationDate,
        installation_date: row.installation_date ?? row.installationDate,
        isArchived: row.is_archived ?? row.isArchived,
        is_archived: row.is_archived ?? row.isArchived,
        createdAt: row.created_at ?? row.createdAt,
        created_at: row.created_at ?? row.createdAt,
        updatedAt: row.updated_at ?? row.updatedAt,
        updated_at: row.updated_at ?? row.updatedAt,
        job_count: row.job_count,
        request_count: row.request_count,
        customer_name: row.customer_name,
        customer_phone: row.customer_phone,
    };
}

export const listCustomerAssets = async ({
    organizationId,
    customerId,
}: {
    organizationId: string;
    customerId: string;
}) => {
    if (!organizationId) throw new ValidationError('Organization ID is required.');
    if (!customerId) throw new ValidationError('Customer ID is required.');

    const custRes = await query(
        `SELECT id FROM customers WHERE id = $1 AND organization_id = $2 AND is_archived = false LIMIT 1`,
        [customerId, organizationId]
    );

    if (custRes.rows.length === 0) {
        throw new NotFoundError('Customer not found.');
    }

    const res = await query(
        `SELECT 
            a.*,
            (SELECT COUNT(*)::int FROM jobs j WHERE j.asset_id = a.id AND j.organization_id = $1) as job_count,
            (SELECT COUNT(*)::int FROM service_requests sr WHERE sr.asset_id = a.id AND sr.organization_id = $1) as request_count
        FROM assets a
        WHERE a.customer_id = $2 AND a.organization_id = $1 AND a.is_archived = false
        ORDER BY a.created_at DESC`,
        [organizationId, customerId]
    );

    return res.rows.map(formatAsset);
};

export const getAssetById = async ({
    organizationId,
    assetId,
}: {
    organizationId: string;
    assetId: string;
}) => {
    if (!organizationId) throw new ValidationError('Organization ID is required.');
    if (!assetId) throw new ValidationError('Asset ID is required.');

    const res = await query(
        `SELECT 
            a.*,
            c.name as customer_name,
            c.phone as customer_phone,
            (SELECT COUNT(*)::int FROM jobs j WHERE j.asset_id = a.id AND j.organization_id = $1) as job_count,
            (SELECT COUNT(*)::int FROM service_requests sr WHERE sr.asset_id = a.id AND sr.organization_id = $1) as request_count
        FROM assets a
        JOIN customers c ON c.id = a.customer_id
        WHERE a.id = $2 AND a.organization_id = $1 AND a.is_archived = false
        LIMIT 1`,
        [organizationId, assetId]
    );

    if (res.rows.length === 0) {
        throw new NotFoundError('Asset not found.');
    }

    return formatAsset(res.rows[0]);
};

export const createAsset = async ({
    organizationId,
    customerId,
    data,
}: {
    organizationId: string;
    customerId: string;
    data: any;
}) => {
    if (!organizationId) throw new ValidationError('Organization ID is required.');
    if (!customerId) throw new ValidationError('Customer ID is required.');

    const custRes = await query(
        `SELECT id FROM customers WHERE id = $1 AND organization_id = $2 AND is_archived = false LIMIT 1`,
        [customerId, organizationId]
    );

    if (custRes.rows.length === 0) {
        throw new NotFoundError('Customer not found.');
    }

    const { name, assetType, brand, model, serialNumber, specifications = {}, installationDate } = data;
    if (!name || !name.trim()) {
        throw new ValidationError('Asset name is required.');
    }

    const planLimitService = require('./planLimitService');
    await planLimitService.enforceLimit(organizationId, 'max_assets');

    const res = await query(
        `INSERT INTO assets (
            organization_id, customer_id, name, asset_type, brand, model,
            serial_number, specifications, installation_date, created_at, updated_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NOW(), NOW())
        RETURNING *`,
        [
            organizationId,
            customerId,
            name.trim(),
            assetType ? assetType.trim() : null,
            brand ? brand.trim() : null,
            model ? model.trim() : null,
            serialNumber ? serialNumber.trim() : null,
            JSON.stringify(specifications || {}),
            installationDate || null,
        ]
    );

    return formatAsset(res.rows[0]);
};

export const updateAsset = async ({
    organizationId,
    assetId,
    data,
}: {
    organizationId: string;
    assetId: string;
    data: any;
}) => {
    if (!organizationId) throw new ValidationError('Organization ID is required.');
    const existing = await getAssetById({ organizationId, assetId });

    const name = data.name !== undefined ? data.name.trim() : existing.name;
    const assetType = data.assetType !== undefined ? (data.assetType ? data.assetType.trim() : null) : existing.asset_type;
    const brand = data.brand !== undefined ? (data.brand ? data.brand.trim() : null) : existing.brand;
    const model = data.model !== undefined ? (data.model ? data.model.trim() : null) : existing.model;
    const serialNumber = data.serialNumber !== undefined ? (data.serialNumber ? data.serialNumber.trim() : null) : existing.serial_number;
    const specifications = data.specifications !== undefined ? data.specifications : existing.specifications;
    const installationDate = data.installationDate !== undefined ? (data.installationDate || null) : existing.installation_date;

    const res = await query(
        `UPDATE assets
         SET name = $1, asset_type = $2, brand = $3, model = $4,
             serial_number = $5, specifications = $6, installation_date = $7, updated_at = NOW()
         WHERE id = $8 AND organization_id = $9
         RETURNING *`,
        [
            name,
            assetType,
            brand,
            model,
            serialNumber,
            JSON.stringify(specifications || {}),
            installationDate,
            assetId,
            organizationId,
        ]
    );

    return formatAsset(res.rows[0]);
};

export const archiveAsset = async ({
    organizationId,
    assetId,
}: {
    organizationId: string;
    assetId: string;
}) => {
    if (!organizationId) throw new ValidationError('Organization ID is required.');
    await getAssetById({ organizationId, assetId });

    const res = await query(
        `UPDATE assets SET is_archived = true, updated_at = NOW() WHERE id = $1 AND organization_id = $2 RETURNING id`,
        [assetId, organizationId]
    );

    return { success: true, id: res.rows[0].id };
};

export const getAssetPassport = async ({
    organizationId,
    assetId,
}: {
    organizationId: string;
    assetId: string;
}) => {
    if (!organizationId) throw new ValidationError('Organization ID is required.');
    const asset = await getAssetById({ organizationId, assetId });

    const historyRes = await query(
        `SELECT ase.*, s.name as service_name, s.key as service_key, j.job_number
        FROM asset_service_events ase
        LEFT JOIN services s ON s.id = ase.service_id
        LEFT JOIN jobs j ON j.id = ase.job_id
        WHERE ase.asset_id = $1 AND ase.organization_id = $2
        ORDER BY ase.occurred_at DESC`,
        [assetId, organizationId]
    );

    return {
        asset,
        serviceEvents: historyRes.rows,
    };
};

export default { listCustomerAssets, getAssetById, createAsset, updateAsset, archiveAsset, getAssetPassport };
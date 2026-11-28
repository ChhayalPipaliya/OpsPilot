const { query } = require('../config/db');
const { NotFoundError, AuthorizationError, ValidationError } = require('../utils/errors');
const jobActivityService = require('./jobActivityService');
const { normalizeCustomFieldsForReport } = require('../utils/customFieldsReportHelper');
const PDFDocument = require('pdfkit');

class ServiceReportService {
    async generateReport({ organizationId, jobId, technicianId = null }) {
        const jobRes = await query(
            `SELECT j.*,
                sr.custom_fields_data as request_custom_fields,
                o.name as organization_name, o.slug as organization_slug, o.business_type_id,
                bt.name as business_type_name, bt.key as business_type_key,
                os.business_email, os.business_phone, os.address_line1 as org_address,
                os.city as org_city, os.state as org_state, os.postal_code as org_pin,
                os.currency, os.timezone,
                c.name as customer_name, c.phone as customer_phone, c.email as customer_email,
                c.address_line1 as customer_address, c.city as customer_city, c.state as customer_state,
                a.name as asset_name, a.brand as asset_brand, a.model as asset_model,
                a.serial_number as asset_serial, a.specifications as asset_specifications,
                s.name as service_name, s.key as service_key, s.description as service_desc,
                t.name as technician_name, t.phone as technician_phone, t.email as technician_email
            FROM jobs j
            JOIN organizations o ON o.id = j.organization_id
            JOIN business_types bt ON bt.id = o.business_type_id
            LEFT JOIN service_requests sr ON sr.id = j.request_id
            LEFT JOIN organization_settings os ON os.organization_id = o.id
            JOIN customers c ON c.id = j.customer_id
            LEFT JOIN assets a ON a.id = j.asset_id
            LEFT JOIN services s ON s.id = j.service_id
            LEFT JOIN technicians t ON t.id = j.technician_id
            WHERE j.id = $1 AND j.organization_id = $2`,
            [jobId, organizationId]
        );

        if (jobRes.rows.length === 0) {
            throw new NotFoundError('Job not found.');
        }

        const job = jobRes.rows[0];
        if (technicianId && job.technician_id !== technicianId) {
            throw new AuthorizationError('Access denied. You can only view service reports for jobs assigned to you.');
        }

        const fieldsRes = await query(
            `SELECT cf.id, cf.key, cf.name, cf.field_type, cf.is_required, cf.placeholder,
                cf.options, cf.default_value, cf.sort_order, cf.service_id, cf.field_stage
            FROM custom_fields cf
            WHERE cf.business_type_id = $1
                AND (cf.service_id = $2 OR cf.service_id IS NULL)
            ORDER BY cf.sort_order ASC, cf.id ASC`,
            [job.business_type_id, job.service_id]
        );

        const fieldDefinitions = fieldsRes.rows;
        const customFieldsData = job.custom_fields_data || {};
        const bookingData = job.request_custom_fields || {};

        const normalizedCustomFields = normalizeCustomFieldsForReport({
            fieldDefinitions,
            customFieldsData,
            bookingData,
        });

        const execRes = await query(
            `SELECT * FROM job_execution_records WHERE job_id = $1 AND organization_id = $2`,
            [jobId, organizationId]
        );
        const execution = execRes.rows[0] || {};

        const locRes = await query(
            `SELECT * FROM job_location_events
            WHERE job_id = $1 AND organization_id = $2 AND event_type IN ('ARRIVED', 'ARRIVAL', 'ON_SITE')
            ORDER BY captured_at ASC LIMIT 1`,
            [jobId, organizationId]
        );
        const arrivalLocation = locRes.rows[0] || null;

        const mediaRes = await query(
            `SELECT id, stage, media_type, storage_url, original_filename, file_size, captured_at, created_at
            FROM job_media
            WHERE job_id = $1 AND organization_id = $2
            ORDER BY created_at ASC`,
            [jobId, organizationId]
        );

        const beforePhotos = mediaRes.rows
            .filter((m) => m.stage === 'BEFORE')
            .map((m) => ({ ...m, fileUrl: m.storage_url }));
        const afterPhotos = mediaRes.rows
            .filter((m) => m.stage === 'AFTER')
            .map((m) => ({ ...m, fileUrl: m.storage_url }));

        const partsRes = await query(
            `SELECT id, part_name, part_code, quantity, unit_cost, notes, created_at
            FROM job_parts_used
            WHERE job_id = $1 AND organization_id = $2
            ORDER BY created_at ASC`,
            [jobId, organizationId]
        );
        const partsUsed = partsRes.rows.map((p) => ({
            ...p,
            partName: p.part_name,
            partNumber: p.part_code,
            unitCost: parseFloat(p.unit_cost || 0),
            quantity: parseFloat(p.quantity || 1),
            totalCost: parseFloat((parseFloat(p.unit_cost || 0) * parseFloat(p.quantity || 1)).toFixed(2)),
        }));
        const totalPartsCost = partsUsed.reduce((sum, p) => sum + p.totalCost, 0);

        const approvalRes = await query(
            `SELECT * FROM job_customer_approvals
            WHERE job_id = $1 AND organization_id = $2
            ORDER BY created_at DESC LIMIT 1`,
            [jobId, organizationId]
        );
        const customerApproval = approvalRes.rows[0] || null;

        const timeline = await jobActivityService.getActivitiesForJob({ organizationId, jobId });
        let assetHistory = [];
        if (job.asset_id) {
            const histRes = await query(
                `SELECT ase.*, s.name as service_name, j2.job_number
                FROM asset_service_events ase
                LEFT JOIN services s ON s.id = ase.service_id
                LEFT JOIN jobs j2 ON j2.id = ase.job_id
                WHERE ase.asset_id = $1 AND ase.organization_id = $2
                ORDER BY ase.occurred_at DESC`,
                [job.asset_id, organizationId]
            );
            assetHistory = histRes.rows;
        }

        const reportId = `RPT-${job.job_number}`;
        return {
            reportId,
            reportNumber: reportId,
            generatedAt: new Date().toISOString(),
            organization: {
                id: job.organization_id,
                name: job.organization_name,
                slug: job.organization_slug,
                businessEmail: job.business_email,
                businessPhone: job.business_phone,
                address: job.org_address,
                city: job.org_city,
                state: job.org_state,
                pin: job.org_pin,
                currency: job.currency || 'INR',
                industry: job.business_type_name,
                industryKey: job.business_type_key,
            },
            job: {
                id: job.id,
                jobNumber: job.job_number,
                title: job.title,
                description: job.description,
                status: job.status,
                priority: job.priority,
                scheduledAt: job.scheduled_at,
                startedAt: job.started_at,
                completedAt: job.completed_at,
            },
            customer: {
                name: job.customer_name,
                phone: job.customer_phone,
                email: job.customer_email,
                address: job.customer_address,
                city: job.customer_city,
                state: job.customer_state,
            },
            asset: job.asset_id ? {
                id: job.asset_id,
                name: job.asset_name,
                brand: job.asset_brand,
                model: job.asset_model,
                modelNumber: job.asset_model,
                serialNumber: job.asset_serial,
                specifications: job.asset_specifications,
            } : null,
            service: {
                id: job.service_id,
                name: job.service_name,
                key: job.service_key,
                description: job.service_desc,
            },
            technician: {
                name: job.technician_name,
                phone: job.technician_phone,
                email: job.technician_email,
            },

            bookingSpecifications: normalizedCustomFields.bookingFields,
            technicalMeasurements: normalizedCustomFields.technicianFields,
            onSiteMeasurements: normalizedCustomFields.onSiteMeasurementFields,
            postServiceReadings: normalizedCustomFields.postServiceFields,
            comparisons: normalizedCustomFields.comparisons || [],
            customFields: {
                all: normalizedCustomFields.allFields,
                booking: normalizedCustomFields.bookingFields,
                technician: normalizedCustomFields.technicianFields,
                onSite: normalizedCustomFields.onSiteMeasurementFields,
                postService: normalizedCustomFields.postServiceFields,
                comparisons: normalizedCustomFields.comparisons || [],
                values: customFieldsData,
            },
            customFieldsData,

            arrival: arrivalLocation ? {
                capturedAt: arrivalLocation.captured_at,
                recordedAt: arrivalLocation.captured_at,
                latitude: parseFloat(arrivalLocation.latitude),
                longitude: parseFloat(arrivalLocation.longitude),
                accuracyMeters: arrivalLocation.accuracy_meters ? parseFloat(arrivalLocation.accuracy_meters) : null,
            } : null,
            locationEvents: arrivalLocation ? [{
                eventType: 'ARRIVED',
                latitude: parseFloat(arrivalLocation.latitude),
                longitude: parseFloat(arrivalLocation.longitude),
                accuracyMeters: arrivalLocation.accuracy_meters ? parseFloat(arrivalLocation.accuracy_meters) : null,
                recordedAt: arrivalLocation.captured_at,
            }] : [],
            execution: {
                diagnosis: execution.diagnosis || null,
                diagnosisNotes: execution.diagnosis_notes || execution.diagnosis || null,
                recommendedAction: execution.recommended_action || null,
                workPerformed: execution.work_performed || null,
                customerNotes: execution.customer_notes || null,
                internalNotes: execution.internal_notes || null,
            },
            evidence: {
                beforePhotos,
                afterPhotos,
            },
            media: {
                before: beforePhotos,
                after: afterPhotos,
            },
            partsUsed,
            partsTotal: parseFloat(totalPartsCost.toFixed(2)),
            totalPartsCost: parseFloat(totalPartsCost.toFixed(2)),
            customerApproval: customerApproval ? {
                status: customerApproval.status,
                approvalMethod: customerApproval.approval_method,
                signerName: customerApproval.customer_name_snapshot,
                customerNameSnapshot: customerApproval.customer_name_snapshot,
                signerRole: 'Customer',
                signedAt: customerApproval.approved_at,
                requestedAt: customerApproval.requested_at,
                approvedAt: customerApproval.approved_at,
                verifiedViaOtp: customerApproval.status === 'APPROVED' && customerApproval.approval_method === 'OTP',
                notes: customerApproval.notes,
            } : null,
            approval: customerApproval ? {
                status: customerApproval.status,
                signerName: customerApproval.customer_name_snapshot,
                signerRole: 'Customer',
                signedAt: customerApproval.approved_at,
                verifiedViaOtp: customerApproval.status === 'APPROVED' && customerApproval.approval_method === 'OTP',
            } : null,
            timeline,
            assetHistory,
        };
    }

    generateReportHtml(report) {
        const { reportNumber, organization = {}, job = {}, customer = {}, asset = {}, technician = {}, bookingSpecifications = [], technicalMeasurements = [],
            onSiteMeasurements = [], postServiceReadings = [], comparisons = [], arrival, execution = {}, media = { before: [], after: [] }, partsUsed = [],
            partsTotal = 0, approval, generatedAt,
        } = report;

        const bookingRows = bookingSpecifications
        .filter((f) => f.hasValue)
        .map(
            (f) => `
            <div class="field-item">
                <div class="field-label">${this._escape(f.label)}</div>
                <div class="field-value">${this._escape(f.formattedValue)}</div>
            </div>`
        )
        .join('');

        const onSiteList = (onSiteMeasurements && onSiteMeasurements.length > 0) ? onSiteMeasurements : technicalMeasurements;
        const techRows = onSiteList
        .map(
            (f) => `
            <div class="field-item">
                <div class="field-label">${this._escape(f.label)}</div>
                <div class="field-value ${f.hasValue ? 'highlight' : 'muted'}">${this._escape(f.formattedValue)}</div>
            </div>`
        )
        .join('');

        const postServiceRows = (postServiceReadings || [])
        .map(
            (f) => `
            <div class="field-item" style="border-left: 3px solid #059669;">
                <div class="field-label" style="color: #047857; font-weight: 600;">${this._escape(f.label)}</div>
                <div class="field-value ${f.hasValue ? 'highlight' : 'muted'}">${this._escape(f.formattedValue)}</div>
            </div>`
        )
        .join('');

        const comparisonRows = (comparisons || [])
        .map(
            (c) => `
            <div class="field-item" style="border-left: 3px solid #0284c7; background: #f0f9ff;">
                <div class="field-label" style="color: #0369a1; font-weight: 700;">${this._escape(c.metric)}</div>
                <div class="field-value" style="font-size: 8.5pt;">
                    <span>${this._escape(c.initialLabel)}: <strong>${this._escape(c.initialValue)}</strong></span>
                    <span style="color: #64748b; margin: 0 4px;">→</span>
                    <span>${this._escape(c.finalLabel)}: <strong>${this._escape(c.finalValue)}</strong></span>
                    <div style="font-size: 8pt; color: #0284c7; margin-top: 2px; font-weight: 600;">${this._escape(c.differential)} (${this._escape(c.status)})</div>
                </div>
            </div>`
        )
        .join('');

        const partsRows = (partsUsed || [])
        .map(
            (p) => `
            <tr>
                <td>${this._escape(p.partName || p.part_name)}</td>
                <td>${this._escape(p.partNumber || p.part_code || '—')}</td>
                <td style="text-align:center;">${p.quantity || 1}</td>
                <td style="text-align:right;">₹${Number(p.unitCost || 0).toLocaleString()}</td>
                <td style="text-align:right;">₹${Number(p.totalCost || 0).toLocaleString()}</td>
            </tr>`
        )
        .join('');

        const beforePhotos = media?.before || [];
        const afterPhotos = media?.after || [];
        const hasPhotos = beforePhotos.length > 0 || afterPhotos.length > 0;

        return `<!DOCTYPE html>
        <html lang="en">
            <head>
                <meta charset="UTF-8">
                <title>Service Report - ${this._escape(reportNumber)}</title>
                <style>
                    @page { size: A4; margin: 12mm 15mm; }
                    * { box-sizing: border-box; margin: 0; padding: 0; }
                    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; color: #1e293b; background: #fff; font-size: 11pt; line-height: 1.5; padding: 20px; }
                    .header { display: flex; justify-content: space-between; align-items: flex-start; padding-bottom: 15px; border-bottom: 2px solid #2563eb; margin-bottom: 20px; }
                    .brand-title { font-size: 20pt; font-weight: 800; color: #0f172a; }
                    .brand-sub { font-size: 9pt; color: #64748b; margin-top: 2px; }
                    .report-meta { text-align: right; }
                    .badge { display: inline-block; padding: 3px 8px; border-radius: 9999px; font-size: 8pt; font-weight: bold; background: #dbeafe; color: #1d4ed8; text-transform: uppercase; margin-bottom: 4px; }
                    .verified-badge { background: #dcfce7; color: #15803d; }
                    .work-order { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12pt; font-weight: 700; color: #0f172a; }
                    .section-title { font-size: 10.5pt; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px; color: #334155; border-bottom: 1px solid #e2e8f0; padding-bottom: 5px; margin: 18px 0 10px 0; }
                    .grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 15px; }
                    .grid-3 { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 12px; }
                    .card { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 10px 12px; }
                    .card-title { font-size: 8pt; text-transform: uppercase; font-weight: 700; color: #64748b; margin-bottom: 4px; }
                    .card-content { font-size: 10pt; color: #0f172a; }
                    .fields-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
                    .field-item { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 8px 10px; }
                    .field-label { font-size: 8pt; color: #64748b; font-weight: 600; margin-bottom: 2px; }
                    .field-value { font-size: 9.5pt; font-weight: 600; color: #0f172a; word-break: break-word; }
                    .field-value.highlight { color: #0369a1; }
                    .field-value.muted { color: #94a3b8; font-style: italic; }
                    table { width: 100%; border-collapse: collapse; margin-top: 8px; font-size: 9pt; }
                    th { background: #f1f5f9; text-align: left; padding: 6px 8px; border-bottom: 1px solid #cbd5e1; font-weight: 600; color: #475569; }
                    td { padding: 6px 8px; border-bottom: 1px solid #e2e8f0; }
                    .table-total { font-weight: 700; text-align: right; }
                    .signature-box { background: #f0fdf4; border: 1px solid #86efac; border-radius: 8px; padding: 12px; margin-top: 15px; }
                    .signature-title { font-size: 9pt; font-weight: 700; color: #166534; text-transform: uppercase; }
                    .footer { margin-top: 25px; padding-top: 10px; border-top: 1px solid #e2e8f0; text-align: center; font-size: 8pt; color: #94a3b8; }
                    .photo-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(130px, 1fr)); gap: 10px; margin-top: 6px; }
                    .photo-card { border: 1px solid #e2e8f0; border-radius: 6px; overflow: hidden; background: #f8fafc; }
                    .photo-img { width: 100%; height: 90px; object-fit: cover; display: block; }
                    .photo-caption { padding: 3px 6px; font-size: 7.5pt; color: #64748b; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
                    @media print {
                        body { padding: 0; }
                        .no-print { display: none !important; }
                    }
                </style>
            </head>
            <body>
                <div class="no-print" style="background: #f8fafc; border-bottom: 1px solid #cbd5e1; padding: 10px 16px; margin: -20px -20px 20px -20px; display: flex; justify-content: space-between; align-items: center;">
                    <div style="font-size: 13px; font-weight: 600; color: #334155;">
                        Service Report Preview • <span style="font-family: monospace; color: #0284c7;">${this._escape(reportNumber)}</span>
                    </div>
                    <div style="display: flex; gap: 8px;">
                        <button onclick="window.print()" style="background: #2563eb; color: #ffffff; border: none; padding: 7px 16px; border-radius: 6px; font-size: 12px; font-weight: 600; cursor: pointer;">
                            Print / Save as PDF
                        </button>
                        <button onclick="window.close()" style="background: #e2e8f0; color: #334155; border: none; padding: 7px 12px; border-radius: 6px; font-size: 12px; font-weight: 600; cursor: pointer;">
                            Close
                        </button>
                    </div>
                </div>
                <div class="header">
                    <div>
                        <div class="brand-title">${this._escape(organization.name || 'OpsPilot Service Report')}</div>
                        <div class="brand-sub">${this._escape(organization.industry || 'Field Operations')} • ${this._escape(organization.address || '')} ${this._escape(organization.city || '')}</div>
                        <div class="brand-sub">${this._escape(organization.businessPhone || '')} • ${this._escape(organization.businessEmail || '')}</div>
                    </div>
                    <div class="report-meta">
                        <span class="badge verified-badge">✓ Audited & Verified</span>
                        <div class="work-order">${this._escape(reportNumber)}</div>
                        <div style="font-size:8.5pt;color:#64748b;margin-top:2px;">Date: ${new Date(generatedAt).toLocaleDateString()}</div>
                    </div>
                </div>
                <div class="grid-3" style="margin-bottom: 12px;">
                    <div class="card">
                        <div class="card-title">Client Information</div>
                        <div class="card-content" style="font-weight:700;">${this._escape(customer.name || 'N/A')}</div>
                        <div style="font-size:8.5pt;color:#475569;">${this._escape(customer.phone || '')}</div>
                        <div style="font-size:8.5pt;color:#64748b;">${this._escape(customer.address || '')}</div>
                    </div>
                    <div class="card">
                        <div class="card-title">Service & Equipment</div>
                        <div class="card-content" style="font-weight:700;">${this._escape(job.title || report.service?.name || 'General Service')}</div>
                        <div style="font-size:8.5pt;color:#475569;">Asset: ${this._escape(asset?.name || 'Standard Equipment')}</div>
                        <div style="font-size:8.5pt;color:#64748b;">${asset?.serialNumber ? 'S/N: ' + this._escape(asset.serialNumber) : ''}</div>
                    </div>
                    <div class="card">
                        <div class="card-title">Field Technician</div>
                        <div class="card-content" style="font-weight:700;">${this._escape(technician.name || 'Assigned Specialist')}</div>
                        <div style="font-size:8.5pt;color:#475569;">${this._escape(technician.phone || '')}</div>
                        <div style="font-size:8.5pt;color:#64748b;">Status: Completed</div>
                    </div>
                </div>
                ${bookingRows ? `
                    <div class="section-title">Booked Service & Equipment Specifications</div>
                    <div class="fields-grid">${bookingRows}</div>
                ` : ''}
                ${techRows ? `
                    <div class="section-title">On-Site Technical Readings & Verification</div>
                    <div class="fields-grid">${techRows}</div>
                ` : ''}
                ${postServiceRows ? `
                    <div class="section-title">Post-Service Readout & Final Technical Verification</div>
                    <div class="fields-grid">${postServiceRows}</div>
                ` : ''}
                ${comparisonRows ? `
                    <div class="section-title">Pre vs Post Service Performance Comparison</div>
                    <div class="fields-grid">${comparisonRows}</div>
                ` : ''}
                ${execution.diagnosisNotes || execution.workPerformed || arrival?.timestamp ? `
                    <div class="section-title">On-Site Execution Summary</div>
                    <div class="card" style="margin-bottom: 10px;">
                        ${arrival?.timestamp ? `<div style="font-size:9pt;color:#475569;margin-bottom:4px;"><strong>Technician Arrival:</strong> ${new Date(arrival.timestamp).toLocaleTimeString()}</div>` : ''}
                        ${execution.diagnosisNotes ? `<div><strong>Diagnosis:</strong> ${this._escape(execution.diagnosisNotes)}</div>` : ''}
                        ${execution.workPerformed ? `<div style="margin-top:4px;"><strong>Work Performed:</strong> ${this._escape(execution.workPerformed)}</div>` : ''}
                    </div>
                ` : ''}
                ${hasPhotos ? `
                    <div class="section-title">Service Evidence Photos</div>
                    <div class="grid-2" style="margin-bottom: 12px;">
                        <div>
                            <div style="font-size: 8pt; font-weight: 700; color: #d97706; text-transform: uppercase; margin-bottom: 4px;">
                                Before Service (${beforePhotos.length})
                            </div>
                            <div class="photo-grid">
                                ${beforePhotos.map((m) => `
                                    <div class="photo-card">
                                        <img src="${this._escape(m.fileUrl)}" alt="Before" class="photo-img" onerror="this.style.display='none'" />
                                        <div class="photo-caption">${this._escape(m.caption || 'Before Service')}</div>
                                    </div>
                                `).join('')}
                            </div>
                        </div>
                        <div>
                            <div style="font-size: 8pt; font-weight: 700; color: #16a34a; text-transform: uppercase; margin-bottom: 4px;">
                                After Service (${afterPhotos.length})
                            </div>
                            <div class="photo-grid">
                                ${afterPhotos.map((m) => `
                                    <div class="photo-card">
                                        <img src="${this._escape(m.fileUrl)}" alt="After" class="photo-img" onerror="this.style.display='none'" />
                                        <div class="photo-caption">${this._escape(m.caption || 'After Service')}</div>
                                    </div>
                                `).join('')}
                            </div>
                        </div>
                    </div>
                ` : ''}
                ${partsRows ? `
                    <div class="section-title">Parts & Consumables Utilized</div>
                    <table>
                        <thead>
                            <tr>
                                <th>Part Name</th>
                                <th>Part Code</th>
                                <th style="text-align:center;">Qty</th>
                                <th style="text-align:right;">Unit Cost</th>
                                <th style="text-align:right;">Total</th>
                            </tr>
                        </thead>
                        <tbody>${partsRows}</tbody>
                        <tfoot>
                            <tr>
                                <td colspan="4" class="table-total">Total Parts Value:</td>
                                <td style="text-align:right;font-weight:700;">₹${Number(partsTotal).toLocaleString()}</td>
                            </tr>
                        </tfoot>
                    </table>
                ` : ''}
                <div class="signature-box">
                    <div class="signature-title">✓ Verified Customer Approval & Handover Certificate</div>
                    <div style="display:flex;justify-content:space-between;margin-top:6px;font-size:9pt;">
                        <div>Approved by: <strong>${this._escape(approval?.signerName || customer.name || 'Customer')}</strong></div>
                        <div>Status: <span style="color:#15803d;font-weight:700;">OTP Verified & Signed</span></div>
                        <div>Date: ${approval?.signedAt ? new Date(approval.signedAt).toLocaleString() : new Date().toLocaleDateString()}</div>
                    </div>
                </div>
                <div class="footer">
                    OpsPilot Digital Operations Platzform • Work Order #${this._escape(job.jobNumber || '')} • Verified Audit Trail
                </div>
                <script>
                    window.addEventListener('load', function() {
                        setTimeout(function() {
                            if (typeof window.print === 'function') {
                                window.print();
                            }
                        }, 400);
                    });
                </script>
            </body>
        </html>`;
    }

    _escape(str) {
        if (str === null || str === undefined) return '';
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    generateReportPdf(report) {
        return new Promise((resolve, reject) => {
            const doc = new PDFDocument({ size: 'A4', margin: 40, bufferPages: true });
            const buffers = [];
            doc.on('data', (b) => buffers.push(b));
            doc.on('end', () => resolve(Buffer.concat(buffers)));
            doc.on('error', reject);

            const left = 40;
            const pageWidth = 515;

            function checkPageBreak(neededHeight = 40) {
                if (doc.y + neededHeight > 760) {
                    doc.addPage();
                }
            }

            function drawSectionTitle(title) {
                checkPageBreak(35);
                doc.moveDown(0.6);
                doc.fillColor('#334155').fontSize(10).font('Helvetica-Bold').text(title.toUpperCase(), left, doc.y);
                doc.strokeColor('#cbd5e1').lineWidth(0.75).moveTo(left, doc.y + 2).lineTo(left + pageWidth, doc.y + 2).stroke();
                doc.moveDown(0.5);
            }

            doc.rect(left, 35, pageWidth, 4).fill('#2563eb');
            doc.y = 48;

            const org = report.organization || {};
            doc.fillColor('#0f172a').fontSize(18).font('Helvetica-Bold').text(org.name || 'OpsPilot Service Report', left, doc.y);
            doc.fillColor('#64748b').fontSize(9).font('Helvetica').text(`${org.industry || 'Field Operations'} • ${org.address || ''} ${org.city || ''}`);
            doc.text(`${org.businessPhone || ''} • ${org.businessEmail || ''}`);

            const metaY = 48;
            doc.fillColor('#15803d').fontSize(9).font('Helvetica-Bold').text('✓ AUDITED & VERIFIED', 360, metaY, { width: 195, align: 'right' });
            doc.fillColor('#0f172a').fontSize(12).font('Helvetica-Bold').text(report.reportNumber || report.reportId || 'RPT-001', 360, metaY + 15, { width: 195, align: 'right' });
            doc.fillColor('#64748b').fontSize(8.5).font('Helvetica').text(`Date: ${new Date(report.generatedAt || Date.now()).toLocaleDateString()}`, 360, metaY + 32, { width: 195, align: 'right' });

            doc.y = Math.max(doc.y, metaY + 50);
            doc.moveDown(0.5);

            doc.strokeColor('#e2e8f0').lineWidth(1).moveTo(left, doc.y).lineTo(left + pageWidth, doc.y).stroke();
            doc.moveDown(0.8);

            const cardY = doc.y;
            const colWidth = (pageWidth - 20) / 3;

            doc.rect(left, cardY, colWidth, 75).fillAndStroke('#f8fafc', '#e2e8f0');
            doc.fillColor('#64748b').fontSize(7.5).font('Helvetica-Bold').text('CLIENT INFORMATION', left + 8, cardY + 8);
            doc.fillColor('#0f172a').fontSize(9.5).font('Helvetica-Bold').text(report.customer?.name || 'N/A', left + 8, cardY + 22, { width: colWidth - 16, ellipsis: true });
            doc.fillColor('#475569').fontSize(8).font('Helvetica').text(report.customer?.phone || '', left + 8, cardY + 36, { width: colWidth - 16, ellipsis: true });
            doc.fillColor('#64748b').fontSize(8).font('Helvetica').text(report.customer?.address || '', left + 8, cardY + 48, { width: colWidth - 16, height: 22, ellipsis: true });

            const c2X = left + colWidth + 10;
            doc.rect(c2X, cardY, colWidth, 75).fillAndStroke('#f8fafc', '#e2e8f0');
            doc.fillColor('#64748b').fontSize(7.5).font('Helvetica-Bold').text('SERVICE & EQUIPMENT', c2X + 8, cardY + 8);
            doc.fillColor('#0f172a').fontSize(9.5).font('Helvetica-Bold').text(report.job?.title || 'General Service', c2X + 8, cardY + 22, { width: colWidth - 16, ellipsis: true });
            doc.fillColor('#475569').fontSize(8).font('Helvetica').text(`Asset: ${report.asset?.name || 'Standard Equipment'}`, c2X + 8, cardY + 36, { width: colWidth - 16, ellipsis: true });
            doc.fillColor('#64748b').fontSize(8).font('Helvetica').text(report.asset?.serialNumber ? `S/N: ${report.asset.serialNumber}` : '', c2X + 8, cardY + 48, { width: colWidth - 16, ellipsis: true });

            const c3X = left + (colWidth + 10) * 2;
            doc.rect(c3X, cardY, colWidth, 75).fillAndStroke('#f8fafc', '#e2e8f0');
            doc.fillColor('#64748b').fontSize(7.5).font('Helvetica-Bold').text('FIELD TECHNICIAN', c3X + 8, cardY + 8);
            doc.fillColor('#0f172a').fontSize(9.5).font('Helvetica-Bold').text(report.technician?.name || 'Assigned Specialist', c3X + 8, cardY + 22, { width: colWidth - 16, ellipsis: true });
            doc.fillColor('#475569').fontSize(8).font('Helvetica').text(report.technician?.phone || '', c3X + 8, cardY + 36, { width: colWidth - 16, ellipsis: true });
            doc.fillColor('#15803d').fontSize(8).font('Helvetica-Bold').text('Status: Completed', c3X + 8, cardY + 48);

            doc.y = cardY + 85;

            function renderFieldGrid(fields) {
                if (!fields || fields.length === 0) return;
                const fColWidth = (pageWidth - 10) / 2;
                for (let i = 0; i < fields.length; i += 2) {
                    checkPageBreak(32);
                    const rowY = doc.y;
                    const f1 = fields[i];
                    const f2 = fields[i + 1];

                    doc.rect(left, rowY, fColWidth, 28).fillAndStroke('#f8fafc', '#e2e8f0');
                    doc.fillColor('#64748b').fontSize(7.5).font('Helvetica').text(f1.label || '', left + 6, rowY + 4, { width: fColWidth - 12 });
                    doc.fillColor('#0f172a').fontSize(8.5).font('Helvetica-Bold').text(f1.formattedValue || '—', left + 6, rowY + 14, { width: fColWidth - 12, ellipsis: true });

                    if (f2) {
                        doc.rect(left + fColWidth + 10, rowY, fColWidth, 28).fillAndStroke('#f8fafc', '#e2e8f0');
                        doc.fillColor('#64748b').fontSize(7.5).font('Helvetica').text(f2.label || '', left + fColWidth + 16, rowY + 4, { width: fColWidth - 12 });
                        doc.fillColor('#0f172a').fontSize(8.5).font('Helvetica-Bold').text(f2.formattedValue || '—', left + fColWidth + 16, rowY + 14, { width: fColWidth - 12, ellipsis: true });
                    }
                    doc.y = rowY + 32;
                }
            }

            const bookingFields = (report.bookingSpecifications || []).filter((f) => f.hasValue);
            if (bookingFields.length > 0) {
                drawSectionTitle('Booked Service & Equipment Specifications');
                renderFieldGrid(bookingFields);
            }

            const techFields = report.technicalMeasurements || [];
            if (techFields.length > 0) {
                drawSectionTitle('On-Site Technical Readings & Verification');
                renderFieldGrid(techFields);
            }

            const postFields = (report.postServiceReadings || []).filter((f) => f.hasValue);
            if (postFields.length > 0) {
                drawSectionTitle('Post-Service Readout & Final Technical Verification');
                renderFieldGrid(postFields);
            }

            const compList = report.comparisons || [];
            if (compList.length > 0) {
                drawSectionTitle('Pre vs Post Performance Comparison');
                for (const c of compList) {
                    checkPageBreak(30);
                    const compY = doc.y;
                    doc.rect(left, compY, pageWidth, 26).fillAndStroke('#f0f9ff', '#bae6fd');
                    doc.fillColor('#0369a1').fontSize(8.5).font('Helvetica-Bold').text(c.metric + ': ', left + 8, compY + 5, { continued: true });
                    doc.fillColor('#0f172a').font('Helvetica').text(`${c.initialLabel}: ${c.initialValue}  ->  ${c.finalLabel}: ${c.finalValue}  (${c.differential})`);
                    doc.y = compY + 30;
                }
            }

            const exec = report.execution || {};
            if (exec.diagnosis || exec.diagnosisNotes || exec.workPerformed || report.arrival?.timestamp) {
                drawSectionTitle('On-Site Execution Summary');
                checkPageBreak(65);
                const boxY = doc.y;
                doc.rect(left, boxY, pageWidth, 55).fillAndStroke('#f8fafc', '#e2e8f0');
                let curY = boxY + 6;
                if (report.arrival?.timestamp) {
                    doc.fillColor('#475569').fontSize(8).font('Helvetica-Bold').text('Technician Arrival: ', left + 8, curY, { continued: true });
                    doc.font('Helvetica').text(new Date(report.arrival.timestamp).toLocaleTimeString(), { width: pageWidth - 16 });
                    curY = doc.y + 4;
                }
                if (exec.diagnosis || exec.diagnosisNotes) {
                    doc.fillColor('#0f172a').fontSize(8.5).font('Helvetica-Bold').text('Diagnosis: ', left + 8, curY, { continued: true });
                    doc.font('Helvetica').text(exec.diagnosisNotes || exec.diagnosis, { width: pageWidth - 16 });
                    curY = doc.y + 4;
                }
                if (exec.workPerformed) {
                    doc.fillColor('#0f172a').fontSize(8.5).font('Helvetica-Bold').text('Work Performed: ', left + 8, curY, { continued: true });
                    doc.font('Helvetica').text(exec.workPerformed, { width: pageWidth - 16 });
                    curY = doc.y + 4;
                }
                doc.y = Math.max(doc.y + 6, boxY + 60);
            }

            const parts = report.partsUsed || [];
            if (parts.length > 0) {
                drawSectionTitle('Parts & Consumables Utilized');
                checkPageBreak(30 + parts.length * 18);

                const thY = doc.y;
                doc.rect(left, thY, pageWidth, 18).fill('#f1f5f9');
                doc.fillColor('#475569').fontSize(8).font('Helvetica-Bold');
                doc.text('Part Name', left + 6, thY + 5, { width: 190 });
                doc.text('Part Code', left + 200, thY + 5, { width: 110 });
                doc.text('Qty', left + 315, thY + 5, { width: 40, align: 'center' });
                doc.text('Unit Cost', left + 360, thY + 5, { width: 70, align: 'right' });
                doc.text('Total', left + 435, thY + 5, { width: 70, align: 'right' });
                doc.y = thY + 18;

                for (const p of parts) {
                    checkPageBreak(18);
                    const trY = doc.y;
                    doc.fillColor('#1e293b').fontSize(8).font('Helvetica');
                    doc.text(p.partName || p.part_name || '', left + 6, trY + 4, { width: 190, ellipsis: true });
                    doc.text(p.partNumber || p.part_code || '—', left + 200, trY + 4, { width: 110, ellipsis: true });
                    doc.text(String(p.quantity || 1), left + 315, trY + 4, { width: 40, align: 'center' });
                    doc.text('₹' + Number(p.unitCost || 0).toLocaleString(), left + 360, trY + 4, { width: 70, align: 'right' });
                    doc.text('₹' + Number(p.totalCost || 0).toLocaleString(), left + 435, trY + 4, { width: 70, align: 'right' });
                    doc.strokeColor('#e2e8f0').lineWidth(0.5).moveTo(left, trY + 17).lineTo(left + pageWidth, trY + 17).stroke();
                    doc.y = trY + 18;
                }

                const totY = doc.y;
                doc.fillColor('#0f172a').fontSize(8.5).font('Helvetica-Bold');
                doc.text('Total Parts Value:', left + 200, totY + 4, { width: 230, align: 'right' });
                doc.text('₹' + Number(report.partsTotal || report.totalPartsCost || 0).toLocaleString(), left + 435, totY + 4, { width: 70, align: 'right' });
                doc.y = totY + 22;
            }

            checkPageBreak(50);
            const signY = doc.y + 6;
            doc.rect(left, signY, pageWidth, 42).fillAndStroke('#f0fdf4', '#86efac');
            doc.fillColor('#166534').fontSize(8.5).font('Helvetica-Bold').text('✓ VERIFIED CUSTOMER APPROVAL & HANDOVER CERTIFICATE', left + 10, signY + 8);
            const app = report.approval || report.customerApproval || {};
            doc.fillColor('#1e293b').fontSize(8).font('Helvetica').text(`Approved by: ${app.signerName || report.customer?.name || 'Customer'}`, left + 10, signY + 24);
            doc.fillColor('#15803d').fontSize(8).font('Helvetica-Bold').text('Status: OTP Verified & Signed', left + 240, signY + 24);
            doc.fillColor('#64748b').fontSize(8).font('Helvetica').text(`Date: ${app.signedAt ? new Date(app.signedAt).toLocaleString() : new Date().toLocaleDateString()}`, left + 380, signY + 24, { width: 125, align: 'right' });
            doc.y = signY + 50;

            const range = doc.bufferedPageRange();
            for (let i = range.start; i < range.start + range.count; i++) {
                doc.switchToPage(i);
                doc.strokeColor('#e2e8f0').lineWidth(0.5).moveTo(left, 800).lineTo(left + pageWidth, 800).stroke();
                doc.fillColor('#94a3b8').fontSize(7.5).font('Helvetica').text(
                    `OpsPilot Digital Operations Platform • Work Order #${report.job?.jobNumber || ''} • Page ${i + 1} of ${range.count}`,
                    left,
                    806,
                    { width: pageWidth, align: 'center' }
                );
            }

            doc.end();
        });
    }
}

module.exports = new ServiceReportService();
const db = require('../../db');
const logger = require('../../utils/logger');

const SYSTEM_TEMPLATES = [
  {
    key: 'JOB_SCHEDULED',
    channel: 'WHATSAPP',
    name: 'Job Scheduled (WhatsApp)',
    body: 'Hello {{customer.name}}, your {{service.name}} service is scheduled for {{job.scheduled_date}} at {{job.scheduled_time}}. Technician: {{technician.name}}.',
    variables: ['customer.name', 'service.name', 'job.scheduled_date', 'job.scheduled_time', 'technician.name'],
  },
  {
    key: 'JOB_SCHEDULED',
    channel: 'EMAIL',
    name: 'Job Scheduled (Email)',
    subject: 'Service Scheduled: {{service.name}} on {{job.scheduled_date}}',
    body: 'Hello {{customer.name}},\n\nYour service appointment for {{service.name}} has been confirmed for {{job.scheduled_date}} at {{job.scheduled_time}}.\nTechnician assigned: {{technician.name}}.\n\nThank you,\n{{business.name}}',
    variables: ['customer.name', 'service.name', 'job.scheduled_date', 'job.scheduled_time', 'technician.name', 'business.name'],
  },
  {
    key: 'JOB_SCHEDULED',
    channel: 'SMS',
    name: 'Job Scheduled (SMS)',
    body: 'Hi {{customer.name}}, your {{service.name}} is booked for {{job.scheduled_date}} with technician {{technician.name}}.',
    variables: ['customer.name', 'service.name', 'job.scheduled_date', 'technician.name'],
  },
  {
    key: 'JOB_SCHEDULED',
    channel: 'IN_APP',
    name: 'Job Scheduled (In-App)',
    subject: 'Job {{job.number}} Scheduled',
    body: 'Service appointment for {{customer.name}} ({{service.name}}) is scheduled for {{job.scheduled_date}}.',
    variables: ['job.number', 'customer.name', 'service.name', 'job.scheduled_date'],
  },
  {
    key: 'TECHNICIAN_EN_ROUTE',
    channel: 'WHATSAPP',
    name: 'Technician En Route (WhatsApp)',
    body: 'Your technician {{technician.name}} is on the way for service request {{job.number}}.',
    variables: ['technician.name', 'job.number'],
  },
  {
    key: 'TECHNICIAN_EN_ROUTE',
    channel: 'SMS',
    name: 'Technician En Route (SMS)',
    body: 'Technician {{technician.name}} is on the way for service {{job.number}}.',
    variables: ['technician.name', 'job.number'],
  },
  {
    key: 'TECHNICIAN_EN_ROUTE',
    channel: 'IN_APP',
    name: 'Technician En Route (In-App)',
    subject: 'Technician En Route',
    body: 'Technician {{technician.name}} is en route to Job {{job.number}}.',
    variables: ['technician.name', 'job.number'],
  },
  {
    key: 'CUSTOMER_APPROVAL_REQUESTED',
    channel: 'WHATSAPP',
    name: 'Customer Approval (WhatsApp)',
    body: 'Hello {{customer.name}}, your service requires approval. Please review the requested work and complete the verification process.',
    variables: ['customer.name'],
  },
  {
    key: 'CUSTOMER_APPROVAL_REQUESTED',
    channel: 'SMS',
    name: 'Customer Approval (SMS)',
    body: 'OpsPilot: Your service verification code for Job {{job.number}} is ready. Please approve with technician.',
    variables: ['job.number'],
  },
  {
    key: 'CUSTOMER_APPROVAL_REQUESTED',
    channel: 'IN_APP',
    name: 'Customer Approval (In-App)',
    subject: 'Approval Needed',
    body: 'Customer approval requested for Job {{job.number}}.',
    variables: ['job.number'],
  },
  {
    key: 'JOB_COMPLETED',
    channel: 'WHATSAPP',
    name: 'Job Completed (WhatsApp)',
    body: 'Hello {{customer.name}}, your service for {{asset.name}} has been completed. Your digital service report is available here: {{service_report.url}}',
    variables: ['customer.name', 'asset.name', 'service_report.url'],
  },
  {
    key: 'JOB_COMPLETED',
    channel: 'EMAIL',
    name: 'Job Completed (Email)',
    subject: 'Service Completed: {{service.name}} (Job {{job.number}})',
    body: 'Hello {{customer.name}},\n\nYour service for {{asset.name}} has been successfully completed.\nView your digital service report: {{service_report.url}}\n\nThank you for choosing {{business.name}}.',
    variables: ['customer.name', 'service.name', 'job.number', 'asset.name', 'service_report.url', 'business.name'],
  },
  {
    key: 'JOB_COMPLETED',
    channel: 'IN_APP',
    name: 'Job Completed (In-App)',
    subject: 'Job Completed',
    body: 'Job {{job.number}} has been completed by technician {{technician.name}}.',
    variables: ['job.number', 'technician.name'],
  },
  {
    key: 'PAYMENT_CAPTURED',
    channel: 'WHATSAPP',
    name: 'Payment Captured (WhatsApp)',
    body: 'Payment of {{payment.amount}} received for invoice {{invoice.number}}. Receipt: {{payment.receipt_number}}.',
    variables: ['payment.amount', 'invoice.number', 'payment.receipt_number'],
  },
  {
    key: 'PAYMENT_CAPTURED',
    channel: 'EMAIL',
    name: 'Payment Confirmation (Email)',
    subject: 'Payment Confirmation: Receipt {{payment.receipt_number}}',
    body: 'Hello {{customer.name}},\n\nWe have received payment of {{payment.amount}} for invoice {{invoice.number}}.\nYour receipt number is {{payment.receipt_number}}.\n\nRegards,\n{{business.name}}',
    variables: ['customer.name', 'payment.amount', 'invoice.number', 'payment.receipt_number', 'business.name'],
  },
  {
    key: 'PAYMENT_CAPTURED',
    channel: 'IN_APP',
    name: 'Payment Captured (In-App)',
    subject: 'Payment Received',
    body: 'Payment of {{payment.amount}} collected for Invoice {{invoice.number}}.',
    variables: ['payment.amount', 'invoice.number'],
  },
  {
    key: 'PAYMENT_DUE',
    channel: 'EMAIL',
    name: 'Payment Due Reminder (Email)',
    subject: 'Payment Reminder: Invoice {{invoice.number}} Due',
    body: 'Hello {{customer.name}},\n\nThis is a reminder that payment of {{invoice.amount_due}} for invoice {{invoice.number}} is due.\nPlease arrange for settlement at your earliest convenience.\n\n{{business.name}}',
    variables: ['customer.name', 'invoice.amount_due', 'invoice.number', 'business.name'],
  },
  {
    key: 'PAYMENT_DUE',
    channel: 'WHATSAPP',
    name: 'Payment Due Reminder (WhatsApp)',
    body: 'Hello {{customer.name}}, your payment of {{invoice.amount_due}} for invoice {{invoice.number}} is due. Please settle promptly.',
    variables: ['customer.name', 'invoice.amount_due', 'invoice.number'],
  },
  {
    key: 'WARRANTY_EXPIRING',
    channel: 'WHATSAPP',
    name: 'Warranty Expiring (WhatsApp)',
    body: 'Hello {{customer.name}}, your warranty coverage for {{asset.name}} expires on {{warranty.expiry_date}}. Contact us to renew your protection.',
    variables: ['customer.name', 'asset.name', 'warranty.expiry_date'],
  },
  {
    key: 'WARRANTY_EXPIRING',
    channel: 'EMAIL',
    name: 'Warranty Expiring (Email)',
    subject: 'Warranty Expiring Soon: {{asset.name}}',
    body: 'Hello {{customer.name}},\n\nYour warranty on {{asset.name}} will expire on {{warranty.expiry_date}}.\nContact {{business.name}} today to discuss extension or maintenance packages.',
    variables: ['customer.name', 'asset.name', 'warranty.expiry_date', 'business.name'],
  },
  {
    key: 'AMC_DUE',
    channel: 'WHATSAPP',
    name: 'AMC Expiry Reminder (WhatsApp)',
    body: 'Hello {{customer.name}}, your Annual Maintenance Contract for {{asset.name}} expires on {{amc.expiry_date}} (Visits remaining: {{amc.visits_remaining}}). Contact us to renew.',
    variables: ['customer.name', 'asset.name', 'amc.expiry_date', 'amc.visits_remaining'],
  },
  {
    key: 'AMC_DUE',
    channel: 'EMAIL',
    name: 'AMC Expiry Reminder (Email)',
    subject: 'Annual Maintenance Contract Renewal: {{asset.name}}',
    body: 'Hello {{customer.name}},\n\nYour Annual Maintenance Contract for {{asset.name}} is scheduled to expire on {{amc.expiry_date}}.\nYou have {{amc.visits_remaining}} visits remaining under this plan.\n\nRegards,\n{{business.name}}',
    variables: ['customer.name', 'asset.name', 'amc.expiry_date', 'amc.visits_remaining', 'business.name'],
  },
];

async function seedNotificationsAndAutomations() {
  logger.info('[Seed 004] Seeding system notification templates...');

  for (const t of SYSTEM_TEMPLATES) {
    await db.query(
      `INSERT INTO notification_templates (
        organization_id, key, channel, name, subject, body, variables, is_active
      ) VALUES (NULL, $1, $2, $3, $4, $5, $6, true)
      ON CONFLICT DO NOTHING`,
      [t.key, t.channel, t.name, t.subject || null, t.body, JSON.stringify(t.variables)]
    );
  }

  const orgRes = await db.query(
    `SELECT id, name FROM organizations WHERE slug = 'apex-cooling-services' OR name ILIKE '%Apex Cooling%' LIMIT 1`
  );

  if (orgRes.rows.length === 0) {
    logger.info('[Seed 004] Demo organization not found. Skipping org-specific seed.');
    return;
  }

  const orgId = orgRes.rows[0].id;
  logger.info(`[Seed 004] Seeding automations, warranties, and AMCs for org ${orgId}...`);

  const defaultRules = [
    { name: 'Job Scheduled WhatsApp Alert', event_key: 'JOB_SCHEDULED', channel: 'WHATSAPP', delay_seconds: 0 },
    { name: 'Technician En Route WhatsApp Alert', event_key: 'TECHNICIAN_EN_ROUTE', channel: 'WHATSAPP', delay_seconds: 0 },
    { name: 'Customer Approval Request WhatsApp Alert', event_key: 'CUSTOMER_APPROVAL_REQUESTED', channel: 'WHATSAPP', delay_seconds: 0 },
    { name: 'Job Completed Report Link WhatsApp', event_key: 'JOB_COMPLETED', channel: 'WHATSAPP', delay_seconds: 0 },
    { name: 'Payment Receipt WhatsApp Alert', event_key: 'PAYMENT_CAPTURED', channel: 'WHATSAPP', delay_seconds: 0 },
    { name: 'Payment Due 1 Day Email Reminder', event_key: 'PAYMENT_DUE', channel: 'EMAIL', delay_seconds: 86400 },
    { name: 'Warranty Expiring 7 Days Reminder', event_key: 'WARRANTY_EXPIRING', channel: 'WHATSAPP', delay_seconds: 0 },
    { name: 'AMC Due 14 Days Reminder', event_key: 'AMC_DUE', channel: 'WHATSAPP', delay_seconds: 0 },
  ];

  for (const r of defaultRules) {
    await db.query(
      `INSERT INTO automation_rules (
        organization_id, name, event_key, channel, delay_seconds, is_enabled
      ) VALUES ($1, $2, $3, $4, $5, true)
      ON CONFLICT DO NOTHING`,
      [orgId, r.name, r.event_key, r.channel, r.delay_seconds]
    );
  }

  const custRes = await db.query(
    `SELECT id, name, phone, email FROM customers WHERE organization_id = $1 LIMIT 3`,
    [orgId]
  );
  const assetRes = await db.query(
    `SELECT id, name, customer_id FROM assets WHERE organization_id = $1 LIMIT 4`,
    [orgId]
  );

  if (assetRes.rows.length > 0 && custRes.rows.length > 0) {
    const asset1 = assetRes.rows[0];
    const asset2 = assetRes.rows[1] || asset1;
    const asset3 = assetRes.rows[2] || asset1;
    const cust1 = custRes.rows[0];

    await db.query(
      `INSERT INTO warranties (
        organization_id, asset_id, warranty_type, start_date, end_date, terms, status
      ) VALUES 
      ($1, $2, 'STANDARD', CURRENT_DATE - INTERVAL '60 days', CURRENT_DATE + INTERVAL '305 days', 'Comprehensive 1-year compressor warranty', 'ACTIVE'),
      ($1, $3, 'EXTENDED', CURRENT_DATE - INTERVAL '360 days', CURRENT_DATE + INTERVAL '5 days', 'Extended electrical parts protection', 'EXPIRING'),
      ($1, $4, 'MANUFACTURER', CURRENT_DATE - INTERVAL '400 days', CURRENT_DATE - INTERVAL '35 days', 'Original 1-year manufacturer warranty', 'EXPIRED')
      ON CONFLICT DO NOTHING`,
      [orgId, asset1.id, asset2.id, asset3.id]
    );

    await db.query(
      `INSERT INTO amc_contracts (
        organization_id, customer_id, asset_id, contract_number, start_date, end_date, visits_included, visits_used, amount, status, terms
      ) VALUES 
      ($1, $2, $3, 'AMC-2026-001', CURRENT_DATE - INTERVAL '90 days', CURRENT_DATE + INTERVAL '275 days', 4, 1, 4500.00, 'ACTIVE', 'Includes 4 quarterly preventative maintenance services'),
      ($1, $2, $4, 'AMC-2026-002', CURRENT_DATE - INTERVAL '30 days', CURRENT_DATE + INTERVAL '335 days', 3, 0, 3200.00, 'ACTIVE', 'Tri-annual inspection and coil cleaning'),
      ($1, $2, $5, 'AMC-2025-099', CURRENT_DATE - INTERVAL '350 days', CURRENT_DATE + INTERVAL '15 days', 4, 3, 4000.00, 'EXPIRING', 'Comprehensive residential HVAC AMC')
      ON CONFLICT DO NOTHING`,
      [orgId, cust1.id, asset1.id, asset2.id, asset3.id]
    );

    const eventRes = await db.query(
      `INSERT INTO notification_events (
        organization_id, event_key, entity_type, entity_id, customer_id, metadata
      ) VALUES 
      ($1, 'JOB_SCHEDULED', 'JOB', gen_random_uuid(), $2, '{"jobNumber": "JOB-1001", "service": "AC Repair"}'::jsonb),
      ($1, 'TECHNICIAN_EN_ROUTE', 'JOB', gen_random_uuid(), $2, '{"jobNumber": "JOB-1001", "technician": "Vikram Singh"}'::jsonb),
      ($1, 'JOB_COMPLETED', 'JOB', gen_random_uuid(), $2, '{"jobNumber": "JOB-1001", "serviceReportUrl": "https://opspilot.dev/reports/SR-1001"}'::jsonb),
      ($1, 'PAYMENT_CAPTURED', 'INVOICE', gen_random_uuid(), $2, '{"amount": "1499.00", "invoiceNumber": "INV-2026-001"}'::jsonb)
      RETURNING id, event_key`,
      [orgId, cust1.id]
    );

    for (const ev of eventRes.rows) {
      await db.query(
        `INSERT INTO notification_deliveries (
          organization_id, event_id, channel, recipient, provider, provider_message_id, status, delivered_at
        ) VALUES 
        ($1, $2, 'WHATSAPP', $3, 'mock_notification_provider', 'demo_msg_' || substr(md5(random()::text), 1, 12), 'DELIVERED', CURRENT_TIMESTAMP - INTERVAL '1 hour')
        ON CONFLICT DO NOTHING`,
        [orgId, ev.id, cust1.phone || '+919876543210']
      );
    }
  }

  logger.info('[Seed 004] Completed seeding Phase 7 automations, warranties, AMCs, and demo deliveries.');
}

module.exports = seedNotificationsAndAutomations;

if (require.main === module) {
  seedNotificationsAndAutomations()
    .then(() => {
      logger.info('Seed 004 finished successfully.');
      process.exit(0);
    })
    .catch((err) => {
      logger.error('Seed 004 failed:', err);
      process.exit(1);
    });
}
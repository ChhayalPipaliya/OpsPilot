const { query, getClient } = require('../../config/db');
const logger = require('../../utils/logger');

const INDUSTRIES_CONFIG = {
  ac_hvac: {
    categories: [
      { key: 'residential_ac', name: 'Residential AC', description: 'Split and window AC units for homes and apartments', sort_order: 1 },
      { key: 'commercial_hvac', name: 'Commercial HVAC', description: 'Ducted, VRV/VRF, and centralized cooling plants', sort_order: 2 },
      { key: 'maintenance', name: 'Maintenance & Service', description: 'Routine filter cleaning, health checks, and preventive tune-ups', sort_order: 3 },
      { key: 'repair', name: 'Diagnosis & Repair', description: 'Compressor, PCB, sensor, fan motor, and leak repairs', sort_order: 4 },
      { key: 'gas_charging', name: 'Gas Charging & Pressure', description: 'Refrigerant leak detection, vacuuming, and refilling', sort_order: 5 },
      { key: 'deep_cleaning', name: 'Deep Cleaning & Foam Wash', description: 'Pressure jet wash, coil foam cleaning, and sanitization', sort_order: 6 },
    ],
    services: [
      { key: 'ac_installation', name: 'AC Installation', category_key: 'residential_ac', duration: 120, price: 1499.00, desc: 'Complete indoor & outdoor unit mounting, piping, vacuuming, and testing' },
      { key: 'ac_general_service', name: 'AC General Service', category_key: 'maintenance', duration: 45, price: 499.00, desc: 'Filter wash, cooling coil brushing, drain tray cleaning, and gas check' },
      { key: 'ac_deep_cleaning', name: 'AC Deep Foam Jet Cleaning', category_key: 'deep_cleaning', duration: 60, price: 899.00, desc: 'High-pressure jet wash with antimicrobial foaming cleaner and drain flush' },
      { key: 'ac_gas_charging', name: 'AC Gas Charging', category_key: 'gas_charging', duration: 90, price: 2499.00, desc: 'Nitrogen pressure testing, vacuum pump evacuation, and full refrigerant charge' },
      { key: 'ac_repair', name: 'AC Repair & Diagnosis', category_key: 'repair', duration: 60, price: 399.00, desc: 'Comprehensive electrical, compressor, PCB, and capacitor inspection' },
      { key: 'ac_preventive_maintenance', name: 'AC Preventive Maintenance', category_key: 'maintenance', duration: 90, price: 1199.00, desc: 'Full multi-point electrical and mechanical diagnostic tune-up' },
    ],
    custom_fields: [
      { key: 'ac_type', name: 'AC Type', field_type: 'select', is_required: true, options: ['Split AC', 'Window AC', 'Cassette AC', 'Ducted AC', 'Tower AC'], sort_order: 1, field_stage: 'REQUEST' },
      { key: 'brand', name: 'Brand', field_type: 'select', is_required: true, options: ['Voltas', 'Daikin', 'Blue Star', 'LG', 'Samsung', 'Hitachi', 'Carrier', 'Panasonic', 'O General', 'Lloyd', 'Other'], sort_order: 2, field_stage: 'REQUEST' },
      { key: 'capacity_ton', name: 'Capacity (Ton)', field_type: 'decimal', is_required: true, placeholder: 'e.g. 1.5', default_value: '1.5', sort_order: 3, field_stage: 'REQUEST' },
      { key: 'refrigerant_type', name: 'Refrigerant Type', field_type: 'select', is_required: true, options: ['R32', 'R410A', 'R22', 'R134a', 'Unknown'], sort_order: 4, field_stage: 'REQUEST' },
      { key: 'installation_type', name: 'Installation Mount', field_type: 'select', is_required: false, options: ['Balcony Grill', 'Outer Wall Bracket', 'Terrace', 'Ground Floor'], sort_order: 5, field_stage: 'REQUEST' },
      { key: 'problem_description', name: 'Problem Description', field_type: 'textarea', is_required: false, placeholder: 'Describe cooling deficiency, strange noises, or water leaks...', sort_order: 6, field_stage: 'REQUEST' },
      { key: 'current_pressure', name: 'Current Standing Pressure (PSI)', field_type: 'number', is_required: false, placeholder: 'e.g. 60', sort_order: 7, field_stage: 'TECHNICIAN' },
      { key: 'required_pressure', name: 'Target Running Pressure (PSI)', field_type: 'number', is_required: false, placeholder: 'e.g. 125', sort_order: 8, field_stage: 'TECHNICIAN' },
      { key: 'warranty_status', name: 'Warranty Status', field_type: 'select', is_required: false, options: ['Under Brand Warranty', 'Out of Warranty', 'AMC Active'], default_value: 'Out of Warranty', sort_order: 9, field_stage: 'REQUEST' },
      { key: 'final_running_pressure', name: 'Final Running Pressure (PSI)', field_type: 'number', is_required: false, placeholder: 'e.g. 125', sort_order: 10, field_stage: 'POST_SERVICE' },
      { key: 'final_outlet_temperature', name: 'Final Outlet Temperature (°C)', field_type: 'number', is_required: false, placeholder: 'e.g. 12', sort_order: 11, field_stage: 'POST_SERVICE' },
      { key: 'service_result', name: 'Service Result', field_type: 'select', is_required: false, options: ['Optimal Cooling Passed', 'Gas Refill Required', 'Major Repair Needed'], default_value: 'Optimal Cooling Passed', sort_order: 12, field_stage: 'POST_SERVICE' },
    ],
    workflow: {
      name: 'Standard AC Service & Repair Workflow',
      description: 'Default operational procedure for residential and light-commercial AC jobs',
      steps: [
        { step_key: 'request', step_name: 'Customer Request', step_type: 'request', sort_order: 1, is_required: true },
        { step_key: 'scheduling', step_name: 'Schedule Visit', step_type: 'scheduling', sort_order: 2, is_required: true },
        { step_key: 'assignment', step_name: 'Assign Technician', step_type: 'assignment', sort_order: 3, is_required: true },
        { step_key: 'technician_arrival', step_name: 'Technician Arrival', step_type: 'technician_arrival', sort_order: 4, is_required: true },
        { step_key: 'diagnosis', step_name: 'System Diagnosis', step_type: 'diagnosis', sort_order: 5, is_required: true },
        { step_key: 'before_photo', step_name: 'Before Photos & Readings', step_type: 'before_photo', sort_order: 6, is_required: false },
        { step_key: 'work', step_name: 'Perform Service / Repair', step_type: 'work', sort_order: 7, is_required: true },
        { step_key: 'parts', step_name: 'Parts & Consumables Used', step_type: 'parts', sort_order: 8, is_required: false },
        { step_key: 'after_photo', step_name: 'After Photos & Temp Check', step_type: 'after_photo', sort_order: 9, is_required: false },
        { step_key: 'customer_approval', step_name: 'Customer OTP & Approval', step_type: 'customer_approval', sort_order: 10, is_required: true },
        { step_key: 'completion', step_name: 'Complete Job & Payment', step_type: 'completion', sort_order: 11, is_required: true },
      ],
    },
  },

  solar: {
    categories: [
      { key: 'solar_installation', name: 'Solar Installation', description: 'Rooftop on-grid and hybrid plant setups', sort_order: 1 },
      { key: 'survey', name: 'Site Survey & Assessment', description: 'Shadow analysis, roof structure, and load calculations', sort_order: 2 },
      { key: 'inverter_service', name: 'Inverter & Electrical', description: 'Inverter error diagnosis, wiring, and grid sync', sort_order: 3 },
      { key: 'panel_maintenance', name: 'Panel Cleaning & Maintenance', description: 'Periodic high-pressure demineralized water cleaning', sort_order: 4 },
    ],
    services: [
      { key: 'solar_site_survey', name: 'Solar Site Survey', category_key: 'survey', duration: 90, price: 999.00, desc: 'Roof measurement, shadow profile, structural load, and electrical capacity audit' },
      { key: 'solar_installation', name: 'Rooftop Solar Installation', category_key: 'solar_installation', duration: 480, price: 14999.00, desc: 'Structure assembly, panel mounting, DC wiring, inverter setup, and earthing' },
      { key: 'inverter_repair', name: 'Solar Inverter Repair', category_key: 'inverter_service', duration: 120, price: 1899.00, desc: 'DC/AC surge check, MPPT testing, error code clearance, and board repair' },
      { key: 'panel_cleaning', name: 'Solar Panel Deep Cleaning', category_key: 'panel_maintenance', duration: 90, price: 799.00, desc: 'Water jet scrubbing, bird drop removal, and performance yield inspection' },
      { key: 'solar_maintenance', name: 'Solar Preventive Maintenance', category_key: 'panel_maintenance', duration: 120, price: 1499.00, desc: 'Thermography scan, wire torque check, earth resistance, and generation check' },
      { key: 'system_inspection', name: 'Solar System Performance Inspection', category_key: 'survey', duration: 60, price: 899.00, desc: 'Generation discrepancy analysis and net-metering synchronization audit' },
    ],
    custom_fields: [
      { key: 'system_capacity', name: 'System Capacity (kW)', field_type: 'decimal', is_required: true, placeholder: 'e.g. 5.0', sort_order: 1, field_stage: 'REQUEST' },
      { key: 'panel_type', name: 'Panel Type', field_type: 'select', is_required: true, options: ['Monocrystalline PERC', 'Polycrystalline', 'Bifacial', 'TopCon'], sort_order: 2, field_stage: 'REQUEST' },
      { key: 'panel_count', name: 'Panel Count', field_type: 'number', is_required: false, placeholder: 'e.g. 12', sort_order: 3, field_stage: 'REQUEST' },
      { key: 'inverter_brand', name: 'Inverter Brand', field_type: 'select', is_required: true, options: ['Growatt', 'Luminous', 'Microtek', 'Sungrow', 'Fronius', 'SolarEdge', 'Enphase', 'Havells', 'Other'], sort_order: 4, field_stage: 'REQUEST' },
      { key: 'inverter_model', name: 'Inverter Model / Rating', field_type: 'text', is_required: false, placeholder: 'e.g. 5kW 3-Phase Grid-Tied', sort_order: 5, field_stage: 'REQUEST' },
      { key: 'installation_type', name: 'Installation Type', field_type: 'select', is_required: true, options: ['Rooftop On-Grid', 'Rooftop Off-Grid', 'Hybrid Battery Backup', 'Ground Mounted'], sort_order: 6, field_stage: 'REQUEST' },
      { key: 'roof_type', name: 'Roof Construction', field_type: 'select', is_required: true, options: ['RCC Flat Concrete', 'Tin / Metal Shed', 'Slanted Clay Tiles', 'Elevated Superstructure'], sort_order: 7, field_stage: 'REQUEST' },
      { key: 'system_warranty', name: 'System Warranty Status', field_type: 'select', is_required: false, options: ['EPC Warranty Active', 'Manufacturer Warranty', 'Post-Warranty'], sort_order: 8, field_stage: 'REQUEST' },
      { key: 'system_test_result', name: 'Commissioning / System Test Result', field_type: 'select', is_required: true, options: ['Grid Sync Successful - Generating', 'Passed with Inverter Warning', 'Generation Fault - Inspection Required'], default_value: 'Grid Sync Successful - Generating', sort_order: 9, field_stage: 'POST_SERVICE' },
      { key: 'final_voltage', name: 'Final Operating Voltage (V)', field_type: 'number', is_required: true, placeholder: 'e.g. 230', sort_order: 10, field_stage: 'POST_SERVICE' },
      { key: 'generation_reading', name: 'Generation Yield Reading (kWh)', field_type: 'decimal', is_required: false, placeholder: 'e.g. 18.5', sort_order: 11, field_stage: 'POST_SERVICE' },
      { key: 'final_earthing_status', name: 'Earthing & Safety Status', field_type: 'select', is_required: true, options: ['Verified Safe (< 5 Ohms)', 'Earthing Pit Replaced', 'Earthing Rectification Needed'], default_value: 'Verified Safe (< 5 Ohms)', sort_order: 12, field_stage: 'POST_SERVICE' },
    ],
    workflow: {
      name: 'Rooftop Solar EPC & Maintenance Workflow',
      description: 'End-to-end solar survey, installation, and inspection pipeline',
      steps: [
        { step_key: 'request', step_name: 'Customer Request', step_type: 'request', sort_order: 1, is_required: true },
        { step_key: 'site_survey', step_name: 'Site Survey & Assessment', step_type: 'diagnosis', sort_order: 2, is_required: true },
        { step_key: 'scheduling', step_name: 'Schedule Installation Date', step_type: 'scheduling', sort_order: 3, is_required: true },
        { step_key: 'installer_assignment', step_name: 'Assign Solar Technicians', step_type: 'assignment', sort_order: 4, is_required: true },
        { step_key: 'installation', step_name: 'Structure & Panel Installation', step_type: 'work', sort_order: 5, is_required: true },
        { step_key: 'system_test', step_name: 'Inverter Sync & Voltage Test', step_type: 'work', sort_order: 6, is_required: true },
        { step_key: 'customer_approval', step_name: 'Customer Handover & Approval', step_type: 'customer_approval', sort_order: 7, is_required: true },
        { step_key: 'completion', step_name: 'Job Completion', step_type: 'completion', sort_order: 8, is_required: true },
      ],
    },
  },

  ro_water_purifier: {
    categories: [
      { key: 'domestic_ro', name: 'Domestic Water Purifiers', description: 'Under-sink, wall mount, and counter-top home purifiers', sort_order: 1 },
      { key: 'commercial_ro', name: 'Commercial RO Plants', description: '25 LPH, 50 LPH, and industrial drinking water plants', sort_order: 2 },
      { key: 'filter_maintenance', name: 'Filter & Membrane Service', description: 'Sediment, pre-carbon, post-carbon, and RO membrane swaps', sort_order: 3 },
      { key: 'amc', name: 'Annual Maintenance Contracts', description: 'Comprehensive and non-comprehensive periodic servicing plans', sort_order: 4 },
    ],
    services: [
      { key: 'ro_general_service', name: 'RO General Service', category_key: 'domestic_ro', duration: 45, price: 399.00, desc: 'Sediment flush, carbon check, tank sanitization, and TDS measurement' },
      { key: 'filter_replacement', name: 'RO Filter Kit Replacement', category_key: 'filter_maintenance', duration: 60, price: 1899.00, desc: 'Replacement of spun candle, sediment filter, carbon block, and post-carbon' },
      { key: 'ro_repair', name: 'RO Motor & Electrical Repair', category_key: 'domestic_ro', duration: 60, price: 499.00, desc: 'Booster pump pressure check, SMPS power supply diagnosis, and solenoid valve test' },
      { key: 'ro_installation', name: 'RO Installation & Relocation', category_key: 'domestic_ro', duration: 90, price: 699.00, desc: 'Wall mounting, plumbing inlet diverter tap, waste pipe routing, and TDS tuning' },
      { key: 'ro_deep_cleaning', name: 'Storage Tank Deep Sanitization', category_key: 'domestic_ro', duration: 45, price: 449.00, desc: 'Food-grade sanitization of internal storage tank and tubing lines' },
      { key: 'amc_service', name: 'RO AMC Annual Routine Visit', category_key: 'amc', duration: 45, price: 0.00, desc: 'Periodic contract visit with filter replacement and water quality testing' },
    ],
    custom_fields: [
      { key: 'ro_type', name: 'RO Machine Type', field_type: 'select', is_required: true, options: ['Wall Mounted', 'Under Sink', 'Table Top', 'Commercial 50 LPH', 'Commercial 100+ LPH'], sort_order: 1, field_stage: 'REQUEST' },
      { key: 'brand', name: 'Brand', field_type: 'select', is_required: true, options: ['Kent', 'Aquaguard / Eureka Forbes', 'Pureit', 'Livpure', 'Havells', 'AO Smith', 'Blue Star', 'Generic / Assembled'], sort_order: 2, field_stage: 'REQUEST' },
      { key: 'model', name: 'Model Name / Number', field_type: 'text', is_required: false, placeholder: 'e.g. Grand Plus, Prime TC', sort_order: 3, field_stage: 'REQUEST' },
      { key: 'filter_type', name: 'Active Filtration Stages', field_type: 'select', is_required: false, options: ['RO + UV + UF', 'RO + UV', 'RO + Mineralizer', 'Gravity UF Only'], sort_order: 4, field_stage: 'REQUEST' },
      { key: 'tds_level', name: 'Input Raw Water TDS (ppm)', field_type: 'number', is_required: true, placeholder: 'e.g. 850', sort_order: 5, field_stage: 'REQUEST' },
      { key: 'output_tds', name: 'Purified Water TDS (ppm)', field_type: 'number', is_required: true, placeholder: 'e.g. 85', sort_order: 6, field_stage: 'POST_SERVICE' },
      { key: 'purification_result', name: 'Purification & Water Quality Result', field_type: 'select', is_required: true, options: ['Passed - Safe Drinking Water', 'TDS Tuned & Balanced', 'Membrane Replacement Recommended'], default_value: 'Passed - Safe Drinking Water', sort_order: 7, field_stage: 'POST_SERVICE' },
      { key: 'water_source', name: 'Water Source', field_type: 'select', is_required: true, options: ['Borewell / Groundwater', 'Municipal / Tap Water', 'Water Tanker', 'Mixed Supply'], sort_order: 8, field_stage: 'REQUEST' },
      { key: 'amc_status', name: 'AMC Plan Status', field_type: 'select', is_required: false, options: ['Active AMC', 'Expired AMC', 'No AMC (On-Demand)'], default_value: 'No AMC (On-Demand)', sort_order: 9, field_stage: 'REQUEST' },
    ],
    workflow: {
      name: 'Water Purifier Service & Filter Replacement Workflow',
      description: 'Standard domestic and commercial water purification operational sequence',
      steps: [
        { step_key: 'request', step_name: 'Service Booking', step_type: 'request', sort_order: 1, is_required: true },
        { step_key: 'scheduling', step_name: 'Schedule Technician', step_type: 'scheduling', sort_order: 2, is_required: true },
        { step_key: 'assignment', step_name: 'Assign Staff', step_type: 'assignment', sort_order: 3, is_required: true },
        { step_key: 'arrival', step_name: 'Technician Arrival', step_type: 'technician_arrival', sort_order: 4, is_required: true },
        { step_key: 'tds_check', step_name: 'Pre-Service TDS & Pressure Test', step_type: 'tds_check', sort_order: 5, is_required: true },
        { step_key: 'work', step_name: 'Filter Cleaning / Replacement', step_type: 'work', sort_order: 6, is_required: true },
        { step_key: 'post_tds_check', step_name: 'Post-Service TDS Tuning', step_type: 'after_photo', sort_order: 7, is_required: true },
        { step_key: 'completion', step_name: 'Customer OTP & Job Complete', step_type: 'completion', sort_order: 8, is_required: true },
      ],
    },
  },

  cctv_security: {
    categories: [
      { key: 'installation', name: 'CCTV Installation', description: 'Camera mounting, cable conduit laying, and DVR/NVR racking', sort_order: 1 },
      { key: 'troubleshooting', name: 'Camera & Video Troubleshooting', description: 'No signal, video loss, infrared night vision issues, and blurry focus', sort_order: 2 },
      { key: 'storage_network', name: 'Storage & Remote Viewing', description: 'Hard drive replacement, remote mobile access, and static IP configuration', sort_order: 3 },
      { key: 'maintenance', name: 'Periodic System Audit', description: 'Camera lens cleaning, power supply voltage balance, and backup testing', sort_order: 4 },
    ],
    services: [
      { key: 'cctv_installation', name: 'CCTV Camera Installation (Per Point)', category_key: 'installation', duration: 90, price: 499.00, desc: 'Camera mounting, BNC/DC or RJ45 connector crimping, and focus alignment' },
      { key: 'camera_replacement', name: 'Camera Replacement & Re-orientation', category_key: 'troubleshooting', duration: 45, price: 349.00, desc: 'Faulty camera dismantling and replacement with angle calibration' },
      { key: 'dvr_nvr_setup', name: 'DVR / NVR Setup & Cloud Access', category_key: 'storage_network', duration: 90, price: 999.00, desc: 'HDD formatting, motion detection zones, cloud app pairing, and router port setup' },
      { key: 'cctv_maintenance', name: 'Security System Preventive Health Check', category_key: 'maintenance', duration: 60, price: 699.00, desc: 'Complete 8/16 channel camera cleaning, cable integrity check, and recording log audit' },
      { key: 'camera_troubleshooting', name: 'Video Loss & Cable Fault Finding', category_key: 'troubleshooting', duration: 60, price: 499.00, desc: 'SMPS power supply troubleshooting, balun replacement, and cable line continuity' },
      { key: 'security_inspection', name: 'Security Perimeter Coverage Inspection', category_key: 'maintenance', duration: 60, price: 599.00, desc: 'Blind spot analysis, night infrared coverage check, and recording retention check' },
    ],
    custom_fields: [
      { key: 'camera_count', name: 'Total Camera Points', field_type: 'number', is_required: true, placeholder: 'e.g. 8', sort_order: 1, field_stage: 'REQUEST' },
      { key: 'camera_type', name: 'Camera Architecture', field_type: 'select', is_required: true, options: ['Analog HD (2MP / 5MP)', 'IP Network Camera (PoE)', 'Wireless WiFi Camera', 'PTZ Speed Dome'], sort_order: 2, field_stage: 'REQUEST' },
      { key: 'dvr_nvr_model', name: 'Recorder Brand & Model', field_type: 'select', is_required: false, options: ['Hikvision', 'CP Plus', 'Dahua', 'Honeywell', 'Uniview', 'Other'], sort_order: 3, field_stage: 'REQUEST' },
      { key: 'storage_capacity', name: 'Hard Disk Storage', field_type: 'select', is_required: false, options: ['1 TB Surveillance HDD', '2 TB Surveillance HDD', '4 TB Surveillance HDD', '8 TB+ HDD'], sort_order: 4, field_stage: 'REQUEST' },
      { key: 'connectivity_type', name: 'Network Connectivity', field_type: 'select', is_required: true, options: ['Broadband WiFi Router', 'Wired LAN / Switch', '4G SIM Router', 'Offline Local Display Only'], sort_order: 5, field_stage: 'REQUEST' },
      { key: 'installation_type', name: 'Premises Type', field_type: 'select', is_required: true, options: ['Residential Society / Villa', 'Retail Shop / Showroom', 'Warehouse / Factory', 'Office Premises'], sort_order: 6, field_stage: 'REQUEST' },
      { key: 'issue_description', name: 'Reported Security Issue', field_type: 'textarea', is_required: false, placeholder: 'Specify faulty camera channels, black screen, or missing footage dates...', sort_order: 7, field_stage: 'REQUEST' },
      { key: 'camera_channel_mapping', name: 'Channel & Camera Mapping Status', field_type: 'select', is_required: true, options: ['All Channels Active & Labelled', 'Partial Channels Working', 'Channel Fault Identified'], default_value: 'All Channels Active & Labelled', sort_order: 8, field_stage: 'POST_SERVICE' },
      { key: 'recording_test', name: 'Hard Drive Recording Test', field_type: 'select', is_required: true, options: ['Recording & Playback Verified', 'Disk Error / Replaced', 'Cloud Backup Syncing'], default_value: 'Recording & Playback Verified', sort_order: 9, field_stage: 'POST_SERVICE' },
      { key: 'remote_view_test', name: 'Remote Mobile Viewing Status', field_type: 'select', is_required: true, options: ['Connected & Online', 'Local Display Only - No Internet', 'Pending Customer Network Setup'], default_value: 'Connected & Online', sort_order: 10, field_stage: 'POST_SERVICE' },
    ],
    workflow: {
      name: 'Surveillance System Deployment & Service Workflow',
      description: 'Workflow for CCTV installation, cable routing, and remote viewing setup',
      steps: [
        { step_key: 'request', step_name: 'Service Booking', step_type: 'request', sort_order: 1, is_required: true },
        { step_key: 'scheduling', step_name: 'Schedule Site Visit', step_type: 'scheduling', sort_order: 2, is_required: true },
        { step_key: 'assignment', step_name: 'Assign Field Technician', step_type: 'assignment', sort_order: 3, is_required: true },
        { step_key: 'arrival', step_name: 'Technician Arrival', step_type: 'technician_arrival', sort_order: 4, is_required: true },
        { step_key: 'site_check', step_name: 'Coverage & Cable Path Check', step_type: 'diagnosis', sort_order: 5, is_required: true },
        { step_key: 'work', step_name: 'Camera Mounting & Cabling', step_type: 'work', sort_order: 6, is_required: true },
        { step_key: 'dvr_config', step_name: 'DVR/NVR Recording & App Setup', step_type: 'work', sort_order: 7, is_required: true },
        { step_key: 'completion', step_name: 'Customer Verification & Sign-off', step_type: 'completion', sort_order: 8, is_required: true },
      ],
    },
  },

  appliance_repair: {
    categories: [
      { key: 'washing_machine', name: 'Washing Machine Services', description: 'Front load, top load, and semi-automatic laundry appliances', sort_order: 1 },
      { key: 'refrigerator', name: 'Refrigerator & Freezers', description: 'Single door, double door, frost-free, and side-by-side refrigerators', sort_order: 2 },
      { key: 'kitchen_appliances', name: 'Microwave & Kitchen Care', description: 'Convection microwave ovens, induction cooktops, and chimneys', sort_order: 3 },
      { key: 'maintenance', name: 'Preventive Descaling & Care', description: 'Drum descaling, condenser coil cleaning, and gasket replacement', sort_order: 4 },
    ],
    services: [
      { key: 'washing_machine_repair', name: 'Washing Machine Repair & Diagnosis', category_key: 'washing_machine', duration: 60, price: 349.00, desc: 'Drum spin check, drain pump blockage, inlet valve, and motor capacitor test' },
      { key: 'refrigerator_repair', name: 'Refrigerator Cooling Repair', category_key: 'refrigerator', duration: 75, price: 399.00, desc: 'Thermostat testing, defrost timer, relay capacitor, and fan motor replacement' },
      { key: 'microwave_repair', name: 'Microwave Oven Diagnosis', category_key: 'kitchen_appliances', duration: 45, price: 349.00, desc: 'Magnetron heating failure, turntable motor, touch membrane, and high voltage diode' },
      { key: 'ac_appliance_repair', name: 'Room Air Cooler Service & Repair', category_key: 'maintenance', duration: 60, price: 399.00, desc: 'Submersible water pump, honeycomb pad replacement, and motor bushing tune-up' },
      { key: 'appliance_installation', name: 'New Appliance Setup & Demo', category_key: 'washing_machine', duration: 45, price: 299.00, desc: 'Unboxing, transit bolt removal, water tap connection, level alignment, and demo' },
      { key: 'preventive_maintenance', name: 'Deep Appliance Descaling Service', category_key: 'maintenance', duration: 60, price: 599.00, desc: 'Chemical drum scale removal, lint trap flush, and sanitization cycle' },
    ],
    custom_fields: [
      { key: 'appliance_type', name: 'Appliance Category', field_type: 'select', is_required: true, options: ['Front Load Washing Machine', 'Top Load Washing Machine', 'Semi-Automatic Washer', 'Single Door Refrigerator', 'Double Door Refrigerator', 'Side-by-Side Refrigerator', 'Microwave Oven Convection', 'Other'], sort_order: 1, field_stage: 'REQUEST' },
      { key: 'brand', name: 'Brand', field_type: 'select', is_required: true, options: ['LG', 'Samsung', 'Whirlpool', 'Bosch', 'IFB', 'Godrej', 'Haier', 'Panasonic', 'Other'], sort_order: 2, field_stage: 'REQUEST' },
      { key: 'model', name: 'Model Number', field_type: 'text', is_required: false, placeholder: 'e.g. WA65M4100HV', sort_order: 3, field_stage: 'REQUEST' },
      { key: 'serial_number', name: 'Serial Number', field_type: 'text', is_required: false, placeholder: 'Optional serial for warranty claims', sort_order: 4, field_stage: 'TECHNICIAN' },
      { key: 'warranty_status', name: 'Warranty Status', field_type: 'select', is_required: true, options: ['Under Manufacturer Warranty', 'Out of Warranty', 'Extended Warranty Active'], default_value: 'Out of Warranty', sort_order: 5, field_stage: 'REQUEST' },
      { key: 'problem_description', name: 'Reported Issue', field_type: 'textarea', is_required: true, placeholder: 'e.g. OE/dE error code on display, not spinning, no cooling in freezer...', sort_order: 6, field_stage: 'REQUEST' },
      { key: 'purchase_date', name: 'Approximate Purchase Date', field_type: 'date', is_required: false, sort_order: 7, field_stage: 'REQUEST' },
      { key: 'repaired_component', name: 'Component Repaired / Serviced', field_type: 'text', is_required: true, placeholder: 'e.g. Drain pump cleared, capacitor replaced', sort_order: 8, field_stage: 'POST_SERVICE' },
      { key: 'final_operational_test', name: 'Operational Test Cycle', field_type: 'select', is_required: true, options: ['Full Cycle Passed Without Errors', 'Partial Cycle Tested', 'Further Spares Required'], default_value: 'Full Cycle Passed Without Errors', sort_order: 9, field_stage: 'POST_SERVICE' },
      { key: 'service_result', name: 'Final Device Status', field_type: 'select', is_required: true, options: ['Fully Functional', 'Temporarily Restored', 'Replacement Advised'], default_value: 'Fully Functional', sort_order: 10, field_stage: 'POST_SERVICE' },
    ],
    workflow: {
      name: 'Home Appliance Repair Workflow',
      description: 'Standard dispatch, diagnostic testing, and spare part replacement pipeline',
      steps: [
        { step_key: 'request', step_name: 'Service Booking', step_type: 'request', sort_order: 1, is_required: true },
        { step_key: 'scheduling', step_name: 'Schedule Slot', step_type: 'scheduling', sort_order: 2, is_required: true },
        { step_key: 'assignment', step_name: 'Assign Technician', step_type: 'assignment', sort_order: 3, is_required: true },
        { step_key: 'arrival', step_name: 'Technician Arrival', step_type: 'technician_arrival', sort_order: 4, is_required: true },
        { step_key: 'diagnosis', step_name: 'Component Diagnostic Test', step_type: 'diagnosis', sort_order: 5, is_required: true },
        { step_key: 'parts', step_name: 'Spare Parts Estimate & Approval', step_type: 'parts', sort_order: 6, is_required: false },
        { step_key: 'work', step_name: 'Part Replacement & Testing Cycle', step_type: 'work', sort_order: 7, is_required: true },
        { step_key: 'completion', step_name: 'Customer Demo & Sign-off', step_type: 'completion', sort_order: 8, is_required: true },
      ],
    },
  },

  plumbing: {
    categories: [
      { key: 'pipe_leakage', name: 'Pipes & Drainage Leakage', description: 'Concealed pipe leaks, drainage blockages, and wall seepage', sort_order: 1 },
      { key: 'fixtures', name: 'Taps, Faucets & Fixtures', description: 'Mixer taps, angle valves, health faucets, showers, and flush tanks', sort_order: 2 },
      { key: 'tanks_pumps', name: 'Water Tanks & Pressure Pumps', description: 'Overhead tank cleaning, float ball valves, and booster pump setups', sort_order: 3 },
      { key: 'emergency', name: 'Emergency Plumbing Response', description: 'Burst pipes, overflowing toilets, and total water line cutoffs', sort_order: 4 },
    ],
    services: [
      { key: 'pipe_leakage_repair', name: 'Pipe Leakage Repair & Joint Sealing', category_key: 'pipe_leakage', duration: 60, price: 449.00, desc: 'Leak detection, section cutting, CPVC solvent weld, and pressure testing' },
      { key: 'tap_faucet_repair', name: 'Tap / Faucet Replacement & Repair', category_key: 'fixtures', duration: 30, price: 249.00, desc: 'Spindle replacement, ceramic cartridge renewal, and Teflon washer reseating' },
      { key: 'bathroom_plumbing', name: 'Bathroom Sanitaryware Installation', category_key: 'fixtures', duration: 90, price: 799.00, desc: 'Commode installation, wall hung basin mounting, and waste bottle trap setup' },
      { key: 'drain_cleaning', name: 'Drain Clog & Blockage Cleaning', category_key: 'pipe_leakage', duration: 45, price: 499.00, desc: 'Mechanical spring snake unclogging for kitchen sinks, floor traps, and drains' },
      { key: 'water_tank_service', name: 'Overhead Water Tank Deep Cleaning', category_key: 'tanks_pumps', duration: 120, price: 999.00, desc: 'Sludge pump de-watering, high-pressure washing, UV antibacterial sanitization' },
      { key: 'emergency_plumbing', name: 'Emergency Water Burst Response', category_key: 'emergency', duration: 60, price: 799.00, desc: 'Immediate line isolation, temporary bypass, and emergency joint welding' },
    ],
    custom_fields: [
      { key: 'issue_type', name: 'Plumbing Issue Category', field_type: 'select', is_required: true, options: ['Pipe Leak / Seepage', 'Severe Drain Blockage', 'Faulty Tap / Mixer', 'Toilet / Flush Malfunction', 'Low Water Pressure', 'Water Tank Cleaning'], sort_order: 1, field_stage: 'REQUEST' },
      { key: 'pipe_type', name: 'Pipe Material Type', field_type: 'select', is_required: false, options: ['CPVC', 'UPVC', 'PVC SWR Drainage', 'GI (Galvanized Iron)', 'PPR / Composite'], sort_order: 2, field_stage: 'REQUEST' },
      { key: 'pipe_size', name: 'Estimated Pipe Diameter', field_type: 'select', is_required: false, options: ['0.5 inch (15mm)', '0.75 inch (20mm)', '1.0 inch (25mm)', '1.5+ inch (40mm+)'], sort_order: 3, field_stage: 'REQUEST' },
      { key: 'location_type', name: 'Plumbing Area', field_type: 'select', is_required: true, options: ['Kitchen Sink / Balcony', 'Bathroom / Toilet', 'Rooftop Water Tank', 'Concealed Wall Line', 'Shaft / External Pipeline'], sort_order: 4, field_stage: 'REQUEST' },
      { key: 'is_emergency', name: 'Immediate Emergency (Water Flooding)', field_type: 'boolean', is_required: false, default_value: 'false', sort_order: 5, field_stage: 'REQUEST' },
      { key: 'material_required', name: 'Required Hardware Materials', field_type: 'textarea', is_required: false, placeholder: 'List valves, elbows, brass union, or sealant if known...', sort_order: 6, field_stage: 'TECHNICIAN' },
      { key: 'problem_description', name: 'Detailed Problem Description', field_type: 'textarea', is_required: false, placeholder: 'Describe exact location and nature of water leak...', sort_order: 7, field_stage: 'REQUEST' },
      { key: 'final_pressure', name: 'Final Water Line Pressure (PSI)', field_type: 'number', is_required: true, placeholder: 'e.g. 45', sort_order: 8, field_stage: 'POST_SERVICE' },
      { key: 'leak_test_result', name: 'Post-Service Leak & Joint Test', field_type: 'select', is_required: true, options: ['Zero Leaks Detected - Passed', 'Minor Joint Seepage Fixed', 'Line Replacement Advised'], default_value: 'Zero Leaks Detected - Passed', sort_order: 9, field_stage: 'POST_SERVICE' },
      { key: 'seepage_status', name: 'Wall & Fitting Seepage Status', field_type: 'select', is_required: false, options: ['Completely Dry', 'Drying in Progress', 'Civil Repair Required'], default_value: 'Completely Dry', sort_order: 10, field_stage: 'POST_SERVICE' },
    ],
    workflow: {
      name: 'Plumbing Dispatch & Repair Workflow',
      description: 'Rapid dispatch and resolution sequence for residential and commercial plumbing',
      steps: [
        { step_key: 'request', step_name: 'Customer Request', step_type: 'request', sort_order: 1, is_required: true },
        { step_key: 'scheduling', step_name: 'Schedule Plumber', step_type: 'scheduling', sort_order: 2, is_required: true },
        { step_key: 'assignment', step_name: 'Assign Staff', step_type: 'assignment', sort_order: 3, is_required: true },
        { step_key: 'arrival', step_name: 'Plumber Arrival', step_type: 'technician_arrival', sort_order: 4, is_required: true },
        { step_key: 'isolation', step_name: 'Water Main Isolation & Diagnosis', step_type: 'diagnosis', sort_order: 5, is_required: true },
        { step_key: 'work', step_name: 'Plumbing Repair & Pipe Jointing', step_type: 'work', sort_order: 6, is_required: true },
        { step_key: 'pressure_check', step_name: 'Water Pressure & Seepage Check', step_type: 'pressure_check', sort_order: 7, is_required: true },
        { step_key: 'completion', step_name: 'Clean Up & Customer Sign-off', step_type: 'completion', sort_order: 8, is_required: true },
      ],
    },
  },

  electrical: {
    categories: [
      { key: 'wiring_power', name: 'Wiring & Circuit Repairs', description: 'Short-circuit detection, rewiring, earthing, and load balancing', sort_order: 1 },
      { key: 'distribution_mcb', name: 'MCB & Distribution Boards', description: 'RCCB tripping, MCB upgrades, changeover switches, and DB dressing', sort_order: 2 },
      { key: 'lighting_fixtures', name: 'Lighting & Appliance Fixtures', description: 'Ceiling fans, chandeliers, LED profile lights, and switchboards', sort_order: 3 },
      { key: 'safety_inspection', name: 'Electrical Safety Audit', description: 'Earth resistance testing, thermal scanning, and surge protection', sort_order: 4 },
    ],
    services: [
      { key: 'electrical_inspection', name: 'Comprehensive Electrical Safety Inspection', category_key: 'safety_inspection', duration: 60, price: 499.00, desc: 'Megger earth pit test, phase load balancing, and insulation resistance measurement' },
      { key: 'wiring_repair', name: 'Wiring Short Circuit Repair', category_key: 'wiring_power', duration: 90, price: 699.00, desc: 'Fault pinpointing with continuity meters, burnt cable pulling, and joint box overhaul' },
      { key: 'switch_socket_repair', name: 'Switchboard & Socket Replacement', category_key: 'lighting_fixtures', duration: 30, price: 199.00, desc: 'Modular switch replacement, 16A power socket renewal, and earthing connection' },
      { key: 'mcb_db_service', name: 'MCB / ELCB Tripping Issue Resolution', category_key: 'distribution_mcb', duration: 60, price: 449.00, desc: 'Neutral-earth leakage finding, faulty breaker replacement, and busbar check' },
      { key: 'fan_installation', name: 'Ceiling Fan & Exhaust Installation', category_key: 'lighting_fixtures', duration: 45, price: 299.00, desc: 'Downrod assembly, hook testing, regulator wiring, and wobble balancing' },
      { key: 'lighting_installation', name: 'LED Profile & Chandelier Setup', category_key: 'lighting_fixtures', duration: 90, price: 899.00, desc: 'False ceiling cutout, LED driver wiring, dimmer integration, and mounting' },
    ],
    custom_fields: [
      { key: 'electrical_issue', name: 'Primary Electrical Issue', field_type: 'select', is_required: true, options: ['Frequent MCB Tripping', 'Burning Smell / Sparking', 'Partial Power Outage', 'New Appliance Point Wiring', 'Switch / Socket Burnt', 'Safety Audit'], sort_order: 1, field_stage: 'REQUEST' },
      { key: 'voltage', name: 'Phase Configuration', field_type: 'select', is_required: true, options: ['Single Phase 230V', 'Three Phase 415V', 'DG Backup / Inverter Line'], sort_order: 2, field_stage: 'REQUEST' },
      { key: 'circuit_type', name: 'Circuit Load Type', field_type: 'select', is_required: false, options: ['Lighting Load (5A)', 'Heavy Power Load (16A/25A AC/Geyser)', 'Inverter / UPS Circuit', 'Main Incomer Distribution'], sort_order: 3, field_stage: 'REQUEST' },
      { key: 'load_type', name: 'Premises Type', field_type: 'select', is_required: true, options: ['Residential Apartment', 'Independent Bungalow', 'Retail Commercial Store', 'Small Office / Workshop'], sort_order: 4, field_stage: 'REQUEST' },
      { key: 'installation_type', name: 'Wiring Method', field_type: 'select', is_required: false, options: ['Concealed In-Wall Conduit', 'Surface Casing-Capping', 'Open Wiring / Industrial Trunking'], sort_order: 5, field_stage: 'REQUEST' },
      { key: 'safety_check_required', name: 'Earthing & Safety Check Mandatory', field_type: 'boolean', is_required: false, default_value: 'true', sort_order: 6, field_stage: 'TECHNICIAN' },
      { key: 'material_required', name: 'Required Spares / Wire Gauge', field_type: 'textarea', is_required: false, placeholder: 'Specify wire mm, MCB rating (e.g. 32A C-curve), or switch brand...', sort_order: 7, field_stage: 'TECHNICIAN' },
      { key: 'final_voltage', name: 'Final Operating Voltage (V)', field_type: 'number', is_required: true, placeholder: 'e.g. 230', sort_order: 8, field_stage: 'POST_SERVICE' },
      { key: 'earth_resistance', name: 'Earth Resistance (Ohms)', field_type: 'decimal', is_required: true, placeholder: 'e.g. 1.2', sort_order: 9, field_stage: 'POST_SERVICE' },
      { key: 'final_safety_status', name: 'Final Safety Verification Status', field_type: 'select', is_required: true, options: ['PASS - Safety Compliant', 'WARNING - Load Imbalance', 'FAIL - Hazardous Fault'], default_value: 'PASS - Safety Compliant', sort_order: 10, field_stage: 'POST_SERVICE' },
    ],
    workflow: {
      name: 'Electrical Diagnostics & Maintenance Workflow',
      description: 'Standard protocol for electrical inspection, power isolation, and verification',
      steps: [
        { step_key: 'request', step_name: 'Service Booking', step_type: 'request', sort_order: 1, is_required: true },
        { step_key: 'scheduling', step_name: 'Schedule Slot', step_type: 'scheduling', sort_order: 2, is_required: true },
        { step_key: 'assignment', step_name: 'Assign Certified Electrician', step_type: 'assignment', sort_order: 3, is_required: true },
        { step_key: 'arrival', step_name: 'Electrician Arrival', step_type: 'technician_arrival', sort_order: 4, is_required: true },
        { step_key: 'isolation', step_name: 'Power Isolation & Voltage Check', step_type: 'diagnosis', sort_order: 5, is_required: true },
        { step_key: 'work', step_name: 'Wiring / Component Replacement', step_type: 'work', sort_order: 6, is_required: true },
        { step_key: 'safety_test', step_name: 'Earthing & Load Test Verification', step_type: 'safety_test', sort_order: 7, is_required: true },
        { step_key: 'completion', step_name: 'Customer Sign-off & Completion', step_type: 'completion', sort_order: 8, is_required: true },
      ],
    },
  },

  cleaning: {
    categories: [
      { key: 'residential_cleaning', name: 'Home Deep Cleaning', description: 'Full apartment deep cleaning, kitchen, and bathroom sanitization', sort_order: 1 },
      { key: 'commercial_cleaning', name: 'Commercial Office Cleaning', description: 'Workstation sanitization, pantry cleaning, and glass facade wash', sort_order: 2 },
      { key: 'furniture_upholstery', name: 'Sofa & Carpet Shampooing', description: 'Fabric steam extraction, vacuuming, and stain removal', sort_order: 3 },
      { key: 'specialized', name: 'Post-Renovation & Sanitization', description: 'Cement removal, floor scrubbing with single-disc machine', sort_order: 4 },
    ],
    services: [
      { key: 'home_deep_cleaning', name: 'Full Home Deep Cleaning', category_key: 'residential_cleaning', duration: 300, price: 3499.00, desc: 'Floor single-disc buffing, cobweb removal, windows, balcony, kitchen & bathrooms' },
      { key: 'office_cleaning', name: 'Commercial Office Sanitization', category_key: 'commercial_cleaning', duration: 240, price: 4999.00, desc: 'Desks, glass partition wipe down, carpet industrial vacuuming, and pantry deep clean' },
      { key: 'sofa_cleaning', name: 'Sofa Shampoo & Deep Vacuuming', category_key: 'furniture_upholstery', duration: 90, price: 999.00, desc: 'Foam injection shampooing, mechanical scrubbing, and moisture suction extraction' },
      { key: 'carpet_cleaning', name: 'Carpet Deep Extraction Cleaning', category_key: 'furniture_upholstery', duration: 90, price: 1299.00, desc: 'High-suction dust mites extraction, spot stain treatment, and deodorization' },
      { key: 'kitchen_deep_cleaning', name: 'Kitchen Exhaust & Tile Degreasing', category_key: 'residential_cleaning', duration: 120, price: 1499.00, desc: 'Oil & grease degreasing, chimney exterior, cabinet interiors, and sink sanitization' },
      { key: 'bathroom_deep_cleaning', name: 'Bathroom Hard Water Scale Removal', category_key: 'residential_cleaning', duration: 75, price: 699.00, desc: 'Tile grout scrubbing, tap descaling, glass shower partition wash, and WC disinfection' },
    ],
    custom_fields: [
      { key: 'property_type', name: 'Property Configuration', field_type: 'select', is_required: true, options: ['1 BHK Apartment', '2 BHK Apartment', '3 BHK Apartment', '4+ BHK / Villa', 'Commercial Office (< 2000 sq ft)', 'Large Commercial (> 2000 sq ft)'], sort_order: 1, field_stage: 'REQUEST' },
      { key: 'area_size', name: 'Approximate Carpet Area (sq ft)', field_type: 'number', is_required: false, placeholder: 'e.g. 1200', sort_order: 2, field_stage: 'REQUEST' },
      { key: 'number_of_rooms', name: 'Number of Bathrooms / Washrooms', field_type: 'number', is_required: true, placeholder: 'e.g. 2', default_value: '2', sort_order: 3, field_stage: 'REQUEST' },
      { key: 'cleaning_type', name: 'Service Scope', field_type: 'select', is_required: true, options: ['Occupied Home Deep Clean', 'Empty Move-in / Move-out Clean', 'Post-Interior Renovation Scrubbing', 'Periodic Maintenance Wash'], sort_order: 4, field_stage: 'REQUEST' },
      { key: 'preferred_date', name: 'Preferred Service Date', field_type: 'date', is_required: true, sort_order: 5, field_stage: 'REQUEST' },
      { key: 'special_instructions', name: 'Special Instructions / Focus Areas', field_type: 'textarea', is_required: false, placeholder: 'e.g. Tough hard water marks on shower glass, grease behind cooking stove...', sort_order: 6, field_stage: 'REQUEST' },
      { key: 'material_required', name: 'Special Equipment Required', field_type: 'select', is_required: false, options: ['Standard Crew & Chemicals', 'Single Disc Floor Machine Required', 'Steam Extraction Machine Required', 'High Ladder Required'], sort_order: 7, field_stage: 'TECHNICIAN' },
      { key: 'final_inspection', name: 'Final Cleaning Inspection Result', field_type: 'select', is_required: true, options: ['Passed 100% Quality Checklist', 'Touched Up & Re-inspected', 'Special Stains Noted'], default_value: 'Passed 100% Quality Checklist', sort_order: 8, field_stage: 'POST_SERVICE' },
      { key: 'customer_walkthrough_status', name: 'Customer Walkthrough Status', field_type: 'select', is_required: true, options: ['Walkthrough Completed & Satisfied', 'Tenant / Representative Approved', 'Contactless Handover'], default_value: 'Walkthrough Completed & Satisfied', sort_order: 9, field_stage: 'POST_SERVICE' },
    ],
    workflow: {
      name: 'Deep Cleaning & Sanitization Service Workflow',
      description: 'Crew dispatch, before/after inspection, and customer handover sequence',
      steps: [
        { step_key: 'request', step_name: 'Booking Placed', step_type: 'request', sort_order: 1, is_required: true },
        { step_key: 'scheduling', step_name: 'Schedule Cleaning Slot', step_type: 'scheduling', sort_order: 2, is_required: true },
        { step_key: 'assignment', step_name: 'Assign Cleaning Crew Lead', step_type: 'assignment', sort_order: 3, is_required: true },
        { step_key: 'arrival', step_name: 'Crew Arrival at Site', step_type: 'technician_arrival', sort_order: 4, is_required: true },
        { step_key: 'before_inspection', step_name: 'Pre-Clean Inspection & Before Photos', step_type: 'before_photo', sort_order: 5, is_required: true },
        { step_key: 'work', step_name: 'Deep Cleaning & Sanitization', step_type: 'work', sort_order: 6, is_required: true },
        { step_key: 'after_inspection', step_name: 'Customer Walkthrough & After Photos', step_type: 'after_photo', sort_order: 7, is_required: true },
        { step_key: 'completion', step_name: 'Customer OTP & Payment', step_type: 'completion', sort_order: 8, is_required: true },
      ],
    },
  },
};

async function seedBusinessEngine() {
  logger.info('Starting Business Engine Seeding for all 8 industries...');
  const client = await getClient();

  try {
    await client.query('BEGIN');

    for (const [tradeKey, config] of Object.entries(INDUSTRIES_CONFIG)) {
      const { rows: btRows } = await client.query(
        'SELECT id, name FROM business_types WHERE key = $1 LIMIT 1',
        [tradeKey]
      );

      if (btRows.length === 0) {
        continue;
      }
      const businessTypeId = btRows[0].id;
      logger.info(`Seeding configuration for trade: ${btRows[0].name} (${tradeKey})...`);

      const categoryMap = {};
      for (const cat of config.categories) {
        const { rows: catRows } = await client.query(
          `
          INSERT INTO service_categories (business_type_id, key, name, description, sort_order)
          VALUES ($1, $2, $3, $4, $5)
          ON CONFLICT (business_type_id, key) DO UPDATE
          SET name = EXCLUDED.name,
              description = EXCLUDED.description,
              sort_order = EXCLUDED.sort_order,
              updated_at = NOW()
          RETURNING id, key;
          `,
          [businessTypeId, cat.key, cat.name, cat.description, cat.sort_order]
        );
        categoryMap[catRows[0].key] = catRows[0].id;
      }

      const serviceMap = {};
      for (const svc of config.services) {
        const categoryId = categoryMap[svc.category_key] || null;
        const { rows: svcRows } = await client.query(
          `
          INSERT INTO services (business_type_id, category_id, key, name, description, estimated_duration_minutes, base_price)
          VALUES ($1, $2, $3, $4, $5, $6, $7)
          ON CONFLICT (business_type_id, key) DO UPDATE
          SET category_id = EXCLUDED.category_id,
              name = EXCLUDED.name,
              description = EXCLUDED.description,
              estimated_duration_minutes = EXCLUDED.estimated_duration_minutes,
              base_price = EXCLUDED.base_price,
              updated_at = NOW()
          RETURNING id, key;
          `,
          [businessTypeId, categoryId, svc.key, svc.name, svc.desc, svc.duration, svc.price]
        );
        serviceMap[svcRows[0].key] = svcRows[0].id;
      }

      for (const field of config.custom_fields) {
        const serviceId = field.service_key ? serviceMap[field.service_key] : null;
        await client.query(
          `
          INSERT INTO custom_fields (business_type_id, service_id, key, name, field_type, is_required, placeholder, options, default_value, sort_order, field_stage)
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
          ON CONFLICT (business_type_id, service_id, key) DO UPDATE
          SET name = EXCLUDED.name,
              field_type = EXCLUDED.field_type,
              is_required = EXCLUDED.is_required,
              placeholder = EXCLUDED.placeholder,
              options = EXCLUDED.options,
              default_value = EXCLUDED.default_value,
              sort_order = EXCLUDED.sort_order,
              field_stage = EXCLUDED.field_stage,
              updated_at = NOW();
          `,
          [
            businessTypeId,
            serviceId,
            field.key,
            field.name,
            field.field_type,
            field.is_required,
            field.placeholder || null,
            JSON.stringify(field.options || []),
            field.default_value || null,
            field.sort_order || 0,
            field.field_stage || 'REQUEST',
          ]
        );
      }

      if (config.workflow) {
        const { rows: wfRows } = await client.query(
          `
          INSERT INTO workflow_templates (business_type_id, name, description, is_default, is_active)
          VALUES ($1, $2, $3, true, true)
          RETURNING id;
          `,
          [businessTypeId, config.workflow.name, config.workflow.description]
        );
        const templateId = wfRows[0].id;

        await client.query('DELETE FROM workflow_steps WHERE workflow_template_id = $1', [templateId]);

        for (const step of config.workflow.steps) {
          await client.query(
            `
            INSERT INTO workflow_steps (workflow_template_id, step_key, step_name, step_type, sort_order, is_required)
            VALUES ($1, $2, $3, $4, $5, $6)
            ON CONFLICT (workflow_template_id, step_key) DO UPDATE
            SET step_name = EXCLUDED.step_name,
                step_type = EXCLUDED.step_type,
                sort_order = EXCLUDED.sort_order,
                is_required = EXCLUDED.is_required,
                updated_at = NOW();
            `,
            [templateId, step.step_key, step.step_name, step.step_type, step.sort_order, step.is_required]
          );
        }
      }
    }

    await client.query('COMMIT');
    logger.info('✓ Successfully seeded all 8 Business Engine configurations.');
  } catch (error) {
    await client.query('ROLLBACK');
    logger.error('Failed to seed Business Engine:', error);
    throw error;
  } finally {
    client.release();
  }
}

if (require.main === module) {
  seedBusinessEngine()
    .then(() => process.exit(0))
    .catch(() => process.exit(1));
}

module.exports = seedBusinessEngine;
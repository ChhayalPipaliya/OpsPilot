const { query, getClient } = require('../../config/db');
const { hashPassword } = require('../../utils/password');
const logger = require('../../utils/logger');
const routingService = require('../../services/routingService');

const DEMO_ORGANIZATIONS_CONFIG = [
    {
        tradeKey: 'ac_hvac',
        name: 'AC / HVAC Demo',
        slug: 'apex-cooling-services',
        owner: {
            name: 'Rajesh Patel',
            email: 'demo@opspilot.local',
            phone: '+91 98765 43210',
        },
        admin: {
            name: 'Pooja Mehta',
            email: 'admin.ac@opspilot.local',
            phone: '+91 98765 43230',
        },
        dispatchers: [
            { name: 'Kavita Dispatcher', email: 'dispatcher.ac@opspilot.local', phone: '+91 98765 43220' },
            { name: 'Rohan Dispatcher', email: 'dispatcher2.ac@opspilot.local', phone: '+91 98765 43221' },
        ],
        settings: {
            email: 'contact@apexcooling.in',
            phone: '+91 98765 43210',
            address: 'Unit 402, Trade Link Hub, Senapati Bapat Marg',
            city: 'Mumbai',
            state: 'Maharashtra',
            pin: '400013',
        },
        customers: [
            { name: 'Rajesh Patel', email: 'rajesh.patel@gmail.com', phone: '+91 98201 11223', type: 'residential', address: 'Flat 602, Sea Crest Apartments, Bandra West', city: 'Mumbai', state: 'Maharashtra', pin: '400050' },
            { name: 'Mehul Shah', email: 'mehul.shah@outlook.com', phone: '+91 98202 22334', type: 'residential', address: 'B-12, Gulmohar Enclave, Juhu', city: 'Mumbai', state: 'Maharashtra', pin: '400049' },
            { name: 'Nisha Desai', email: 'nisha.desai@gmail.com', phone: '+91 98203 33445', type: 'residential', address: 'Level 4, Maker Chambers V, Nariman Point', city: 'Mumbai', state: 'Maharashtra', pin: '400021' },
            { name: 'Amit Joshi', email: 'amit.joshi@tcs.com', phone: '+91 98204 44556', type: 'residential', address: 'A-304, Hiranandani Gardens, Powai', city: 'Mumbai', state: 'Maharashtra', pin: '400076' },
            { name: 'Aditya Birla Retail', email: 'ops@abretailstores.com', phone: '+91 98205 55667', type: 'commercial', address: 'Shop 14, Phoenix Palladium, Lower Parel', city: 'Mumbai', state: 'Maharashtra', pin: '400013' },
            { name: 'Neel Patel', email: 'neel.patel@rediffmail.com', phone: '+91 98206 66778', type: 'residential', address: 'Flat 401, Kohinoor Square, Dadar West', city: 'Mumbai', state: 'Maharashtra', pin: '400028' },
            { name: 'Vikram Singhania', email: 'v.singhania@apexlogistics.in', phone: '+91 98207 77889', type: 'commercial', address: '1202, Crescent Bay, Parel', city: 'Mumbai', state: 'Maharashtra', pin: '400012' },
            { name: 'Kavita Iyer', email: 'kavita.iyer@hotmail.com', phone: '+91 98208 88990', type: 'residential', address: '4B, Green Acres, Lokhandwala, Andheri West', city: 'Mumbai', state: 'Maharashtra', pin: '400053' },
        ],
        technicians: [
            { name: 'Rajesh Kumar', phone: '+91 97111 00001', email: 'rajesh.tech@opspilot.local', status: 'available', skills: ['AC Installation', 'Gas Charging', 'Diagnostics'] },
            { name: 'Amit Patel', phone: '+91 97111 00002', email: 'amit.tech@opspilot.local', status: 'on_job', skills: ['Deep Cleaning', 'Preventive Maintenance', 'Repair'] },
            { name: 'Suresh Rao', phone: '+91 97111 00003', email: 'suresh.tech@opspilot.local', status: 'available', skills: ['Commercial HVAC', 'VRV / VRF', 'Ductable AC'] },
            { name: 'Dinesh Verma', phone: '+91 97111 00004', email: 'dinesh.tech@opspilot.local', status: 'available', skills: ['Copper Piping', 'Compressor Replacement'] },
        ],
        assets: [
            { custName: 'Rajesh Patel', name: 'Daikin 1.5 Ton Split AC', brand: 'Daikin', model: 'FTKM50TV16U', serial: 'DAI-2023-4412', specs: { ac_type: 'Split AC', capacity_ton: 1.5, refrigerant: 'R32' } },
            { custName: 'Mehul Shah', name: 'LG 2 Ton Split AC', brand: 'LG', model: 'JS-Q24HNXD', serial: 'LG-2023-8821', specs: { ac_type: 'Split AC', capacity_ton: 2.0, refrigerant: 'R32' } },
            { custName: 'Nisha Desai', name: 'Voltas 1.5 Ton AC', brand: 'Voltas', model: '183V Vectra', serial: 'VOL-2024-1190', specs: { ac_type: 'Split AC', capacity_ton: 1.5, refrigerant: 'R32' } },
            { custName: 'Amit Joshi', name: 'Hitachi 1.0 Ton Window AC', brand: 'Hitachi', model: 'RAW511KUD', serial: 'HIT-2022-7714', specs: { ac_type: 'Window AC', capacity_ton: 1.0, refrigerant: 'R32' } },
            { custName: 'Vikram Singhania', name: 'Blue Star 2.0 Ton Cassette AC', brand: 'Blue Star', model: 'BS-CAS-2.0', serial: 'BLU-2022-4412', specs: { ac_type: 'Cassette AC', capacity_ton: 2.0, refrigerant: 'R410A' } },
            { custName: 'Vikram Singhania', name: 'Carrier 3.0 Ton Ducted AC', brand: 'Carrier', model: 'CAR-DUCT-3.0', serial: 'CAR-2021-9981', specs: { ac_type: 'Ducted AC', capacity_ton: 3.0, refrigerant: 'R410A' } },
            { custName: 'Aditya Birla Retail', name: 'Main Retail Floor VRV AC', brand: 'Daikin', model: 'VRV-X-10HP', serial: 'VRV-2022-0091', specs: { ac_type: 'VRV / VRF', capacity_ton: 10.0, refrigerant: 'R410A' } },
            { custName: 'Neel Patel', name: 'Panasonic 2.0 Ton Inverter AC', brand: 'Panasonic', model: 'CS-KN24WKY', serial: 'PAN-2023-3318', specs: { ac_type: 'Split AC', capacity_ton: 2.0, refrigerant: 'R32' } },
        ],
        serviceRequests: [
            {
                reqNumber: 'REQ-AC-001',
                custName: 'Rajesh Patel',
                assetName: 'Daikin 1.5 Ton Split AC',
                serviceKey: 'ac_gas_charging',
                priority: 'URGENT',
                status: 'CONVERTED',
                title: 'AC gas charging and leak arrest',
                desc: 'Split AC blowing lukewarm air. Standing pressure dropped to 65 PSI.',
                customFields: { ac_type: 'Split AC', brand: 'Daikin', capacity_ton: '1.5', refrigerant_type: 'R32', current_pressure: 65, required_pressure: 125, installation_type: 'Outer Wall Bracket' },
            },
            {
                reqNumber: 'REQ-AC-002',
                custName: 'Mehul Shah',
                assetName: 'LG 2 Ton Split AC',
                serviceKey: 'ac_preventive_maintenance',
                priority: 'HIGH',
                status: 'CONVERTED',
                title: 'Pre-summer multi-point preventive maintenance',
                desc: 'Annual chemical coil cleaning, electrical checks, and airflow inspection.',
                customFields: { ac_type: 'Split AC', brand: 'LG', capacity_ton: '2.0', refrigerant_type: 'R32', current_pressure: 120, required_pressure: 125, installation_type: 'Balcony Grill' },
            },
            {
                reqNumber: 'REQ-AC-003',
                custName: 'Nisha Desai',
                assetName: 'Voltas 1.5 Ton AC',
                serviceKey: 'ac_installation',
                priority: 'MEDIUM',
                status: 'CONVERTED',
                title: 'New bedroom split AC installation',
                desc: 'Mounting indoor & outdoor units with 4m copper piping.',
                customFields: { ac_type: 'Split AC', brand: 'Voltas', capacity_ton: '1.5', refrigerant_type: 'R32', installation_type: 'Outer Wall Bracket' },
            },
            {
                reqNumber: 'REQ-AC-004',
                custName: 'Amit Joshi',
                assetName: 'Hitachi 1.0 Ton Window AC',
                serviceKey: 'ac_deep_cleaning',
                priority: 'LOW',
                status: 'NEW',
                title: 'Window AC foam jet service',
                desc: 'Routine seasonal foam wash before summer starts.',
                customFields: { ac_type: 'Window AC', brand: 'Hitachi', capacity_ton: '1.0' },
            },
        ],
        jobs: [
            {
                jobNumber: 'JOB-AC-101',
                custName: 'Rajesh Patel',
                assetName: 'Daikin 1.5 Ton Split AC',
                techName: 'Rajesh Kumar',
                serviceKey: 'ac_gas_charging',
                status: 'COMPLETED',
                priority: 'URGENT',
                title: 'AC Gas Charging & Leak Seal',
                desc: 'Nitrogen leak test performed, flare nut tightened, vacuumed and charged R32 refrigerant.',
                scheduledOffsetHours: -4,
                customFields: {
                    ac_type: 'Split AC',
                    brand: 'Daikin',
                    capacity_ton: '1.5',
                    refrigerant_type: 'R32',
                    model: 'FTKM50TV16U',
                    installation_type: 'Outer Wall Bracket',
                    current_pressure: 65,
                    required_pressure: 125,
                    temperature: '16°C',
                    voltage: '230V',
                    current: '6.2A',
                },
                execution: {
                    diagnosis: 'Suction line flare fitting developed micro-leak. Refrigerant standing pressure at 65 PSI.',
                    workPerformed: 'Re-flared copper connection, nitrogen pressure tested to 300 PSI (held for 45 min), deep vacuumed to 500 microns, charged 750g virgin R32 gas.',
                    recommendedAction: 'Clean filters every 30 days during summer season.',
                    customerNotes: 'AC now cooling room rapidly. Grille outlet temp reached 11.2°C.',
                    parts: [
                        { partName: 'R32 Refrigerant Gas (Canister)', partCode: 'GAS-R32-1KG', quantity: 0.8, unitCost: 1100, notes: 'Direct charge' },
                        { partName: '1/2" Brass Flare Nut', partCode: 'FLR-12-BR', quantity: 1, unitCost: 120, notes: 'Replaced cracked fitting' },
                    ],
                },
            },
            {
                jobNumber: 'JOB-AC-102',
                custName: 'Mehul Shah',
                assetName: 'LG 2 Ton Split AC',
                techName: 'Amit Patel',
                serviceKey: 'ac_preventive_maintenance',
                status: 'COMPLETED',
                priority: 'HIGH',
                title: 'Annual AC Preventive Maintenance',
                desc: 'Jet pump foam wash, condenser coil descaling, blower buffing, and ampere check.',
                scheduledOffsetHours: -6,
                customFields: {
                    ac_type: 'Split AC',
                    brand: 'LG',
                    capacity_ton: '2.0',
                    refrigerant_type: 'R32',
                    model: 'JS-Q24HNXD',
                    installation_type: 'Balcony Grill',
                    current_pressure: 120,
                    required_pressure: 125,
                    temperature: '17°C',
                    voltage: '232V',
                    current: '8.1A',
                },
                execution: {
                    diagnosis: 'Heavy dust choking on cooling coil and outdoor condenser fins reducing airflow by 40%.',
                    workPerformed: 'Applied antimicrobial foam, high-pressure jet washed both indoor and outdoor coils, lubricated fan motor bearings, calibrated thermostat.',
                    recommendedAction: 'Schedule next preventive check in 6 months.',
                    customerNotes: 'Airflow restored to full velocity. Quiet operation confirmed.',
                    parts: [
                        { partName: 'Coil Cleaner Foam Solvent', partCode: 'CLN-COIL-FOAM', quantity: 1, unitCost: 350, notes: 'Non-corrosive chemical' },
                    ],
                },
            },
            {
                jobNumber: 'JOB-AC-103',
                custName: 'Nisha Desai',
                assetName: 'Voltas 1.5 Ton AC',
                techName: 'Rajesh Kumar',
                serviceKey: 'ac_installation',
                status: 'IN_PROGRESS',
                priority: 'HIGH',
                title: 'AC Installation & Commissioning',
                desc: 'Drilling core hole and bracket assembly on master bedroom exterior wall.',
                scheduledOffsetHours: 1,
                customFields: { ac_type: 'Split AC', brand: 'Voltas', capacity_ton: '1.5', refrigerant_type: 'R32' },
            },
            {
                jobNumber: 'JOB-AC-104',
                custName: 'Amit Joshi',
                assetName: 'Hitachi 1.0 Ton Window AC',
                techName: 'Suresh Rao',
                serviceKey: 'ac_deep_cleaning',
                status: 'ASSIGNED',
                priority: 'MEDIUM',
                title: 'Window AC Deep Service',
                desc: 'Deep chemical cleaning and filter wash.',
                scheduledOffsetHours: 4,
                customFields: { ac_type: 'Window AC', brand: 'Hitachi', capacity_ton: '1.0' },
            },
            {
                jobNumber: 'JOB-AC-105',
                custName: 'Vikram Singhania',
                assetName: 'Blue Star 2.0 Ton Cassette AC',
                techName: 'Amit Patel',
                serviceKey: 'ac_preventive_maintenance',
                status: 'EN_ROUTE',
                priority: 'HIGH',
                title: 'Cassette AC Maintenance Visit',
                desc: 'Drain pump check, condensate tray sanitization, and contactor check.',
                scheduledOffsetHours: 2,
                customFields: { ac_type: 'Cassette AC', brand: 'Blue Star', capacity_ton: '2.0', refrigerant_type: 'R410A' },
            },
            {
                jobNumber: 'JOB-AC-106',
                custName: 'Vikram Singhania',
                assetName: 'Carrier 3.0 Ton Ducted AC',
                techName: 'Dinesh Verma',
                serviceKey: 'ac_preventive_maintenance',
                status: 'ON_SITE',
                priority: 'HIGH',
                title: 'Ducted Unit Diagnostic',
                desc: 'Air damper alignment and compressor vibration check.',
                scheduledOffsetHours: 0,
                customFields: { ac_type: 'Ducted AC', brand: 'Carrier', capacity_ton: '3.0', refrigerant_type: 'R410A' },
            },
            {
                jobNumber: 'JOB-AC-107',
                custName: 'Aditya Birla Retail',
                assetName: 'Main Retail Floor VRV AC',
                techName: 'Suresh Rao',
                serviceKey: 'ac_preventive_maintenance',
                status: 'ASSIGNED',
                priority: 'URGENT',
                title: 'Retail Store VRV Service',
                desc: 'Quarterly VRV electronic expansion valve inspection.',
                scheduledOffsetHours: 8,
                customFields: { ac_type: 'VRV / VRF', brand: 'Daikin', capacity_ton: '10.0', refrigerant_type: 'R410A' },
            },
            {
                jobNumber: 'JOB-AC-108',
                custName: 'Neel Patel',
                assetName: 'Panasonic 2.0 Ton Inverter AC',
                techName: 'Dinesh Verma',
                serviceKey: 'ac_deep_cleaning',
                status: 'ASSIGNED',
                priority: 'LOW',
                title: 'Seasonal Deep Clean',
                desc: 'Living room inverter AC blower sanitization.',
                scheduledOffsetHours: 12,
                customFields: { ac_type: 'Split AC', brand: 'Panasonic', capacity_ton: '2.0' },
            },
            {
                jobNumber: 'JOB-AC-109',
                custName: 'Nisha Desai',
                assetName: 'Voltas 1.5 Ton AC',
                techName: null,
                serviceKey: 'ac_preventive_maintenance',
                status: 'NEW',
                priority: 'HIGH',
                title: 'Unassigned AC Service Request',
                desc: 'Awaiting dispatcher assignment for technician visit.',
                scheduledOffsetHours: 4,
                customFields: { ac_type: 'Split AC', brand: 'Voltas', capacity_ton: '1.5', refrigerant_type: 'R32' },
            },
        ],
    },
    {
        tradeKey: 'solar',
        name: 'Solar Demo',
        slug: 'sunpeak-solar-services',
        owner: {
            name: 'Rohan Sharma',
            email: 'demo.solar@opspilot.local',
            phone: '+91 98765 43211',
        },
        dispatchers: [
            { name: 'Pooja Solar Dispatch', email: 'dispatcher.solar@opspilot.local', phone: '+91 98765 43222' },
        ],
        settings: {
            email: 'contact@sunpeaksolar.in',
            phone: '+91 98765 43211',
            address: 'Plot 45, Electronic City Phase 1',
            city: 'Bengaluru',
            state: 'Karnataka',
            pin: '560100',
        },
        customers: [
            { name: 'Shree Residency', email: 'admin@shreeresidency.org', phone: '+91 98450 11223', type: 'residential', address: '4th Cross, Whitefield Main Road', city: 'Bengaluru', state: 'Karnataka', pin: '560066' },
            { name: 'Patel Industries', email: 'ops@patelindustries.com', phone: '+91 98450 22334', type: 'commercial', address: 'Plot 12, Peenya Industrial Area', city: 'Bengaluru', state: 'Karnataka', pin: '560058' },
            { name: 'GreenLeaf Farms', email: 'contact@greenleaffarms.co', phone: '+91 98450 33445', type: 'commercial', address: 'Survey 22, Kanakapura Road', city: 'Bengaluru', state: 'Karnataka', pin: '560062' },
            { name: 'Apex Micro Breweries', email: 'brew@apexbeers.in', phone: '+91 98450 44556', type: 'commercial', address: 'Plot 88, Peenya 3rd Phase', city: 'Bengaluru', state: 'Karnataka', pin: '560058' },
            { name: 'Zenith Tech Park', email: 'facilities@zenithtech.in', phone: '+91 98450 55667', type: 'commercial', address: 'Outer Ring Road, Bellandur', city: 'Bengaluru', state: 'Karnataka', pin: '560103' },
            { name: 'Pooja Hegde', email: 'pooja.hegde@gmail.com', phone: '+91 98450 66778', type: 'residential', address: '7B, Sobha Malachite, Jakkur', city: 'Bengaluru', state: 'Karnataka', pin: '560064' },
            { name: 'Dr. Ramesh Kumar', email: 'ramesh.k@narayanahealth.org', phone: '+91 98450 77889', type: 'residential', address: 'Villa 14, Prestige Silver Oak', city: 'Bengaluru', state: 'Karnataka', pin: '560066' },
            { name: 'Srinivas Murthy', email: 's.murthy@wipro.com', phone: '+91 98450 88990', type: 'residential', address: '45, 14th Main, Indiranagar', city: 'Bengaluru', state: 'Karnataka', pin: '560038' },
        ],
        technicians: [
            { name: 'Vijay Gowda', phone: '+91 96222 00001', email: 'vijay.solar@opspilot.local', status: 'available', skills: ['On-Grid Inverters', 'Solar Net Metering', 'High Voltage DC'] },
            { name: 'Kiran Nayak', phone: '+91 96222 00002', email: 'kiran.solar@opspilot.local', status: 'on_job', skills: ['Rooftop Mounting', 'String Sizing', 'Earth Pit Testing'] },
            { name: 'Basavaraj Patil', phone: '+91 96222 00003', email: 'basava.solar@opspilot.local', status: 'available', skills: ['Micro Inverters', 'Hybrid Solar', 'Battery Banks'] },
        ],
        assets: [
            { custName: 'Shree Residency', name: '3.3 kW Rooftop Solar', brand: 'Tata Power Solar', model: 'TP-3300-ON', serial: 'TAT-2023-1102', specs: { system_capacity: 3.3, panel_count: 8, inverter_brand: 'Growatt' } },
            { custName: 'Patel Industries', name: '10 kW Industrial Solar', brand: 'Waaree', model: 'WAA-10KW-COMM', serial: 'WAA-2022-9901', specs: { system_capacity: 10.0, panel_count: 24, inverter_brand: 'Sungrow' } },
            { custName: 'GreenLeaf Farms', name: '5 kW Commercial Solar', brand: 'Adani Solar', model: 'AD-5000-HYB', serial: 'ADA-2023-4410', specs: { system_capacity: 5.0, panel_count: 12, inverter_brand: 'SolarEdge' } },
            { custName: 'Apex Micro Breweries', name: '15 kW Hybrid Solar Plant', brand: 'Vikram Solar', model: 'VS-15KW-3P', serial: 'VIK-2022-7711', specs: { system_capacity: 15.0, panel_count: 36, inverter_brand: 'Fronius' } },
            { custName: 'Zenith Tech Park', name: '20 kW Industrial Rooftop', brand: 'Waaree', model: 'WAA-20KW-GRID', serial: 'WAA-2021-3312', specs: { system_capacity: 20.0, panel_count: 48, inverter_brand: 'Growatt' } },
            { custName: 'Pooja Hegde', name: '3.3 kW Rooftop Solar Unit 2', brand: 'Tata Power Solar', model: 'TP-3300', serial: 'TAT-2024-5501', specs: { system_capacity: 3.3, panel_count: 8, inverter_brand: 'SolarEdge' } },
            { custName: 'Dr. Ramesh Kumar', name: '5 kW Commercial Solar Unit 2', brand: 'Adani Solar', model: 'AD-5000', serial: 'ADA-2023-1199', specs: { system_capacity: 5.0, panel_count: 12, inverter_brand: 'Microtek' } },
            { custName: 'Srinivas Murthy', name: '7.5 kW Net Metered Solar', brand: 'Luminous', model: 'LUM-7500-NXT', serial: 'LUM-2023-8822', specs: { system_capacity: 7.5, panel_count: 18, inverter_brand: 'Luminous' } },
        ],
        serviceRequests: [
            {
                reqNumber: 'REQ-SOL-001',
                custName: 'Shree Residency',
                assetName: '3.3 kW Rooftop Solar',
                serviceKey: 'solar_maintenance',
                priority: 'MEDIUM',
                status: 'CONVERTED',
                title: '3.3kW Solar Preventive Maintenance & DC Testing',
                desc: 'String voltage check, panel junction box inspection, and earth pit resistance test.',
                customFields: { system_capacity: '3.3', panel_type: 'Monocrystalline PERC', panel_count: 8, inverter_brand: 'SolarEdge', installation_type: 'Rooftop On-Grid', roof_type: 'RCC Flat Concrete' },
            },
            {
                reqNumber: 'REQ-SOL-002',
                custName: 'Patel Industries',
                assetName: '10 kW Industrial Solar',
                serviceKey: 'inverter_repair',
                priority: 'URGENT',
                status: 'CONVERTED',
                title: '10kW Sungrow Inverter Grid Sync Fault (Code 012)',
                desc: 'Inverter trips on high grid AC voltage during peak generation hours.',
                customFields: { system_capacity: '10.0', panel_type: 'Polycrystalline', panel_count: 24, inverter_brand: 'Sungrow', installation_type: 'Rooftop On-Grid', roof_type: 'Tin / Metal Shed' },
            },
        ],
        jobs: [
            {
                jobNumber: 'JOB-SOL-101',
                custName: 'Shree Residency',
                assetName: '3.3 kW Rooftop Solar',
                techName: 'Vijay Gowda',
                serviceKey: 'solar_maintenance',
                status: 'COMPLETED',
                priority: 'MEDIUM',
                title: 'Rooftop Solar EPC Audit & Performance Check',
                desc: 'Complete DC/AC string test, thermography for hotspots, panel cleaning, earthing pit measurement.',
                scheduledOffsetHours: -5,
                customFields: {
                    system_capacity: '3.3',
                    panel_type: 'Monocrystalline PERC',
                    panel_count: 8,
                    inverter_brand: 'SolarEdge',
                    installation_type: 'Rooftop On-Grid',
                    roof_type: 'RCC Flat Concrete',
                    dc_voltage: '380V',
                    ac_voltage: '235V',
                    generation_reading: '18.5 kWh',
                    inverter_status: 'Normal Grid-Tied',
                    earthing_test: '0.8 Ohm (Passed)',
                    system_test_result: 'Passed',
                },
                execution: {
                    diagnosis: 'String 1 showing minor dust accumulation (5% generation loss). Earth pit resistance at 0.8 Ohm within safe norms.',
                    workPerformed: 'Pressure demineralized wash performed on 8 panels. Inverter firmware updated. MC4 connectors re-crimped and insulated.',
                    recommendedAction: 'Quarterly wet wash recommended before summer monsoon.',
                    customerNotes: 'Real-time generation increased from 2.8 kW to 3.25 kW immediately following service.',
                    parts: [
                        { partName: 'MC4 Inline Fuse 15A 1000V DC', partCode: 'MC4-FUSE-15A', quantity: 2, unitCost: 350, notes: 'Upgraded surge protection' },
                    ],
                },
            },
            {
                jobNumber: 'JOB-SOL-102',
                custName: 'Patel Industries',
                assetName: '10 kW Industrial Solar',
                techName: 'Kiran Nayak',
                serviceKey: 'inverter_repair',
                status: 'COMPLETED',
                priority: 'URGENT',
                title: '10kW Sungrow Inverter Grid Voltage Re-calibration',
                desc: 'Over-voltage protection threshold adjusted according to BESCOM substation specs.',
                scheduledOffsetHours: -8,
                customFields: {
                    system_capacity: '10.0',
                    panel_type: 'Polycrystalline',
                    panel_count: 24,
                    inverter_brand: 'Sungrow',
                    installation_type: 'Rooftop On-Grid',
                    roof_type: 'Tin / Metal Shed',
                    dc_voltage: '620V',
                    ac_voltage: '415V',
                    generation_reading: '48.2 kWh',
                    inverter_status: 'Active Grid Feed',
                    earthing_test: '1.1 Ohm (Passed)',
                    system_test_result: 'Passed',
                },
                execution: {
                    diagnosis: 'Local grid voltage fluctuating up to 258V phase-to-neutral triggering inverter high voltage trip.',
                    workPerformed: 'Calibrated Sungrow grid parameter profile, inspected AC surge protection device, tightened gland plates.',
                    recommendedAction: 'Monitor generation logs via cloud portal for 7 days.',
                    customerNotes: 'Inverter operating continuously without tripping. Full 10kW capacity utilized.',
                    parts: [
                        { partName: 'Type 2 AC Surge Protective Device (SPD)', partCode: 'SPD-AC-T2', quantity: 1, unitCost: 1850, notes: 'Replaced worn module' },
                    ],
                },
            },
            {
                jobNumber: 'JOB-SOL-103',
                custName: 'GreenLeaf Farms',
                assetName: '5 kW Commercial Solar',
                techName: 'Vijay Gowda',
                serviceKey: 'solar_installation',
                status: 'IN_PROGRESS',
                priority: 'HIGH',
                title: '5kW Rooftop Array Structure Assembly',
                desc: 'Galvanized iron structure assembly and lightning arrestor earthing.',
                scheduledOffsetHours: 2,
                customFields: { system_capacity: '5.0', panel_type: 'Monocrystalline PERC', panel_count: 12, inverter_brand: 'SolarEdge' },
            },
            {
                jobNumber: 'JOB-SOL-104',
                custName: 'Apex Micro Breweries',
                assetName: '15 kW Hybrid Solar Plant',
                techName: 'Basavaraj Patil',
                serviceKey: 'system_inspection',
                status: 'ASSIGNED',
                priority: 'MEDIUM',
                title: 'Net Metering Synchronization Inspection',
                desc: 'Bi-directional DISCOM meter inspection and test export run.',
                scheduledOffsetHours: 6,
                customFields: { system_capacity: '15.0', panel_type: 'Bifacial', panel_count: 36, inverter_brand: 'Fronius' },
            },
            {
                jobNumber: 'JOB-SOL-105',
                custName: 'Zenith Tech Park',
                assetName: '20 kW Industrial Rooftop',
                techName: 'Kiran Nayak',
                serviceKey: 'panel_cleaning',
                status: 'EN_ROUTE',
                priority: 'LOW',
                title: 'Bi-Weekly Commercial Panel Wash',
                desc: '48 solar panels high pressure water scrubbing.',
                scheduledOffsetHours: 1,
                customFields: { system_capacity: '20.0', panel_count: 48 },
            },
            {
                jobNumber: 'JOB-SOL-106',
                custName: 'Pooja Hegde',
                assetName: '3.3 kW Rooftop Solar Unit 2',
                techName: 'Vijay Gowda',
                serviceKey: 'solar_maintenance',
                status: 'ON_SITE',
                priority: 'MEDIUM',
                title: 'Annual Solar System Check',
                desc: 'Inverter output review and wiring inspection.',
                scheduledOffsetHours: 0,
                customFields: { system_capacity: '3.3', inverter_brand: 'SolarEdge' },
            },
            {
                jobNumber: 'JOB-SOL-107',
                custName: 'Dr. Ramesh Kumar',
                assetName: '5 kW Commercial Solar Unit 2',
                techName: 'Basavaraj Patil',
                serviceKey: 'system_inspection',
                status: 'ASSIGNED',
                priority: 'LOW',
                title: 'Generation Yield Audit',
                desc: 'Analysis of shade impact from neighboring trees.',
                scheduledOffsetHours: 24,
                customFields: { system_capacity: '5.0', inverter_brand: 'Microtek' },
            },
            {
                jobNumber: 'JOB-SOL-108',
                custName: 'Srinivas Murthy',
                assetName: '7.5 kW Net Metered Solar',
                techName: 'Kiran Nayak',
                serviceKey: 'solar_maintenance',
                status: 'ASSIGNED',
                priority: 'HIGH',
                title: 'Pre-Monsoon Lightning Protection Check',
                desc: 'Earth pit chemical treatment and copper tape resistance test.',
                scheduledOffsetHours: 48,
                customFields: { system_capacity: '7.5', inverter_brand: 'Luminous' },
            },
        ],
    },
    {
        tradeKey: 'ro_water_purifier',
        name: 'RO / Water Purifier Demo',
        slug: 'pureflow-water-solutions',
        owner: {
            name: 'Ramesh Patel',
            email: 'demo.ro@opspilot.local',
            phone: '+91 98765 43212',
        },
        dispatchers: [
            { name: 'Anjali Water Dispatch', email: 'dispatcher.ro@opspilot.local', phone: '+91 98765 43223' },
        ],
        settings: {
            email: 'contact@pureflowwater.in',
            phone: '+91 98765 43212',
            address: 'Shop 5, Lake View Complex, Vastrapur',
            city: 'Ahmedabad',
            state: 'Gujarat',
            pin: '380015',
        },
        customers: [
            { name: 'Ramesh Patel', email: 'ramesh.patel.ro@gmail.com', phone: '+91 97240 11223', type: 'residential', address: 'B-402, Shaligram Plus, Bodakdev', city: 'Ahmedabad', state: 'Gujarat', pin: '380054' },
            { name: 'Kiran Shah', email: 'kiran.shah@yahoo.co.in', phone: '+91 97240 22334', type: 'residential', address: '12, Goyal Intercity, Drive-In Road', city: 'Ahmedabad', state: 'Gujarat', pin: '380052' },
            { name: 'Neha Desai', email: 'neha.desai@tcs.com', phone: '+91 97240 33445', type: 'residential', address: 'Plot 4, Gulmohar Park, Satellite', city: 'Ahmedabad', state: 'Gujarat', pin: '380015' },
            { name: 'Shree Residency', email: 'committee@shreeresidency.in', phone: '+91 97240 44556', type: 'commercial', address: 'Clubhouse, Shree Residency, Thaltej', city: 'Ahmedabad', state: 'Gujarat', pin: '380059' },
            { name: 'Anand Verma', email: 'a.verma@cadila.com', phone: '+91 97240 55667', type: 'residential', address: 'A-101, Sun City, South Bopal', city: 'Ahmedabad', state: 'Gujarat', pin: '380058' },
            { name: 'Sonal Joshi', email: 'sonal.joshi@gmail.com', phone: '+91 97240 66778', type: 'residential', address: 'Flat 502, Applewoods Township', city: 'Ahmedabad', state: 'Gujarat', pin: '380058' },
            { name: 'Sunrise Society', email: 'manager@sunrisesociety.in', phone: '+91 97240 77889', type: 'commercial', address: 'Sunrise Society Gate 2, SG Highway', city: 'Ahmedabad', state: 'Gujarat', pin: '380060' },
            { name: 'Zenith Clinic', email: 'admin@zenithclinic.com', phone: '+91 97240 88990', type: 'commercial', address: '1st Floor, City Center, Navrangpura', city: 'Ahmedabad', state: 'Gujarat', pin: '380009' },
        ],
        technicians: [
            { name: 'Hardik Solanki', phone: '+91 95333 00001', email: 'hardik.ro@opspilot.local', status: 'available', skills: ['Membrane Flushing', 'Booster Pump Repair', 'TDS Calibration'] },
            { name: 'Paresh Prajapati', phone: '+91 95333 00002', email: 'paresh.ro@opspilot.local', status: 'on_job', skills: ['Domestic RO Install', 'Pre-Carbon Filters', 'UV Ballast'] },
            { name: 'Mukesh Chavda', phone: '+91 95333 00003', email: 'mukesh.ro@opspilot.local', status: 'available', skills: ['Commercial RO Plants', 'Micron Filters', 'Anti-Scalant'] },
        ],
        assets: [
            { custName: 'Ramesh Patel', name: 'Kent RO', brand: 'Kent', model: 'Grand Plus', serial: 'KNT-2023-8819', specs: { ro_type: 'Wall Mounted', capacity: '15 LPH', filter_type: 'RO + UV + UF' } },
            { custName: 'Kiran Shah', name: 'Aquaguard RO', brand: 'Aquaguard / Eureka Forbes', model: 'Geneus Alkaline', serial: 'AQG-2023-4412', specs: { ro_type: 'Wall Mounted', capacity: '15 LPH', filter_type: 'RO + UV + Mineralizer' } },
            { custName: 'Neha Desai', name: 'Livpure RO', brand: 'Livpure', model: 'Glo PRO++ UV', serial: 'LIV-2024-1102', specs: { ro_type: 'Wall Mounted', capacity: '12 LPH', filter_type: 'RO + UV + UF' } },
            { custName: 'Shree Residency', name: 'Blue Star Commercial RO', brand: 'Blue Star', model: 'BS-50LPH-SS', serial: 'BLU-2022-7718', specs: { ro_type: 'Commercial 50 LPH', capacity: '50 LPH', filter_type: 'RO + Industrial UV' } },
            { custName: 'Anand Verma', name: 'Pureit Copper RO', brand: 'Pureit', model: 'Copper+ Eco Mineral', serial: 'PUR-2023-9901', specs: { ro_type: 'Wall Mounted', capacity: '15 LPH', filter_type: 'RO + UV + Mineralizer' } },
            { custName: 'Sonal Joshi', name: 'Havells Digiplus RO', brand: 'Havells', model: 'Digiplus Alkaline', serial: 'HAV-2023-3312', specs: { ro_type: 'Wall Mounted', capacity: '15 LPH', filter_type: 'RO + UV + UF' } },
            { custName: 'Sunrise Society', name: 'Generic 50 LPH RO', brand: 'Generic / Assembled', model: '50 LPH Dual Membrane', serial: 'GEN-2022-2290', specs: { ro_type: 'Commercial 50 LPH', capacity: '50 LPH', filter_type: 'Dual Filmtec RO' } },
            { custName: 'Zenith Clinic', name: 'AO Smith Z9 RO', brand: 'AO Smith', model: 'Z9 Green RO', serial: 'AOS-2023-4402', specs: { ro_type: 'Table Top', capacity: '15 LPH', filter_type: 'RO + SCMT' } },
        ],
        serviceRequests: [
            {
                reqNumber: 'REQ-RO-001',
                custName: 'Ramesh Patel',
                assetName: 'Kent RO',
                serviceKey: 'filter_replacement',
                priority: 'HIGH',
                status: 'CONVERTED',
                title: 'Annual Filter Kit Swap & TDS Tuning',
                desc: 'TDS taste has degraded, pure water flow is slow.',
                customFields: { ro_type: 'Wall Mounted', brand: 'Kent', model: 'Grand Plus', tds_level: 420, output_tds: 85, filter_type: 'RO + UV + UF', water_source: 'Borewell / Groundwater' },
            },
            {
                reqNumber: 'REQ-RO-002',
                custName: 'Kiran Shah',
                assetName: 'Aquaguard RO',
                serviceKey: 'ro_general_service',
                priority: 'MEDIUM',
                status: 'CONVERTED',
                title: 'RO General Service & Disinfection',
                desc: 'Tank sanitization and sediment flush.',
                customFields: { ro_type: 'Wall Mounted', brand: 'Aquaguard / Eureka Forbes', tds_level: 450, output_tds: 90, water_source: 'Municipal / Tap Water' },
            },
        ],
        jobs: [
            {
                jobNumber: 'JOB-RO-101',
                custName: 'Ramesh Patel',
                assetName: 'Kent RO',
                techName: 'Hardik Solanki',
                serviceKey: 'filter_replacement',
                status: 'COMPLETED',
                priority: 'HIGH',
                title: 'Complete RO Filter Kit & Membrane Replacement',
                desc: 'Replaced 10" pre-sediment filter, activated carbon block, 75 GPD Dow Filmtec membrane, and post-carbon mineralizer.',
                scheduledOffsetHours: -3,
                customFields: {
                    ro_type: 'Wall Mounted',
                    brand: 'Kent',
                    model: 'Grand Plus',
                    tds_level: 420,
                    output_tds: 85,
                    filter_type: 'RO + UV + UF',
                    pressure: '7.5 bar',
                    water_flow: '15 LPH',
                    filter_condition: 'New filter kit installed',
                },
                execution: {
                    diagnosis: 'High input TDS of 420 ppm chocked carbon cartridge. Booster pump operating normally at 110 PSI.',
                    workPerformed: 'Flushed housing with food-grade sanitizing solution. Installed genuine 4-stage filter kit. Adjusted mineralizer bypass to maintain sweet taste at 85 ppm TDS.',
                    recommendedAction: 'Replace spun sediment candle in 90 days.',
                    customerNotes: 'Water taste verified sweet and pure by customer. Zero leakage detected.',
                    parts: [
                        { partName: '75 GPD TFC RO Membrane', partCode: 'FLTR-MEM-75GPD', quantity: 1, unitCost: 1450, notes: 'Genuine Dow Filmtec' },
                        { partName: 'Sediment + Pre-Carbon Filter Set', partCode: 'FLTR-SED-CARB', quantity: 1, unitCost: 850, notes: 'Sealed cartridge kit' },
                    ],
                },
            },
            {
                jobNumber: 'JOB-RO-102',
                custName: 'Kiran Shah',
                assetName: 'Aquaguard RO',
                techName: 'Paresh Prajapati',
                serviceKey: 'ro_general_service',
                status: 'COMPLETED',
                priority: 'MEDIUM',
                title: 'Aquaguard Routine Service & TDS Calibration',
                desc: 'Internal tank scrubbed, UV lamp intensity tested, TDS adjusted to safe drinking limits.',
                scheduledOffsetHours: -5,
                customFields: {
                    ro_type: 'Wall Mounted',
                    brand: 'Aquaguard / Eureka Forbes',
                    model: 'Geneus Alkaline',
                    tds_level: 450,
                    output_tds: 90,
                    filter_type: 'RO + UV + Mineralizer',
                    pressure: '7.2 bar',
                    water_flow: '14 LPH',
                    filter_condition: 'Filters cleaned and sanitized',
                },
                execution: {
                    diagnosis: 'Minor scale accumulation in storage tank and flow restrictor.',
                    workPerformed: 'Descaled internal storage tank, replaced 450cc flow restrictor valve (FR), verified UV barrel glow.',
                    recommendedAction: 'Schedule filter kit replacement in November 2026.',
                    customerNotes: 'Pure water flow restored to 14 LPH.',
                    parts: [
                        { partName: 'Flow Restrictor 450cc Quick-Fit', partCode: 'VALV-FR-450', quantity: 1, unitCost: 180, notes: 'Waste line balancing' },
                    ],
                },
            },
            {
                jobNumber: 'JOB-RO-103',
                custName: 'Neha Desai',
                assetName: 'Livpure RO',
                techName: 'Hardik Solanki',
                serviceKey: 'ro_repair',
                status: 'IN_PROGRESS',
                priority: 'URGENT',
                title: 'Booster Pump SMPS Power Supply Replacement',
                desc: 'Machine dead, SMPS 24V adapter output testing zero volts.',
                scheduledOffsetHours: 1,
                customFields: { ro_type: 'Wall Mounted', brand: 'Livpure', tds_level: 480 },
            },
            {
                jobNumber: 'JOB-RO-104',
                custName: 'Shree Residency',
                assetName: 'Blue Star Commercial RO',
                techName: 'Mukesh Chavda',
                serviceKey: 'amc_service',
                status: 'ASSIGNED',
                priority: 'HIGH',
                title: 'Commercial 50 LPH Plant Quarterly Service',
                desc: 'Dual membrane chemical CIP wash and pre-filtration cartridge replacement.',
                scheduledOffsetHours: 5,
                customFields: { ro_type: 'Commercial 50 LPH', brand: 'Blue Star', tds_level: 650 },
            },
            {
                jobNumber: 'JOB-RO-105',
                custName: 'Anand Verma',
                assetName: 'Pureit Copper RO',
                techName: 'Paresh Prajapati',
                serviceKey: 'ro_installation',
                status: 'EN_ROUTE',
                priority: 'MEDIUM',
                title: 'Kitchen Wall Mount Installation',
                desc: 'Inlet adapter connection and waste pipe drain routing.',
                scheduledOffsetHours: 2,
                customFields: { ro_type: 'Wall Mounted', brand: 'Pureit', tds_level: 380 },
            },
            {
                jobNumber: 'JOB-RO-106',
                custName: 'Sonal Joshi',
                assetName: 'Havells Digiplus RO',
                techName: 'Hardik Solanki',
                serviceKey: 'ro_general_service',
                status: 'ON_SITE',
                priority: 'LOW',
                title: 'TDS Check and Taste Verification',
                desc: 'Digital TDS meter readout and alkaline cartridge check.',
                scheduledOffsetHours: 0,
                customFields: { ro_type: 'Wall Mounted', brand: 'Havells', tds_level: 410 },
            },
            {
                jobNumber: 'JOB-RO-107',
                custName: 'Sunrise Society',
                assetName: 'Generic 50 LPH RO',
                techName: 'Mukesh Chavda',
                serviceKey: 'ro_repair',
                status: 'ASSIGNED',
                priority: 'HIGH',
                title: 'High Pressure Switch Replacement',
                desc: 'Plant not shutting off automatically when overhead tanks are full.',
                scheduledOffsetHours: 8,
                customFields: { ro_type: 'Commercial 50 LPH', brand: 'Generic / Assembled', tds_level: 700 },
            },
            {
                jobNumber: 'JOB-RO-108',
                custName: 'Zenith Clinic',
                assetName: 'AO Smith Z9 RO',
                techName: 'Paresh Prajapati',
                serviceKey: 'amc_service',
                status: 'ASSIGNED',
                priority: 'MEDIUM',
                title: 'Clinic Water Quality Sterilization Check',
                desc: 'Bacterial filtration verification and UV chamber inspection.',
                scheduledOffsetHours: 24,
                customFields: { ro_type: 'Table Top', brand: 'AO Smith', tds_level: 340 },
            },
            {
                jobNumber: 'JOB-RO-109',
                custName: 'Ramesh Patel',
                assetName: 'Kent RO',
                techName: null,
                serviceKey: 'ro_repair',
                status: 'NEW',
                priority: 'HIGH',
                title: 'Unassigned RO Filter Inspection',
                desc: 'Awaiting dispatcher assignment for water filter check.',
                scheduledOffsetHours: 4,
                customFields: { ro_type: 'Wall Mounted', brand: 'Kent', tds_level: 420 },
            },
        ],
    },
    {
        tradeKey: 'cctv_security',
        name: 'CCTV / Security Demo',
        slug: 'securevision-systems',
        owner: {
            name: 'Sunrise Society Admin',
            email: 'demo.cctv@opspilot.local',
            phone: '+91 98765 43213',
        },
        dispatchers: [
            { name: 'Vikram CCTV Dispatch', email: 'dispatcher.cctv@opspilot.local', phone: '+91 98765 43224' },
        ],
        settings: {
            email: 'contact@securevisionsystems.in',
            phone: '+91 98765 43213',
            address: 'Suite 204, Cyber Heights, HITEC City',
            city: 'Hyderabad',
            state: 'Telangana',
            pin: '500081',
        },
        customers: [
            { name: 'Sunrise Society', email: 'secretary@sunrisesociety.hyd', phone: '+91 94401 11223', type: 'commercial', address: 'Gate 1, Sunrise Society, Madhapur', city: 'Hyderabad', state: 'Telangana', pin: '500081' },
            { name: 'Apex Office', email: 'admin@apexoffice.com', phone: '+91 94402 22334', type: 'commercial', address: 'Level 3, Cyber Gateway, HITEC City', city: 'Hyderabad', state: 'Telangana', pin: '500081' },
            { name: 'Patel Warehouse', email: 'logistics@patelwarehouse.in', phone: '+91 94403 33445', type: 'commercial', address: 'Shed 4, Auto Nagar, Gachibowli', city: 'Hyderabad', state: 'Telangana', pin: '500032' },
            { name: 'GreenLeaf School', email: 'principal@greenleafschool.edu', phone: '+91 94404 44556', type: 'commercial', address: 'Campus Road, Jubilee Hills', city: 'Hyderabad', state: 'Telangana', pin: '500033' },
            { name: 'Royal Orchid Hotel', email: 'security@royalorchid.in', phone: '+91 94405 55667', type: 'commercial', address: 'Banjara Hills Road No 1', city: 'Hyderabad', state: 'Telangana', pin: '500034' },
            { name: 'Horizon Towers', email: 'fm@horizontowers.org', phone: '+91 94406 66778', type: 'residential', address: 'Financial District, Nanakramguda', city: 'Hyderabad', state: 'Telangana', pin: '500032' },
            { name: 'Metro Mall', email: 'ops@metromallhyd.com', phone: '+91 94407 77889', type: 'commercial', address: 'Kukatpally Main Road', city: 'Hyderabad', state: 'Telangana', pin: '500072' },
            { name: 'Silver Oak Villas', email: 'resident@silveroak.in', phone: '+91 94408 88990', type: 'residential', address: 'Villa 22, Gandipet', city: 'Hyderabad', state: 'Telangana', pin: '500075' },
        ],
        technicians: [
            { name: 'Kalyan Reddy', phone: '+91 94411 00001', email: 'kalyan.cctv@opspilot.local', status: 'available', skills: ['IP Cameras', 'NVR Configuration', 'Cat6 Cabling'] },
            { name: 'Sai Krishna', phone: '+91 94411 00002', email: 'sai.cctv@opspilot.local', status: 'on_job', skills: ['PTZ Dome Setup', 'Optical Fiber Splicing', 'Remote Viewing'] },
            { name: 'Venkat Rao', phone: '+91 94411 00003', email: 'venkat.cctv@opspilot.local', status: 'available', skills: ['Access Control', 'Biometrics', 'Power Over Ethernet'] },
        ],
        assets: [
            { custName: 'Sunrise Society', name: 'Hikvision 8CH DVR', brand: 'Hikvision', model: 'DS-7208HQHI-K1', serial: 'HIK-2023-9912', specs: { camera_count: 8, storage: '4TB Surveillance HDD', camera_type: 'IP Bullet 4MP' } },
            { custName: 'Apex Office', name: 'CP Plus 16CH NVR', brand: 'CP Plus', model: 'CP-UNR-416T2', serial: 'CPP-2023-4410', specs: { camera_count: 16, storage: '8TB Enterprise HDD', camera_type: 'Dome & Bullet IP' } },
            { custName: 'Patel Warehouse', name: '8 Camera CCTV System', brand: 'Dahua', model: 'DH-XVR5108HS', serial: 'DAH-2022-7714', specs: { camera_count: 8, storage: '4TB Surveillance HDD', camera_type: 'Varifocal Bullet' } },
            { custName: 'GreenLeaf School', name: 'Dahua 32CH NVR', brand: 'Dahua', model: 'NVR5232-4KS2', serial: 'DAH-2023-1122', specs: { camera_count: 32, storage: '16TB RAID Array', camera_type: 'IP Dome 5MP' } },
            { custName: 'Royal Orchid Hotel', name: '16 Camera Commercial IP System', brand: 'Hikvision', model: 'DS-7616NI-Q2', serial: 'HIK-2023-5590', specs: { camera_count: 16, storage: '8TB HDD', camera_type: 'Ultra HD 4K' } },
            { custName: 'Horizon Towers', name: 'CP Plus PTZ Dome Camera', brand: 'CP Plus', model: 'CP-UNP-E2521TH15', serial: 'CPP-2024-3310', specs: { camera_count: 1, storage: 'Integrated', camera_type: '25x Optical Zoom PTZ' } },
            { custName: 'Metro Mall', name: 'Bosch Access Control System', brand: 'Bosch', model: 'AMC2-4W', serial: 'BOS-2023-2211', specs: { camera_count: 4, storage: 'Server Sync', camera_type: 'ANPR License Plate' } },
            { custName: 'Silver Oak Villas', name: 'Honeywell Fire & Smoke Panel', brand: 'Honeywell', model: 'HP-ZONE-8', serial: 'HON-2022-8819', specs: { camera_count: 4, storage: 'Cloud Backup', camera_type: 'Smart Home Wifi' } },
        ],
        serviceRequests: [
            {
                reqNumber: 'REQ-CCTV-001',
                custName: 'Sunrise Society',
                assetName: 'Hikvision 8CH DVR',
                serviceKey: 'cctv_repair',
                priority: 'HIGH',
                status: 'CONVERTED',
                title: 'Main Gate & Parking Cameras No Video Signal',
                desc: 'Channels 3 and 7 showing black screen on security guard monitor.',
                customFields: { camera_type: 'IP Bullet 4MP', camera_count: 8, dvr_nvr: 'Hikvision 8CH NVR', storage: '4TB Surveillance HDD', location: 'Main Gate & Parking' },
            },
            {
                reqNumber: 'REQ-CCTV-002',
                custName: 'Apex Office',
                assetName: 'CP Plus 16CH NVR',
                serviceKey: 'cctv_maintenance',
                priority: 'MEDIUM',
                status: 'CONVERTED',
                title: 'Quarterly Surveillance Audit & Firmware Upgrade',
                desc: 'Clean dome lenses, test night vision IR LEDs, and verify backup retention.',
                customFields: { camera_type: 'Dome & Bullet IP', camera_count: 16, dvr_nvr: 'CP Plus 16CH NVR', storage: '8TB Enterprise HDD', location: 'Office Floors 1-3' },
            },
        ],
        jobs: [
            {
                jobNumber: 'JOB-CCTV-101',
                custName: 'Sunrise Society',
                assetName: 'Hikvision 8CH DVR',
                techName: 'Kalyan Reddy',
                serviceKey: 'cctv_repair',
                status: 'COMPLETED',
                priority: 'HIGH',
                title: 'CCTV Channel 3 & 7 Re-termination & Signal Restoration',
                desc: 'Replaced RJ45 modular jack connectors damaged by moisture, verified 48V PoE delivery, aligned camera viewing angles.',
                scheduledOffsetHours: -4,
                customFields: {
                    camera_type: 'IP Bullet 4MP',
                    camera_count: 8,
                    dvr_nvr: 'Hikvision 8CH NVR',
                    storage: '4TB Surveillance HDD',
                    location: 'Building Perimeter & Main Gate',
                    network_type: 'PoE Gigabit Switch',
                    camera_status: 'All 8 Online',
                    channel_mapping: 'CH1-CH8 Synced',
                    storage_health: '100% SMART OK',
                    network_test: 'Latency < 2ms, 0% Packet Loss',
                    night_vision_test: 'Passed - IR LED operational',
                },
                execution: {
                    diagnosis: 'PoE switch port 3 and 7 dropped connection due to oxidized RJ45 crimp at outdoor weather junction box.',
                    workPerformed: 'Re-terminated outdoor Cat6 line with IP67 weatherproof waterproof gland and gold-plated RJ45 connectors. Restored 25fps video stream.',
                    recommendedAction: 'Schedule silica gel packet refresh inside junction boxes before monsoon.',
                    customerNotes: 'All 8 cameras streaming crystal clear 4MP footage to monitor and mobile app.',
                    parts: [
                        { partName: 'Cat6 IP67 Waterproof RJ45 Coupler', partCode: 'CONN-IP67-RJ45', quantity: 2, unitCost: 190, notes: 'Outdoor sealing' },
                        { partName: '12V 2A Regulated SMPS Power Unit', partCode: 'SMPS-12V-2A', quantity: 1, unitCost: 450, notes: 'Spare unit' },
                    ],
                },
            },
            {
                jobNumber: 'JOB-CCTV-102',
                custName: 'Apex Office',
                assetName: 'CP Plus 16CH NVR',
                techName: 'Sai Krishna',
                serviceKey: 'cctv_maintenance',
                status: 'COMPLETED',
                priority: 'MEDIUM',
                title: 'NVR HDD SMART Health Audit & Optical Cleaning',
                desc: 'Cleaned 16 indoor dome covers, verified 30 days continuous recording cycle, updated NVR firmware.',
                scheduledOffsetHours: -7,
                customFields: {
                    camera_type: 'Dome & Bullet IP',
                    camera_count: 16,
                    dvr_nvr: 'CP Plus 16CH NVR',
                    storage: '8TB Enterprise HDD',
                    location: 'Office Floors 1-3',
                    network_type: 'PoE Managed Switch',
                    camera_status: '16/16 Online',
                    channel_mapping: 'CH1-CH16 Synced',
                    storage_health: 'WD Purple 8TB Healthy',
                    network_test: 'GbE Trunk Link 1000 Mbps',
                    night_vision_test: 'Verified Active',
                },
                execution: {
                    diagnosis: 'Lens coating smudged with HVAC particulate causing halo effect under halogen lights.',
                    workPerformed: 'Microfiber optical alcohol wiped all 16 dome sensors. Hard drive SMART test confirmed zero bad sectors.',
                    recommendedAction: 'Verify remote cloud P2P mobile app access every month.',
                    customerNotes: 'High-definition clarity restored in server room and conference hall.',
                    parts: [
                        { partName: 'Optical Glass Cleaner & Anti-Static Wipes', partCode: 'OPT-CLN-WIPE', quantity: 1, unitCost: 250, notes: 'Lens treatment' },
                    ],
                },
            },
            {
                jobNumber: 'JOB-CCTV-103',
                custName: 'Patel Warehouse',
                assetName: '8 Camera CCTV System',
                techName: 'Kalyan Reddy',
                serviceKey: 'cctv_installation',
                status: 'IN_PROGRESS',
                priority: 'HIGH',
                title: 'Warehouse Perimeter Optical Zoom Camera Add-on',
                desc: 'Pulling 90m outdoor armored Cat6 cable along metal truss.',
                scheduledOffsetHours: 1,
                customFields: { camera_type: 'Varifocal Bullet', camera_count: 8 },
            },
            {
                jobNumber: 'JOB-CCTV-104',
                custName: 'GreenLeaf School',
                assetName: 'Dahua 32CH NVR',
                techName: 'Venkat Rao',
                serviceKey: 'cctv_maintenance',
                status: 'ASSIGNED',
                priority: 'MEDIUM',
                title: 'School Campus Surveillance Health Check',
                desc: 'Corridor camera time-synchronization and playground PTZ tour calibration.',
                scheduledOffsetHours: 4,
                customFields: { camera_type: 'IP Dome 5MP', camera_count: 32 },
            },
            {
                jobNumber: 'JOB-CCTV-105',
                custName: 'Royal Orchid Hotel',
                assetName: '16 Camera Commercial IP System',
                techName: 'Sai Krishna',
                serviceKey: 'cctv_repair',
                status: 'EN_ROUTE',
                priority: 'URGENT',
                title: 'Lobby Dome Camera Network Flapping',
                desc: 'Switch port dropping packet framing intermittently.',
                scheduledOffsetHours: 2,
                customFields: { camera_type: 'Ultra HD 4K', camera_count: 16 },
            },
            {
                jobNumber: 'JOB-CCTV-106',
                custName: 'Horizon Towers',
                assetName: 'CP Plus PTZ Dome Camera',
                techName: 'Venkat Rao',
                serviceKey: 'cctv_maintenance',
                status: 'ON_SITE',
                priority: 'LOW',
                title: 'PTZ Gearbox Lubrication & Auto-Tracking Test',
                desc: 'Mechanical wiper test and infrared illumination distance check.',
                scheduledOffsetHours: 0,
                customFields: { camera_type: '25x Optical Zoom PTZ' },
            },
            {
                jobNumber: 'JOB-CCTV-107',
                custName: 'Metro Mall',
                assetName: 'Bosch Access Control System',
                techName: 'Kalyan Reddy',
                serviceKey: 'cctv_maintenance',
                status: 'ASSIGNED',
                priority: 'MEDIUM',
                title: 'Parking Barrier ANPR Camera Tuning',
                desc: 'Optical shutter speed adjustment for nighttime reflective license plates.',
                scheduledOffsetHours: 18,
                customFields: { camera_type: 'ANPR License Plate' },
            },
            {
                jobNumber: 'JOB-CCTV-108',
                custName: 'Silver Oak Villas',
                assetName: 'Honeywell Fire & Smoke Panel',
                techName: 'Venkat Rao',
                serviceKey: 'cctv_maintenance',
                status: 'ASSIGNED',
                priority: 'LOW',
                title: 'Alarm Sensor & Video Link Test',
                desc: 'Triggering test input to verify instant pop-up on security monitor.',
                scheduledOffsetHours: 36,
                customFields: { camera_type: 'Smart Home Wifi' },
            },
        ],
    },
    {
        tradeKey: 'appliance_repair',
        name: 'Appliance Repair Demo',
        slug: 'homefix-appliance-care',
        owner: {
            name: 'Rahul Shah',
            email: 'demo.appliance@opspilot.local',
            phone: '+91 98765 43214',
        },
        dispatchers: [
            { name: 'Simran Appliance Dispatch', email: 'dispatcher.appliance@opspilot.local', phone: '+91 98765 43225' },
        ],
        settings: {
            email: 'contact@homefixappliance.in',
            phone: '+91 98765 43214',
            address: 'Plot 10, Sector 18, Vashi',
            city: 'Navi Mumbai',
            state: 'Maharashtra',
            pin: '400703',
        },
        customers: [
            { name: 'Rahul Shah', email: 'rahul.shah.app@gmail.com', phone: '+91 98190 11223', type: 'residential', address: 'Flat 1102, Palm Beach Residency, Sanpada', city: 'Navi Mumbai', state: 'Maharashtra', pin: '400705' },
            { name: 'Priya Patel', email: 'priya.patel.app@outlook.com', phone: '+91 98190 22334', type: 'residential', address: 'B-24, NRI Complex, Seawoods', city: 'Navi Mumbai', state: 'Maharashtra', pin: '400706' },
            { name: 'Amit Desai', email: 'amit.desai@rediff.com', phone: '+91 98190 33445', type: 'residential', address: 'Row House 5, Sector 8, Nerul', city: 'Navi Mumbai', state: 'Maharashtra', pin: '400706' },
            { name: 'Neha Joshi', email: 'neha.joshi@gmail.com', phone: '+91 98190 44556', type: 'residential', address: 'Flat 401, Regency Park, Kharghar', city: 'Navi Mumbai', state: 'Maharashtra', pin: '400710' },
            { name: 'Manish Sharma', email: 'm.sharma@reliance.com', phone: '+91 98190 55667', type: 'residential', address: 'Sector 14, Koparkhairane', city: 'Navi Mumbai', state: 'Maharashtra', pin: '400709' },
            { name: 'Ananya Sen', email: 'ananya.sen@gmail.com', phone: '+91 98190 66778', type: 'residential', address: 'Highland Park, Koperkhairane', city: 'Navi Mumbai', state: 'Maharashtra', pin: '400709' },
            { name: 'Sanjay Gupta', email: 'sanjay.g@icici.com', phone: '+91 98190 77889', type: 'residential', address: 'Sector 9, Vashi', city: 'Navi Mumbai', state: 'Maharashtra', pin: '400703' },
            { name: 'Kavita Nair', email: 'kavita.nair@hotmail.com', phone: '+91 98190 88990', type: 'residential', address: 'Sector 20, Belapur', city: 'Navi Mumbai', state: 'Maharashtra', pin: '400614' },
        ],
        technicians: [
            { name: 'Ganesh Kadam', phone: '+91 98330 00001', email: 'ganesh.appliance@opspilot.local', status: 'available', skills: ['Washing Machines', 'Inverter Refrigerators', 'Microwaves'] },
            { name: 'Sachin Shinde', phone: '+91 98330 00002', email: 'sachin.appliance@opspilot.local', status: 'on_job', skills: ['Dishwashers', 'Front Load Washer', 'PCB Repair'] },
            { name: 'Mahesh Jadhav', phone: '+91 98330 00003', email: 'mahesh.appliance@opspilot.local', status: 'available', skills: ['Compressor Swap', 'Oven Heating Elements', 'Dryers'] },
        ],
        assets: [
            { custName: 'Rahul Shah', name: 'Samsung Washing Machine', brand: 'Samsung', model: 'WW80T504DAX', serial: 'SAM-WM-2023-9912', specs: { appliance_type: 'Front Load Washing Machine', capacity: '8.0 kg', warranty_status: 'Out of Warranty' } },
            { custName: 'Priya Patel', name: 'LG Refrigerator', brand: 'LG', model: 'GL-T432APZY', serial: 'LG-REF-2022-4410', specs: { appliance_type: 'Double Door Frost Free Fridge', capacity: '423 L', warranty_status: 'Out of Warranty' } },
            { custName: 'Amit Desai', name: 'IFB Dishwasher', brand: 'IFB', model: 'Neptune VX', serial: 'IFB-DW-2023-1192', specs: { appliance_type: '12 Place Dishwasher', capacity: '12 Place', warranty_status: 'AMC Active' } },
            { custName: 'Neha Joshi', name: 'Voltas AC', brand: 'Voltas', model: '185V Vectra', serial: 'VOL-AC-2023-7711', specs: { appliance_type: 'Split AC 1.5 Ton', capacity: '1.5 Ton', warranty_status: 'Out of Warranty' } },
            { custName: 'Manish Sharma', name: 'Whirlpool Top Load Washer', brand: 'Whirlpool', model: '360 Bloomwash', serial: 'WHP-2023-5590', specs: { appliance_type: 'Top Load Washer', capacity: '7.5 kg' } },
            { custName: 'Ananya Sen', name: 'Bosch Front Load Washer', brand: 'Bosch', model: 'WAJ2846SIN', serial: 'BOS-2022-3310', specs: { appliance_type: 'Front Load Washer', capacity: '8.0 kg' } },
            { custName: 'Sanjay Gupta', name: 'Samsung Double Door Fridge', brand: 'Samsung', model: 'RT37T4513S8', serial: 'SAM-REF-2023-2211', specs: { appliance_type: 'Double Door Refrigerator', capacity: '345 L' } },
            { custName: 'Kavita Nair', name: 'LG Microwave Oven', brand: 'LG', model: 'MJ2886BWUM', serial: 'LG-MW-2022-8819', specs: { appliance_type: 'Convection Microwave', capacity: '28 L' } },
        ],
        serviceRequests: [
            {
                reqNumber: 'REQ-APP-001',
                custName: 'Rahul Shah',
                assetName: 'Samsung Washing Machine',
                serviceKey: 'wm_repair',
                priority: 'HIGH',
                status: 'CONVERTED',
                title: 'Samsung Front Load 5E Drain Error',
                desc: 'Machine pauses during rinse cycle and does not discharge water from tub.',
                customFields: { appliance_type: 'Front Load Washing Machine', brand: 'Samsung', model: 'WW80T504DAX', serial_number: 'SAM-WM-2023-9912', warranty_status: 'Out of Warranty', fault_type: 'Drain pump error (5E code)' },
            },
            {
                reqNumber: 'REQ-APP-002',
                custName: 'Priya Patel',
                assetName: 'LG Refrigerator',
                serviceKey: 'ref_repair',
                priority: 'URGENT',
                status: 'CONVERTED',
                title: 'LG Double Door Fridge Freezer Frosting / Low Cooling in Lower Cabin',
                desc: 'Ice buildup behind freezer wall panel, vegetables in lower crisper spoiling.',
                customFields: { appliance_type: 'Double Door Frost Free Fridge', brand: 'LG', model: 'GL-T432APZY', serial_number: 'LG-REF-2022-4410', warranty_status: 'Out of Warranty', fault_type: 'Defrost sensor failure' },
            },
        ],
        jobs: [
            {
                jobNumber: 'JOB-APP-101',
                custName: 'Rahul Shah',
                assetName: 'Samsung Washing Machine',
                techName: 'Ganesh Kadam',
                serviceKey: 'wm_repair',
                status: 'COMPLETED',
                priority: 'HIGH',
                title: 'Samsung Drain Pump Replacement & Filter Clear',
                desc: 'Disassembled front plinth, extracted jammed hairpins from impeller housing, installed new magnetic drain pump motor.',
                scheduledOffsetHours: -3,
                customFields: {
                    appliance_type: 'Front Load Washing Machine',
                    brand: 'Samsung',
                    model: 'WW80T504DAX',
                    serial_number: 'SAM-WM-2023-9912',
                    warranty_status: 'Out of Warranty',
                    fault_type: 'Drain pump error (5E code)',
                    work_performed: 'Drain pump assembly replaced, drain hose descaled, test spin cycle executed at 1200 RPM.',
                },
                execution: {
                    diagnosis: 'Hairpin debris seized the magnetic impeller of the synchronous drain pump causing coil overheating.',
                    workPerformed: 'Replaced drain pump assembly with genuine Samsung 30W drain motor. Executed 15-min quick wash and spin cycle without error.',
                    recommendedAction: 'Clean bottom drain coin trap once every month.',
                    customerNotes: 'Machine draining water cleanly in under 45 seconds.',
                    parts: [
                        { partName: 'Samsung Front Load Drain Pump Assembly 30W', partCode: 'PUMP-SAM-30W', quantity: 1, unitCost: 850, notes: 'Direct OEM fit' },
                    ],
                },
            },
            {
                jobNumber: 'JOB-APP-102',
                custName: 'Priya Patel',
                assetName: 'LG Refrigerator',
                techName: 'Sachin Shinde',
                serviceKey: 'ref_repair',
                status: 'COMPLETED',
                priority: 'URGENT',
                title: 'LG Refrigerator Defrost Thermistor & Bimetal Swap',
                desc: 'De-iced cooling coils using industrial hot air blower, replaced failed 5K NTC defrost thermistor, verified damper door operation.',
                scheduledOffsetHours: -6,
                customFields: {
                    appliance_type: 'Double Door Frost Free Fridge',
                    brand: 'LG',
                    model: 'GL-T432APZY',
                    serial_number: 'LG-REF-2022-4410',
                    warranty_status: 'Out of Warranty',
                    fault_type: 'Defrost sensor failure',
                    temperature: '-18°C Freezer / +4°C Fridge',
                },
                execution: {
                    diagnosis: 'Defrost thermistor showed open circuit (infinite resistance) preventing heater activation.',
                    workPerformed: 'Replaced defrost sensor assembly and thermal fuse harness. Forced defrost cycle tested successfully.',
                    recommendedAction: 'Keep 2 inches clearance between wall and rear condenser coils.',
                    customerNotes: 'Lower refrigerator cabin airflow restored. Target temperature achieved.',
                    parts: [
                        { partName: 'LG Defrost Sensor Harness with Fuse', partCode: 'THRM-LG-DEFROST', quantity: 1, unitCost: 450, notes: 'Genuine LG spare' },
                    ],
                },
            },
            {
                jobNumber: 'JOB-APP-103',
                custName: 'Amit Desai',
                assetName: 'IFB Dishwasher',
                techName: 'Sachin Shinde',
                serviceKey: 'dishwasher_service',
                status: 'IN_PROGRESS',
                priority: 'MEDIUM',
                title: 'IFB Dishwasher Spray Arm & Filter Descale',
                desc: 'Internal hard water descaling with citric acid formulation.',
                scheduledOffsetHours: 2,
                customFields: { appliance_type: '12 Place Dishwasher', brand: 'IFB' },
            },
            {
                jobNumber: 'JOB-APP-104',
                custName: 'Neha Joshi',
                assetName: 'Voltas AC',
                techName: 'Mahesh Jadhav',
                serviceKey: 'ac_preventive_maintenance',
                status: 'ASSIGNED',
                priority: 'LOW',
                title: 'Split AC Routine Cleaning',
                desc: 'Washable filter cleaning and remote battery check.',
                scheduledOffsetHours: 4,
                customFields: { appliance_type: 'Split AC 1.5 Ton', brand: 'Voltas' },
            },
            {
                jobNumber: 'JOB-APP-105',
                custName: 'Manish Sharma',
                assetName: 'Whirlpool Top Load Washer',
                techName: 'Ganesh Kadam',
                serviceKey: 'wm_repair',
                status: 'EN_ROUTE',
                priority: 'HIGH',
                title: 'Top Load Washer Excessive Vibration / UE Error',
                desc: 'Suspension spring rod damping check.',
                scheduledOffsetHours: 1,
                customFields: { appliance_type: 'Top Load Washer', brand: 'Whirlpool' },
            },
            {
                jobNumber: 'JOB-APP-106',
                custName: 'Ananya Sen',
                assetName: 'Bosch Front Load Washer',
                techName: 'Sachin Shinde',
                serviceKey: 'wm_repair',
                status: 'ON_SITE',
                priority: 'MEDIUM',
                title: 'Bosch Door Lock Switch Replacement',
                desc: 'E01 error, door latch microswitch not engaging.',
                scheduledOffsetHours: 0,
                customFields: { appliance_type: 'Front Load Washer', brand: 'Bosch' },
            },
            {
                jobNumber: 'JOB-APP-107',
                custName: 'Sanjay Gupta',
                assetName: 'Samsung Double Door Fridge',
                techName: 'Mahesh Jadhav',
                serviceKey: 'ref_repair',
                status: 'ASSIGNED',
                priority: 'LOW',
                title: 'Door Magnetic Gasket Replacement',
                desc: 'Air gap causing condensation droplets along door edge.',
                scheduledOffsetHours: 24,
                customFields: { appliance_type: 'Double Door Refrigerator', brand: 'Samsung' },
            },
            {
                jobNumber: 'JOB-APP-108',
                custName: 'Kavita Nair',
                assetName: 'LG Microwave Oven',
                techName: 'Ganesh Kadam',
                serviceKey: 'microwave_service',
                status: 'ASSIGNED',
                priority: 'MEDIUM',
                title: 'Microwave Turntable Motor Replacement',
                desc: 'Glass tray not rotating during cooking.',
                scheduledOffsetHours: 48,
                customFields: { appliance_type: 'Convection Microwave', brand: 'LG' },
            },
        ],
    },
    {
        tradeKey: 'plumbing',
        name: 'Plumbing Demo',
        slug: 'aquafix-plumbing-services',
        owner: {
            name: 'Shiv Residency Admin',
            email: 'demo.plumbing@opspilot.local',
            phone: '+91 98765 43215',
        },
        dispatchers: [
            { name: 'Kunal Plumbing Dispatch', email: 'dispatcher.plumbing@opspilot.local', phone: '+91 98765 43226' },
        ],
        settings: {
            email: 'contact@aquafixplumbing.in',
            phone: '+91 98765 43215',
            address: 'Plot 77, Industrial Area Phase 2',
            city: 'Pune',
            state: 'Maharashtra',
            pin: '411028',
        },
        customers: [
            { name: 'Shiv Residency', email: 'admin@shivresidency.pune', phone: '+91 98901 11223', type: 'commercial', address: 'Building B, Shiv Residency, Kothrud', city: 'Pune', state: 'Maharashtra', pin: '411038' },
            { name: 'Patel Home', email: 'patel.home@gmail.com', phone: '+91 98902 22334', type: 'residential', address: 'Bungalow 4, Baner Hill Trail', city: 'Pune', state: 'Maharashtra', pin: '411045' },
            { name: 'GreenLeaf Restaurant', email: 'kitchen@greenleafpune.in', phone: '+91 98903 33445', type: 'commercial', address: 'Plot 15, FC Road, Shivaji Nagar', city: 'Pune', state: 'Maharashtra', pin: '411005' },
            { name: 'Apex Office', email: 'facility@apexoffice.pune', phone: '+91 98904 44556', type: 'commercial', address: 'Level 5, Magarpatta Cybercity, Hadapsar', city: 'Pune', state: 'Maharashtra', pin: '411028' },
            { name: 'Metro Heights', email: 'secretary@metroheights.pune', phone: '+91 98905 55667', type: 'residential', address: 'Viman Nagar Main Road', city: 'Pune', state: 'Maharashtra', pin: '411014' },
            { name: 'Royal Plaza', email: 'mgmt@royalplazapune.com', phone: '+91 98906 66778', type: 'commercial', address: 'Koregaon Park Road No 4', city: 'Pune', state: 'Maharashtra', pin: '411001' },
            { name: 'Om Villa', email: 'om.villa@gmail.com', phone: '+91 98907 77889', type: 'residential', address: 'Bavdhan Valley', city: 'Pune', state: 'Maharashtra', pin: '411021' },
            { name: 'Orchid Club', email: 'sports@orchidclub.in', phone: '+91 98908 88990', type: 'commercial', address: 'Balewadi High Street', city: 'Pune', state: 'Maharashtra', pin: '411045' },
        ],
        technicians: [
            { name: 'Santosh Shinde', phone: '+91 98911 00001', email: 'santosh.plumbing@opspilot.local', status: 'available', skills: ['Concealed Leak Detection', 'CPVC Piping', 'Water Tanks'] },
            { name: 'Nilesh Patil', phone: '+91 98911 00002', email: 'nilesh.plumbing@opspilot.local', status: 'on_job', skills: ['Bathroom Fixtures', 'Pressure Pumps', 'Drain Snaking'] },
            { name: 'Deepak More', phone: '+91 98911 00003', email: 'deepak.plumbing@opspilot.local', status: 'available', skills: ['Commercial Kitchen Grease Traps', 'PRV Valves', 'Sump Pumps'] },
        ],
        assets: [
            { custName: 'Shiv Residency', name: 'Bathroom Plumbing', brand: 'Astral', model: 'CPVC Pro SDR 11', serial: 'AST-2023-9912', specs: { pipe_material: 'CPVC SDR 11', pipe_diameter: '1 inch', property_type: 'Residential Society' } },
            { custName: 'GreenLeaf Restaurant', name: 'Kitchen Pipeline', brand: 'Ashirvad', model: 'FlowGuard Gold', serial: 'ASH-2022-4410', specs: { pipe_material: 'CPVC', pipe_diameter: '1.25 inch', property_type: 'Commercial Kitchen' } },
            { custName: 'Patel Home', name: 'Water Tank System', brand: 'Sintex', model: 'Pure 1000L Triple Layer', serial: 'SNT-2023-1190', specs: { capacity: '1000 Liters', property_type: 'Residential Villa' } },
            { custName: 'Apex Office', name: 'Main Water Meter Header', brand: 'Prince Pipes', model: 'Easyfit UPVC', serial: 'PRN-2023-7711', specs: { pipe_material: 'UPVC Schedule 40', pipe_diameter: '2 inch' } },
            { custName: 'Metro Heights', name: 'Overhead Storage Tank', brand: 'Sintex', model: 'Tiro 5000L Commercial', serial: 'SNT-2022-3310', specs: { capacity: '5000 Liters' } },
            { custName: 'Royal Plaza', name: 'Basement Sump Pump', brand: 'Grundfos', model: 'Unilift KP 250', serial: 'GRU-2023-2211', specs: { equipment_type: 'Submersible Sump Pump' } },
            { custName: 'Om Villa', name: 'Hot Water Boiler Loop', brand: 'Racold', model: 'Alpha Pro 200L Solar', serial: 'RAC-2023-5590', specs: { pipe_material: 'Composite PEX-AL-PEX' } },
            { custName: 'Orchid Club', name: 'Garden Irrigation Manifold', brand: 'Jain Irrigation', model: 'Auto-Solenoid 4-Zone', serial: 'JAN-2022-8819', specs: { pipe_material: 'HDPE Pipe' } },
        ],
        serviceRequests: [
            {
                reqNumber: 'REQ-PLM-001',
                custName: 'Shiv Residency',
                assetName: 'Bathroom Plumbing',
                serviceKey: 'leak_repair',
                priority: 'URGENT',
                status: 'CONVERTED',
                title: 'Concealed Bathroom Wall Leakage',
                desc: 'Dampness spreading across bedroom shared wall from concealed shower mixer line.',
                customFields: { service_type: 'Concealed Pipeline Repair', pipe_material: 'CPVC SDR 11', pipe_diameter: '1 inch', leak_type: 'Joint fitting hairline crack', property_type: 'Residential Society' },
            },
            {
                reqNumber: 'REQ-PLM-002',
                custName: 'GreenLeaf Restaurant',
                assetName: 'Kitchen Pipeline',
                serviceKey: 'pipe_installation',
                priority: 'HIGH',
                status: 'CONVERTED',
                title: 'Commercial Kitchen Dishwashing Pipeline Reroute',
                desc: 'New high-temperature dishwasher line installation with isolation valve.',
                customFields: { service_type: 'Hot Water Pipe Line', pipe_material: 'CPVC SDR 11', pipe_diameter: '1.25 inch', property_type: 'Commercial Kitchen' },
            },
        ],
        jobs: [
            {
                jobNumber: 'JOB-PLM-101',
                custName: 'Shiv Residency',
                assetName: 'Bathroom Plumbing',
                techName: 'Santosh Shinde',
                serviceKey: 'leak_repair',
                status: 'COMPLETED',
                priority: 'URGENT',
                title: 'Concealed Pipeline Repair & Hydrostatic Leak Test',
                desc: 'Acoustic leak detector located fractured 1" CPVC elbow inside bathroom wall tile. Replaced joint and pressurized.',
                scheduledOffsetHours: -4,
                customFields: {
                    service_type: 'Concealed Pipeline Repair',
                    pipe_material: 'CPVC SDR 11',
                    pipe_diameter: '1 inch',
                    leak_type: 'Joint fitting hairline crack',
                    property_type: 'Residential Society',
                    pressure: '4.2 bar',
                    leak_test: 'Hydrostatic pressure test passed for 60 min',
                    pipe_condition: 'Clean and corrosion-free',
                    material_used: '1" CPVC coupler and solvent cement',
                    isolation_test: 'Main valve shutoff verified',
                },
                execution: {
                    diagnosis: 'Thermal stress cracked the 90-degree elbow behind tile grout line.',
                    workPerformed: 'Chiseled 2 tiles carefully, cut cracked section, installed heavy-duty brass-threaded CPVC elbow and union coupling, pressure tested at 4.2 bar for 60 min with zero drop.',
                    recommendedAction: 'Allow tile adhesive to cure for 24 hours before wall shower usage.',
                    customerNotes: 'Wall seepage completely stopped. Pressure holds steady.',
                    parts: [
                        { partName: '1" CPVC Heavy Brass Female Elbow', partCode: 'CPVC-ELB-1IN-BR', quantity: 1, unitCost: 320, notes: 'Reinforced brass insert' },
                        { partName: 'Heavy Duty Solvent Cement 118ml', partCode: 'SLV-CMT-118ML', quantity: 1, unitCost: 160, notes: 'Fast setting weld' },
                    ],
                },
            },
            {
                jobNumber: 'JOB-PLM-102',
                custName: 'GreenLeaf Restaurant',
                assetName: 'Kitchen Pipeline',
                techName: 'Deepak More',
                serviceKey: 'pipe_installation',
                status: 'COMPLETED',
                priority: 'HIGH',
                title: 'Kitchen High-Flow Supply Line & Isolation Ball Valve',
                desc: 'Installed dedicated 1.25" CPVC branch line with quarter-turn Italian brass ball valve.',
                scheduledOffsetHours: -7,
                customFields: {
                    service_type: 'Commercial Pipeline Installation',
                    pipe_material: 'CPVC SDR 11',
                    pipe_diameter: '1.25 inch',
                    property_type: 'Commercial Kitchen',
                    pressure: '3.8 bar',
                    leak_test: 'Pressure held with zero seepage',
                    isolation_test: 'Emergency shutoff verified',
                },
                execution: {
                    diagnosis: 'Existing line was undersized (0.75") starving commercial dishwasher during peak dinner prep.',
                    workPerformed: 'Ran 12m of 1.25" high-pressure pipe clamped with rubber-lined MS brackets. Tested dishwasher intake flow.',
                    recommendedAction: 'Inspect pipe expansion clamps every 6 months.',
                    customerNotes: 'Dishwasher fill time cut by half. Ample pressure sustained.',
                    parts: [
                        { partName: '1.25" Full Port Brass Ball Valve', partCode: 'VLV-BALL-125', quantity: 1, unitCost: 780, notes: 'High temperature rating' },
                    ],
                },
            },
            {
                jobNumber: 'JOB-PLM-103',
                custName: 'Patel Home',
                assetName: 'Water Tank System',
                techName: 'Nilesh Patil',
                serviceKey: 'water_tank_service',
                status: 'IN_PROGRESS',
                priority: 'MEDIUM',
                title: 'Overhead 1000L Tank UV Sanitization & Ball Cock Repair',
                desc: 'Draining sediment sludge and replacing mechanical float valve.',
                scheduledOffsetHours: 2,
                customFields: { service_type: 'Water Tank Service', property_type: 'Residential Villa' },
            },
            {
                jobNumber: 'JOB-PLM-104',
                custName: 'Apex Office',
                assetName: 'Main Water Meter Header',
                techName: 'Santosh Shinde',
                serviceKey: 'pipe_installation',
                status: 'ASSIGNED',
                priority: 'MEDIUM',
                title: 'Pressure Reducing Valve (PRV) Calibration',
                desc: 'Calibrating inlet header pressure down from 6.5 bar to 3.5 bar.',
                scheduledOffsetHours: 4,
                customFields: { service_type: 'PRV Installation' },
            },
            {
                jobNumber: 'JOB-PLM-105',
                custName: 'Metro Heights',
                assetName: 'Overhead Storage Tank',
                techName: 'Deepak More',
                serviceKey: 'water_tank_service',
                status: 'EN_ROUTE',
                priority: 'HIGH',
                title: '5000L Overhead Tank Overflow Sensor Rectification',
                desc: 'Float switch wire snapped, water overflowing onto terrace.',
                scheduledOffsetHours: 1,
                customFields: { service_type: 'Overflow Repair' },
            },
            {
                jobNumber: 'JOB-PLM-106',
                custName: 'Royal Plaza',
                assetName: 'Basement Sump Pump',
                techName: 'Santosh Shinde',
                serviceKey: 'leak_repair',
                status: 'ON_SITE',
                priority: 'URGENT',
                title: 'Basement Sump Check Valve Jam',
                desc: 'Non-return valve stuck closed causing water backflow.',
                scheduledOffsetHours: 0,
                customFields: { service_type: 'Check Valve Replacement' },
            },
            {
                jobNumber: 'JOB-PLM-107',
                custName: 'Om Villa',
                assetName: 'Hot Water Boiler Loop',
                techName: 'Nilesh Patil',
                serviceKey: 'pipe_installation',
                status: 'ASSIGNED',
                priority: 'LOW',
                title: 'Solar Water Return Loop Bleed Valve Check',
                desc: 'Bleeding air lock from solar hot water loop.',
                scheduledOffsetHours: 24,
                customFields: { service_type: 'Air Vent Bleeding' },
            },
            {
                jobNumber: 'JOB-PLM-108',
                custName: 'Orchid Club',
                assetName: 'Garden Irrigation Manifold',
                techName: 'Deepak More',
                serviceKey: 'pipe_installation',
                status: 'ASSIGNED',
                priority: 'LOW',
                title: 'Irrigation Zone 3 Solenoid Valve Replacement',
                desc: 'Timer-activated irrigation valve diaphragm torn.',
                scheduledOffsetHours: 48,
                customFields: { service_type: 'Solenoid Replacement' },
            },
        ],
    },
    {
        tradeKey: 'electrical',
        name: 'Electrical Demo',
        slug: 'voltedge-electrical-services',
        owner: {
            name: 'Patel Residence Admin',
            email: 'demo.electrical@opspilot.local',
            phone: '+91 98765 43216',
        },
        dispatchers: [
            { name: 'Arun Electrical Dispatch', email: 'dispatcher.electrical@opspilot.local', phone: '+91 98765 43227' },
        ],
        settings: {
            email: 'contact@voltedgeelectrical.in',
            phone: '+91 98765 43216',
            address: 'Industrial Plot 18, Okhla Phase 3',
            city: 'New Delhi',
            state: 'Delhi',
            pin: '110020',
        },
        customers: [
            { name: 'Patel Residence', email: 'patel.residence.del@gmail.com', phone: '+91 98110 11223', type: 'residential', address: 'B-14, Greater Kailash 1', city: 'New Delhi', state: 'Delhi', pin: '110048' },
            { name: 'Apex Office', email: 'facility@apexdelhi.com', phone: '+91 98110 22334', type: 'commercial', address: 'Barakhamba Road, Connaught Place', city: 'New Delhi', state: 'Delhi', pin: '110001' },
            { name: 'GreenLeaf Factory', email: 'plant@greenleaffactory.in', phone: '+91 98110 33445', type: 'commercial', address: 'Plot 44, Mohan Cooperative Industrial Estate', city: 'New Delhi', state: 'Delhi', pin: '110044' },
            { name: 'Sunrise Society', email: 'rwa@sunrisesociety.del', phone: '+91 98110 44556', type: 'residential', address: 'Pocket 1, Mayur Vihar Phase 1', city: 'New Delhi', state: 'Delhi', pin: '110091' },
            { name: 'Crystal Towers', email: 'manager@crystaltowers.in', phone: '+91 98110 55667', type: 'residential', address: 'Sector 54, Golf Course Road', city: 'Gurugram', state: 'Haryana', pin: '122002' },
            { name: 'Sai Nilayam', email: 'sainilayam@gmail.com', phone: '+91 98110 66778', type: 'residential', address: 'Vasant Vihar Block C', city: 'New Delhi', state: 'Delhi', pin: '110057' },
            { name: 'Prime Tech Hub', email: 'ops@primetechhub.in', phone: '+91 98110 77889', type: 'commercial', address: 'Cyber City Building 9', city: 'Gurugram', state: 'Haryana', pin: '122002' },
            { name: 'Green Valley School', email: 'admin@greenvalleyschool.org', phone: '+91 98110 88990', type: 'commercial', address: 'Sector 29, Noida', city: 'Noida', state: 'Uttar Pradesh', pin: '201301' },
        ],
        technicians: [
            { name: 'Ravi Shankar', phone: '+91 98115 00001', email: 'ravi.electrical@opspilot.local', status: 'available', skills: ['3-Phase Panels', 'RCCB / ELCB Calibration', 'Thermal Imaging'] },
            { name: 'Praveen Kumar', phone: '+91 98115 00002', email: 'praveen.electrical@opspilot.local', status: 'on_job', skills: ['Earth Pit Resistance', 'Sub-Station Maintenance', 'Capacitor Banks'] },
            { name: 'Ashok Sharma', phone: '+91 98115 00003', email: 'ashok.electrical@opspilot.local', status: 'available', skills: ['Diesel Gen-Set ATS', 'Online UPS Systems', 'Industrial Relays'] },
        ],
        assets: [
            { custName: 'Patel Residence', name: 'Main Distribution Board', brand: 'Schneider Electric', model: 'Acti9 Isobar 8-Way', serial: 'SCH-2023-8819', specs: { phase: '3-Phase 415V', load: '15 kW', voltage: '415V L-L / 240V L-N', equipment_type: 'MCB / ELCB Distribution Board' } },
            { custName: 'Apex Office', name: '3-Phase Panel', brand: 'L&T Electrical', model: 'Ti-Panel 125A TP&N', serial: 'LNT-2022-4412', specs: { phase: '3-Phase 415V', load: '35 kW', voltage: '415V L-L', equipment_type: 'Main LT Panel' } },
            { custName: 'GreenLeaf Factory', name: 'Residential Electrical System', brand: 'Siemens', model: 'Sentron Power Panel', serial: 'SIE-2023-1102', specs: { phase: '3-Phase 415V', load: '65 kW', voltage: '415V L-L', equipment_type: 'Motor Control Center (MCC)' } },
            { custName: 'Sunrise Society', name: 'Main Distribution Board Unit 2', brand: 'Havells', model: 'Euroload 12-Way SPN', serial: 'HAV-2023-9901', specs: { phase: 'Single Phase 230V', load: '10 kW' } },
            { custName: 'Crystal Towers', name: '125A Industrial Sub-Panel', brand: 'ABB', model: 'System Pro M Compact', serial: 'ABB-2022-7718', specs: { phase: '3-Phase 415V', load: '50 kW' } },
            { custName: 'Sai Nilayam', name: '15 kVA Diesel Generator Auto-Transfer Switch', brand: 'Kirloskar', model: 'KG-ATS-15KVA', serial: 'KIR-2023-5590', specs: { equipment_type: 'Automatic Transfer Switch' } },
            { custName: 'Prime Tech Hub', name: 'Server Room Online UPS', brand: 'APC Schneider', model: 'Smart-UPS VT 30kVA', serial: 'APC-2023-3310', specs: { equipment_type: 'Online UPS 3-Phase' } },
            { custName: 'Green Valley School', name: 'Factory Floor Capacitor Bank', brand: 'L&T Electrical', model: 'APFC 25 kVAR', serial: 'LNT-2022-8819', specs: { equipment_type: 'Automatic Power Factor Controller' } },
        ],
        serviceRequests: [
            {
                reqNumber: 'REQ-ELE-001',
                custName: 'Patel Residence',
                assetName: 'Main Distribution Board',
                serviceKey: 'elec_repair',
                priority: 'HIGH',
                status: 'CONVERTED',
                title: 'Frequent RCCB Tripping on Living Room Lighting Circuit',
                desc: '30mA residual current circuit breaker trips randomly during evening hours.',
                customFields: { service_type: '3-Phase Distribution Maintenance', phase: '3-Phase 415V', load: '15 kW', voltage: '415V L-L / 240V L-N', equipment_type: 'MCB / ELCB Distribution Board' },
            },
            {
                reqNumber: 'REQ-ELE-002',
                custName: 'Apex Office',
                assetName: '3-Phase Panel',
                serviceKey: 'panel_inspection',
                priority: 'MEDIUM',
                status: 'CONVERTED',
                title: 'Quarterly Thermal Infrared Scan & Earth Testing',
                desc: 'Check busbar torque, load balancing across R-Y-B phases, measure earth electrode resistance.',
                customFields: { service_type: 'Thermal Scan & Earth Resistance', phase: '3-Phase 415V', load: '35 kW', equipment_type: 'Main LT Panel' },
            },
        ],
        jobs: [
            {
                jobNumber: 'JOB-ELE-101',
                custName: 'Patel Residence',
                assetName: 'Main Distribution Board',
                techName: 'Ravi Shankar',
                serviceKey: 'elec_repair',
                status: 'COMPLETED',
                priority: 'HIGH',
                title: 'Residual Current Earth Fault Clearance & RCCB Replacement',
                desc: 'Megger insulation resistance test isolated a neutral-to-earth leak on balcony exterior chandelier.',
                scheduledOffsetHours: -5,
                customFields: {
                    service_type: '3-Phase Distribution Maintenance',
                    phase: '3-Phase 415V',
                    load: '25 kW',
                    voltage: '415V L-L / 240V L-N',
                    equipment_type: 'MCB / ELCB Distribution Board',
                    voltage_reading: 'R: 238V, Y: 241V, B: 239V',
                    current: 'R: 32A, Y: 30A, B: 31A',
                    earth_resistance: '1.2 Ohms',
                    safety_test: '30mA RCCB trip test passed in 22ms',
                    load_test: 'Thermal scan showed no hotspots',
                },
                execution: {
                    diagnosis: 'Moisture ingress inside balcony conduit caused 18mA leakage to earth triggering sensitive 30mA RCCB.',
                    workPerformed: 'Rewired light point with heat-resistant Teflon wire, installed new Schneider 4-pole 40A 30mA RCCB. Verified trip threshold using calibrated RCD tester.',
                    recommendedAction: 'Keep outdoor junction box sealed with silicone sealant.',
                    customerNotes: 'Zero tripping observed under full electrical load.',
                    parts: [
                        { partName: 'Schneider 4-Pole 40A 30mA Type AC RCCB', partCode: 'RCCB-4P-40A', quantity: 1, unitCost: 1650, notes: 'Direct replacement' },
                        { partName: 'FR-LSH 1.5 sq mm Copper Wire 30m', partCode: 'WIRE-FRLS-15MM', quantity: 1, unitCost: 450, notes: 'Balcony circuit rewiring' },
                    ],
                },
            },
            {
                jobNumber: 'JOB-ELE-102',
                custName: 'Apex Office',
                assetName: '3-Phase Panel',
                techName: 'Praveen Kumar',
                serviceKey: 'panel_inspection',
                status: 'COMPLETED',
                priority: 'MEDIUM',
                title: 'Infrared Thermography & Busbar Torque Retightening',
                desc: 'FLIR thermal camera inspection identified high resistance loose connection on Phase Y incoming cable lug.',
                scheduledOffsetHours: -8,
                customFields: {
                    service_type: 'Panel Thermal Inspection & Earthing',
                    phase: '3-Phase 415V',
                    load: '35 kW',
                    voltage: '415V L-L',
                    voltage_reading: 'R: 240V, Y: 240V, B: 241V',
                    current: 'R: 48A, Y: 46A, B: 49A',
                    earth_resistance: '0.9 Ohms',
                    safety_test: 'Passed',
                },
                execution: {
                    diagnosis: 'Lug terminal on phase Y was at 68°C due to loose bolt tension.',
                    workPerformed: 'Torqued all busbar connection bolts to 35 Nm with calibrated torque wrench. Post-fix thermography confirmed temperature normalized to 38°C.',
                    recommendedAction: 'Repeat thermal imaging in 6 months.',
                    customerNotes: 'Panel safe and operating in balanced condition.',
                    parts: [
                        { partName: 'High-Tensile Zinc Coated M10 Bolt Set', partCode: 'BOLT-M10-HT', quantity: 4, unitCost: 80, notes: 'Busbar mounting' },
                    ],
                },
            },
            {
                jobNumber: 'JOB-ELE-103',
                custName: 'GreenLeaf Factory',
                assetName: 'Residential Electrical System',
                techName: 'Ashok Sharma',
                serviceKey: 'load_testing',
                status: 'IN_PROGRESS',
                priority: 'HIGH',
                title: 'Factory 65kW Motor Bank Harmonic Load Testing',
                desc: 'Power quality analyzer recording total harmonic distortion (THD).',
                scheduledOffsetHours: 2,
                customFields: { phase: '3-Phase 415V', load: '65 kW' },
            },
            {
                jobNumber: 'JOB-ELE-104',
                custName: 'Sunrise Society',
                assetName: 'Main Distribution Board Unit 2',
                techName: 'Ravi Shankar',
                serviceKey: 'wiring_service',
                status: 'ASSIGNED',
                priority: 'MEDIUM',
                title: 'Society Lift Motor Dedicated Feeder Wire Pull',
                desc: 'Pulling 4-core 16 sq mm copper armored cable.',
                scheduledOffsetHours: 6,
                customFields: { phase: '3-Phase 415V' },
            },
            {
                jobNumber: 'JOB-ELE-105',
                custName: 'Crystal Towers',
                assetName: '125A Industrial Sub-Panel',
                techName: 'Praveen Kumar',
                serviceKey: 'panel_inspection',
                status: 'EN_ROUTE',
                priority: 'URGENT',
                title: 'Basement Parking Exhaust Fan Starter Contact Burn',
                desc: 'Magnetic contactor buzzing and sparking on startup.',
                scheduledOffsetHours: 1,
                customFields: { equipment_type: 'Contactor' },
            },
            {
                jobNumber: 'JOB-ELE-106',
                custName: 'Sai Nilayam',
                assetName: '15 kVA Diesel Generator Auto-Transfer Switch',
                techName: 'Ashok Sharma',
                serviceKey: 'elec_repair',
                status: 'ON_SITE',
                priority: 'HIGH',
                title: 'Generator ATS Relay Synchronization Test',
                desc: 'Mains failure simulation to verify generator start in 8 seconds.',
                scheduledOffsetHours: 0,
                customFields: { equipment_type: 'ATS' },
            },
            {
                jobNumber: 'JOB-ELE-107',
                custName: 'Prime Tech Hub',
                assetName: 'Server Room Online UPS',
                techName: 'Ravi Shankar',
                serviceKey: 'panel_inspection',
                status: 'ASSIGNED',
                priority: 'LOW',
                title: 'UPS Battery Bank Impedance Testing',
                desc: '32 VRLA batteries internal cell resistance check.',
                scheduledOffsetHours: 24,
                customFields: { equipment_type: 'UPS' },
            },
            {
                jobNumber: 'JOB-ELE-108',
                custName: 'Green Valley School',
                assetName: 'Factory Floor Capacitor Bank',
                techName: 'Praveen Kumar',
                serviceKey: 'load_testing',
                status: 'ASSIGNED',
                priority: 'MEDIUM',
                title: 'Capacitor Bank Reactive Power Tuning',
                desc: 'Restoring power factor to 0.99 to avoid DISCOM low-PF penalty.',
                scheduledOffsetHours: 48,
                customFields: { equipment_type: 'Capacitor Bank' },
            },
        ],
    },
    {
        tradeKey: 'cleaning',
        name: 'Cleaning Demo',
        slug: 'sparkpro-cleaning-services',
        owner: {
            name: 'Sunrise Apartment Admin',
            email: 'demo.cleaning@opspilot.local',
            phone: '+91 98765 43217',
        },
        dispatchers: [
            { name: 'Meena Cleaning Dispatch', email: 'dispatcher.cleaning@opspilot.local', phone: '+91 98765 43228' },
        ],
        settings: {
            email: 'contact@sparkprocleaning.in',
            phone: '+91 98765 43217',
            address: 'Suite 101, Business Boulevard, T Nagar',
            city: 'Chennai',
            state: 'Tamil Nadu',
            pin: '600017',
        },
        customers: [
            { name: 'Sunrise Apartment', email: 'residents@sunriseapt.chennai', phone: '+91 98401 11223', type: 'residential', address: 'Block C, Sunrise Apartments, Velachery', city: 'Chennai', state: 'Tamil Nadu', pin: '600042' },
            { name: 'Apex Office', email: 'admin@apexchennai.com', phone: '+91 98402 22334', type: 'commercial', address: 'Olympia Tech Park, Guindy', city: 'Chennai', state: 'Tamil Nadu', pin: '600032' },
            { name: 'GreenLeaf Restaurant', email: 'manager@greenleafchennai.in', phone: '+91 98403 33445', type: 'commercial', address: '14, Khader Nawaz Khan Road, Nungambakkam', city: 'Chennai', state: 'Tamil Nadu', pin: '600034' },
            { name: 'Patel Villa', email: 'patel.villa.chn@gmail.com', phone: '+91 98404 44556', type: 'residential', address: 'East Coast Road, Injambakkam', city: 'Chennai', state: 'Tamil Nadu', pin: '600115' },
            { name: 'Horizon Co-Working', email: 'spaces@horizonchennai.co', phone: '+91 98405 55667', type: 'commercial', address: 'OMR Road, Thoraipakkam', city: 'Chennai', state: 'Tamil Nadu', pin: '600097' },
            { name: 'Galaxy Cinema', email: 'facilities@galaxycinemas.in', phone: '+91 98406 66778', type: 'commercial', address: 'Anna Salai, Thousand Lights', city: 'Chennai', state: 'Tamil Nadu', pin: '600006' },
            { name: 'Lotus Hospital', email: 'hygiene@lotushospital.org', phone: '+91 98407 77889', type: 'commercial', address: 'Poonamallee High Road, Kilpauk', city: 'Chennai', state: 'Tamil Nadu', pin: '600010' },
            { name: 'Orchid Residency', email: 'rwa@orchidresidency.chn', phone: '+91 98408 88990', type: 'residential', address: 'Gopalapuram 2nd Street', city: 'Chennai', state: 'Tamil Nadu', pin: '600086' },
        ],
        technicians: [
            { name: 'Murugan Pillai', phone: '+91 98411 00001', email: 'murugan.cleaning@opspilot.local', status: 'available', skills: ['Commercial Buffing', 'Glass Facade', 'Deep Sanitization'] },
            { name: 'Selvan Durai', phone: '+91 98411 00002', email: 'selvan.cleaning@opspilot.local', status: 'on_job', skills: ['Upholstery Steam Clean', 'Kitchen Degreasing', 'Tile Descaling'] },
            { name: 'Karthik Raja', phone: '+91 98411 00003', email: 'karthik.cleaning@opspilot.local', status: 'available', skills: ['Marble Polishing', 'Carpet Extraction', 'Move-in Cleaning'] },
        ],
        assets: [
            { custName: 'Apex Office', name: 'Office', brand: 'Commercial Complex', model: '3500 Sq Ft Grade A', serial: 'OFF-2023-3500', specs: { area: '3,500 sq.ft', property_type: 'Commercial Office', floor_type: 'Vitrified Tile & Epoxy' } },
            { custName: 'Patel Villa', name: 'Villa', brand: 'Luxury Villa', model: '4 BHK Duplex', serial: 'VIL-2023-4000', specs: { area: '4,000 sq.ft', property_type: 'Luxury Villa', rooms: '4 Bedrooms + Living + Pool Deck' } },
            { custName: 'GreenLeaf Restaurant', name: 'Restaurant', brand: 'Fine Dining Kitchen', model: 'Commercial Dining + Kitchen', serial: 'RES-2023-2200', specs: { area: '2,200 sq.ft', property_type: 'Commercial Restaurant' } },
            { custName: 'Sunrise Apartment', name: 'Apartment', brand: 'Residential Flat', model: '3 BHK Highrise', serial: 'APT-2023-1850', specs: { area: '1,850 sq.ft', property_type: 'Residential Apartment' } },
            { custName: 'Horizon Co-Working', name: 'Corporate Banquet Hall', brand: 'Open Floor Workspace', model: '5000 Sq Ft Open Plan', serial: 'CWK-2022-5000', specs: { area: '5,000 sq.ft' } },
            { custName: 'Galaxy Cinema', name: 'Retail Showroom', brand: 'Multiplex Screen & Lobby', model: 'Auditorium + Foyer', serial: 'CIN-2023-8000', specs: { area: '8,000 sq.ft' } },
            { custName: 'Lotus Hospital', name: 'Dental Clinic', brand: 'Healthcare Wing', model: 'Outpatient Clinic & Labs', serial: 'HSP-2023-3000', specs: { area: '3,000 sq.ft' } },
            { custName: 'Orchid Residency', name: 'Penthouse Residence', brand: 'Penthouse Suite', model: 'Top Floor Duplex', serial: 'PNT-2022-4500', specs: { area: '4,500 sq.ft' } },
        ],
        serviceRequests: [
            {
                reqNumber: 'REQ-CLN-001',
                custName: 'Apex Office',
                assetName: 'Office',
                serviceKey: 'office_deep_cleaning',
                priority: 'HIGH',
                status: 'CONVERTED',
                title: '3,500 sq.ft Commercial Office Deep Sanitization & Buffing',
                desc: 'Weekend deep cleaning: tile scrubbing with single-disc buffing machine, workstation wipedown, glass partition descaling.',
                customFields: { cleaning_type: 'Commercial Deep Cleaning', property_type: 'Commercial Office', area: '3,500 sq.ft', rooms: '12 Cabins + Open Floor + Pantry', floor_type: 'Vitrified Tile & Epoxy', cleaning_scope: 'Full floor scrubbing, glass facade, upholstery steam clean' },
            },
            {
                reqNumber: 'REQ-CLN-002',
                custName: 'Patel Villa',
                assetName: 'Villa',
                serviceKey: 'home_deep_cleaning',
                priority: 'HIGH',
                status: 'CONVERTED',
                title: '4 BHK Luxury Villa Post-Monsoon Deep Clean',
                desc: 'Deep cleaning 4 bathrooms, kitchen exhaust chimney degreasing, Italian marble crystallized polishing.',
                customFields: { cleaning_type: 'Villa Deep Cleaning', property_type: 'Luxury Villa', area: '4,000 sq.ft', rooms: '4 Bedrooms + Living + Terrace', floor_type: 'Italian Marble' },
            },
        ],
        jobs: [
            {
                jobNumber: 'JOB-CLN-101',
                custName: 'Apex Office',
                assetName: 'Office',
                techName: 'Murugan Pillai',
                serviceKey: 'office_deep_cleaning',
                status: 'COMPLETED',
                priority: 'HIGH',
                title: 'Commercial Office Deep Cleaning & Floor Machine Buffing',
                desc: 'Executed heavy soil extraction, Diversey Taski R1/R2 sanitization across 45 workstations, cafeteria descaling, executive washroom sterilization.',
                scheduledOffsetHours: -5,
                customFields: {
                    cleaning_type: 'Commercial Deep Cleaning',
                    property_type: 'Commercial Office',
                    area: '3,500 sq.ft',
                    rooms: '12 Cabins + Open Floor + Pantry',
                    floor_type: 'Vitrified Tile & Epoxy',
                    cleaning_scope: 'Full floor scrubbing, glass facade, upholstery steam clean',
                    area_completed: '3,500 sq.ft (100%)',
                    rooms_completed: '12 Cabins + Pantry + Restrooms',
                    materials_used: 'Diversey Taski R1/R2, Single disc buffing pads, microfibers',
                    inspection_result: 'Hygiene audit passed 100%',
                    completion_notes: 'All desks sanitized, floors machine-buffed, washrooms deep descaled.',
                },
                execution: {
                    diagnosis: 'High foot traffic soil embedded in vitrified tile grout lines. Coffee stain marks in cafeteria.',
                    workPerformed: 'Rotary single-disc machine scrubbing performed with red scouring pad. Glass partition water scale removed using squeegees. Upholstery steam vacuum applied to 50 ergonomic chairs.',
                    recommendedAction: 'Schedule weekly maintenance vacuuming and bi-monthly buffet clean.',
                    customerNotes: 'Floor mirror shine achieved. Zero chemical odors.',
                    parts: [
                        { partName: 'Diversey Taski R2 Floor Neutral Cleaner 5L', partCode: 'CHEM-TSK-R2', quantity: 1, unitCost: 650, notes: 'Hospital-grade detergent' },
                        { partName: 'Single-Disc Scouring Buffing Pad 17"', partCode: 'PAD-BUFF-17IN', quantity: 2, unitCost: 350, notes: 'Tile scrubbing' },
                    ],
                },
            },
            {
                jobNumber: 'JOB-CLN-102',
                custName: 'Patel Villa',
                assetName: 'Villa',
                techName: 'Selvan Durai',
                serviceKey: 'home_deep_cleaning',
                status: 'COMPLETED',
                priority: 'HIGH',
                title: 'Villa Italian Marble Crystallization & Deep Clean',
                desc: 'Diamond pad honing and crystallization powder polish on 2,500 sq ft marble floor, plus kitchen deep degrease.',
                scheduledOffsetHours: -8,
                customFields: {
                    cleaning_type: 'Villa Deep Cleaning',
                    property_type: 'Luxury Villa',
                    area: '4,000 sq.ft',
                    rooms: '4 Bedrooms + Living + Terrace',
                    floor_type: 'Italian Marble',
                    area_completed: '4,000 sq.ft (100%)',
                    rooms_completed: '4 Bedrooms + 4 Baths + Kitchen',
                    materials_used: 'Marble 5X Crystallization Powder, Taski R6 toilet cleaner',
                    inspection_result: '5-Star luxury audit passed',
                    completion_notes: 'Flawless gloss finish on marble floor, exhaust hood degreased.',
                },
                execution: {
                    diagnosis: 'Marble floor had lost gloss due to acidic cleaner etching (Gloss meter 32 GU).',
                    workPerformed: 'Honed with 800/1500/3000 grit diamond resin pads followed by 5X crystallization powder buffing. Gloss restored to 88 GU. Kitchen stainless steel exhaust hood degreased.',
                    recommendedAction: 'Use only pH-neutral cleaners for daily maintenance.',
                    customerNotes: 'Floor mirror reflection restored. Bathroom limescale completely eradicated.',
                    parts: [
                        { partName: '5X Marble Crystallizer Powder 1kg', partCode: 'CHEM-MARB-5X', quantity: 1, unitCost: 1200, notes: 'Italian marble polish' },
                    ],
                },
            },
            {
                jobNumber: 'JOB-CLN-103',
                custName: 'GreenLeaf Restaurant',
                assetName: 'Restaurant',
                techName: 'Karthik Raja',
                serviceKey: 'kitchen_deep_cleaning',
                status: 'IN_PROGRESS',
                priority: 'URGENT',
                title: 'Commercial Restaurant Kitchen Hood & Deep Fryer Degreasing',
                desc: 'Caustic foam wash on kitchen duct exhaust filters.',
                scheduledOffsetHours: 2,
                customFields: { property_type: 'Commercial Restaurant', area: '2,200 sq.ft' },
            },
            {
                jobNumber: 'JOB-CLN-104',
                custName: 'Sunrise Apartment',
                assetName: 'Apartment',
                techName: 'Murugan Pillai',
                serviceKey: 'home_deep_cleaning',
                status: 'ASSIGNED',
                priority: 'MEDIUM',
                title: '3 BHK Move-In Deep Sanitization',
                desc: 'Balcony pressure jet wash, kitchen cupboards internal wipe.',
                scheduledOffsetHours: 6,
                customFields: { property_type: 'Residential Apartment', area: '1,850 sq.ft' },
            },
            {
                jobNumber: 'JOB-CLN-105',
                custName: 'Horizon Co-Working',
                assetName: 'Corporate Banquet Hall',
                techName: 'Selvan Durai',
                serviceKey: 'carpet_cleaning',
                status: 'EN_ROUTE',
                priority: 'HIGH',
                title: '5,000 sq.ft Commercial Carpet Hot Water Extraction',
                desc: 'Spot stain removal and dry steam vacuuming.',
                scheduledOffsetHours: 1,
                customFields: { area: '5,000 sq.ft' },
            },
            {
                jobNumber: 'JOB-CLN-106',
                custName: 'Galaxy Cinema',
                assetName: 'Retail Showroom',
                techName: 'Karthik Raja',
                serviceKey: 'office_deep_cleaning',
                status: 'ON_SITE',
                priority: 'MEDIUM',
                title: 'Cinema Auditorium Floor Disinfection',
                desc: 'Aisle vacuuming and cup holder steam clean.',
                scheduledOffsetHours: 0,
                customFields: { area: '8,000 sq.ft' },
            },
            {
                jobNumber: 'JOB-CLN-107',
                custName: 'Lotus Hospital',
                assetName: 'Dental Clinic',
                techName: 'Murugan Pillai',
                serviceKey: 'office_deep_cleaning',
                status: 'ASSIGNED',
                priority: 'URGENT',
                title: 'Dental Clinic Medical-Grade Sterilization',
                desc: 'Chlorine dioxide fumigation and surface disinfection.',
                scheduledOffsetHours: 12,
                customFields: { area: '3,000 sq.ft' },
            },
            {
                jobNumber: 'JOB-CLN-108',
                custName: 'Orchid Residency',
                assetName: 'Penthouse Residence',
                techName: 'Selvan Durai',
                serviceKey: 'home_deep_cleaning',
                status: 'ASSIGNED',
                priority: 'LOW',
                title: 'Terrace Wooden Deck Deep Scrubbing',
                desc: 'Wood conditioning oil application after jet wash.',
                scheduledOffsetHours: 36,
                customFields: { area: '4,500 sq.ft' },
            },
        ],
    },
];

async function seedDemoData() {
    logger.info('=== Starting OpsPilot Phase 4 & Demo Quick Login Seeding for all 8 Trades ===');
    const client = await getClient();

    try {
        await client.query('BEGIN');

        const defaultPasswordHash = await hashPassword('Password123!');

        for (const orgConfig of DEMO_ORGANIZATIONS_CONFIG) {
            const { rows: btRows } = await client.query(
                'SELECT id, name FROM business_types WHERE key = $1',
                [orgConfig.tradeKey]
            );
            if (btRows.length === 0) {
                throw new Error(`Business type "${orgConfig.tradeKey}" not found in database.`);
            }
            const businessType = btRows[0];

            const { rows: orgRows } = await client.query(
                `INSERT INTO organizations (name, slug, business_type_id, status, onboarding_step, onboarding_completed, is_demo)
                VALUES ($1, $2, $3, 'ACTIVE', 'completed', true, true)
                ON CONFLICT (slug) DO UPDATE
                SET name = EXCLUDED.name,
                    business_type_id = EXCLUDED.business_type_id,
                    onboarding_step = 'completed',
                    onboarding_completed = true,
                    status = 'ACTIVE',
                    is_demo = true,
                    updated_at = NOW()
                RETURNING id`,
                [orgConfig.name, orgConfig.slug, businessType.id]
            );
            const orgId = orgRows[0].id;

            if (orgConfig.tradeKey === 'ac_hvac') {
                await client.query(
                    `UPDATE organizations SET
                        base_address = 'Ahmedabad',
                        base_latitude = 23.0225,
                        base_longitude = 72.5714,
                        service_radius_km = 25,
                        distance_method = 'STRAIGHT_LINE',
                        allow_approval_zone = true,
                        updated_at = NOW()
                    WHERE id = $1`,
                    [orgId]
                );
            } else if (orgConfig.tradeKey === 'solar') {
                const method = routingService.isRoutingProviderConfigured() ? 'ROAD' : 'STRAIGHT_LINE';
                await client.query(
                    `UPDATE organizations SET
                        base_address = 'Ahmedabad',
                        base_latitude = 23.0225,
                        base_longitude = 72.5714,
                        service_radius_km = 50,
                        distance_method = $1,
                        allow_approval_zone = true,
                        updated_at = NOW()
                    WHERE id = $2`,
                    [method, orgId]
                );
            }

            await client.query(
                `INSERT INTO users (organization_id, full_name, email, password_hash, phone, role, status, is_demo_account)
                VALUES ($1, $2, $3, $4, $5, 'OWNER', 'ACTIVE', true)
                ON CONFLICT (email) DO UPDATE
                SET organization_id = EXCLUDED.organization_id,
                    full_name = EXCLUDED.full_name,
                    phone = EXCLUDED.phone,
                    password_hash = COALESCE(users.password_hash, EXCLUDED.password_hash),
                    role = 'OWNER',
                    status = 'ACTIVE',
                    is_demo_account = true,
                    updated_at = NOW();`,
                [orgId, orgConfig.owner.name, orgConfig.owner.email, defaultPasswordHash, orgConfig.owner.phone]
            );

            if (orgConfig.admin) {
                await client.query(
                    `INSERT INTO users (organization_id, full_name, email, password_hash, phone, role, status, is_demo_account)
                    VALUES ($1, $2, $3, $4, $5, 'ADMIN', 'ACTIVE', true)
                    ON CONFLICT (email) DO UPDATE
                    SET organization_id = EXCLUDED.organization_id,
                        full_name = EXCLUDED.full_name,
                        phone = EXCLUDED.phone,
                        password_hash = COALESCE(users.password_hash, EXCLUDED.password_hash),
                        role = 'ADMIN',
                        status = 'ACTIVE',
                        is_demo_account = true,
                        updated_at = NOW();`,
                    [orgId, orgConfig.admin.name, orgConfig.admin.email, defaultPasswordHash, orgConfig.admin.phone]
                );
            }

            for (const disp of (orgConfig.dispatchers || [])) {
                await client.query(
                    `INSERT INTO users (organization_id, full_name, email, password_hash, phone, role, status, is_demo_account)
                    VALUES ($1, $2, $3, $4, $5, 'DISPATCHER', 'ACTIVE', true)
                    ON CONFLICT (email) DO UPDATE
                    SET organization_id = EXCLUDED.organization_id,
                        full_name = EXCLUDED.full_name,
                        phone = EXCLUDED.phone,
                        password_hash = COALESCE(users.password_hash, EXCLUDED.password_hash),
                        role = 'DISPATCHER',
                        status = 'ACTIVE',
                        is_demo_account = true,
                        updated_at = NOW();`,
                    [orgId, disp.name, disp.email, defaultPasswordHash, disp.phone]
                );
            }

            await client.query(
                `INSERT INTO organization_settings (
                    organization_id, timezone, currency, date_format, phone_country_code,
                    business_email, business_phone, address_line1, city, state, postal_code, country
                )
                VALUES ($1, 'Asia/Kolkata', 'INR', 'DD/MM/YYYY', '+91', $2, $3, $4, $5, $6, $7, 'India')
                ON CONFLICT (organization_id) DO UPDATE
                SET business_email = EXCLUDED.business_email,
                    business_phone = EXCLUDED.business_phone,
                    address_line1 = EXCLUDED.address_line1,
                    city = EXCLUDED.city,
                    state = EXCLUDED.state,
                    postal_code = EXCLUDED.postal_code,
                    updated_at = NOW();`,
                [orgId, orgConfig.settings.email, orgConfig.settings.phone, orgConfig.settings.address, orgConfig.settings.city, orgConfig.settings.state, orgConfig.settings.pin]
            );

            const { rows: services } = await client.query(
                'SELECT id, key, name, base_price FROM services WHERE business_type_id = $1',
                [businessType.id]
            );

            const serviceMap = {};
            for (const svc of services) {
                serviceMap[svc.key] = svc.id;
                await client.query(
                    `INSERT INTO organization_services (organization_id, service_id, custom_name, custom_price, is_enabled)
                    VALUES ($1, $2, $3, $4, true)
                    ON CONFLICT (organization_id, service_id) DO UPDATE
                    SET is_enabled = true,
                    updated_at = NOW();`,
                    [orgId, svc.id, svc.name, svc.base_price]
                );
            }

            await client.query('DELETE FROM quotation_items WHERE organization_id = $1', [orgId]);
            await client.query('DELETE FROM quotations WHERE organization_id = $1', [orgId]);
            await client.query('DELETE FROM payments WHERE organization_id = $1', [orgId]);
            await client.query('DELETE FROM invoice_items WHERE organization_id = $1', [orgId]);
            await client.query('DELETE FROM invoices WHERE organization_id = $1', [orgId]);
            await client.query('DELETE FROM job_activity_events WHERE organization_id = $1', [orgId]);
            await client.query('DELETE FROM job_parts_used WHERE organization_id = $1', [orgId]);
            await client.query('DELETE FROM job_media WHERE organization_id = $1', [orgId]);
            await client.query('DELETE FROM job_customer_approvals WHERE organization_id = $1', [orgId]);
            await client.query('DELETE FROM job_execution_records WHERE organization_id = $1', [orgId]);
            await client.query('DELETE FROM job_location_events WHERE organization_id = $1', [orgId]);
            await client.query('DELETE FROM asset_service_events WHERE organization_id = $1', [orgId]);
            await client.query('DELETE FROM jobs WHERE organization_id = $1', [orgId]);
            await client.query('DELETE FROM service_requests WHERE organization_id = $1', [orgId]);
            await client.query('DELETE FROM assets WHERE organization_id = $1', [orgId]);
            await client.query('DELETE FROM technicians WHERE organization_id = $1', [orgId]);
            await client.query("DELETE FROM users WHERE organization_id = $1 AND role = 'TECHNICIAN'", [orgId]);
            await client.query('DELETE FROM customers WHERE organization_id = $1', [orgId]);

            const customerMap = {};
            for (const cust of orgConfig.customers) {
                const { rows: custRows } = await client.query(
                    `INSERT INTO customers (
                        organization_id, name, email, phone, customer_type, address_line1, city, state, postal_code, notes
                    )
                    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
                    RETURNING id;`,
                    [orgId, cust.name, cust.email, cust.phone, cust.type, cust.address, cust.city, cust.state, cust.pin, 'Valued client since 2024.']
                );
                customerMap[cust.name] = custRows[0].id;
            }

            const techMap = {};
            const techUserMap = {};
            for (const tech of orgConfig.technicians) {
                let techUserId = null;
                if (tech.email) {
                    const { rows: userRows } = await client.query(
                        `
                        INSERT INTO users (organization_id, full_name, email, password_hash, phone, role, status, is_demo_account)
                        VALUES ($1, $2, $3, $4, $5, 'TECHNICIAN', 'ACTIVE', true)
                        ON CONFLICT (email) DO UPDATE
                        SET organization_id = EXCLUDED.organization_id,
                            full_name = EXCLUDED.full_name,
                            password_hash = EXCLUDED.password_hash,
                            role = 'TECHNICIAN',
                            status = 'ACTIVE',
                            is_demo_account = true,
                            updated_at = NOW()
                        RETURNING id;
            `,
                        [orgId, tech.name, tech.email, defaultPasswordHash, tech.phone]
                    );
                    techUserId = userRows[0].id;
                }

                const { rows: techRows } = await client.query(
                    `
          INSERT INTO technicians (
            organization_id, user_id, name, phone, email, status, skills
          )
          VALUES ($1, $2, $3, $4, $5, $6, $7)
          RETURNING id;
          `,
                    [orgId, techUserId, tech.name, tech.phone, tech.email, tech.status, JSON.stringify(tech.skills)]
                );
                techMap[tech.name] = techRows[0].id;
                if (techUserId) techUserMap[tech.name] = techUserId;
            }

            const assetMap = {};
            for (const asset of (orgConfig.assets || [])) {
                const custId = customerMap[asset.custName];
                if (!custId) continue;

                const { rows: assetRows } = await client.query(
                    `
          INSERT INTO assets (
            organization_id, customer_id, name, brand, model, serial_number, specifications, installation_date
          )
          VALUES ($1, $2, $3, $4, $5, $6, $7, CURRENT_DATE - INTERVAL '180 days')
          RETURNING id;
          `,
                    [orgId, custId, asset.name, asset.brand, asset.model, asset.serial, JSON.stringify(asset.specs || {})]
                );
                assetMap[`${asset.custName}:${asset.name}`] = assetRows[0].id;
            }

            const reqMap = {};
            for (const req of (orgConfig.serviceRequests || [])) {
                const custId = customerMap[req.custName];
                if (!custId) continue;
                const assetId = req.assetName ? assetMap[`${req.custName}:${req.assetName}`] : null;
                const svcId = serviceMap[req.serviceKey] || null;
                if (!svcId) continue;

                const { rows: reqRows } = await client.query(
                    `
          INSERT INTO service_requests (
            organization_id, request_number, customer_id, asset_id, service_id,
            priority, title, description, custom_fields_data, status,
            preferred_date, preferred_time_start, preferred_time_end, created_at, updated_at
          )
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, CURRENT_DATE, '10:00:00', '13:00:00', NOW() - INTERVAL '3 days', NOW())
          RETURNING id;
          `,
                    [
                        orgId,
                        req.reqNumber,
                        custId,
                        assetId,
                        svcId,
                        req.priority || 'MEDIUM',
                        req.title,
                        req.desc,
                        JSON.stringify(req.customFields || {}),
                        req.status,
                    ]
                );
                reqMap[req.reqNumber] = reqRows[0].id;
            }

            const seededJobs = [];
            for (const job of (orgConfig.jobs || [])) {
                const custId = customerMap[job.custName];
                if (!custId) continue;
                const assetId = job.assetName ? assetMap[`${job.custName}:${job.assetName}`] : null;
                const techId = techMap[job.techName] || null;
                const techUserId = techUserMap[job.techName] || null;
                const svcId = serviceMap[job.serviceKey] || null;
                const reqId = job.reqNumber ? reqMap[job.reqNumber] : null;

                const scheduledTime = job.scheduledOffsetHours !== null && job.scheduledOffsetHours !== undefined
                    ? new Date(Date.now() + job.scheduledOffsetHours * 3600 * 1000)
                    : null;

                const completedTime = job.status === 'COMPLETED'
                    ? (scheduledTime || new Date())
                    : null;

                const { rows: jobRows } = await client.query(
                    `
          INSERT INTO jobs (
            organization_id, request_id, customer_id, asset_id, service_id, technician_id,
            job_number, status, priority, title, description, scheduled_at, started_at, completed_at,
            custom_fields_data, created_at, updated_at
          )
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, NOW() - INTERVAL '2 days', NOW())
          RETURNING id;
          `,
                    [
                        orgId,
                        reqId,
                        custId,
                        assetId,
                        svcId,
                        techId,
                        job.jobNumber,
                        job.status,
                        job.priority || 'MEDIUM',
                        job.title || 'Service Order',
                        job.desc || null,
                        scheduledTime,
                        job.status === 'COMPLETED' ? new Date(Date.now() - 3 * 3600 * 1000) : null,
                        completedTime,
                        JSON.stringify(job.customFields || {}),
                    ]
                );

                const seededJobId = jobRows[0].id;
                seededJobs.push({ id: seededJobId, jobNumber: job.jobNumber, custId, status: job.status, svcId });

                if (job.status === 'COMPLETED' && techId) {
                    const execData = job.execution || {
                        diagnosis: 'Comprehensive inspection completed. Operating parameters within factory spec.',
                        recommendedAction: 'Routine preventive maintenance next cycle.',
                        workPerformed: 'Completed full operational procedure, cleaned filters, tested electrical draw.',
                        customerNotes: 'Service completed to full satisfaction.',
                        parts: [],
                    };

                    await client.query(
                        `INSERT INTO job_location_events (
              organization_id, job_id, technician_id, event_type, latitude, longitude, accuracy_meters, captured_at
            ) VALUES ($1, $2, $3, 'ARRIVAL', 21.1702, 72.8311, 12.5, NOW() - INTERVAL '3 hours')`,
                        [orgId, seededJobId, techId]
                    );

                    await client.query(
                        `INSERT INTO job_execution_records (
              organization_id, job_id, technician_id, diagnosis, work_performed, recommended_action, customer_notes, started_at, completed_at
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, NOW() - INTERVAL '3 hours', NOW() - INTERVAL '30 minutes')
            ON CONFLICT (job_id) DO NOTHING`,
                        [
                            orgId,
                            seededJobId,
                            techId,
                            execData.diagnosis,
                            execData.workPerformed,
                            execData.recommendedAction,
                            execData.customerNotes,
                        ]
                    );

                    await client.query(
                        `INSERT INTO job_media (
              organization_id, job_id, uploaded_by, media_type, stage, storage_key, storage_url, original_filename, mime_type, file_size, captured_at
            ) VALUES 
            ($1, $2, $3, 'IMAGE', 'BEFORE', 'demo/before_unit.jpg', 'https://images.unsplash.com/photo-1581092160607-ee22621dd758?w=800&auto=format&fit=crop', 'before_inspection.jpg', 'image/jpeg', 245000, NOW() - INTERVAL '2 hours 45 minutes'),
            ($1, $2, $3, 'IMAGE', 'AFTER', 'demo/after_unit.jpg', 'https://images.unsplash.com/photo-1621905251189-08b45d6a269e?w=800&auto=format&fit=crop', 'after_work_completed.jpg', 'image/jpeg', 280000, NOW() - INTERVAL '45 minutes')`,
                        [orgId, seededJobId, techUserId]
                    );

                    if (execData.parts && execData.parts.length > 0) {
                        for (const part of execData.parts) {
                            await client.query(
                                `INSERT INTO job_parts_used (
                  organization_id, job_id, technician_id, part_name, part_code, quantity, unit_cost, notes
                ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
                                [
                                    orgId,
                                    seededJobId,
                                    techId,
                                    part.partName,
                                    part.partCode,
                                    part.quantity,
                                    part.unitCost,
                                    part.notes,
                                ]
                            );
                        }
                    }

                    await client.query(
                        `INSERT INTO job_customer_approvals (
              organization_id, job_id, status, approval_method, customer_name_snapshot, requested_at, approved_at, notes
            ) VALUES ($1, $2, 'APPROVED', 'OTP', $3, NOW() - INTERVAL '40 minutes', NOW() - INTERVAL '35 minutes', 'Customer verified on-site via 6-digit OTP.')
            ON CONFLICT (job_id) DO NOTHING`,
                        [orgId, seededJobId, job.custName]
                    );

                    const activities = [
                        { type: 'JOB_ASSIGNED', offset: '3 hours 15 minutes' },
                        { type: 'EN_ROUTE', offset: '3 hours 5 minutes' },
                        { type: 'ARRIVED', offset: '3 hours' },
                        { type: 'BEFORE_PHOTO_ADDED', offset: '2 hours 45 minutes' },
                        { type: 'DIAGNOSIS_ADDED', offset: '2 hours 30 minutes' },
                        { type: 'WORK_STARTED', offset: '2 hours' },
                        { type: 'PART_ADDED', offset: '1 hour 15 minutes' },
                        { type: 'AFTER_PHOTO_ADDED', offset: '45 minutes' },
                        { type: 'CUSTOMER_APPROVAL_REQUESTED', offset: '40 minutes' },
                        { type: 'OTP_VERIFIED', offset: '35 minutes' },
                        { type: 'JOB_COMPLETED', offset: '30 minutes' },
                    ];

                    for (const act of activities) {
                        await client.query(
                            `INSERT INTO job_activity_events (
                organization_id, job_id, actor_user_id, event_type, metadata, created_at
              ) VALUES ($1, $2, $3, $4, '{}'::jsonb, NOW() - INTERVAL '${act.offset}')`,
                            [orgId, seededJobId, techUserId, act.type]
                        );
                    }

                    if (assetId) {
                        await client.query(
                            `INSERT INTO asset_service_events (
                organization_id, asset_id, job_id, service_id, event_type, summary, performed_by, occurred_at
              ) VALUES ($1, $2, $3, $4, 'JOB_COMPLETED', $5, $6, NOW() - INTERVAL '30 minutes')`,
                            [
                                orgId,
                                assetId,
                                seededJobId,
                                svcId,
                                execData.workPerformed || 'Service completed',
                                job.techName,
                            ]
                        );
                    }
                }
            }

            const invoiceData = [
                { invNum: `INV-${orgConfig.tradeKey.slice(0, 3).toUpperCase()}-001`, jobIdx: 0, status: 'PAID', subtotal: 2499, tax: 449.82, total: 2948.82, balance: 0.00, method: 'RAZORPAY', payAmount: 2948.82 },
                { invNum: `INV-${orgConfig.tradeKey.slice(0, 3).toUpperCase()}-002`, jobIdx: 1, status: 'PAID', subtotal: 1899, tax: 341.82, total: 2240.82, balance: 0.00, method: 'UPI_QR', payAmount: 2240.82 },
                { invNum: `INV-${orgConfig.tradeKey.slice(0, 3).toUpperCase()}-003`, jobIdx: 2, status: 'PENDING_PAYMENT', subtotal: 4500, tax: 810.00, total: 5310.00, balance: 5310.00, method: null, payAmount: 0 },
                { invNum: `INV-${orgConfig.tradeKey.slice(0, 3).toUpperCase()}-004`, jobIdx: 3, status: 'PENDING_PAYMENT', subtotal: 1200, tax: 216.00, total: 1416.00, balance: 1416.00, method: null, payAmount: 0 },
                { invNum: `INV-${orgConfig.tradeKey.slice(0, 3).toUpperCase()}-005`, jobIdx: 4, status: 'FINALIZED', subtotal: 3200, tax: 576.00, total: 3776.00, balance: 3776.00, method: null, payAmount: 0 },
                { invNum: `INV-${orgConfig.tradeKey.slice(0, 3).toUpperCase()}-006`, jobIdx: 5, status: 'DRAFT', subtotal: 1500, tax: 270.00, total: 1770.00, balance: 1770.00, method: null, payAmount: 0 },
            ];

            for (const inv of invoiceData) {
                const targetJob = seededJobs[inv.jobIdx] || seededJobs[0];
                const custId = targetJob ? targetJob.custId : Object.values(customerMap)[0];
                const jobId = targetJob ? targetJob.id : null;

                const { rows: invRows } = await client.query(
                    `
          INSERT INTO invoices (
            organization_id, job_id, customer_id, invoice_number, status,
            subtotal, tax_rate, tax_amount, discount_amount, total_amount, balance_due,
            currency, due_date, finalized_at, paid_at, notes, terms
          )
          VALUES ($1, $2, $3, $4, $5, $6, 18.00, $7, 0.00, $8, $9, 'INR', CURRENT_DATE + INTERVAL '15 days', NOW() - INTERVAL '1 day', $10, 'Thank you for choosing OpsPilot.', 'Payment due within 15 days.')
          RETURNING id;
          `,
                    [
                        orgId,
                        jobId,
                        custId,
                        inv.invNum,
                        inv.status,
                        inv.subtotal,
                        inv.tax,
                        inv.total,
                        inv.balance,
                        inv.status === 'PAID' ? new Date() : null,
                    ]
                );
                const invId = invRows[0].id;

                await client.query(
                    `
          INSERT INTO invoice_items (
            organization_id, invoice_id, item_type, description, quantity, unit_price, total_price
          )
          VALUES ($1, $2, 'SERVICE', 'Standard Field Service Delivery', 1, $3, $3)
          `,
                    [orgId, invId, inv.subtotal]
                );

                if (inv.payAmount > 0 && inv.method) {
                    await client.query(
                        `
            INSERT INTO payments (
              organization_id, invoice_id, job_id, customer_id, payment_method,
              gateway_order_id, gateway_payment_id, amount, currency, status, receipt_number, captured_at
            )
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'INR', 'CAPTURED', $9, NOW() - INTERVAL '2 hours')
            `,
                        [
                            orgId,
                            invId,
                            jobId,
                            custId,
                            inv.method,
                            `order_${inv.invNum.toLowerCase()}`,
                            `pay_${inv.invNum.toLowerCase()}_${Date.now().toString(36)}`,
                            inv.payAmount,
                            `REC-${inv.invNum}`,
                        ]
                    );
                }
            }

            const demoDomain = orgConfig.settings.email.split('@')[1] || `${orgConfig.slug}.local`;
            const demoCustEmail = `demo.customer@${demoDomain}`;
            let demoCustId;

            const existingCustRes = await client.query(
                `SELECT id FROM customers WHERE organization_id = $1 AND LOWER(email) = $2 LIMIT 1`,
                [orgId, demoCustEmail.toLowerCase()]
            );

            if (existingCustRes.rows.length > 0) {
                demoCustId = existingCustRes.rows[0].id;
            } else {
                const { rows: demoCustRows } = await client.query(
                    `INSERT INTO customers (
                        organization_id, name, email, phone, customer_type, address_line1, city, state, postal_code, notes
                    )
                    VALUES ($1, 'Demo Customer', $2, '+91 98200 00001', 'residential', $3, $4, $5, $6, 'Primary pre-seeded customer account for Customer Portal demo.')
                    RETURNING id;`,
                    [orgId, demoCustEmail, orgConfig.settings.address, orgConfig.settings.city, orgConfig.settings.state, orgConfig.settings.pin]
                );
                demoCustId = demoCustRows[0].id;
            }

            await client.query(
                `INSERT INTO customer_portal_accounts (
                    organization_id, customer_id, email, phone, password_hash, status, is_demo_account, created_at, updated_at
                )
                VALUES ($1, $2, $3, '+91 98200 00001', $4, 'ACTIVE', true, NOW(), NOW())
                ON CONFLICT (customer_id) DO UPDATE
                SET is_demo_account = true, status = 'ACTIVE', email = EXCLUDED.email, updated_at = NOW()`,
                [orgId, demoCustId, demoCustEmail, defaultPasswordHash]
            );

            if (seededJobs.length > 0) {
                await client.query(
                    `UPDATE jobs SET customer_id = $1 WHERE id = $2`,
                    [demoCustId, seededJobs[0].id]
                );
            }

            const demoInvoicesToAssign = [
                `INV-${orgConfig.tradeKey.slice(0, 3).toUpperCase()}-001`,
                `INV-${orgConfig.tradeKey.slice(0, 3).toUpperCase()}-003`,
                `INV-${orgConfig.tradeKey.slice(0, 3).toUpperCase()}-004`,
            ];
            await client.query(
                `UPDATE invoices SET customer_id = $1 WHERE organization_id = $2 AND invoice_number = ANY($3::text[])`,
                [demoCustId, orgId, demoInvoicesToAssign]
            );
            await client.query(
                `UPDATE payments SET customer_id = $1 WHERE organization_id = $2 AND invoice_id IN (
                    SELECT id FROM invoices WHERE organization_id = $2 AND invoice_number = ANY($3::text[])
                )`,
                [demoCustId, orgId, demoInvoicesToAssign]
            );

            const enRouteJob = seededJobs.find(j => j.status === 'EN_ROUTE');
            if (enRouteJob) {
                await client.query(
                    `UPDATE jobs
                     SET customer_id = $1, service_latitude = 21.1702, service_longitude = 72.8311
                     WHERE id = $2`,
                    [demoCustId, enRouteJob.id]
                );

                const { rows: techRows } = await client.query(
                    `SELECT technician_id FROM jobs WHERE id = $1`,
                    [enRouteJob.id]
                );
                if (techRows.length > 0 && techRows[0].technician_id) {
                    await client.query(
                        `INSERT INTO job_location_events (
                            organization_id, job_id, technician_id, event_type, latitude, longitude, accuracy_meters, captured_at
                        ) VALUES ($1, $2, $3, 'EN_ROUTE', 21.1926, 72.8164, 10.0, NOW() - INTERVAL '3 minutes')`,
                        [orgId, enRouteJob.id, techRows[0].technician_id]
                    );
                }
            }

            const { rows: demoReqRows } = await client.query(
                `INSERT INTO service_requests (
                    organization_id, customer_id, service_id, request_number, title, description,
                    priority, status, preferred_date, preferred_time_start, preferred_time_end, created_at
                ) VALUES (
                    $1, $2, $3, $4, $5, $6, 'HIGH', 'NEW', CURRENT_DATE + INTERVAL '1 day', '14:00', '18:00', NOW() - INTERVAL '2 hours'
                ) RETURNING id;`,
                [
                    orgId,
                    demoCustId,
                    services[0]?.id || null,
                    `REQ-${orgConfig.tradeKey.slice(0, 3).toUpperCase()}-DEMO`,
                    `${orgConfig.name} Seasonal Service`,
                    'Scheduled seasonal inspection and complete maintenance service.'
                ]
            );
            const demoReqId = demoReqRows[0]?.id;

            const { rows: quoteRows } = await client.query(
                `INSERT INTO quotations (
                    organization_id, quotation_number, customer_id, request_id, title, status,
                    issue_date, expiry_date, notes, subtotal, tax_rate, tax_amount, total_amount, currency
                ) VALUES (
                    $1, $2, $3, $4, $5, 'SENT', CURRENT_DATE, CURRENT_DATE + INTERVAL '14 days',
                    'Estimate for recommended preventive overhaul and service.', 3500.00, 18.00, 630.00, 4130.00, 'INR'
                ) RETURNING id;`,
                [
                    orgId,
                    `QUO-${orgConfig.tradeKey.slice(0, 3).toUpperCase()}-001`,
                    demoCustId,
                    demoReqId,
                    `${orgConfig.name} Service Estimate`
                ]
            );
            const demoQuoteId = quoteRows[0].id;

            await client.query(
                `INSERT INTO quotation_items (
                    organization_id, quotation_id, item_type, description, quantity, unit_price, total_price
                ) VALUES
                ($1, $2, 'SERVICE', 'Standard Multi-Point Inspection & Service', 1.00, 2000.00, 2000.00),
                ($1, $2, 'PART', 'OEM Replacement Filter & Seals', 1.00, 1500.00, 1500.00)`,
                [orgId, demoQuoteId]
            );

            logger.info(
                `Seeded demo organization: "${orgConfig.name}" (${orgConfig.tradeKey}) with ` +
                `${orgConfig.customers.length} customers, ${orgConfig.technicians.length} technicians, ` +
                `${(orgConfig.assets || []).length} assets, ${(orgConfig.serviceRequests || []).length} requests, ` +
                `${(orgConfig.jobs || []).length} jobs, and ${invoiceData.length} invoices.`
            );
        }

        const globalCustomerEmail = 'global.customer@opspilot.local';
        const { rows: gcRows } = await client.query(
            `INSERT INTO global_customers (email, full_name, phone, password_hash, status)
            VALUES ($1, 'Ananya Sharma', '+91 98200 99999', $2, 'ACTIVE')
            ON CONFLICT (LOWER(email)) DO UPDATE
            SET full_name = EXCLUDED.full_name,
                phone = EXCLUDED.phone,
                status = 'ACTIVE',
                updated_at = NOW()
            RETURNING id`,
            [globalCustomerEmail, defaultPasswordHash]
        );

        if (gcRows.length > 0) {
            const globalCustId = gcRows[0].id;
            const { rows: acOrg } = await client.query(
                `SELECT o.id as org_id, c.id as cust_id
                FROM organizations o
                JOIN customers c ON c.organization_id = o.id
                WHERE o.slug = 'apex-cooling-services' AND c.name = 'Demo Customer'
                LIMIT 1`
            );
            if (acOrg.length > 0) {
                await client.query(
                    `INSERT INTO global_customer_memberships (global_customer_id, organization_id, customer_id)
                    VALUES ($1, $2, $3)
                    ON CONFLICT (global_customer_id, organization_id) DO UPDATE
                    SET customer_id = EXCLUDED.customer_id, updated_at = NOW()`,
                    [globalCustId, acOrg[0].org_id, acOrg[0].cust_id]
                );
            }
        }

        await client.query('COMMIT');

        try {
            const { invalidateDashboardCache } = require('../../services/dashboardService');
            for (const orgConfig of DEMO_ORGANIZATIONS_CONFIG) {
                const orgRes = await query('SELECT id FROM organizations WHERE slug = $1', [orgConfig.slug]);
                if (orgRes.rows.length > 0) {
                    await invalidateDashboardCache(orgRes.rows[0].id).catch(() => { });
                }
            }
        } catch (cacheErr) {
            logger.warn('Failed to clear dashboard cache:', cacheErr.message);
        }

        logger.info('=== All Demo Organizations Seeded Successfully ===');
    } catch (error) {
        await client.query('ROLLBACK');
        logger.error('Error seeding demo data:', error);
        throw error;
    } finally {
        client.release();
    }
}

if (require.main === module) {
    seedDemoData()
        .then(() => {
            logger.info('Standalone demo data seeding complete.');
            process.exit(0);
        })
        .catch((err) => {
            logger.error('Standalone demo data seeding failed:', err);
            process.exit(1);
        });
}

module.exports = seedDemoData;
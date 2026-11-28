ALTER TABLE custom_fields
ADD COLUMN IF NOT EXISTS field_stage VARCHAR(30) NOT NULL DEFAULT 'REQUEST'
CHECK (field_stage IN ('REQUEST', 'TECHNICIAN', 'POST_SERVICE'));

CREATE INDEX IF NOT EXISTS idx_custom_fields_stage ON custom_fields(field_stage);

UPDATE custom_fields
SET field_stage = 'POST_SERVICE'
WHERE key IN (
    'output_tds',
    'purification_result',
    'final_running_pressure',
    'final_outlet_temperature',
    'final_pressure',
    'leak_test_result',
    'final_voltage',
    'earth_resistance',
    'final_safety_status',
    'system_test_result',
    'generation_reading',
    'final_earthing_status',
    'camera_channel_mapping',
    'recording_test',
    'remote_view_test',
    'repaired_component',
    'final_operational_test',
    'final_inspection',
    'customer_walkthrough_status'
);

UPDATE custom_fields
SET field_stage = 'TECHNICIAN'
WHERE key IN (
    'current_pressure',
    'required_pressure',
    'safety_check_required'
);

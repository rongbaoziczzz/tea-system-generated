ALTER TABLE tea_history_records
  ADD INDEX idx_history_source_recorded (source_device, recorded_at)

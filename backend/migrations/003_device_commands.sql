CREATE TABLE IF NOT EXISTS platform_device_commands (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  device_id VARCHAR(64) NULL,
  device_code VARCHAR(64) NOT NULL,
  command VARCHAR(256) NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'queued',
  requested_by BIGINT NULL,
  gateway_response JSON NULL,
  failure_message VARCHAR(512) NULL,
  requested_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  dispatched_at DATETIME NULL,
  completed_at DATETIME NULL,
  CONSTRAINT fk_device_commands_device FOREIGN KEY (device_id)
    REFERENCES platform_devices(id) ON DELETE SET NULL,
  CONSTRAINT fk_device_commands_requested_by FOREIGN KEY (requested_by)
    REFERENCES platform_users(id) ON DELETE SET NULL,
  INDEX idx_device_commands_device_time (device_code, requested_at),
  INDEX idx_device_commands_status_time (status, requested_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4

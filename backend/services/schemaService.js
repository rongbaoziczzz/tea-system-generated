import { db } from '../db.js'

export const ensureHistorySchema = async () => {
  await db.query(`
    CREATE TABLE IF NOT EXISTS tea_history_records (
      id BIGINT PRIMARY KEY AUTO_INCREMENT,
      node_code VARCHAR(64) NOT NULL,
      node_name VARCHAR(128) NOT NULL,
      temp DECIMAL(10,2) NOT NULL,
      hum DECIMAL(10,2) NOT NULL,
      co2 DECIMAL(10,2) NOT NULL,
      o2 DECIMAL(10,2) NULL,
      light DECIMAL(10,2) NOT NULL,
      soil DECIMAL(10,2) NULL,
      rain DECIMAL(10,2) NOT NULL DEFAULT 0,
      wind DECIMAL(10,2) NOT NULL DEFAULT 0,
      source_device VARCHAR(128) NULL,
      is_anomaly TINYINT(1) NOT NULL DEFAULT 0,
      is_offline TINYINT(1) NOT NULL DEFAULT 0,
      recorded_at DATETIME NOT NULL,
      date_str VARCHAR(10) NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_history_date_node (date_str, node_code),
      INDEX idx_history_recorded_at (recorded_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `)
}

export const ensureBusinessStateSchema = async () => {
  await db.query(`
    CREATE TABLE IF NOT EXISTS platform_business_state (
      state_key VARCHAR(64) PRIMARY KEY,
      payload JSON NOT NULL,
      version BIGINT NOT NULL DEFAULT 1,
      updated_by BIGINT NULL,
      updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      INDEX idx_business_state_updated_at (updated_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `)
}

export const ensureDeviceSchema = async () => {
  await db.query(`
    CREATE TABLE IF NOT EXISTS platform_devices (
      id VARCHAR(64) PRIMARY KEY,
      payload JSON NOT NULL,
      created_by BIGINT NULL,
      updated_by BIGINT NULL,
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      INDEX idx_platform_devices_updated_at (updated_at),
      CONSTRAINT fk_platform_devices_created_by FOREIGN KEY (created_by)
        REFERENCES platform_users(id) ON DELETE SET NULL,
      CONSTRAINT fk_platform_devices_updated_by FOREIGN KEY (updated_by)
        REFERENCES platform_users(id) ON DELETE SET NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `)
}

import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { db } from '../db.js'
import { logger } from '../utils/logger.js'

const migrationsDirectory = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../migrations'
)

const MIGRATION_LOCK_NAME = 'tea-platform-schema-migrations'
const VERIFIED_MIGRATIONS = new Set([
  '001_history_source_recorded_index.sql',
  '002_history_ingest_key.sql',
  '003_device_commands.sql',
  '004_history_o2_metric.sql',
  '005_history_soil_metric.sql',
])

export const migrationEffectsExist = async (executor, fileName) => {
  if (fileName === '001_history_source_recorded_index.sql') {
    const [rows] = await executor.query(`
      SELECT 1 AS present
      FROM information_schema.statistics
      WHERE table_schema = DATABASE()
        AND table_name = 'tea_history_records'
        AND index_name = 'idx_history_source_recorded'
      LIMIT 1
    `)
    return Boolean(rows[0])
  }

  if (fileName === '002_history_ingest_key.sql') {
    const [rows] = await executor.query(`
      SELECT
        EXISTS(
          SELECT 1
          FROM information_schema.columns
          WHERE table_schema = DATABASE()
            AND table_name = 'tea_history_records'
            AND column_name = 'ingest_key'
        ) AS hasColumn,
        EXISTS(
          SELECT 1
          FROM information_schema.statistics
          WHERE table_schema = DATABASE()
            AND table_name = 'tea_history_records'
            AND index_name = 'uq_history_ingest_key'
        ) AS hasIndex
    `)
    return Boolean(rows[0]?.hasColumn && rows[0]?.hasIndex)
  }

  if (fileName === '003_device_commands.sql') {
    const [rows] = await executor.query(`
      SELECT 1 AS present
      FROM information_schema.tables
      WHERE table_schema = DATABASE()
        AND table_name = 'platform_device_commands'
      LIMIT 1
    `)
    return Boolean(rows[0])
  }

  if (fileName === '004_history_o2_metric.sql' || fileName === '005_history_soil_metric.sql') {
    const columnName = fileName.startsWith('004_') ? 'o2' : 'soil'
    const [rows] = await executor.query(`
      SELECT 1 AS present
      FROM information_schema.columns
      WHERE table_schema = DATABASE()
        AND table_name = 'tea_history_records'
        AND column_name = ?
      LIMIT 1
    `, [columnName])
    return Boolean(rows[0])
  }

  return false
}

export const ensureMigrationSchema = async () => {
  await db.query(`
    CREATE TABLE IF NOT EXISTS platform_schema_migrations (
      version VARCHAR(128) PRIMARY KEY,
      applied_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `)
}

const readMigrationFiles = async () => {
  const entries = await fs.readdir(migrationsDirectory, { withFileTypes: true })
  return entries
    .filter((entry) => entry.isFile() && /^\d+[-_].+\.sql$/i.test(entry.name))
    .map((entry) => entry.name)
    .sort((left, right) => left.localeCompare(right, undefined, { numeric: true }))
}

export const runMigrations = async () => {
  const files = await readMigrationFiles()
  if (files.length === 0) return { applied: [], pending: 0 }

  const connection = await db.getConnection()
  const applied = []

  try {
    const [lockRows] = await connection.query('SELECT GET_LOCK(?, 30) AS acquired', [
      MIGRATION_LOCK_NAME,
    ])
    if (Number(lockRows[0]?.acquired) !== 1) {
      throw new Error('Could not acquire database migration lock')
    }

    const [rows] = await connection.query('SELECT version FROM platform_schema_migrations')
    const appliedVersions = new Set(rows.map((row) => row.version))

    for (const fileName of files) {
      if (appliedVersions.has(fileName)) continue
      if (!VERIFIED_MIGRATIONS.has(fileName)) {
        throw new Error(`Migration ${fileName} is missing an idempotency verifier`)
      }

      if (await migrationEffectsExist(connection, fileName)) {
        await connection.query(
          'INSERT IGNORE INTO platform_schema_migrations (version) VALUES (?)',
          [fileName]
        )
        applied.push(fileName)
        logger.warn('database.migration.reconciled', { version: fileName })
        continue
      }

      const sql = (await fs.readFile(path.join(migrationsDirectory, fileName), 'utf8')).trim()
      if (!sql) continue

      await connection.query(sql)
      await connection.query(
        'INSERT IGNORE INTO platform_schema_migrations (version) VALUES (?)',
        [fileName]
      )
      applied.push(fileName)
      logger.info('database.migration.applied', { version: fileName })
    }

    const pending = files.filter(
      (fileName) => !appliedVersions.has(fileName) && !applied.includes(fileName)
    )
    return { applied, pending: pending.length }
  } finally {
    try {
      await connection.query('SELECT RELEASE_LOCK(?)', [MIGRATION_LOCK_NAME])
    } finally {
      connection.release()
    }
  }
}

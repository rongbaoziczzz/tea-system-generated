import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { createApp } from './app.js'
import { config } from './config.js'
import { db } from './db.js'
import { redis } from './redis.js'
import { ensureBusinessStateSchema, ensureDeviceSchema, ensureHistorySchema } from './services/schemaService.js'
import { ensureMigrationSchema, runMigrations } from './services/migrationService.js'
import { initializeUserAuth } from './services/userService.js'
import { logger } from './utils/logger.js'
import { historyCollectorScheduler } from './services/historyCollectorScheduler.js'
import { serialSensorService } from './services/serialSensorService.js'
import { initializeApplication } from './services/applicationInitializer.js'

const applicationDependencies = {
  database: db,
  ensureMigrationSchema,
  initializeUserAuth,
  ensureHistorySchema,
  ensureBusinessStateSchema,
  ensureDeviceSchema,
  runMigrations,
}

const isExistingServerHealthy = async () => {
  const healthHost = ['0.0.0.0', '::'].includes(config.server.host)
    ? '127.0.0.1'
    : config.server.host
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 1000)

  try {
    const response = await fetch(`http://${healthHost}:${config.server.port}/health`, {
      signal: controller.signal,
    })
    if (!response.ok) return false
    const payload = await response.json().catch(() => null)
    return payload?.service === 'tea-platform-api' && payload?.status === 'ok'
  } catch {
    return false
  } finally {
    clearTimeout(timeout)
  }
}

export const startServer = async () => {
  if (await isExistingServerHealthy()) {
    logger.info('server.already_running', {
      host: config.server.host,
      port: config.server.port,
    })
    return null
  }

  await initializeApplication(applicationDependencies)
  const app = createApp()
  const server = await new Promise((resolve, reject) => {
    const instance = app.listen(config.server.port, config.server.host)
    instance.once('listening', () => resolve(instance))
    instance.once('error', reject)
  })

  server.requestTimeout = 30_000
  server.headersTimeout = 35_000
  logger.info('server.started', {
    host: config.server.host,
    port: config.server.port,
    environment: config.environment,
  })
  historyCollectorScheduler.start()
  serialSensorService.start()

  let shuttingDown = false
  const shutdown = async (signal) => {
    if (shuttingDown) return
    shuttingDown = true
    logger.info('server.shutdown.started', { signal })

    await historyCollectorScheduler.stop()
    await serialSensorService.stop()
    await new Promise((resolve) => server.close(resolve))
    await db.end()
    redis.disconnect()
    logger.info('server.shutdown.completed', { signal })
  }

  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.once(signal, () => {
      void shutdown(signal).finally(() => process.exit(0))
    })
  }

  return server
}

const isDirectRun =
  process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href

if (isDirectRun) {
  startServer().catch((error) => {
    logger.error('server.start.failed', error)
    process.exitCode = 1
  })
}

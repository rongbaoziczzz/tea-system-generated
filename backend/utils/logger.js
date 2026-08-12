import { config } from '../config.js'

const serializeError = (error) => ({
  name: error?.name || 'Error',
  message: error?.message || String(error),
  stack: config.environment === 'production' ? undefined : error?.stack,
})

const write = (level, event, context = {}) => {
  const payload = {
    timestamp: new Date().toISOString(),
    level,
    event,
    ...context,
  }
  const target = level === 'error' ? console.error : level === 'warn' ? console.warn : console.info
  target(JSON.stringify(payload))
}

export const logger = Object.freeze({
  info: (event, context) => write('info', event, context),
  warn: (event, context) => write('warn', event, context),
  error: (event, error, context = {}) =>
    write('error', event, { ...context, error: serializeError(error) }),
})

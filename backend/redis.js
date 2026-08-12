import Redis from 'ioredis'
import { config } from './config.js'
import { logger } from './utils/logger.js'

const redisOptions = {
  host: config.redis.host,
  port: config.redis.port,
  lazyConnect: true,
  maxRetriesPerRequest: 1,
}

if (config.redis.password) {
  redisOptions.password = config.redis.password
}

export const redis = new Redis(redisOptions)

redis.on('error', (error) => {
  logger.warn('redis.connection.error', { message: error.message })
})

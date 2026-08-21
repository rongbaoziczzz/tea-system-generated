import { spawn } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { config } from '../config.js'
import { logger } from '../utils/logger.js'
import { ingestSensorPushPayload } from './sensorIngestService.js'
import { parseSerialFrame } from './serialFrameParser.js'
import {
  createSerialRecordAccumulator,
  isCompleteSerialRecord,
} from './serialRecordAccumulator.js'

const MAX_BUFFER_LENGTH = 64 * 1024

const state = {
  enabled: Boolean(config.serial.portPath),
  running: false,
  connected: false,
  portPath: config.serial.portPath || null,
  baudRate: config.serial.baudRate,
  lastConnectedAt: null,
  lastFrameAt: null,
  lastSuccessAt: null,
  lastError: null,
  receivedFrames: 0,
  insertedRecords: 0,
  rejectedFrames: 0,
}

const currentDir = path.dirname(fileURLToPath(import.meta.url))
const readerScript = path.resolve(currentDir, '../scripts/serial-reader.ps1')

let readerProcess = null
let reconnectTimer = null
let buffer = ''
let stopped = true
let opening = false
let ingestQueue = Promise.resolve()
const decoder = new TextDecoder('utf-8')

const scheduleReconnect = () => {
  if (stopped || reconnectTimer) return
  reconnectTimer = setTimeout(() => {
    reconnectTimer = null
    void openSerialPort()
  }, config.serial.reconnectMs)
}

const ingestRecords = async (records) => {
  const list = Array.isArray(records) ? records : [records]
  if (list.some((record) => !isCompleteSerialRecord(record))) {
    throw new Error('串口数据缺少温度、湿度、CO2 或光照字段')
  }
  const result = await ingestSensorPushPayload(list)
  state.lastSuccessAt = new Date().toISOString()
  state.insertedRecords += Number(result.inserted || 0)
  state.lastError = null
}

const queueIngest = (records, eventName) => {
  ingestQueue = ingestQueue
    .then(() => ingestRecords(records))
    .catch((error) => {
      state.rejectedFrames += 1
      state.lastError = error.message
      logger.warn(eventName, { message: error.message })
    })
}

const recordAccumulator = createSerialRecordAccumulator({
  settleMs: config.serial.frameSettleMs,
  optionalMaxAgeMs: config.serial.optionalMaxAgeMs,
  onFlush: (record) => queueIngest(record, 'serial.sensor.ingest.failed'),
  onReject: () => {
    state.rejectedFrames += 1
    state.lastError = '串口数据缺少温度、湿度、CO2 或光照字段，已等待下一帧合并'
  },
})

export const processSerialFrame = async (line, receivedAt = new Date()) => {
  state.lastFrameAt = receivedAt.toISOString()
  state.receivedFrames += 1
  try {
    const records = parseSerialFrame(line, {
      nodeCode: config.serial.nodeCode,
      nodeName: config.serial.nodeName,
      sourceDevice: config.serial.sourceDevice,
    }, receivedAt)
    if (records.length > 1 && records.every(isCompleteSerialRecord)) {
      queueIngest(records, 'serial.sensor.batch.ingest.failed')
    } else {
      records.forEach(recordAccumulator.accept)
    }
    return records
  } catch (error) {
    state.rejectedFrames += 1
    state.lastError = error.message
    logger.warn('serial.sensor.frame.rejected', { message: error.message })
    return []
  }
}

const consumeChunk = (chunk) => {
  buffer += decoder.decode(chunk, { stream: true })
  if (buffer.length > MAX_BUFFER_LENGTH) {
    buffer = ''
    state.rejectedFrames += 1
    state.lastError = '串口接收缓冲区超过 64KB，已清空'
    return
  }

  const lines = buffer.split(/\r?\n/)
  buffer = lines.pop() || ''
  lines.filter((line) => line.trim()).forEach((line) => {
    if (line.trim() === '__SERIAL_CONNECTED__') {
      state.connected = true
      state.lastConnectedAt = new Date().toISOString()
      state.lastError = null
      logger.info('serial.sensor.connected', {
        portPath: config.serial.portPath,
        baudRate: config.serial.baudRate,
      })
      return
    }
    void processSerialFrame(line)
  })
}

const openSerialPort = async () => {
  if (stopped || opening || readerProcess) return
  opening = true

  try {
    const parity = config.serial.parity.charAt(0).toUpperCase() + config.serial.parity.slice(1)
    const child = spawn('powershell.exe', [
      '-NoProfile',
      '-NonInteractive',
      '-ExecutionPolicy',
      'Bypass',
      '-File',
      readerScript,
      '-PortName',
      config.serial.portPath,
      '-BaudRate',
      String(config.serial.baudRate),
      '-DataBits',
      String(config.serial.dataBits),
      '-StopBits',
      String(config.serial.stopBits),
      '-Parity',
      parity,
    ], {
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    readerProcess = child
    child.stdout.on('data', consumeChunk)
    child.stderr.on('data', (chunk) => {
      const message = chunk.toString('utf8').trim()
      if (message) state.lastError = message
    })
    child.on('error', (error) => {
      state.lastError = error.message
      logger.warn('serial.sensor.port.error', { message: error.message })
    })
    child.on('close', (code) => {
      readerProcess = null
      state.connected = false
      if (!stopped && code !== 0 && !state.lastError) {
        state.lastError = `串口读取进程退出，代码 ${code}`
      }
      if (!stopped) scheduleReconnect()
    })
  } catch (error) {
    state.connected = false
    state.lastError = error.message
    logger.warn('serial.sensor.connect.failed', {
      portPath: config.serial.portPath,
      message: error.message,
    })
    scheduleReconnect()
  } finally {
    opening = false
  }
}

export const serialSensorService = {
  start() {
    if (!state.enabled || state.running) return
    stopped = false
    state.running = true
    void openSerialPort()
  },
  async stop() {
    stopped = true
    state.running = false
    state.connected = false
    if (reconnectTimer) clearTimeout(reconnectTimer)
    reconnectTimer = null
    recordAccumulator.stop()
    await ingestQueue
    if (readerProcess) {
      const child = readerProcess
      readerProcess = null
      child.kill()
    }
  },
  getStatus() {
    return { ...state }
  },
}

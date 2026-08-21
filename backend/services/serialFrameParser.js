const FIELD_ALIASES = Object.freeze({
  nodecode: 'nodeCode',
  devicecode: 'nodeCode',
  sensorcode: 'nodeCode',
  nodename: 'nodeName',
  devicename: 'nodeName',
  sensorname: 'nodeName',
  deviceid: 'deviceId',
  sensorid: 'deviceId',
  gatewayid: 'deviceId',
  sourcedevice: 'deviceId',
  eventid: 'eventId',
  messageid: 'eventId',
  timestamp: 'recordedAt',
  recordedat: 'recordedAt',
  datetime: 'recordedAt',
  time: 'recordedAt',
  t: 'temperature',
  temp: 'temperature',
  temperature: 'temperature',
  airtemp: 'temperature',
  airtemperature: 'temperature',
  canopytemp: 'temperature',
  canopytemperature: 'temperature',
  leaftemp: 'temperature',
  leaftemperature: 'temperature',
  h: 'humidity',
  hum: 'humidity',
  humidity: 'humidity',
  airhum: 'humidity',
  airhumidity: 'humidity',
  canopyhum: 'humidity',
  canopyhumidity: 'humidity',
  co2: 'co2',
  carbondioxide: 'co2',
  o2: 'o2',
  oxygen: 'o2',
  lux: 'illumination',
  light: 'illumination',
  illumination: 'illumination',
  lightintensity: 'illumination',
  soil: 'soilMoisture',
  soilhum: 'soilMoisture',
  soilhumidity: 'soilMoisture',
  soilmoisture: 'soilMoisture',
  sm: 'soilMoisture',
  rootsoil: 'soilMoisture',
  rootmoisture: 'soilMoisture',
  rootsoilmoisture: 'soilMoisture',
  rain: 'rainfall',
  rainfall: 'rainfall',
  wind: 'windSpeed',
  windspeed: 'windSpeed',
})

const METRIC_FIELDS = new Set([
  'temperature',
  'humidity',
  'co2',
  'o2',
  'illumination',
  'soilMoisture',
  'rainfall',
  'windSpeed',
])

const normalizeKey = (value) => String(value || '').toLowerCase().replace(/[^a-z0-9]/g, '')

const pickFirst = (source, keys) => {
  for (const key of keys) {
    if (source?.[key] !== undefined && source?.[key] !== null && source?.[key] !== '') {
      return source[key]
    }
  }
  return undefined
}

const normalizeFlatRecord = (source = {}) => {
  const normalized = {}
  for (const [key, value] of Object.entries(source)) {
    const targetKey = FIELD_ALIASES[normalizeKey(key)]
    if (!targetKey) continue
    normalized[targetKey] = METRIC_FIELDS.has(targetKey) ? Number(value) : value
  }
  return normalized
}

const flattenStructuredRecord = (source = {}) => {
  const payload = source?.data && !Array.isArray(source.data) && typeof source.data === 'object'
    ? { ...source, ...source.data }
    : source
  const canopy = pickFirst(payload, ['canopy', 'crown', 'leaf', 'treeCanopy'])
  const root = pickFirst(payload, ['root', 'rootZone', 'rhizosphere'])
  const flat = {
    ...normalizeFlatRecord(payload),
    ...(canopy && typeof canopy === 'object' ? normalizeFlatRecord(canopy) : {}),
  }

  if (root && typeof root === 'object') {
    const rootFields = normalizeFlatRecord(root)
    const rootMoisture = rootFields.soilMoisture ?? pickFirst(root, ['moisture', 'humidity', 'waterContent'])
    if (rootMoisture !== undefined) flat.soilMoisture = Number(rootMoisture)
  }

  return flat
}

const parseKeyValueFrame = (line) => {
  const record = {}
  const pattern = /([A-Za-z][A-Za-z0-9_.-]*)\s*[:=]\s*("[^"]*"|'[^']*'|-?\d+(?:\.\d+)?|[A-Za-z0-9_.:+/-]+)/g
  let match

  while ((match = pattern.exec(line)) !== null) {
    const targetKey = FIELD_ALIASES[normalizeKey(match[1])]
    if (!targetKey) continue
    const rawValue = match[2].replace(/^['"]|['"]$/g, '')
    record[targetKey] = METRIC_FIELDS.has(targetKey) ? Number(rawValue) : rawValue
  }

  if (Object.keys(record).length === 0) {
    throw new Error('串口帧不是有效的 JSON 或键值数据')
  }
  return [record]
}

const withDefaults = (record, defaults, receivedAt) => ({
  nodeCode: defaults.nodeCode,
  nodeName: defaults.nodeName,
  deviceId: defaults.sourceDevice,
  recordedAt: receivedAt.toISOString(),
  ...record,
})

export const parseSerialFrame = (frame, defaults = {}, receivedAt = new Date()) => {
  const line = String(frame || '').replace(/^\uFEFF/, '').trim()
  if (!line) return []

  let records
  if (line.startsWith('{') || line.startsWith('[')) {
    let payload
    try {
      payload = JSON.parse(line)
    } catch {
      throw new Error('串口 JSON 帧格式无效')
    }

    const sourceRecords = Array.isArray(payload)
      ? payload
      : Array.isArray(payload?.records)
        ? payload.records
        : [payload]
    records = sourceRecords.map(flattenStructuredRecord)
  } else {
    records = parseKeyValueFrame(line)
  }

  return records.map((record, index) => withDefaults(
    record,
    defaults,
    new Date(receivedAt.getTime() + index)
  ))
}

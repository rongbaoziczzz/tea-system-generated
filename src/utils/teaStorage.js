import { STORAGE_KEYS as APP_STORAGE_KEYS } from '@/constants/storageKeys'
import {
    SENSOR_LIMITS,
    getAbnormalSensorFields,
    isSensorRecordAnomaly
} from '../../shared/sensorRules'

export const STORAGE_KEYS = {
    RECENT_HISTORY: APP_STORAGE_KEYS.HISTORY,
    TOTAL_COUNT: APP_STORAGE_KEYS.TOTAL_COUNT,
    DAILY_SAMPLE_STAT: APP_STORAGE_KEYS.DAILY_SAMPLE_STAT,
    DAILY_ALARM_STAT: APP_STORAGE_KEYS.DAILY_ALARM_STAT,
    LAST_RECORD_KEY: APP_STORAGE_KEYS.LAST_RECORD_KEY
};

export const RECENT_RECORD_LIMIT = 200;
export const DAILY_STAT_RETAIN_DAYS = 31;

export { SENSOR_LIMITS };

/**
 * @typedef {Object} RawTeaRecord
 * @property {number|string} [temp]
 * @property {number|string} [temperature]
 * @property {number|string} [hum]
 * @property {number|string} [humidity]
 * @property {number|string} [light]
 * @property {number|string} [illumination]
 * @property {number|string} [lux]
 * @property {number|string} [soilHum]
 * @property {number|string} [soilHumidity]
 * @property {number|string} [soil_moisture]
 * @property {number|string} [soil]
 * @property {string|number|Date} [time]
 * @property {string|number|Date} [timestamp]
 * @property {string|number|Date} [date]
 * @property {string|number|Date} [datetime]
 * @property {string|number|Date} [createdAt]
 * @property {string|number|Date} [updatedAt]
 * @property {string|number|Date} [采样日期]
 * @property {string|number|Date} [记录时间]
 * @property {any} [key]
 */

/** @typedef {{ temp: number, hum: number, light: number, soil: number, timestamp: string }} NormalizedTeaRecord */

/** @typedef {Record<string, number>} DailyStat */

/** @param {number|string} value */
export const pad2 = (value) => String(value).padStart(2, '0');

/**
 * @template T
 * @param {string|null} value
 * @param {T} fallback
 * @returns {T}
 */
export const safeParse = (value, fallback) => {
    try {
        return value ? JSON.parse(value) : fallback;
    } catch (error) {
        console.warn('JSON 解析失败:', error);
        return fallback;
    }
};

/** @param {unknown} value @param {number} [fallback] */
export const toNumber = (value, fallback = NaN) => {
    const num = Number(value);
    return Number.isFinite(num) ? num : fallback;
};

/** @param {Date|string|number} [input] */
export const formatDayKey = (input = new Date()) => {
    const d = input instanceof Date ? input : new Date(input);
    if (Number.isNaN(d.getTime())) {
        const now = new Date();
        return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
    }
    return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
};

/** @param {RawTeaRecord|null|undefined} item */
export const getTimestamp = (item) => {
    if (!item || typeof item !== 'object') return NaN;

    const raw =
        item.time ||
        item.timestamp ||
        item.date ||
        item.datetime ||
        item.createdAt ||
        item.updatedAt ||
        item.采样日期 ||
        item.记录时间;

    if (!raw) return NaN;

    const ts = new Date(raw).getTime();
    return Number.isFinite(ts) ? ts : NaN;
};

/** @param {RawTeaRecord} [item] @returns {NormalizedTeaRecord} */
export const normalizeRecord = (item = {}) => {
    const ts = getTimestamp(item);
    const isoTime = Number.isFinite(ts) ? new Date(ts).toISOString() : new Date().toISOString();

    return {
        temp: toNumber(item.temp ?? item.temperature),
        hum: toNumber(item.hum ?? item.humidity),
        light: toNumber(item.light ?? item.illumination ?? item.lux),
        soil: toNumber(
            item.soilHum ?? item.soilHumidity ?? item.soil_moisture ?? item.soil
        ),
        timestamp: isoTime
    };
};

/** @param {Record<string, unknown>} record @param {typeof SENSOR_LIMITS} [limits] */
export const isAbnormalRecord = (record, limits = SENSOR_LIMITS) => {
    return isSensorRecordAnomaly(record, limits);
};

/** @param {Record<string, unknown>} record @param {typeof SENSOR_LIMITS} [limits] */
export const getAbnormalFields = (record, limits = SENSOR_LIMITS) => {
    return getAbnormalSensorFields(record, limits);
};

/** @param {NormalizedTeaRecord} record */
export const buildRecordKey = (record) => {
    return [
        record.timestamp,
        record.temp,
        record.hum,
        record.light,
        record.soil
    ].join('|');
};

/** @param {DailyStat} statObj @param {number} [keepDays] @returns {DailyStat} */
const trimDailyStat = (statObj, keepDays = DAILY_STAT_RETAIN_DAYS) => {
    const keys = Object.keys(statObj).sort();
    const retainedKeys = keys.slice(-keepDays);
    const result = {};
    retainedKeys.forEach((key) => {
        result[key] = Number(statObj[key] || 0);
    });
    return result;
};

const emitTeaDataUpdated = () => {
    if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('tea-data-updated'));
    }
};

/** @returns {RawTeaRecord[]} */
export const readRecentTeaHistory = () => {
    return safeParse(localStorage.getItem(STORAGE_KEYS.RECENT_HISTORY), /** @type {RawTeaRecord[]} */ ([]));
};

/** @returns {DailyStat} */
export const readDailySampleStat = () => {
    return safeParse(localStorage.getItem(STORAGE_KEYS.DAILY_SAMPLE_STAT), /** @type {DailyStat} */ ({}));
};

/** @returns {DailyStat} */
export const readDailyAlarmStat = () => {
    return safeParse(localStorage.getItem(STORAGE_KEYS.DAILY_ALARM_STAT), /** @type {DailyStat} */ ({}));
};

export const getTeaTotalCount = () => {
    const raw = Number(localStorage.getItem(STORAGE_KEYS.TOTAL_COUNT) || '0');
    if (Number.isFinite(raw) && raw >= 0) return raw;
    return readRecentTeaHistory().length;
};

export const getTodayAlarmCount = () => {
    const todayKey = formatDayKey(new Date());
    const stat = readDailyAlarmStat();
    return Number(stat[todayKey] || 0);
};

/** @param {RawTeaRecord[]} [history] @returns {RawTeaRecord|null} */
export const getLatestRecord = (history = []) => {
    if (!Array.isArray(history) || history.length === 0) return null;

    const withTime = history
        .map((item) => ({ item, ts: getTimestamp(item) }))
        .filter((entry) => Number.isFinite(entry.ts));

    if (withTime.length > 0) {
        withTime.sort((a, b) => b.ts - a.ts);
        return withTime[0].item;
    }

    return history[history.length - 1] || null;
};

export const buildLastNDaysSeries = (days = 7, baseDate = new Date()) => {
    const stat = readDailySampleStat();
    const labels = [];
    const values = [];

    for (let i = days - 1; i >= 0; i -= 1) {
        const d = new Date(baseDate);
        d.setDate(baseDate.getDate() - i);

        const key = formatDayKey(d);
        const label = `${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;

        labels.push(label);
        values.push(Number(stat[key] || 0));
    }

    return { labels, values };
};

export const readTeaDashboardData = () => {
    const recentHistory = readRecentTeaHistory();
    const latestRaw = getLatestRecord(recentHistory);

    return {
        recentHistory,
        latestRecord: latestRaw ? normalizeRecord(latestRaw) : null,
        totalCount: getTeaTotalCount(),
        todayAlarmCount: getTodayAlarmCount(),
        last7Days: buildLastNDaysSeries(7)
    };
};

/**
 * @param {RawTeaRecord} rawRecord
 * @param {{ recentLimit?: number, retainDays?: number }} [options]
 * @returns {false|NormalizedTeaRecord}
 */
export const appendTeaSampleRecord = (
    rawRecord,
    {
        recentLimit = RECENT_RECORD_LIMIT,
        retainDays = DAILY_STAT_RETAIN_DAYS
    } = {}
) => {
    const record = normalizeRecord(rawRecord);
    const recordKey = buildRecordKey(record);

    const lastKey = localStorage.getItem(STORAGE_KEYS.LAST_RECORD_KEY);
    if (lastKey === recordKey) {
        return false;
    }

    // 1. 最近记录窗口
    const history = readRecentTeaHistory();
    history.push(record);
    const recentHistory = history.slice(-recentLimit);
    localStorage.setItem(STORAGE_KEYS.RECENT_HISTORY, JSON.stringify(recentHistory));

    // 2. 累计总数
    const oldTotal = getTeaTotalCount();
    const nextTotal = Number.isFinite(oldTotal) ? oldTotal + 1 : 1;
    localStorage.setItem(STORAGE_KEYS.TOTAL_COUNT, String(nextTotal));

    // 3. 每日采样统计
    const dayKey = formatDayKey(record.timestamp);
    const sampleStat = readDailySampleStat();
    sampleStat[dayKey] = Number(sampleStat[dayKey] || 0) + 1;
    localStorage.setItem(
        STORAGE_KEYS.DAILY_SAMPLE_STAT,
        JSON.stringify(trimDailyStat(sampleStat, retainDays))
    );

    // 4. 每日异常统计
    const alarmStat = readDailyAlarmStat();
    if (isAbnormalRecord(record)) {
        alarmStat[dayKey] = Number(alarmStat[dayKey] || 0) + 1;
    } else if (!(dayKey in alarmStat)) {
        alarmStat[dayKey] = Number(alarmStat[dayKey] || 0);
    }
    localStorage.setItem(
        STORAGE_KEYS.DAILY_ALARM_STAT,
        JSON.stringify(trimDailyStat(alarmStat, retainDays))
    );

    localStorage.setItem(STORAGE_KEYS.LAST_RECORD_KEY, recordKey);

    emitTeaDataUpdated();
    return record;
};

export const initTeaStatsFromHistory = () => {
    const history = readRecentTeaHistory();

    const totalRaw = localStorage.getItem(STORAGE_KEYS.TOTAL_COUNT);
    const sampleRaw = localStorage.getItem(STORAGE_KEYS.DAILY_SAMPLE_STAT);
    const alarmRaw = localStorage.getItem(STORAGE_KEYS.DAILY_ALARM_STAT);

    const needInitTotal = !totalRaw;
    const needInitSample = !sampleRaw;
    const needInitAlarm = !alarmRaw;

    if (!needInitTotal && !needInitSample && !needInitAlarm) {
        return;
    }

    let total = 0;
    const sampleStat = {};
    const alarmStat = {};

    if (Array.isArray(history)) {
        history.forEach((item) => {
            const record = normalizeRecord(item);
            const dayKey = formatDayKey(record.timestamp);

            total += 1;
            sampleStat[dayKey] = Number(sampleStat[dayKey] || 0) + 1;

            if (isAbnormalRecord(record)) {
                alarmStat[dayKey] = Number(alarmStat[dayKey] || 0) + 1;
            }
        });
    }

    if (needInitTotal) {
        localStorage.setItem(STORAGE_KEYS.TOTAL_COUNT, String(total));
    }

    if (needInitSample) {
        localStorage.setItem(
            STORAGE_KEYS.DAILY_SAMPLE_STAT,
            JSON.stringify(trimDailyStat(sampleStat, DAILY_STAT_RETAIN_DAYS))
        );
    }

    if (needInitAlarm) {
        localStorage.setItem(
            STORAGE_KEYS.DAILY_ALARM_STAT,
            JSON.stringify(trimDailyStat(alarmStat, DAILY_STAT_RETAIN_DAYS))
        );
    }

    emitTeaDataUpdated();
};

export const resetTeaStorage = () => {
    Object.values(STORAGE_KEYS).forEach((key) => {
        localStorage.removeItem(key);
    });
    emitTeaDataUpdated();
};

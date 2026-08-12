import assert from 'node:assert/strict'
import test from 'node:test'
import { createHistoryCollectorScheduler } from '../services/historyCollectorScheduler.js'

const silentLogger = {
  info() {},
  error() {},
}

test('history collector stays disabled when no interval is configured', () => {
  const scheduler = createHistoryCollectorScheduler({
    collect: async () => ({ inserted: 1 }),
    intervalMs: 0,
    log: silentLogger,
  })
  assert.equal(scheduler.start(), false)
  assert.equal(scheduler.getStatus().enabled, false)
})

test('history collector records success and blocks overlapping runs', async () => {
  let finishCollection
  const collect = () => new Promise((resolve) => {
    finishCollection = resolve
  })
  const scheduler = createHistoryCollectorScheduler({ collect, intervalMs: 60_000, log: silentLogger })

  const firstRun = scheduler.runNow()
  await Promise.resolve()
  const overlappingRun = await scheduler.runNow()
  assert.equal(overlappingRun.skipped, true)

  finishCollection({ inserted: 2, deduplicated: 1 })
  const result = await firstRun
  assert.equal(result.ok, true)
  assert.equal(scheduler.getStatus().lastCount, 2)
  assert.equal(scheduler.getStatus().skippedRuns, 1)
})

test('history collector exposes failures without creating unhandled rejections', async () => {
  const scheduler = createHistoryCollectorScheduler({
    collect: async () => { throw new Error('sensor offline') },
    intervalMs: 60_000,
    log: silentLogger,
  })
  const result = await scheduler.runNow()
  assert.equal(result.ok, false)
  assert.equal(scheduler.getStatus().lastError, 'sensor offline')
})

test('history collector waits for an active run during shutdown', async () => {
  let finishCollection
  const scheduler = createHistoryCollectorScheduler({
    collect: () => new Promise((resolve) => { finishCollection = resolve }),
    intervalMs: 60_000,
    log: silentLogger,
  })
  const run = scheduler.runNow()
  let stopped = false
  const stop = scheduler.stop({ timeoutMs: 1000 }).then(() => { stopped = true })
  await Promise.resolve()
  assert.equal(stopped, false)
  finishCollection({ inserted: 1 })
  await Promise.all([run, stop])
  assert.equal(stopped, true)
})

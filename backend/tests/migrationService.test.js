import assert from 'node:assert/strict'
import test from 'node:test'
import { migrationEffectsExist } from '../services/migrationService.js'

test('migration reconciliation recognizes already-applied schema changes', async () => {
  const responses = [
    [[{ present: 1 }]],
    [[{ hasColumn: 1, hasIndex: 1 }]],
    [[{ present: 1 }]],
    [[{ present: 1 }]],
    [[{ present: 1 }]],
  ]
  const executor = {
    async query() {
      return responses.shift()
    },
  }

  assert.equal(
    await migrationEffectsExist(executor, '001_history_source_recorded_index.sql'),
    true
  )
  assert.equal(await migrationEffectsExist(executor, '002_history_ingest_key.sql'), true)
  assert.equal(await migrationEffectsExist(executor, '003_device_commands.sql'), true)
  assert.equal(await migrationEffectsExist(executor, '004_history_o2_metric.sql'), true)
  assert.equal(await migrationEffectsExist(executor, '005_history_soil_metric.sql'), true)
  assert.equal(await migrationEffectsExist(executor, '999_unknown.sql'), false)
})

test('partial migration effects are not treated as complete', async () => {
  const executor = {
    async query() {
      return [[{ hasColumn: 1, hasIndex: 0 }]]
    },
  }

  assert.equal(await migrationEffectsExist(executor, '002_history_ingest_key.sql'), false)
})

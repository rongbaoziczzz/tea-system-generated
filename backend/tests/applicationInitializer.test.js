import assert from 'node:assert/strict'
import test from 'node:test'
import { initializeApplication } from '../services/applicationInitializer.js'

test('application initialization runs every startup stage exactly once in dependency order', async () => {
  const calls = []
  const stage = (name, result) => async () => {
    calls.push(name)
    return result
  }
  const database = {
    async query(sql) {
      calls.push(`database:${sql}`)
    },
  }

  const result = await initializeApplication({
    database,
    ensureMigrationSchema: stage('migration-schema'),
    initializeUserAuth: stage('user-auth'),
    ensureHistorySchema: stage('history-schema'),
    ensureBusinessStateSchema: stage('business-schema'),
    ensureDeviceSchema: stage('device-schema'),
    runMigrations: stage('migrations', { applied: [], pending: 0 }),
  })

  assert.deepEqual(calls.slice(0, 2), ['database:SELECT 1', 'migration-schema'])
  assert.deepEqual(new Set(calls.slice(2, 5)), new Set([
    'user-auth',
    'history-schema',
    'business-schema',
  ]))
  assert.deepEqual(calls.slice(5), ['device-schema', 'migrations'])
  assert.equal(calls.length, 7)
  assert.deepEqual(result, { applied: [], pending: 0 })
})


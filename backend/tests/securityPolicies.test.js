import assert from 'node:assert/strict'
import test from 'node:test'
import path from 'node:path'
import { requireAnyRole } from '../middleware/auth.js'
import { isPathInside } from '../services/fusionService.js'
import { validateBusinessState } from '../services/businessStateService.js'

test('role middleware allows only configured roles', () => {
  const middleware = requireAnyRole('admin', 'researcher')
  let nextCalled = false
  const response = {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code
      return this
    },
    json(body) {
      this.body = body
      return this
    },
  }

  middleware({ currentUser: { role: 'visitor' } }, response, () => {
    nextCalled = true
  })
  assert.equal(nextCalled, false)
  assert.equal(response.statusCode, 403)

  middleware({ currentUser: { role: 'admin' } }, response, () => {
    nextCalled = true
  })
  assert.equal(nextCalled, true)
})

test('fusion path policy rejects siblings and accepts descendants', () => {
  const root = path.resolve('fusion-root')
  assert.equal(isPathInside(root, path.join(root, 'batch-01')), true)
  assert.equal(isPathInside(root, path.resolve('other-root')), false)
})

test('business state validation rejects incomplete payloads', () => {
  assert.throws(() => validateBusinessState({ plans: [] }), /workOrders/)
})

const createCompleteBusinessState = () => ({
  plans: [],
  workOrders: [],
  strategies: [],
  bases: [],
  utilizationStats: [],
  utilizationProjects: [],
  economicsSegments: [],
  knowledgeItems: [],
})

test('business state validation accepts a complete payload', () => {
  const state = createCompleteBusinessState()
  assert.equal(validateBusinessState(state), JSON.stringify(state))
})

test('business state validation rejects oversized payloads', () => {
  const state = createCompleteBusinessState()
  state.metadata = 'x'.repeat(241 * 1024)
  assert.throws(() => validateBusinessState(state), /最大容量/)
})

test('business state validation rejects circular payloads', () => {
  const state = createCompleteBusinessState()
  state.self = state
  assert.throws(() => validateBusinessState(state), /可序列化/)
})

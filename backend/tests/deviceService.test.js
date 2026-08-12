import assert from 'node:assert/strict'
import test from 'node:test'
import { resolveHeartbeatStatus, validateDevicePayload } from '../services/deviceService.js'
import { validateDeviceCommand } from '../services/deviceCommandService.js'

test('device validation normalizes identifiers and requires operational fields', () => {
  const device = validateDevicePayload({ id: 201, name: '节点 01', deviceRole: '采集节点' })
  assert.deepEqual(device, { id: '201', name: '节点 01', deviceRole: '采集节点' })
  assert.throws(() => validateDevicePayload({ id: 'x', name: '节点' }), /设备角色/)
})

test('device validation rejects oversized or unserializable payloads', () => {
  assert.throws(
    () => validateDevicePayload({ id: 'x', name: '节点', deviceRole: '采集节点', data: 'x'.repeat(129 * 1024) }),
    /最大容量/
  )
  const circular = { id: 'x', name: '节点', deviceRole: '采集节点' }
  circular.self = circular
  assert.throws(() => validateDevicePayload(circular), /可序列化/)
})

test('device command validation rejects empty and oversized commands', () => {
  assert.equal(validateDeviceCommand('  restart  '), 'restart')
  assert.throws(() => validateDeviceCommand(''), /不能为空/)
  assert.throws(() => validateDeviceCommand('x'.repeat(257)), /256/)
})

test('heartbeat synchronization derives online state without overriding maintenance', () => {
  const now = Date.parse('2026-08-04T08:00:00.000Z')
  assert.equal(resolveHeartbeatStatus({ status: 'Online', lastHeartbeatAt: '2026-08-04T07:59:00.000Z' }, now, 300), 'Online')
  assert.equal(resolveHeartbeatStatus({ status: 'Online', lastHeartbeatAt: '2026-08-04T07:50:00.000Z' }, now, 300), 'Offline')
  assert.equal(resolveHeartbeatStatus({ status: 'Maintenance', lastHeartbeatAt: '2026-08-01T00:00:00.000Z' }, now, 300), 'Maintenance')
})

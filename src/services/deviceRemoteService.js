import { http, unwrapResponse } from '@/api/http'
import { normalizeDevice } from './deviceWorkspace'

const normalizeList = (value) =>
  (Array.isArray(value) ? value : []).map((item, index) => normalizeDevice(item, index))

export const remoteDeviceService = {
  async getList() {
    const response = await http.get('/devices')
    return normalizeList(unwrapResponse(response))
  },

  async getRealtime(id) {
    const response = await http.get(`/devices/${id}/realtime`)
    return normalizeDevice(unwrapResponse(response))
  },

  async getHistory(device) {
    const response = await http.get(`/devices/${device.id}/history`)
    return unwrapResponse(response) || []
  },

  async create(payload) {
    const response = await http.post('/devices', payload)
    return normalizeDevice(unwrapResponse(response))
  },

  async remove(id) {
    const response = await http.delete(`/devices/${id}`)
    return unwrapResponse(response)
  },

  async restart(id) {
    const response = await http.post(`/devices/${id}/restart`)
    return unwrapResponse(response)
  },

  async sendCommand(id, command) {
    const response = await http.post(`/devices/${id}/commands`, { command })
    return unwrapResponse(response)
  },

  async sync() {
    const response = await http.post('/devices/sync')
    return normalizeList(unwrapResponse(response))
  },
}

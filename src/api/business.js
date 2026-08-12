import { http, unwrapResponse } from './http'

export const getBusinessState = async () => {
  const response = await http.get('/business/state')
  return unwrapResponse(response)
}

export const saveBusinessState = async (state, expectedVersion) => {
  const response = await http.put('/business/state', { state, expectedVersion })
  return unwrapResponse(response)
}

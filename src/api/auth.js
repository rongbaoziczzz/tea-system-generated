import { http, unwrapResponse } from './http'

export const loginAccount = async (payload) => {
  const res = await http.post('/auth/login', payload)
  return unwrapResponse(res)
}

export const registerAccount = async (payload) => {
  const res = await http.post('/auth/register', payload)
  return unwrapResponse(res)
}

export const logoutAccount = async () => {
  const res = await http.post('/auth/logout')
  return unwrapResponse(res)
}

export const getCurrentAccount = async () => {
  const res = await http.get('/auth/me')
  return unwrapResponse(res)
}

export const updateMyProfile = async (payload) => {
  const res = await http.put('/auth/profile', payload)
  return unwrapResponse(res)
}

export const getUserList = async () => {
  const res = await http.get('/auth/users')
  return unwrapResponse(res)
}

export const updateManagedUser = async (id, payload) => {
  const res = await http.put(`/auth/users/${id}`, payload)
  return unwrapResponse(res)
}

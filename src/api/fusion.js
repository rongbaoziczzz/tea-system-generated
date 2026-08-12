import { http, unwrapResponse } from './http'

export const listFusionFiles = async (dir) => {
  const res = await http.get('/fusion/files', {
    params: dir ? { dir } : {},
  })
  return unwrapResponse(res)
}

export const fetchFusionFileBlobUrl = async (dir, name) => {
  const response = await http.get('/fusion/file', {
    params: { ...(dir ? { dir } : {}), name },
    responseType: 'blob',
  })
  return URL.createObjectURL(response.data)
}

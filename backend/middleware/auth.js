import { getUserByToken } from '../services/userService.js'

const getBearerToken = (req) => {
  const header = String(req.headers.authorization || '')
  if (!header.startsWith('Bearer ')) return ''
  return header.slice('Bearer '.length).trim()
}

export const requireAuth = async (req, res, next) => {
  try {
    const token = getBearerToken(req)
    if (!token) {
      res.status(401).json({ code: 401, message: '未登录或登录已失效', requestId: req.requestId })
      return
    }

    const user = await getUserByToken(token)
    if (!user) {
      res.status(401).json({ code: 401, message: '未登录或登录已失效', requestId: req.requestId })
      return
    }

    req.authToken = token
    req.currentUser = user
    next()
  } catch (error) {
    next(error)
  }
}

export const requireAnyRole = (...roles) => {
  const allowedRoles = new Set(roles.flat().filter(Boolean))

  return (req, res, next) => {
    if (!allowedRoles.has(req.currentUser?.role)) {
      res.status(403).json({ code: 403, message: '当前账号无权执行该操作', requestId: req.requestId })
      return
    }

    next()
  }
}

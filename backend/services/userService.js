import crypto from 'crypto'
import { promisify } from 'node:util'
import { db } from '../db.js'
import { config } from '../config.js'
import {
  AuthenticationError,
  AuthorizationError,
  ConflictError,
  NotFoundError,
  RequestValidationError,
} from '../errors.js'

export const USER_ROLE_ADMIN = 'admin'
export const USER_ROLE_RESEARCHER = 'researcher'
export const USER_ROLE_VISITOR = 'visitor'

const ALLOWED_ROLES = new Set([
  USER_ROLE_ADMIN,
  USER_ROLE_RESEARCHER,
  USER_ROLE_VISITOR,
])

const ACTIVE_STATUS = 'active'
const DISABLED_STATUS = 'disabled'
const ALLOWED_STATUS = new Set([ACTIVE_STATUS, DISABLED_STATUS])

const SESSION_EXPIRE_DAYS = config.auth.sessionExpireDays
const ADMIN_USERNAME = config.defaultAdmin.username
const ADMIN_PASSWORD = config.defaultAdmin.password
const ADMIN_NAME = config.defaultAdmin.name
const ADMIN_EMAIL = config.defaultAdmin.email
const ADMIN_PHONE = config.defaultAdmin.phone
const pbkdf2 = promisify(crypto.pbkdf2)

const normalizeRole = (value, fallback = USER_ROLE_VISITOR) => {
  const normalized = String(value || '').trim().toLowerCase()
  return ALLOWED_ROLES.has(normalized) ? normalized : fallback
}

const normalizeStatus = (value, fallback = ACTIVE_STATUS) => {
  const normalized = String(value || '').trim().toLowerCase()
  return ALLOWED_STATUS.has(normalized) ? normalized : fallback
}

const sanitizeUser = (row = {}) => ({
  id: row.id,
  username: row.username,
  name: row.name,
  role: row.role,
  phone: row.phone,
  email: row.email,
  status: row.status,
  createdAt: row.createdAt || row.created_at || null,
  updatedAt: row.updatedAt || row.updated_at || null,
})

const hashValue = (value) => crypto.createHash('sha256').update(String(value)).digest('hex')

const hashPassword = async (plainText) => {
  const salt = crypto.randomBytes(16).toString('hex')
  const iterations = 120000
  const derivedKey = await pbkdf2(String(plainText), salt, iterations, 32, 'sha256')
  const digest = derivedKey.toString('hex')
  return `pbkdf2$${iterations}$${salt}$${digest}`
}

const verifyPassword = async (plainText, storedHash) => {
  const normalized = String(storedHash || '')
  const [scheme, iterationsRaw, salt, digest] = normalized.split('$')
  if (scheme !== 'pbkdf2' || !iterationsRaw || !salt || !digest) return false

  const iterations = Number(iterationsRaw)
  if (!Number.isFinite(iterations) || iterations < 10000) return false

  const calculated = await pbkdf2(String(plainText), salt, iterations, 32, 'sha256')
  const storedDigest = Buffer.from(digest, 'hex')
  return storedDigest.length === calculated.length && crypto.timingSafeEqual(calculated, storedDigest)
}

const buildSessionExpiry = () => {
  const expireAt = new Date()
  expireAt.setDate(expireAt.getDate() + SESSION_EXPIRE_DAYS)
  return expireAt
}

const validateRegistrationPayload = (payload = {}) => {
  const username = String(payload.username || '').trim()
  const password = String(payload.password || '')
  const name = String(payload.name || '').trim()
  const phone = String(payload.phone || '').trim()
  const email = String(payload.email || '').trim()
  const role = USER_ROLE_VISITOR

  if (!username) throw new RequestValidationError('用户名不能为空')
  if (!/^[a-zA-Z0-9_]{4,24}$/.test(username)) {
    throw new RequestValidationError('用户名需为 4 到 24 位字母、数字或下划线')
  }
  if (password.length < 8) throw new RequestValidationError('密码至少需要 8 位')
  if (!name) throw new RequestValidationError('姓名不能为空')
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new RequestValidationError('邮箱格式不正确')
  }

  return { username, password, name, phone, email, role }
}

const findUserByUsername = async (username) => {
  const [rows] = await db.query(
    `
    SELECT
      id,
      username,
      password_hash AS passwordHash,
      name,
      role,
      phone,
      email,
      status,
      created_at AS createdAt,
      updated_at AS updatedAt
    FROM platform_users
    WHERE username = ?
    LIMIT 1
    `,
    [username]
  )

  return rows[0] || null
}

const findUserById = async (id) => {
  const [rows] = await db.query(
    `
    SELECT
      id,
      username,
      password_hash AS passwordHash,
      name,
      role,
      phone,
      email,
      status,
      created_at AS createdAt,
      updated_at AS updatedAt
    FROM platform_users
    WHERE id = ?
    LIMIT 1
    `,
    [id]
  )

  return rows[0] || null
}

const createSessionForUser = async (userId) => {
  const rawToken = crypto.randomBytes(32).toString('hex')
  const tokenHash = hashValue(rawToken)
  const expireAt = buildSessionExpiry()

  await db.query(
    `
    INSERT INTO platform_user_sessions (user_id, token_hash, expires_at)
    VALUES (?, ?, ?)
    `,
    [userId, tokenHash, expireAt]
  )

  return {
    token: rawToken,
    expiresAt: expireAt.toISOString(),
  }
}

export const ensureUserSchema = async () => {
  await db.query(`
    CREATE TABLE IF NOT EXISTS platform_users (
      id BIGINT PRIMARY KEY AUTO_INCREMENT,
      username VARCHAR(64) NOT NULL UNIQUE,
      password_hash VARCHAR(255) NOT NULL,
      name VARCHAR(64) NOT NULL,
      role VARCHAR(32) NOT NULL DEFAULT 'researcher',
      phone VARCHAR(32) NULL,
      email VARCHAR(128) NULL,
      status VARCHAR(16) NOT NULL DEFAULT 'active',
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      INDEX idx_platform_users_role (role),
      INDEX idx_platform_users_status (status)
    )
  `)

  await db.query(`
    CREATE TABLE IF NOT EXISTS platform_user_sessions (
      id BIGINT PRIMARY KEY AUTO_INCREMENT,
      user_id BIGINT NOT NULL,
      token_hash VARCHAR(128) NOT NULL UNIQUE,
      expires_at DATETIME NOT NULL,
      revoked_at DATETIME NULL,
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT fk_platform_user_sessions_user
        FOREIGN KEY (user_id) REFERENCES platform_users(id)
        ON DELETE CASCADE,
      INDEX idx_platform_user_sessions_user_id (user_id),
      INDEX idx_platform_user_sessions_expires_at (expires_at)
    )
  `)
}

export const ensureDefaultAdmin = async () => {
  const existingAdmin = await findUserByUsername(ADMIN_USERNAME)
  if (existingAdmin) return
  if (ADMIN_PASSWORD.length < 12) {
    throw new Error('首次启动前必须配置至少 12 位的 DEFAULT_ADMIN_PASSWORD')
  }

  await db.query(
    `
    INSERT INTO platform_users
    (username, password_hash, name, role, phone, email, status)
    VALUES (?, ?, ?, ?, ?, ?, ?)
    `,
    [
      ADMIN_USERNAME,
      await hashPassword(ADMIN_PASSWORD),
      ADMIN_NAME,
      USER_ROLE_ADMIN,
      ADMIN_PHONE,
      ADMIN_EMAIL,
      ACTIVE_STATUS,
    ]
  )
}

export const initializeUserAuth = async () => {
  await ensureUserSchema()
  await ensureDefaultAdmin()
}

export const registerUser = async (payload = {}) => {
  const input = validateRegistrationPayload(payload)
  const existingUser = await findUserByUsername(input.username)
  if (existingUser) throw new ConflictError('用户名已存在')

  const [result] = await db.query(
    `
    INSERT INTO platform_users
    (username, password_hash, name, role, phone, email, status)
    VALUES (?, ?, ?, ?, ?, ?, ?)
    `,
    [
      input.username,
      await hashPassword(input.password),
      input.name,
      normalizeRole(input.role, USER_ROLE_RESEARCHER),
      input.phone || null,
      input.email || null,
      ACTIVE_STATUS,
    ]
  )

  const createdUser = await findUserById(result.insertId)
  return sanitizeUser(createdUser)
}

export const loginUser = async ({ username, password } = {}) => {
  const normalizedUsername = String(username || '').trim()
  const normalizedPassword = String(password || '')

  if (!normalizedUsername || !normalizedPassword) {
    throw new RequestValidationError('用户名和密码不能为空')
  }

  const user = await findUserByUsername(normalizedUsername)
  if (!user || !(await verifyPassword(normalizedPassword, user.passwordHash))) {
    throw new AuthenticationError('用户名或密码错误')
  }

  if (normalizeStatus(user.status, ACTIVE_STATUS) !== ACTIVE_STATUS) {
    throw new AuthorizationError('该账号已被禁用')
  }

  const session = await createSessionForUser(user.id)

  return {
    token: session.token,
    expiresAt: session.expiresAt,
    user: sanitizeUser(user),
  }
}

export const getUserByToken = async (token) => {
  const normalizedToken = String(token || '').trim()
  if (!normalizedToken) return null

  const [rows] = await db.query(
    `
    SELECT
      u.id,
      u.username,
      u.name,
      u.role,
      u.phone,
      u.email,
      u.status,
      u.created_at AS createdAt,
      u.updated_at AS updatedAt
    FROM platform_user_sessions s
    INNER JOIN platform_users u ON u.id = s.user_id
    WHERE s.token_hash = ?
      AND s.revoked_at IS NULL
      AND s.expires_at > NOW()
    LIMIT 1
    `,
    [hashValue(normalizedToken)]
  )

  return rows[0] ? sanitizeUser(rows[0]) : null
}

export const revokeToken = async (token) => {
  const normalizedToken = String(token || '').trim()
  if (!normalizedToken) return

  await db.query(
    `
    UPDATE platform_user_sessions
    SET revoked_at = NOW()
    WHERE token_hash = ?
      AND revoked_at IS NULL
    `,
    [hashValue(normalizedToken)]
  )
}

export const updateOwnProfile = async (userId, payload = {}) => {
  const currentUser = await findUserById(userId)
  if (!currentUser) throw new NotFoundError('用户不存在')

  const name = String(payload.name ?? currentUser.name).trim()
  const phone = String(payload.phone ?? currentUser.phone ?? '').trim()
  const email = String(payload.email ?? currentUser.email ?? '').trim()

  if (!name) throw new RequestValidationError('姓名不能为空')
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new RequestValidationError('邮箱格式不正确')
  }

  await db.query(
    `
    UPDATE platform_users
    SET name = ?, phone = ?, email = ?
    WHERE id = ?
    `,
    [name, phone || null, email || null, userId]
  )

  const nextUser = await findUserById(userId)
  return sanitizeUser(nextUser)
}

export const listUsers = async () => {
  const [rows] = await db.query(
    `
    SELECT
      id,
      username,
      name,
      role,
      phone,
      email,
      status,
      created_at AS createdAt,
      updated_at AS updatedAt
    FROM platform_users
    ORDER BY created_at DESC, id DESC
    `
  )

  return rows.map((row) => sanitizeUser(row))
}

export const adminUpdateUser = async (operatorUserId, targetUserId, payload = {}) => {
  const targetId = Number(targetUserId)
  if (!Number.isFinite(targetId) || targetId <= 0) throw new NotFoundError('目标用户不存在')

  const targetUser = await findUserById(targetId)
  if (!targetUser) throw new NotFoundError('目标用户不存在')

  const name = String(payload.name ?? targetUser.name).trim()
  const phone = String(payload.phone ?? targetUser.phone ?? '').trim()
  const email = String(payload.email ?? targetUser.email ?? '').trim()
  const role = normalizeRole(payload.role, targetUser.role)
  const status = normalizeStatus(payload.status, targetUser.status)

  if (!name) throw new RequestValidationError('姓名不能为空')
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new RequestValidationError('邮箱格式不正确')
  }

  if (targetId === Number(operatorUserId)) {
    if (role !== targetUser.role) throw new RequestValidationError('不能修改自己的管理员角色')
    if (status !== targetUser.status) throw new RequestValidationError('不能修改自己的账号状态')
  }

  await db.query(
    `
    UPDATE platform_users
    SET name = ?, phone = ?, email = ?, role = ?, status = ?
    WHERE id = ?
    `,
    [name, phone || null, email || null, role, status, targetId]
  )

  const nextUser = await findUserById(targetId)
  return sanitizeUser(nextUser)
}

export const ROLE_ADMIN = 'admin'
export const ROLE_RESEARCHER = 'researcher'
export const ROLE_VISITOR = 'visitor'

export const ROLE_OPTIONS = [
  { label: '系统管理员', value: ROLE_ADMIN },
  { label: '研究人员', value: ROLE_RESEARCHER },
  { label: '游客', value: ROLE_VISITOR },
]

export const SELF_REGISTER_ROLE_OPTIONS = ROLE_OPTIONS.filter((item) => item.value !== ROLE_ADMIN)

export const ROLE_LABELS = ROLE_OPTIONS.reduce((result, item) => {
  result[item.value] = item.label
  return result
}, {})

export const USER_STATUS_OPTIONS = [
  { label: '正常', value: 'active' },
  { label: '停用', value: 'disabled' },
]

export const USER_STATUS_LABELS = USER_STATUS_OPTIONS.reduce((result, item) => {
  result[item.value] = item.label
  return result
}, {})

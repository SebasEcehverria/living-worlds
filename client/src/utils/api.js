const API_BASE = `${import.meta.env.BASE_URL}api`

export function apiFetch(path, options) {
  const normalizedPath = path.replace(/^\/?api(?=\/|$)/, '')
  const endpoint = normalizedPath.startsWith('/')
    ? normalizedPath
    : `/${normalizedPath}`

  return fetch(`${API_BASE}${endpoint}`, options)
}

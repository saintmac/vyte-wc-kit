import { isNgPending } from './ngReady.js'

/**
 * `prod` (or empty) → `https://api.vyte.in`, anything else → `https://api-<env>.vyte.in`.
 * Optional version suffix: `apiBaseUrl('dev', 'v2')` → `https://api-dev.vyte.in/v2`.
 */
export function apiBaseUrl(env: string | null | undefined = 'prod', version?: string): string {
  const e = (env ?? '').trim()
  const host = !e || e === 'prod' || isNgPending(e) ? 'https://api.vyte.in' : `https://api-${e}.vyte.in`
  return version ? `${host}/${version.replace(/^\/+/, '')}` : host
}

export class ApiError extends Error {
  readonly status: number
  readonly body: unknown
  readonly url: string

  constructor(status: number, url: string, body: unknown) {
    super(`Vyte API ${status} on ${url}`)
    this.name = 'ApiError'
    this.status = status
    this.url = url
    this.body = body
  }
}

export interface ApiFetchOptions extends Omit<RequestInit, 'body'> {
  env?: string
  version?: string
  /** sent as `Authorization: Bearer <token>` */
  token?: string
  query?: Record<string, string | number | boolean | null | undefined>
  /** serialized as JSON */
  body?: unknown
}

/** JSON request against the Vyte API. Throws `ApiError` on non-2xx responses. */
export async function apiFetch<T = unknown>(path: string, options: ApiFetchOptions = {}): Promise<T> {
  const { env, version, token, query, body, headers, ...init } = options
  const url = new URL(apiBaseUrl(env, version) + (path.startsWith('/') ? path : `/${path}`))
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== null) url.searchParams.set(key, String(value))
  }

  const h = new Headers(headers)
  h.set('Accept', 'application/json')
  if (body !== undefined) h.set('Content-Type', 'application/json')
  if (token) h.set('Authorization', `Bearer ${token}`)

  const response = await fetch(url.toString(), {
    ...init,
    headers: h,
    body: body === undefined ? undefined : JSON.stringify(body),
  })

  const text = await response.text()
  let data: unknown = undefined
  if (text) {
    try {
      data = JSON.parse(text)
    } catch {
      data = text
    }
  }
  if (!response.ok) throw new ApiError(response.status, url.toString(), data)
  return data as T
}

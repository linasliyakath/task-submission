import { cookies } from 'next/headers'
import { ApiError } from './api'
import type { User } from './types'

export const API_URL = process.env.API_URL ?? process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000'
export const ACCESS_COOKIE = 'access_token'
export const REFRESH_COOKIE = 'refresh_token'

export type TokenPair = {
  accessToken: string
  refreshToken: string
  tokenType: string
  expiresIn: number
}

// One in-flight refresh per refreshToken so concurrent 401s never reuse a rotated token.
const pendingRefreshes = new Map<string, Promise<TokenPair | null>>()

export function refreshTokens(refreshToken: string): Promise<TokenPair | null> {
  const existing = pendingRefreshes.get(refreshToken)
  if (existing) return existing

  const promise = fetch(`${API_URL}/auth/refresh`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ refreshToken }),
    cache: 'no-store',
  })
    .then(async (res) => {
      if (!res.ok) return null
      return (await res.json()) as TokenPair
    })
    .catch(() => null)
    .finally(() => {
      // Keep briefly so staggered concurrent requests still reuse the new token pair.
      setTimeout(() => pendingRefreshes.delete(refreshToken), 10_000)
    })

  pendingRefreshes.set(refreshToken, promise)
  return promise
}

export function cookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
  }
}

export async function setSessionCookies(tokens: TokenPair) {
  const store = await cookies()
  store.set(ACCESS_COOKIE, tokens.accessToken, cookieOptions())
  store.set(REFRESH_COOKIE, tokens.refreshToken, cookieOptions())
}

export async function clearSessionCookies() {
  const store = await cookies()
  store.delete(ACCESS_COOKIE)
  store.delete(REFRESH_COOKIE)
}

export function isJwtExpired(token: string): boolean {
  try {
    const payload = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString('utf8'))
    // Refresh a few seconds early so requests don't fail mid-flight.
    return typeof payload.exp !== 'number' || payload.exp * 1000 < Date.now() + 5_000
  } catch {
    return true
  }
}

async function doFetch(path: string, init: RequestInit, token?: string) {
  return fetch(`${API_URL}${path}`, {
    ...init,
    cache: 'no-store',
    headers: {
      'content-type': 'application/json',
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...init.headers,
    },
  })
}

export async function serverApi<T>(path: string, init: RequestInit = {}): Promise<T> {
  const store = await cookies()
  let accessToken = store.get(ACCESS_COOKIE)?.value
  const refreshToken = store.get(REFRESH_COOKIE)?.value

  let res = await doFetch(path, init, accessToken)

  if (res.status === 401 && refreshToken) {
    const next = await refreshTokens(refreshToken)
    if (next) {
      accessToken = next.accessToken
      try {
        store.set(ACCESS_COOKIE, next.accessToken, cookieOptions())
        store.set(REFRESH_COOKIE, next.refreshToken, cookieOptions())
      } catch {
        // Server Components cannot mutate cookies; proxy.ts handles rotation on page requests.
      }
      res = await doFetch(path, init, accessToken)
    } else {
      try {
        store.delete(ACCESS_COOKIE)
        store.delete(REFRESH_COOKIE)
      } catch {
        // Ignore in read-only render context.
      }
    }
  }

  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new ApiError(res.status, body.error ?? 'unknown', body.message ?? res.statusText)
  }
  return res.json() as Promise<T>
}

export async function publicApi<T>(path: string): Promise<T> {
  const res = await fetch(`${API_URL}${path}`)
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new ApiError(res.status, body.error ?? 'unknown', body.message ?? res.statusText)
  }
  return res.json() as Promise<T>
}

export async function getCurrentUser(): Promise<User | null> {
  try {
    return await serverApi<User>('/me')
  } catch {
    return null
  }
}

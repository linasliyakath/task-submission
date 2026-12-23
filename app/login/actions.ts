'use server'

import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import {
  API_URL,
  REFRESH_COOKIE,
  clearSessionCookies,
  setSessionCookies,
  type TokenPair,
} from '@/lib/server-api'

function safeNext(value: FormDataEntryValue | null): string {
  if (typeof value !== 'string') return '/tickets'
  if (!value.startsWith('/') || value.startsWith('//')) return '/tickets'
  return value
}

export async function login(formData: FormData) {
  const email = String(formData.get('email') ?? '').trim()
  const password = String(formData.get('password') ?? '')
  const next = safeNext(formData.get('next'))

  const res = await fetch(`${API_URL}/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password }),
    cache: 'no-store',
  })

  if (!res.ok) {
    const params = new URLSearchParams({ error: 'invalid', next })
    redirect(`/login?${params}`)
  }

  const tokens = (await res.json()) as TokenPair
  await setSessionCookies(tokens)
  redirect(next)
}

export async function logout() {
  const store = await cookies()
  const refreshToken = store.get(REFRESH_COOKIE)?.value

  if (refreshToken) {
    await fetch(`${API_URL}/auth/logout`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
      cache: 'no-store',
    }).catch(() => {})
  }

  await clearSessionCookies()
  redirect('/login')
}

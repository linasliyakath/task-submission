import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import {
  ACCESS_COOKIE,
  REFRESH_COOKIE,
  cookieOptions,
  isJwtExpired,
  refreshTokens,
} from '@/lib/server-api'

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl
  const accessToken = request.cookies.get(ACCESS_COOKIE)?.value
  const refreshToken = request.cookies.get(REFRESH_COOKIE)?.value

  if (pathname === '/login') {
    return NextResponse.next()
  }

  if (!refreshToken) {
    const loginUrl = new URL('/login', request.url)
    loginUrl.searchParams.set('next', `${pathname}${search}`)
    return NextResponse.redirect(loginUrl)
  }

  // Silently rotate expired access tokens before Server Components render.
  if (!accessToken || isJwtExpired(accessToken)) {
    const next = await refreshTokens(refreshToken)
    if (!next) {
      const loginUrl = new URL('/login', request.url)
      loginUrl.searchParams.set('next', `${pathname}${search}`)
      const res = NextResponse.redirect(loginUrl)
      res.cookies.delete(ACCESS_COOKIE)
      res.cookies.delete(REFRESH_COOKIE)
      return res
    }

    const requestHeaders = new Headers(request.headers)
    const otherCookies = request.cookies
      .getAll()
      .filter((c) => c.name !== ACCESS_COOKIE && c.name !== REFRESH_COOKIE)
      .map((c) => `${c.name}=${c.value}`)
    requestHeaders.set(
      'cookie',
      [
        ...otherCookies,
        `${ACCESS_COOKIE}=${next.accessToken}`,
        `${REFRESH_COOKIE}=${next.refreshToken}`,
      ].join('; '),
    )

    const res = NextResponse.next({ request: { headers: requestHeaders } })
    res.cookies.set(ACCESS_COOKIE, next.accessToken, cookieOptions())
    res.cookies.set(REFRESH_COOKIE, next.refreshToken, cookieOptions())
    return res
  }

  return NextResponse.next()
}

export const config = {
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico).*)'],
}

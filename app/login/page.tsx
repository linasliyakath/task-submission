import { Suspense } from 'react'
import { login } from './actions'

export default function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; next?: string }>
}) {
  return (
    <div style={{ maxWidth: 360, margin: '48px auto' }}>
      <h1>Log in</h1>
      <Suspense fallback={<p className="muted">Loading…</p>}>
        <LoginForm searchParams={searchParams} />
      </Suspense>
    </div>
  )
}

async function LoginForm({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; next?: string }>
}) {
  const params = await searchParams
  const next = params.next && params.next.startsWith('/') && !params.next.startsWith('//')
    ? params.next
    : '/tickets'

  return (
    <form action={login} className="card" style={{ padding: 20, display: 'grid', gap: 12 }}>
      <input type="hidden" name="next" value={next} />
      {params.error && (
        <p style={{ color: '#b91c1c', margin: 0, fontSize: 14 }}>
          Invalid email or password. Please try again.
        </p>
      )}
      <label style={{ display: 'grid', gap: 4 }}>
        <span>Email</span>
        <input type="email" name="email" required autoComplete="email" />
      </label>
      <label style={{ display: 'grid', gap: 4 }}>
        <span>Password</span>
        <input type="password" name="password" required autoComplete="current-password" />
      </label>
      <button type="submit">Log in</button>
    </form>
  )
}

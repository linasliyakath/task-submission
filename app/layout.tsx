import type { Metadata } from 'next'
import Link from 'next/link'
import { Suspense } from 'react'
import { io } from 'next/cache'
import { getCurrentUser } from '@/lib/server-api'
import { getCategories } from '@/lib/tickets'
import { logout } from './login/actions'
import { InboxBadge } from '@/components/InboxBadge'
import './globals.css'

export const metadata: Metadata = { title: 'Ticket Inbox' }

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <div className="shell">
          <aside className="sidebar">
            <div className="brand">Ticket Inbox</div>
            <h2>Views</h2>
            <ul>
              <li>
                <Link href="/tickets">All tickets</Link> <InboxBadge />
              </li>
            </ul>
            <h2>Categories</h2>
            <Suspense fallback={<p className="muted">Loading…</p>}>
              <CategoryList />
            </Suspense>
            <h2>Signed in as</h2>
            <Suspense fallback={<p className="muted">Loading…</p>}>
              <UserInfo />
            </Suspense>
          </aside>
          <main className="main">{children}</main>
        </div>
      </body>
    </html>
  )
}

async function CategoryList() {
  const { items } = await getCategories()
  return (
    <ul>
      {items.map((c) => (
        <li key={c.id} className="muted">{c.name}</li>
      ))}
    </ul>
  )
}

async function UserInfo() {
  await io()
  const user = await getCurrentUser()
  if (!user) {
    return <p className="muted">Not signed in</p>
  }
  return (
    <div style={{ display: 'grid', gap: 8 }}>
      <p style={{ margin: 0 }}>{user.name}</p>
      <p className="muted" style={{ margin: 0, fontSize: 12 }}>
        {user.role} · {user.team}
      </p>
      <form action={logout}>
        <button type="submit">Log out</button>
      </form>
    </div>
  )
}

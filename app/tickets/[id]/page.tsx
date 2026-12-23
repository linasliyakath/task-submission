import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Suspense } from 'react'
import { io } from 'next/cache'
import { ApiError } from '@/lib/api'
import { getCurrentUser } from '@/lib/server-api'
import { getRelatedTickets, getTicket } from '@/lib/tickets'
import { StatusPill } from '@/components/StatusPill'
import { StatusSelect } from '@/components/StatusSelect'

export default function TicketDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  return (
    <>
      <p>
        <Link href="/tickets">← All tickets</Link>
      </p>
      <Suspense fallback={<p className="muted">Loading ticket…</p>}>
        <TicketDetailView params={params} />
      </Suspense>
      <Suspense fallback={<p className="muted" style={{ marginTop: 20 }}>Loading related tickets…</p>}>
        <RelatedTickets params={params} />
      </Suspense>
    </>
  )
}

async function TicketDetailView({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  await io()
  const { id } = await params
  const ticketId = Number(id)
  if (!Number.isInteger(ticketId) || ticketId <= 0) {
    notFound()
  }

  let ticket
  try {
    ticket = await getTicket(ticketId)
  } catch (err) {
    if (err instanceof ApiError && (err.status === 404 || err.status === 403)) {
      notFound()
    }
    throw err
  }

  const user = await getCurrentUser()
  const canEdit = user?.role === 'agent'

  return (
    <div className="card" style={{ padding: 20, display: 'grid', gap: 16 }}>
      <div>
        <p className="muted" style={{ margin: '0 0 6px' }}>
          Ticket #{ticket.id}
        </p>
        <h1 style={{ margin: 0 }}>{ticket.title}</h1>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 20, alignItems: 'center' }}>
        <div>
          <span className="muted">Status: </span>
          <StatusPill status={ticket.status} />
        </div>
        <div>
          <span className="muted">Priority: </span>
          <strong>{ticket.priority}</strong>
        </div>
        <div>
          <span className="muted">Category: </span>
          <strong>{ticket.category.name}</strong>
        </div>
        <div>
          <span className="muted">Assignee: </span>
          <strong>{ticket.assignee?.name ?? 'Unassigned'}</strong>
        </div>
      </div>

      {canEdit && (
        <div>
          <p className="muted" style={{ margin: '0 0 6px' }}>Change status</p>
          <StatusSelect id={ticket.id} status={ticket.status} />
        </div>
      )}

      <div>
        <h2 style={{ fontSize: 15, marginBottom: 6 }}>Description</h2>
        <p style={{ margin: 0, lineHeight: 1.6 }}>{ticket.description}</p>
      </div>
    </div>
  )
}

async function RelatedTickets({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  await io()
  const { id } = await params
  const ticketId = Number(id)
  if (!Number.isInteger(ticketId) || ticketId <= 0) {
    return null
  }

  let items: { id: number; title: string; status: 'open' | 'in_progress' | 'resolved' | 'closed' }[]
  try {
    const res = await getRelatedTickets(ticketId)
    items = res.items
  } catch (err) {
    if (err instanceof ApiError && (err.status === 404 || err.status === 403)) {
      return null
    }
    return (
      <section className="card" style={{ padding: 20, marginTop: 20 }}>
        <h2 style={{ fontSize: 15, marginTop: 0 }}>Related tickets</h2>
        <p className="muted" style={{ margin: 0 }}>Could not load related tickets.</p>
      </section>
    )
  }

  return (
    <section className="card" style={{ padding: 20, marginTop: 20 }}>
      <h2 style={{ fontSize: 15, marginTop: 0 }}>Related tickets</h2>
      {items.length === 0 ? (
        <p className="muted" style={{ margin: 0 }}>No related tickets.</p>
      ) : (
        <ul style={{ margin: 0, paddingLeft: 18, display: 'grid', gap: 8 }}>
          {items.map((item) => (
            <li key={item.id}>
              <Link href={`/tickets/${item.id}`}>{item.title}</Link>{' '}
              <StatusPill status={item.status} />
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

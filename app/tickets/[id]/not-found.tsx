import Link from 'next/link'

export default function TicketNotFound() {
  return (
    <div className="card" style={{ padding: 20 }}>
      <h1>Ticket not found</h1>
      <p className="muted">This ticket does not exist or belongs to another team.</p>
      <Link href="/tickets">← Back to all tickets</Link>
    </div>
  )
}

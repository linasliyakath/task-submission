import { Suspense } from 'react'
import { io } from 'next/cache'
import { getCurrentUser } from '@/lib/server-api'
import { getTickets } from '@/lib/tickets'
import { SearchBox } from '@/components/SearchBox'
import { TicketTable } from '@/components/TicketTable'

export default function TicketsPage() {
  return (
    <>
      <div className="topbar">
        <h1>Tickets</h1>
        <SearchBox />
      </div>
      {/* TODO(Part C): status filter + search driven by the URL (?status=open&q=login) */}
      <Suspense fallback={<p className="muted">Loading tickets…</p>}>
        <TicketList />
      </Suspense>
    </>
  )
}

async function TicketList() {
  await io()
  const [page, user] = await Promise.all([getTickets(), getCurrentUser()])
  return <TicketTable tickets={page.items} canEdit={user?.role === 'agent'} />
}

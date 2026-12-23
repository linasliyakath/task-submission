import { Suspense } from 'react'
import { io } from 'next/cache'
import { getCurrentUser } from '@/lib/server-api'
import { getTickets } from '@/lib/tickets'
import { SearchBox } from '@/components/SearchBox'
import { TicketFilters } from '@/components/TicketFilters'
import { TicketTable } from '@/components/TicketTable'

export default function TicketsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; q?: string }>
}) {
  return (
    <>
      <div className="topbar">
        <h1>Tickets</h1>
        <SearchBox />
      </div>
      <Suspense fallback={null}>
        <TicketFilters />
      </Suspense>
      <Suspense fallback={<p className="muted">Loading tickets…</p>}>
        <TicketList searchParams={searchParams} />
      </Suspense>
    </>
  )
}

async function TicketList({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; q?: string }>
}) {
  await io()
  const { status, q } = await searchParams
  const [page, user] = await Promise.all([
    getTickets({ status, q }),
    getCurrentUser(),
  ])
  return <TicketTable tickets={page.items} canEdit={user?.role === 'agent'} />
}

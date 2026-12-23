import type { NextRequest } from 'next/server'
import { ApiError } from '@/lib/api'
import { serverApi } from '@/lib/server-api'
import type { TicketPage } from '@/lib/types'

export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get('q') ?? ''

  try {
    const data = await serverApi<TicketPage>(`/tickets?q=${encodeURIComponent(q)}&limit=5`)
    return Response.json(data)
  } catch (err) {
    if (err instanceof ApiError) {
      return Response.json({ error: err.code, message: err.message }, { status: err.status })
    }
    return Response.json({ error: 'internal_error', message: 'Search failed' }, { status: 500 })
  }
}

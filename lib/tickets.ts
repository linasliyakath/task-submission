import { publicApi, serverApi } from './server-api'
import type { Category, TicketDetail, TicketPage } from './types'

export async function getTickets(filters: { status?: string; q?: string } = {}) {
  const params = new URLSearchParams()
  if (filters.status) params.set('status', filters.status)
  if (filters.q) params.set('q', filters.q)
  return serverApi<TicketPage>(`/tickets?${params}`)
}

export async function getTicket(id: number) {
  return serverApi<TicketDetail>(`/tickets/${id}`)
}

export async function getRelatedTickets(id: number) {
  return serverApi<{ items: { id: number; title: string; status: TicketDetail['status'] }[] }>(
    `/tickets/${id}/related`,
  )
}

export async function getCategories() {
  return publicApi<{ items: Category[] }>('/meta/categories')
}

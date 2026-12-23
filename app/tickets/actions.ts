'use server'

import { updateTag } from 'next/cache'
import { api } from '@/lib/api'
import type { TicketStatus } from '@/lib/types'

export async function updateStatus(
  id: number,
  status: TicketStatus,
): Promise<{ error: string | null }> {
  try {
    await api(`/tickets/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    })
    updateTag('tickets')
    return { error: null }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to update status'
    return { error: message }
  }
}

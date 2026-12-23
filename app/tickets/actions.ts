'use server'

import { revalidatePath } from 'next/cache'
import { getCurrentUser, serverApi } from '@/lib/server-api'
import type { TicketStatus } from '@/lib/types'

export async function updateStatus(
  id: number,
  status: TicketStatus,
): Promise<{ error: string | null }> {
  const user = await getCurrentUser()
  if (!user) {
    return { error: 'Please log in first.' }
  }
  if (user.role !== 'agent') {
    return { error: 'Viewers cannot change ticket status.' }
  }

  try {
    await serverApi(`/tickets/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    })
    revalidatePath('/tickets')
    revalidatePath(`/tickets/${id}`)
    return { error: null }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to update status'
    return { error: message }
  }
}

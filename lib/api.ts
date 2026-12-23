// Shared types/helpers for ticket status labels (safe for client and server).

import type { TicketStatus } from './types'

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message)
  }
}

export const STATUS_OPTIONS: { value: TicketStatus; label: string }[] = [
  { value: 'open', label: 'Open' },
  { value: 'in_progress', label: 'In progress' },
  { value: 'resolved', label: 'Resolved' },
  { value: 'closed', label: 'Closed' },
]

export function statusLabel(status: TicketStatus) {
  return STATUS_OPTIONS.find((o) => o.value === status)?.label ?? status
}

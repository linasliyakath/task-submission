'use client'

import { useEffect, useState, useTransition } from 'react'
import { STATUS_OPTIONS } from '@/lib/api'
import { updateStatus } from '@/app/tickets/actions'
import type { TicketStatus } from '@/lib/types'

export function StatusSelect({ id, status }: { id: number; status: TicketStatus }) {
  const [pending, startTransition] = useTransition()
  const [value, setValue] = useState<TicketStatus>(status)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    setValue(status)
  }, [status])

  return (
    <div>
      <select
        value={value}
        disabled={pending}
        onChange={(e) => {
          const prev = value
          const next = e.target.value as TicketStatus
          setError(null)
          setValue(next)
          startTransition(async () => {
            const result = await updateStatus(id, next)
            if (result.error) {
              setValue(prev)
              setError(result.error)
            }
          })
        }}
      >
        {STATUS_OPTIONS.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
      {error && <div style={{ color: '#b91c1c', fontSize: 12, marginTop: 4 }}>{error}</div>}
    </div>
  )
}

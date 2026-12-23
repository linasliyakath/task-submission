'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { STATUS_OPTIONS } from '@/lib/api'

export function TicketFilters() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const status = searchParams.get('status') ?? ''
  const urlQ = searchParams.get('q') ?? ''

  const [q, setQ] = useState(urlQ)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Keep the input in sync when the user clicks Back / Forward.
  useEffect(() => {
    setQ(urlQ)
  }, [urlQ])

  useEffect(() => {
    return () => {
      if (timer.current) clearTimeout(timer.current)
    }
  }, [])

  function pushParams(nextStatus: string, nextQ: string) {
    const params = new URLSearchParams()
    if (nextStatus) params.set('status', nextStatus)
    if (nextQ.trim()) params.set('q', nextQ.trim())
    const query = params.toString()
    router.push(query ? `/tickets?${query}` : '/tickets')
  }

  return (
    <div className="toolbar" style={{ marginBottom: 16 }}>
      <select
        aria-label="Filter by status"
        value={status}
        onChange={(e) => {
          if (timer.current) clearTimeout(timer.current)
          pushParams(e.target.value, q)
        }}
      >
        <option value="">All</option>
        {STATUS_OPTIONS.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>

      <input
        type="search"
        aria-label="Search tickets"
        placeholder="Filter by title…"
        value={q}
        onChange={(e) => {
          const next = e.target.value
          setQ(next)
          if (timer.current) clearTimeout(timer.current)
          timer.current = setTimeout(() => {
            pushParams(status, next)
          }, 300)
        }}
      />
    </div>
  )
}

'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import type { Ticket } from '@/lib/types'

export function SearchBox() {
  const [q, setQ] = useState('')
  const [results, setResults] = useState<Ticket[]>([])

  useEffect(() => {
    if (!q) {
      setResults([])
      return
    }
    const controller = new AbortController()

    fetch(`/api/search?q=${encodeURIComponent(q)}`, { signal: controller.signal })
      .then((res) => res.json())
      .then((data) => setResults(data.items ?? []))
      .catch((err) => {
        if (err.name !== 'AbortError') setResults([])
      })

    return () => controller.abort()
  }, [q])

  return (
    <div className="search">
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Quick search…" />
      {results.length > 0 && (
        <ul className="results card">
          {results.map((t) => (
            <li key={t.id}>
              <Link href={`/tickets/${t.id}`}>{t.title}</Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

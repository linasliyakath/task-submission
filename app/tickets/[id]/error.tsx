'use client'

import { useTransition } from 'react'
import { useRouter } from 'next/navigation'

export default function TicketError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()

  return (
    <div className="card" style={{ padding: 20 }}>
      <h2>Could not load ticket</h2>
      <p className="muted">{error.message || 'Something went wrong. Please try again.'}</p>
      <button
        disabled={pending}
        onClick={() => {
          startTransition(() => {
            router.refresh()
            reset()
          })
        }}
      >
        {pending ? 'Retrying…' : 'Try again'}
      </button>
    </div>
  )
}

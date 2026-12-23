import { api } from '@/lib/api'

export async function GET() {
  const data = await api<{ open: number }>('/tickets/inbox-count', {
    cache: 'no-store',
  })
  return Response.json(data)
}

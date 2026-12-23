import { ApiError } from '@/lib/api'
import { serverApi } from '@/lib/server-api'

export async function GET() {
  try {
    const data = await serverApi<{ open: number }>('/tickets/inbox-count')
    return Response.json(data)
  } catch (err) {
    if (err instanceof ApiError) {
      return Response.json({ error: err.code, message: err.message }, { status: err.status })
    }
    return Response.json({ error: 'internal_error', message: 'Failed to load count' }, { status: 500 })
  }
}

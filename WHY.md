# WHY.md

## Part A — Bug fixes

1. **Compact view console error** (`components/TicketTable.tsx`)
   - **Cause:** `useState` read `localStorage` during the first render using `typeof window !== 'undefined'`. The server rendered `'comfortable'`, while the browser rendered `'compact'`, causing a hydration mismatch.
   - **Fix:** Default to `'comfortable'` for both server and initial client render, then read `localStorage` inside `useEffect` after mount.

2. **Quick search showing older results** (`components/SearchBox.tsx`)
   - **Cause:** Each keystroke sent a `fetch('/api/search?q=...')` without cancelling older requests, so a slower earlier response could overwrite newer results.
   - **Fix:** Added an `AbortController` cleanup in `useEffect` so changing `q` aborts the previous request.

3. **Status reverting after reload** (`app/tickets/actions.ts`, `components/StatusSelect.tsx`)
   - **Cause:** `updateStatus` sent `PATCH` without revalidating Next.js's cached tickets, and `StatusSelect` used uncontrolled `defaultValue` with no error handling.
   - **Fix:** Revalidate ticket routes after `PATCH`, return `{ error: string | null }`, switch `StatusSelect` to controlled `value`, and revert with an error message if saving fails.

4. **Viewer seeing platform tickets** (`app/api/search/route.ts`, `lib/tickets.ts`)
   - **Cause:** The in-memory `Map` cache in `/api/search` used only `q` as the key (not the user/team), and `lib/tickets.ts` used a shared `'use cache'`.
   - **Fix:** Removed the shared `Map` cache and `'use cache'` from user-scoped ticket fetches so every request runs as the logged-in user.

5. **API token handling & sidebar badge stuck on "–"** (`lib/api.ts`, `lib/server-api.ts`, `components/InboxBadge.tsx`, `app/api/inbox-count/route.ts`)
   - **Cause:** `NEXT_PUBLIC_API_TOKEN` exposed the API token to browser JS. `InboxBadge` also called the external API directly, which failed CORS and was swallowed by `.catch()`.
   - **Fix:** Removed `NEXT_PUBLIC_API_TOKEN`, kept tokens server-side in `HttpOnly` cookies, and added a same-origin proxy route at `/api/inbox-count`.

## Part B — Authentication

1. **Login page** (`app/login/page.tsx`, `app/login/actions.ts`)
   - Plain HTML `<form action={login}>` (works without JavaScript). Wrong credentials redirect back to `/login?error=invalid&next=...` with a visible error message.

2. **`HttpOnly` cookies** (`lib/server-api.ts`)
   - `access_token` and `refresh_token` are stored in `HttpOnly` cookies (`sameSite: 'lax'`, `secure` in production), so browser JS cannot read them.

3. **Route protection** (`proxy.ts`)
   - Redirects logged-out requests on any page except `/login` to `/login?next=<pathname + search>`. After login, `safeNext()` sends the user back to that exact internal URL.

4. **Per-user API calls & silent token refresh** (`lib/server-api.ts`, `proxy.ts`)
   - All server code and `/api/*` routes call the API through `serverApi()` using the logged-in user's token.
   - `proxy.ts` checks JWT expiry before rendering pages and refreshes expired access tokens silently.
   - A `pendingRefreshes` `Map` ensures concurrent expired-token requests share **one** `POST /auth/refresh` call (kept for 10 s so staggered requests reuse the new token pair instead of revoking the session).

5. **Sidebar user & logout** (`app/layout.tsx`, `app/login/actions.ts`)
   - Shows the signed-in user's name, role, and team inside `<Suspense>`, plus a **Log out** button that calls `POST /auth/logout`, clears cookies, and redirects to `/login`.

6. **Viewer role enforcement** (`app/tickets/page.tsx`, `components/TicketTable.tsx`, `app/tickets/actions.ts`)
   - Hides the **Change** column for viewers and checks `user.role === 'agent'` on the server inside `updateStatus`, returning `{ error: 'Viewers cannot change ticket status.' }` if called directly.

## Part C — Features

1. **URL-driven filters & debounced search** (`components/TicketFilters.tsx`, `app/tickets/page.tsx`)
   - Status filter (`All`, `Open`, `In progress`, `Resolved`, `Closed`) and search box live in the URL (`?status=open&q=login`).
   - Uses `router.push()` so Back/Forward works, debounces typing by 300 ms, and fetches the filtered list on the server.

2. **Ticket detail page** (`app/tickets/[id]/page.tsx`, `loading.tsx`, `error.tsx`, `not-found.tsx`)
   - Shows title, status, priority, category, assignee, description, and status change (for agents).
   - Has a loading state, an error state with a working **Try again** button (`router.refresh()` + `reset()`), and a 404 page for unknown or other-team tickets.
   - Streams related tickets (`/tickets/:id/related`, ~3 s) inside a separate `<Suspense>` boundary so it does not hold up the rest of the page.

## Unfinished / Next steps

- No automated test suite yet for concurrent 60-second refresh rotation.
- No reports page (`/reports/team-stats` API-key endpoint was not part of Parts A–C).
- Optional `useOptimistic` update for the **Status** pill in `TicketTable` while a save is in flight.

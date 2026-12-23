# WHY.md

Short answers. Refer to your own files.

## Part A — what caused each bug

1. **Compact view console error** (`components/TicketTable.tsx`):
   `useState` read `localStorage.getItem('density')` inside a `typeof window !== 'undefined'` check. On the server `window` is undefined so it rendered `'comfortable'` (`Compact view`), while on the client's first render it read `'compact'` (`Comfortable view`). That HTML mismatch triggered a React hydration error. Fixed by defaulting to `'comfortable'` and reading `localStorage` inside `useEffect` after mount.

2. **Quick search showing older results** (`components/SearchBox.tsx`):
   Every keystroke fired a `fetch('/api/search?q=...')` with no cancellation. When an earlier request (e.g. `upgrade`) resolved after a newer one (e.g. `upgrades`), it overwrote the dropdown with stale results. Fixed with `AbortController` in `useEffect` cleanup so changing `q` aborts the previous request.

3. **Status reverting after reload** (`app/tickets/actions.ts`, `components/StatusSelect.tsx`):
   `updateStatus` sent `PATCH /tickets/:id` without invalidating Next.js's cached ticket data (`cacheTag('tickets')`), so reloads kept showing stale data. `StatusSelect` also used an uncontrolled `defaultValue` and ignored errors. Fixed by revalidating routes in `updateStatus` (and returning `{ error: string | null }`), switching `StatusSelect` to controlled `value`, and reverting to the previous status with an error message if saving fails.

4. **Viewer seeing platform tickets** (`app/api/search/route.ts`, `lib/tickets.ts`):
   The in-memory `cache` `Map` in `app/api/search/route.ts` used only `q` as the key—not the user or team—so results cached for a `platform` user leaked to a `billing` user searching the same word. `lib/tickets.ts` also used a shared `'use cache'` for ticket reads. Fixed by removing the shared `Map` cache and `'use cache'` from user-scoped ticket fetches so every request runs strictly as the logged-in user.

5. **API token / sidebar badge** (`lib/api.ts`, `lib/server-api.ts`, `components/InboxBadge.tsx`, `app/api/inbox-count/route.ts`):
   The prototype stored its token in `NEXT_PUBLIC_API_TOKEN`, which Next.js bundles into client-side JavaScript so anyone can steal it from DevTools. Fixed by removing `NEXT_PUBLIC_API_TOKEN` and keeping all tokens server-side in `HttpOnly` cookies via `lib/server-api.ts`. The sidebar badge was stuck on `"–"` because `InboxBadge` called the external API directly from the browser, which failed CORS and was swallowed by `.catch()`. Fixed by adding a same-origin proxy route at `app/api/inbox-count/route.ts`.

## Questions

1. **Which components use `'use client'`, and why can't each run on the server?**
   - `components/TicketTable.tsx` — uses `useState`/`useEffect` and `localStorage` for compact/comfortable density.
   - `components/SearchBox.tsx` — handles `onChange`, local input state, and `AbortController` fetch for the live Quick search dropdown.
   - `components/InboxBadge.tsx` — polls `/api/inbox-count` every 15 seconds with `setInterval`.
   - `components/StatusSelect.tsx` — handles `onChange`, controlled `value`, `useTransition`, and error rollback when changing status.
   - `components/TicketFilters.tsx` — handles debounced typing, `useSearchParams()`, and `router.push()` for URL filters and Back/Forward history.
   - `app/tickets/error.tsx` and `app/tickets/[id]/error.tsx` — Next.js Error Boundaries must be Client Components to render the **Try again** button (`reset()` + `router.refresh()`).

2. **Where do refreshed tokens get written to cookies, and why there?**
   - In `proxy.ts` for page navigations: Server Components cannot mutate cookies during rendering, so `proxy.ts` checks JWT expiry before the page renders, rotates the tokens, writes the new `HttpOnly` cookies to the `NextResponse`, and forwards the updated `cookie` header to the Server Component.
   - In `lib/server-api.ts` (`serverApi()`) for Route Handlers and Server Actions: those runtimes can call `store.set(...)` on `cookies()` directly.

3. **Three requests get `token_expired` at the same moment. What does your code do, step by step?**
   1. Request A calls `refreshTokens(refreshToken)` in `lib/server-api.ts`. No entry exists in `pendingRefreshes`, so it starts **one** `POST /auth/refresh` request and stores that `Promise` in `pendingRefreshes` keyed by the old `refreshToken`.
   2. Requests B and C call `refreshTokens(refreshToken)` with the same old token. Both find the existing `Promise` in `pendingRefreshes` and **await it** instead of calling `/auth/refresh` again.
   3. When the single refresh call resolves with the new `{ accessToken, refreshToken }`, all three requests receive the same new pair, retry their API call with the new `accessToken`, and (where allowed) update the `HttpOnly` cookies.
   4. `finally()` keeps the entry in `pendingRefreshes` for 10 seconds so slightly staggered requests carrying the same stale cookie still reuse the new token pair instead of revoking the session.

4. **What didn't you finish, and what would you do next?**
   - No automated test suite yet for concurrent 60-second refresh rotation (only manual/browser verification).
   - No reports page (`/reports/team-stats` API-key endpoint wasn't part of the starter or Parts A–C).
   - In `TicketTable`, the **Status** pill updates once the Server Action finishes rather than using `useOptimistic` for instant row feedback.
   - Next, I would add an automated integration test for concurrent refresh requests and exclude `/.well-known/` from `proxy.ts`'s matcher.

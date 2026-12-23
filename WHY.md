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

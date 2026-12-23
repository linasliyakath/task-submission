# WHY.md

A detailed, plain-English explanation of everything fixed and built in this project.

---

## Part A — Bug Fixes

### 1. "Compact view" caused a console error on reload
- **Files:** `components/TicketTable.tsx`
- **What happened:** When you clicked **Compact view** and reloaded `/tickets`, React printed a hydration error in the console, and the button text disagreed with the table spacing.
- **Why it happened:** Even though `TicketTable` is a `'use client'` component, Next.js still renders its HTML on the server first. The code initialized `useState` by checking `typeof window !== 'undefined'` and reading `localStorage`. On the server `window` does not exist, so it sent HTML with `'comfortable'` (`Compact view`). In the browser, `window` exists, so the very first render read `'compact'` (`Comfortable view`). React compared the two, saw different text, and threw a **hydration mismatch error**.
- **How it was fixed:** Start `density` as `'comfortable'` on both the server and the browser's first render so the HTML always matches. Then read `localStorage.getItem('density')` inside `useEffect`, which only runs in the browser *after* hydration finishes. The preference is still remembered across reloads with no errors.

### 2. Typing fast in Quick search showed older results
- **Files:** `components/SearchBox.tsx`
- **What happened:** Typing a word quickly (like `upgrades`, which has no matches) sometimes left the dropdown showing results from an earlier, shorter query (like `upgrade`).
- **Why it happened:** Every keystroke started a new `fetch('/api/search?q=...')`, and nothing cancelled the previous request. Network responses can arrive out of order. If `upgrades` finished *before* `upgrade`, the older `upgrade` response called `setResults(...)` last and overwrote the newer results. This is a classic **race condition**.
- **How it was fixed:** Created an `AbortController` inside `useEffect` and passed its `signal` to `fetch`. Whenever `q` changes, React runs the cleanup function (`controller.abort()`), which cancels the previous in-flight request. We ignore `AbortError` inside `.catch()` because aborting on a new keystroke is expected behavior.

### 3. Changing a ticket's status reverted after reload
- **Files:** `app/tickets/actions.ts`, `components/StatusSelect.tsx`
- **What happened:** Selecting a new status updated nothing in the **Status** column, and reloading brought back the old status. Errors from failed saves were also hidden.
- **Why it happened:**
  1. `updateStatus` sent `PATCH /tickets/:id` to the backend, but never told Next.js to clear its cached ticket data (`cacheTag('tickets')` / `cacheLife('hours')`). So the UI and page reloads kept serving old cached data.
  2. `StatusSelect` used an uncontrolled `defaultValue` instead of a controlled `value`, and didn't catch errors from the Server Action.
- **How it was fixed:**
  1. In `app/tickets/actions.ts`, wrapped the `PATCH` in `try/catch`, returned `{ error: string | null }`, and called `revalidatePath('/tickets')` and `revalidatePath('/tickets/' + id)` after success so fresh data renders right away and survives reloads.
  2. In `components/StatusSelect.tsx`, switched to a controlled `value` synced with the `status` prop. Before calling `updateStatus`, it saves `prev`. If saving fails, it reverts `value` back to `prev` and shows the error message under the dropdown.

### 4. `viewer@acme.test` saw `platform` tickets in Quick search
- **Files:** `app/api/search/route.ts`, `lib/tickets.ts`
- **What happened:** After a `platform` user searched for a common word like `login`, a `billing` user (`viewer@acme.test`) searching the same word saw `platform`'s tickets.
- **Why it happened:** `app/api/search/route.ts` stored search results in a module-level `Map` keyed only by the search text `q` (for example `"login"`). It did not separate cache entries by user or team. Similarly, `lib/tickets.ts` used `'use cache'` on ticket reads, which isn't safe for private per-user data.
- **How it was fixed:** Removed the shared `Map` cache from `app/api/search/route.ts` and removed `'use cache'` from `getTickets()` and `getTicket()` in `lib/tickets.ts`. Every search and ticket read now calls the external API using the logged-in user's own token, so the API always scopes results to that user's team.

### 5. Exposed API token & sidebar badge stuck on "–"
- **Files:** `lib/api.ts`, `lib/server-api.ts`, `components/InboxBadge.tsx`, `app/api/inbox-count/route.ts`
- **What happened:**
  1. **Security issue:** The prototype used `NEXT_PUBLIC_API_TOKEN`. In Next.js, any environment variable starting with `NEXT_PUBLIC_` is bundled into the browser's JavaScript. Anyone can inspect the JS bundle or DevTools network requests, copy the token, and call the API directly.
  2. **Badge stuck on "–":** `InboxBadge` called `https://ticket-api-ten.vercel.app/tickets/inbox-count` directly from the browser. Because the API does not allow CORS from `http://localhost:3000`, the browser blocked the request. The `.catch(() => setOpen(null))` hid the error and kept displaying `"–"`.
- **How it was fixed:**
  1. Removed `NEXT_PUBLIC_API_TOKEN` from code and `.env.local`, and moved all authenticated API calls into the server-only file `lib/server-api.ts` using `HttpOnly` cookies.
  2. Added a same-origin Route Handler at `app/api/inbox-count/route.ts` that calls the external API on the server. `InboxBadge` now fetches `/api/inbox-count` every 15 seconds, avoiding both CORS and exposing tokens.

---

## Part B — Authentication

### 1. Login page (works without JavaScript)
- **Files:** `app/login/page.tsx`, `app/login/actions.ts`
- **How it works:** `/login` renders a plain HTML `<form action={login}>` with email, password, and a hidden `next` input. Because it uses a standard form + Server Action, it works even when browser JavaScript is turned off.
- **Wrong credentials:** The `login` Server Action calls `POST /auth/login`. If the API rejects it, the user is redirected back to `/login?error=invalid&next=...`, keeping them on `/login` with a visible `"Invalid email or password. Please try again."` message.
- **Success:** Saves both tokens in `HttpOnly` cookies and redirects to the requested page.

### 2. Tokens stay out of reach of browser JavaScript
- **Files:** `lib/server-api.ts`
- **How it works:** Both `access_token` and `refresh_token` are stored in cookies configured with:
  - `httpOnly: true` — browser JavaScript **cannot** read them via `document.cookie`.
  - `sameSite: 'lax'` — basic CSRF protection.
  - `secure: process.env.NODE_ENV === 'production'` — HTTPS-only in production.
  - `path: '/'` — sent on every request to our app.
- Nothing is stored in `localStorage` or `sessionStorage`, and tokens are never passed as props to Client Components.

### 3. Every page requires login & returns to the requested URL
- **Files:** `proxy.ts`, `app/login/actions.ts`, `app/login/page.tsx`
- **How it works:** In Next.js 16, `proxy.ts` runs before pages render. If a logged-out user opens any page other than `/login` (for example `/tickets?status=open`), `proxy.ts` sees no `refresh_token` cookie and redirects them to `/login?next=%2Ftickets%3Fstatus%3Dopen`.
- **Safe redirect:** `safeNext()` verifies that `next` starts with `/` and does **not** start with `//`, preventing open-redirect attacks to external sites. After login, the user lands back on `/tickets?status=open`.

### 4. Every API call runs as the user & sessions survive 60 s token expiry
- **Files:** `lib/server-api.ts`, `proxy.ts`, `app/api/search/route.ts`, `app/api/inbox-count/route.ts`, `lib/tickets.ts`
- **Why this is tricky:** According to the API docs:
  - Access tokens expire after **60 seconds**.
  - Refresh tokens **rotate and work only once**. If two requests try to refresh using the same old token at the same time, the API revokes the entire session and logs the user out.
- **How `refreshTokens()` solves it (single-flight lock):**
  1. `lib/server-api.ts` keeps a `pendingRefreshes` `Map<string, Promise<TokenPair | null>>` keyed by the old `refreshToken`.
  2. When Request A gets `token_expired` (or `proxy.ts` sees an expired JWT), it calls `refreshTokens(oldRefreshToken)`. There is no entry yet, so it starts **one** `POST /auth/refresh` call and saves that `Promise` in the `Map`.
  3. If Requests B and C arrive at the exact same moment with the same `oldRefreshToken`, they find the existing `Promise` in `pendingRefreshes` and **await it** instead of making duplicate `/auth/refresh` calls.
  4. When the single refresh finishes, all three requests receive the same new `{ accessToken, refreshToken }` pair and retry cleanly.
  5. The entry stays in the `Map` for 10 seconds before deleting, so slightly staggered requests carrying the same stale cookie still reuse the new pair instead of revoking the session.
- **Where cookies are updated:**
  - `proxy.ts` handles rotation for **page navigations** (because Server Components can't mutate cookies during render). It sets the new cookies on the `NextResponse` and forwards them on the request headers to the Server Component.
  - `serverApi()` handles rotation inside **Route Handlers** (`/api/search`, `/api/inbox-count`) and **Server Actions** (`updateStatus`), where `cookies().set(...)` is allowed.

### 5. Sidebar shows the signed-in user & Log out button
- **Files:** `app/layout.tsx`, `app/login/actions.ts`
- **How it works:** Replaced `"Dev agent (static token)"` with a `<Suspense>`-wrapped Server Component `<UserInfo />` that calls `getCurrentUser()` (`GET /me`) and shows the user's name, role, and team.
- **Log out:** Clicking **Log out** submits a `<form action={logout}>` Server Action that calls `POST /auth/logout` with the `refresh_token` (ending the session on the API too), clears both `HttpOnly` cookies, and redirects to `/login`.

### 6. Viewers can't change ticket status
- **Files:** `app/tickets/page.tsx`, `components/TicketTable.tsx`, `app/tickets/actions.ts`, `app/tickets/[id]/page.tsx`
- **UI:** Only users with `user.role === 'agent'` see the **Change** column and `<StatusSelect />`.
- **Server enforcement:** Even if a viewer bypasses the UI and calls `updateStatus()` directly, the Server Action calls `getCurrentUser()` first. If `!user` it returns `{ error: 'Please log in first.' }`; if `user.role !== 'agent'` it returns `{ error: 'Viewers cannot change ticket status.' }` without calling `PATCH` and without crashing the page.

---

## Part C — Features

### 1. `/tickets` filters and search live in the URL
- **Files:** `components/TicketFilters.tsx`, `app/tickets/page.tsx`
- **How it works:**
  - The status `<select>` (`All`, `Open`, `In progress`, `Resolved`, `Closed`) and search `<input>` live in a small `'use client'` component (`TicketFilters`).
  - Changing the status updates the URL right away (`?status=open`).
  - Typing in the search box waits **300 ms** (`setTimeout` debounce) before updating the URL, so it doesn't navigate on every keystroke.
  - Uses `router.push(...)` (not `replace`) so browser **Back** and **Forward** step through earlier filters and searches.
  - Reads `useSearchParams()` and syncs the input state so Back/Forward updates the box too.
  - On the server, `app/tickets/page.tsx` reads `status` and `q` from `searchParams` and calls `getTickets({ status, q })` — **no browser-side data fetching**.

### 2. `/tickets/[id]` detail page
- **Files:** `app/tickets/[id]/page.tsx`, `app/tickets/[id]/loading.tsx`, `app/tickets/[id]/error.tsx`, `app/tickets/[id]/not-found.tsx`, `lib/tickets.ts`
- **Details shown:** Ticket ID, title, status (`StatusPill`), priority, category, assignee (`Unassigned` if null), description, and status change control (for agents only).
- **Loading state:** `loading.tsx` and `<Suspense fallback={...}>` show `"Loading ticket…"` while the ticket loads.
- **Error state with working retry:** The API intentionally fails ~15% of ticket requests with a 500 error. `error.tsx` catches it and shows `"Could not load ticket"` with a **Try again** button that calls `router.refresh()` + `reset()` inside `startTransition()` so the server actually re-fetches.
- **404 for unknown or other-team tickets:** Invalid IDs, `404`, or `403` call `notFound()`, which renders `not-found.tsx` (`"Ticket not found"` with a link back to `/tickets`).
- **Streaming related tickets:** `GET /tickets/:id/related` always takes about 3 seconds. It runs in its own separate `<Suspense>` boundary (`<RelatedTickets />`), so the main ticket card appears right away and related tickets stream in when ready. If the related call fails, it shows `"Could not load related tickets."` locally without breaking the rest of the page.

---

## Rules Followed

- **No `useEffect` for data you could fetch on the server:** Tickets, ticket details, related tickets, categories, and the signed-in user are all fetched in Server Components.
- **Minimal `'use client'` components:** Only the small interactive pieces use `'use client'`:
  - `components/TicketTable.tsx` — density toggle saved in `localStorage`.
  - `components/SearchBox.tsx` — live Quick search dropdown with `AbortController`.
  - `components/InboxBadge.tsx` — 15-second polling badge via `/api/inbox-count`.
  - `components/StatusSelect.tsx` — controlled dropdown with error rollback.
  - `components/TicketFilters.tsx` — URL filter controls with 300 ms debounce.
  - `app/tickets/error.tsx` & `app/tickets/[id]/error.tsx` — required by Next.js for Error Boundaries with `reset()`.
- **Cache Components (`io()`):** Added `await io()` in `TicketList`, `UserInfo`, `TicketDetailView`, and `RelatedTickets` so Next.js 16 renders dynamic per-request content cleanly inside `<Suspense>`.

---

## Unfinished / Next Steps

- No automated integration test suite yet for concurrent 60-second refresh rotation (verified manually).
- No reports page (`/reports/team-stats` uses an API key and wasn't part of the starter or Parts A–C).
- Could add `useOptimistic` in `TicketTable` so the **Status** pill updates instantaneously while the `PATCH` is still in flight.
- Could exclude `/.well-known/` from `proxy.ts`'s matcher so browser DevTools requests don't trigger a login redirect.

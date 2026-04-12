# 09 · Frontend Architecture (React TypeScript)

Overview of the React + Vite + TypeScript frontend. Component-level detail lives in [`10-frontend-components.md`](10-frontend-components.md).

## Stack

- **Framework:** React 18 + TypeScript
- **Build:** Vite (dev server on `:5173`, production build to `dist/`)
- **Styling:** Tailwind CSS
- **Server state:** TanStack Query (React Query)
- **HTTP:** Native browser `fetch`, wrapped in a shared `request<T>()` helper pointed at `${VITE_API_URL}`
- **Routing:** `react-router-dom` (v6+)
- **Client state:** none beyond `useState` and React Query — no Redux, Zustand, or equivalent

## Project layout

```
frontend/src/
├── main.tsx                # Entry point, router, QueryClientProvider
├── App.tsx                 # Route definitions, layout shell
├── api/
│   ├── client.ts           # request<T>() fetch wrapper, baseURL, timeout
│   ├── recordings.ts       # fetchRecordings, fetchRecording, deleteRecording, analyzeAudio
│   └── health.ts
├── hooks/
│   ├── useRecordings.ts    # React Query hooks (list, detail, delete, analyze)
│   └── useHealth.ts
├── pages/
│   ├── Dashboard.tsx       # Upload zone + in-progress + recent
│   ├── RecordingList.tsx   # /recordings — full list with search
│   └── RecordingDetail.tsx # /recordings/:id
├── components/             # See doc 10
├── lib/
│   ├── formatDuration.ts
│   └── cn.ts               # className merge helper
├── types/
│   └── recording.ts        # Mirrors the backend DTO (copied, not shared)
└── styles/
    └── index.css           # Tailwind entry
```

## Routing

```tsx
// frontend/src/App.tsx
<Routes>
  <Route path="/" element={<Dashboard />} />
  <Route path="/recordings" element={<RecordingList />} />
  <Route path="/recordings/:id" element={<RecordingDetail />} />
</Routes>
```

Three routes is the entire app. `Dashboard` is where uploads happen and where in-progress pipelines show live progress. `RecordingList` is the searchable history. `RecordingDetail` is the reading view for a single recording.

## Data fetching (React Query)

All server data goes through React Query. One hook per logical operation:

```ts
// frontend/src/hooks/useRecordings.ts
export function useRecordings(search?: string) {
  return useQuery({
    queryKey: ['recordings', search],
    queryFn: () => fetchRecordings(search),
    staleTime: 30_000,
  });
}

export function useRecording(id: number) {
  return useQuery({
    queryKey: ['recordings', id],
    queryFn: () => fetchRecording(id),
  });
}

export function useAnalyzeAudio() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: analyzeAudio,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['recordings'] }),
  });
}
```

Query keys are namespaced by endpoint: `['recordings']`, `['recordings', id]`, `['health']`.

## HTTP client

```ts
// frontend/src/api/client.ts
const BASE_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';
const TIMEOUT_MS = 20 * 60 * 1000; // 20 minutes — matches upstream whisper + Ollama tolerances

export async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(`${BASE_URL}${path}`, { ...init, signal: controller.signal });
    if (!res.ok) {
      let message = `HTTP ${res.status}`;
      try { const body = await res.json(); message = body?.message ?? message; } catch {}
      throw new Error(message);
    }
    if (res.status === 204) return undefined as T;
    return res.json() as Promise<T>;
  } catch (err: any) {
    if (err.name === 'AbortError') throw new Error('Request timed out');
    throw err instanceof Error ? err : new Error(String(err));
  } finally {
    clearTimeout(timer);
  }
}
```

Uses the browser's built-in `fetch` — no external HTTP library. The `request<T>()` helper normalizes backend error envelopes (see [`04-api-design.md`](04-api-design.md)) so components can render the same error UI regardless of which endpoint failed. **Note:** do not set `Content-Type` manually for `FormData` requests — the browser sets it automatically with the correct multipart boundary.

## Upload flow

`POST /audio/analyze` is a long-running request (up to ~15 minutes for a 30-minute recording). The UI:

1. Shows the `UploadZone` accepting the file.
2. On drop, calls `useAnalyzeAudio().mutate(file)`.
3. Renders `ProgressStepper` driven by the mutation's `isPending` state. In v1 the steps (`uploading → transcribing → analyzing`) are **simulated client-side** because the backend response is a single blocking call. A future upgrade to server-sent events would let the stepper reflect real backend state.
4. On success, navigates to `/recordings/:id` for the new row.
5. On error, shows an error toast with the backend's error message.

## State philosophy

The app has essentially no client-side state. Everything interesting is on the server, cached by React Query. The only `useState` in the codebase should be:

- The search input's draft value (before it's committed to a query).
- The upload zone's drag-over highlight.
- Open/closed state of ephemeral UI (toasts, menus).

If you reach for a global state library in v1, stop and ask whether the state can live in the server instead.

## Tailwind setup

Standard `tailwind.config.js` with `content: ['./src/**/*.{ts,tsx}']`. No custom theme in v1 — stick to default spacing/color scales. Component-level styling is inline via `className`; no CSS modules or styled-components. A single `styles/index.css` handles the `@tailwind base; @tailwind components; @tailwind utilities;` directives.

## TypeScript and DTO sharing

Frontend and backend both live in this repo, so DTO types *could* be shared via a workspace package. For v1, they are **copied by hand** — `frontend/src/types/recording.ts` mirrors the backend DTO. When either side drifts, the copy is updated manually.

A shared `packages/types` workspace is a *possible future direction* but isn't worth the build complexity in v1.

## What this doc deliberately does not cover

- Individual component props and behavior — see [`10-frontend-components.md`](10-frontend-components.md).
- Tailwind theming beyond the defaults — not relevant in v1.
- Frontend unit testing — out of scope for v1 ([`11-unit-testing.md`](11-unit-testing.md) covers the backend only).
- Production build pipeline — see [`14-build-deployment.md`](14-build-deployment.md).

---

**Status:** `draft`

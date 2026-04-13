# 10 · Frontend Component Guide

Every React component used in v1 — what it does, its props, and where it's used. Architectural context in [`09-frontend-architecture.md`](09-frontend-architecture.md).

All components live under `frontend/src/components/` unless noted.

## UploadZone

**File:** `components/UploadZone.tsx`
**Props:**
```ts
interface UploadZoneProps {
  onFile: (file: File) => void;
  disabled?: boolean;
  className?: string;
}
```

A drag-and-drop area that also accepts clicks to open a native file picker. The `<input>` is hardcoded to `accept="audio/mpeg,.mp3,audio/aac,audio/x-aac,.aac,audio/mp4,audio/x-m4a,.m4a"`.

Rejects files that don't end in `.mp3`, `.aac`, or `.m4a` client-side with a short error message. The backend validates again — client-side validation is purely for UX, not security. `.aac` and `.m4a` files are converted to `.mp3` server-side by ffmpeg before transcription. (`.m4a` is the default format for iPhone Voice Memos — AAC audio inside an MP4 container.)

## ProgressStepper

**File:** `components/ProgressStepper.tsx`
**Props:**
```ts
interface ProgressStepperProps {
  state: 'idle' | 'uploading' | 'transcribing' | 'analyzing' | 'complete' | 'error';
  errorMessage?: string;
  className?: string;
}
```

Horizontal stepper with three steps: **Upload → Transcribe → Analyze**. Highlights the current step, checks off completed ones, shows a spinner on the active one, and renders `errorMessage` below on `'error'`.

In v1 the stepper is **time-sliced client-side** — the mutation is a single blocking HTTP call, so we can't observe real server progress. The upgrade path is server-sent events from the backend; a note is in [`09-frontend-architecture.md`](09-frontend-architecture.md).

## TranscriptViewer

**File:** `components/TranscriptViewer.tsx`
**Props:**
```ts
interface TranscriptViewerProps {
  text: string;
  highlight?: string;      // optional search term to highlight inline
  className?: string;
}
```

Renders the full transcript with soft-wrapped paragraphs. If `highlight` is set, wraps matching substrings in `<mark>`. No word-level timestamps in v1 — whisper.cpp supports them but we don't plumb them through (possible future feature).

## SummaryCard

**File:** `components/SummaryCard.tsx`
**Props:**
```ts
interface SummaryCardProps {
  summary: string;
  className?: string;
}
```

Rounded card with a heading and the summary text. Copy-to-clipboard button in the top-right corner. Purely presentational.

## ActionItemsList

**File:** `components/ActionItemsList.tsx`
**Props:**
```ts
interface ActionItemsListProps {
  items: string[];
  emptyMessage?: string;   // default: 'No action items found.'
  className?: string;
}
```

Checklist-style rendering. Checkbox state is **local-only** in v1 (lost on navigation) — action items are not persisted as "done/not done" because the schema in [`03-database-schema.md`](03-database-schema.md) stores them as a plain array of strings. Persisting check state is a *possible future feature* that would require a schema change.

## RecordingList

**File:** `components/RecordingList.tsx`
**Props:**
```ts
interface RecordingListProps {
  recordings: Recording[];
  onSelect: (id: number) => void;
  isLoading?: boolean;
  className?: string;
}
```

Vertical list of cards. Each row shows filename, duration (via `formatDuration`), created-at date, and a one-line snippet from the summary. Click anywhere on a row navigates to `/recordings/:id` via `onSelect`.

- **Loading state** — renders skeleton cards.
- **Empty state** — renders "No recordings yet — drop an `.mp3`, `.aac`, or `.m4a` on the dashboard to get started."

## SearchBar

**File:** `components/SearchBar.tsx`
**Props:**
```ts
interface SearchBarProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
}
```

Debounced text input (300ms) that drives the `search` query parameter for `GET /recordings`. The debounce is **inside** `SearchBar` so parents don't need to worry about it — they can pass the live value straight to React Query.

## Component-to-page map

| Page | Components used |
|---|---|
| `Dashboard` | `UploadZone`, `ProgressStepper`, `RecordingList` (recent 5) |
| `RecordingList` (page) | `SearchBar`, `RecordingList` (component, full) |
| `RecordingDetail` | `TranscriptViewer`, `SummaryCard`, `ActionItemsList` |

Note the naming collision: `RecordingList.tsx` is both a page (under `pages/`) and a component (under `components/`). They are deliberately separate: the component renders a list given data; the page owns the data fetching and the `SearchBar`.

## Styling conventions

- All components accept an optional `className` prop for page-level layout overrides.
- **No component manages its own margin** — only padding. Margin is always the parent's responsibility. Enforced by convention.
- **Accessibility.** Every interactive element has a visible focus ring. `UploadZone` has a keyboard-activated file picker fallback (the click target is a real `<button>`).
- **No emoji in UI strings.** Keep error messages and empty states text-only.

---

**Status:** `draft`

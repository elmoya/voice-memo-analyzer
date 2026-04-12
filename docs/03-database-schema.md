# 03 · Database Schema

This document defines the SQLite schema managed by TypeORM for the `recordings` table — the only table in v1.

## `recordings` table

| Column | Type | Null? | Default | Notes |
|---|---|---|---|---|
| `id` | `INTEGER` (PK, autoincrement) | no | — | SQLite rowid |
| `filename` | `TEXT` | no | — | Original filename from upload |
| `file_path` | `TEXT` | no | — | Absolute path inside the `api` container (`/app/uploads/...`) |
| `duration_sec` | `INTEGER` | yes | `NULL` | Populated after whisper.cpp responds |
| `transcript` | `TEXT` | yes | `NULL` | Full transcript; nullable so the row can be created before transcription completes |
| `summary` | `TEXT` | yes | `NULL` | LLM-produced summary; nullable for the same reason |
| `action_items` | `TEXT` (JSON) | yes | `NULL` | Serialized JSON array of strings |
| `status` | `TEXT` | no | `'pending'` | One of: `pending`, `transcribing`, `analyzing`, `complete`, `error` |
| `error_message` | `TEXT` | yes | `NULL` | Populated when `status = 'error'` |
| `created_at` | `DATETIME` | no | `CURRENT_TIMESTAMP` | Row insertion time |

### Indexes

- `idx_recordings_created_at` on `created_at DESC` — supports the default "newest first" listing.
- `idx_recordings_status` on `status` — supports filtering in-progress rows on the dashboard.

A full-text search index is intentionally **not** added in v1. SQLite `LIKE '%query%'` on `transcript` and `summary` is good enough for the recording volumes a single user will generate. Revisit if search gets visibly slow.

## TypeORM entity (sketch)

```ts
// backend/src/recordings/recording.entity.ts
export type RecordingStatus =
  | 'pending'
  | 'transcribing'
  | 'analyzing'
  | 'complete'
  | 'error';

@Entity('recordings')
export class Recording {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column() filename!: string;
  @Column() file_path!: string;

  @Column({ type: 'int', nullable: true })
  duration_sec!: number | null;

  @Column({ type: 'text', nullable: true })
  transcript!: string | null;

  @Column({ type: 'text', nullable: true })
  summary!: string | null;

  @Column({ type: 'text', nullable: true, transformer: jsonTransformer })
  action_items!: string[] | null;

  @Column({ default: 'pending' })
  status!: RecordingStatus;

  @Column({ type: 'text', nullable: true })
  error_message!: string | null;

  @CreateDateColumn()
  created_at!: Date;
}
```

`jsonTransformer` serializes the `action_items` array on write and parses it on read. Defined once in `backend/src/recordings/recording.entity.ts` alongside the entity.

## Why `transcript`, `summary`, and `action_items` are nullable

The pipeline is staged: the row is inserted immediately on upload, and each stage fills in its own columns as it completes. Any stage can fail, leaving some columns populated and others null. This is intentional — the frontend uses the `status` column (plus which fields are null) to render progress without needing a separate "jobs" table.

## Migrations

- **Development.** TypeORM `synchronize: true` — the schema is recreated from entities on app start. Fine because the app is local and we can blow the volume away with `docker compose down -v`.
- **Long-lived / production volumes.** Explicit TypeORM migrations in `backend/src/migrations/`. **Never** enable `synchronize: true` against a volume you care about.

Realistically, "production" for a single-user local app just means "my database I don't want to lose" — same treatment.

## Door left open for multi-user

Per [`00-project-overview.md`](00-project-overview.md), v1 is single-user but multi-user is a *possible future direction*. To make that addition non-destructive:

- No column is named in a way that presumes a single owner (no `my_*`, no `user_*_default`).
- When multi-user lands, the migration will be: `ALTER TABLE recordings ADD COLUMN owner_id INTEGER NULL`. SQLite handles adding nullable columns in place.
- The `action_items` JSON blob stays inside the row — it does not need its own table, and adding a `user_id` there later is trivial because there isn't one.
- Indexes don't assume single-user cardinality; an `idx_recordings_owner_created` compound index can be added later without reshaping existing ones.

Do not add any of this now. Just don't foreclose it.

## Volume and file path

The SQLite file lives at `DB_PATH` (default `/app/data/db.sqlite`), mounted from the `db-data` volume defined in [`02-docker-infrastructure.md`](02-docker-infrastructure.md). The file does not exist in the host working tree — backups and snapshots are a `docker volume` operation, documented in [`14-build-deployment.md`](14-build-deployment.md).

---

**Status:** `draft`

# Persistence and deletion

```mermaid
erDiagram
 profiles ||--o{ sessions : authenticates
 profiles ||--o{ workspaces : owns
 workspaces ||--o{ members : grants
 workspaces ||--o{ sources : queues
 sources ||--o{ chunks : contains
 profiles ||--o{ conversations : opens
 workspaces ||--o{ conversations : scopes
 conversations o|--o{ items : records
 profiles ||--o{ items : studies
 workspaces ||--o{ items : scopes
 profiles ||--o{ events : performs
 profiles ||--o{ feedback : submits
 plans ||..o{ profiles : limits
```

The first schema is defined in server/db.py. Run python -m server.db with the application table owner before starting services. It creates missing objects and seeds three plan hypotheses without overwriting prices. It does not alter existing columns. Introduce versioned migrations before schema changes. Run against a dedicated empty database, never an existing public schema with colliding table names. PostgreSQL requires vector extension privileges during setup. RLS is enabled without end-user policies. Only the trusted table owner should run API and worker queries. Browser database access is intentionally absent. See [Supabase RLS guidance](https://supabase.com/docs/guides/database/postgres/row-level-security).

String UUIDs identify records. Invitations use unique workspace/email pairs, expire before acceptance after seven days and require a matching account. Only owners can invite and remove members. The source row is also the durable job with state, error and last update. A worker claims a row transactionally. PostgreSQL uses SKIP LOCKED. SQLite should run one worker. A stale processing state becomes retryable after three hours. Source deletion cascades through chunks, and workers check the parent before writing results.

Items group private answer pairs, quizzes and results, cards, notes, topic corrections and plan tasks. Their typed payloads and evidence snapshots use JSON. No answer key leaves the private quiz API before submission. Each attempt is single-use. Regenerate to practice again. Deleting a source removes the original and vectors but redacts source references in stored items, leaving previously generated text and quiz content intact. Delete affected items or the workspace to clear these. Database and file writes are separate, so reconcile orphaned blobs after interruptions. Account deletion clears app rows, excluding separately hosted auth records, backups and any copies made by other users. Authorize on every request even when an ID is unguessable.

# API quick reference

Use the same origin for local development, or a credentialed request from the single configured FRONTEND_ORIGIN for hosted testing. Base path is /api/v1. FastAPI exposes /docs and /openapi.json on the backend. Add X-Lens with value 1 on every write. Send JSON except for multipart uploads. Authentication uses an HttpOnly lens cookie. Only the configured frontend origin can use cross-origin credentials. Failures generally contain detail. Check the X-Request-ID response header. Look for 401 when signed out, 403 on admin denial, 404 for inaccessible records, 409 for conflicts, 413/415/422 for input and 429 for quotas.

|Request|Purpose|
|---|---|
|GET /health, /ready, /config|Process, DB check and public auth/model flags|
|POST /session, DELETE /session|Local login with email/password and optional signup boolean, sign out|
|POST /exchange|Exchange Supabase bearer token for a short app session|
|GET, PUT, DELETE /me|Profile, plans, source status, grant list and activity. Set goal and consent or erase app data|
|POST /spaces, PUT or DELETE /spaces/{w}|Create, replace metadata, remove owned workspace|
|POST /spaces/{w}/files?kind=Notes|Multipart file field. Use Syllabus or Past paper for analysis|
|GET /files/{id}, /files/{id}/text|Authorized bytes with ranges, extracted text with locations|
|PUT or DELETE /files/{id}|Send name, kind or retry true. Delete also removes vectors|
|POST /spaces/{w}/chat|question, selected source ID array, optional thread or general. Read newline-delimited JSON with thread, status, token, done or error. Source mode buffers generated text until evidence checks finish. General mode streams tokens. Refetch items for authoritative citations|
|GET /spaces/{w}/items|Private history and study outputs|
|PUT /items/{id}, PUT /threads/{id}|Save, vote, log click or edit content. Rename/pin a thread|
|DELETE /records/item/{id} or /records/thread/{id}|Remove output or entire conversation|
|POST /spaces/{w}/study|kind Notes, Quiz or Card plus selected, topic, style, count, mode|
|POST /items/{id}/submit|JSON array of answers in order|
|POST /spaces/{w}/cards, POST /items/{id}/review?rating=Good|Manual card and review|
|GET /spaces/{w}/exam, PUT /spaces/{w}/topics|Evidence report and corrected topic string array|
|POST /spaces/{w}/plan, PUT /tasks/{id}?date=YYYY-MM-DD&done=true|Generate with exam, hours, start, pause and optional utc_offset in minutes east of UTC. Move or complete a block|
|GET or POST /spaces/{w}/members, POST /accept/{id}, DELETE /members/{id}|In-app sharing|
|POST /feedback, PUT /feedback/{id}, GET /admin?days=7|Submit category and body, triage status, view aggregate data|

## Example

```bash
curl -c cookie.txt -H 'X-Lens: 1' -H 'Content-Type: application/json' -d '{"email":"student@example.com","password":"unique-test-only","signup":true}' http://localhost:8000/api/v1/session
curl -b cookie.txt http://localhost:8000/api/v1/me
```

Keep cookie files outside Git. The initial API returns complete per-workspace collections. Paginate and implement shared rate limits before growing the cohort.

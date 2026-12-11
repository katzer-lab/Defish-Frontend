# Defish — PR3: server, accounts and database

PR3 keeps FastAPI, SQLAlchemy, PostgreSQL, Redis and RabbitMQ. It adds database-backed public examples, accounts, private automatic history and saved feedback. All development and checks were local; no deployment or production database changes were performed.

## Data model

Six application tables are linked by foreign keys. `users` may also contain guest/legacy identities with no email/password hash. Only registered accounts can sign in or read history. `catalogue_examples` links to 15 public `fish_analyses` with NULL owner; each analysis links to its detections. Personal analyses are never inserted into this catalogue. `browser_sessions` and optional feedback ownership reference `users`.

| Table | Field | SQL type | Constraints / purpose |
|---|---|---|---|
| `users` | `id` | `INTEGER` | PK. NOT NULL. Primary key. |
| `users` | `ip_address` | `VARCHAR(45)` | Legacy anonymous metadata; nullable and never used to authenticate. |
| `users` | `created_at` | `TIMESTAMPTZ` | Creation timestamp. |
| `users` | `name` | `VARCHAR(80)` | Display name / feedback sender name. |
| `users` | `email` | `VARCHAR(254)` | Normalized email; unique for accounts. NULL identifies a guest/legacy row. |
| `users` | `password_hash` | `VARCHAR(255)` | Argon2id encoded password hash; NULL for guest/legacy identities, which cannot sign in. |
| `browser_sessions` | `token_hash` | `VARCHAR(64)` | PK. NOT NULL. SHA-256 of a random browser session token; the token itself is only in an HttpOnly cookie. |
| `browser_sessions` | `user_id` | `INTEGER` | FK → users.id. NOT NULL. Owner/account reference; selected from the session, never trusted from a submitted payload. |
| `browser_sessions` | `expires_at` | `TIMESTAMPTZ` | NOT NULL. Session expiration (UTC). |
| `feedback_messages` | `id` | `INTEGER` | PK. NOT NULL. Primary key. |
| `feedback_messages` | `user_id` | `INTEGER` | FK → users.id. Owner/account reference; selected from the session, never trusted from a submitted payload. |
| `feedback_messages` | `name` | `VARCHAR(80)` | NOT NULL. Display name / feedback sender name. |
| `feedback_messages` | `email` | `VARCHAR(254)` | NOT NULL. Required sender email; not unique. |
| `feedback_messages` | `message` | `TEXT` | NOT NULL. Feedback text, 10–2000 characters. |
| `feedback_messages` | `created_at` | `TIMESTAMPTZ` | NOT NULL. Creation timestamp. |
| `fish_analyses` | `id` | `INTEGER` | PK. NOT NULL. Primary key. |
| `fish_analyses` | `user_id` | `INTEGER` | FK → users.id. Owner/account reference; selected from the session, never trusted from a submitted payload. |
| `fish_analyses` | `image_path` | `VARCHAR` | NOT NULL. Original filename, without client directory components. |
| `fish_analyses` | `processed_image_path` | `VARCHAR` | Legacy compatibility field, unused for new analyses. |
| `fish_analyses` | `total_objects` | `INTEGER` | Number of detected fish. |
| `fish_analyses` | `result_payload` | `JSON` | Aggregate result, confidence, recommendations, original dimensions and image format. |
| `fish_analyses` | `stored_photo` | `VARCHAR(80)` | Random private photo filename, not a public URL. |
| `fish_analyses` | `created_at` | `TIMESTAMPTZ` | Creation timestamp. |
| `catalogue_examples` | `id` | `VARCHAR(40)` | PK. NOT NULL. Primary key. |
| `catalogue_examples` | `title` | `VARCHAR(200)` | NOT NULL. Public example title. |
| `catalogue_examples` | `sort_order` | `INTEGER` | NOT NULL. Curated order. |
| `catalogue_examples` | `analysis_id` | `INTEGER` | FK → fish_analyses.id. NOT NULL. Analysis referenced by the example/detection. |
| `catalogue_examples` | `details` | `JSON` | NOT NULL. Public photo URLs, alt text and source/author/license. |
| `detections` | `id` | `INTEGER` | PK. NOT NULL. Primary key. |
| `detections` | `analysis_id` | `INTEGER` | FK → fish_analyses.id. Analysis referenced by the example/detection. |
| `detections` | `x_min` | `FLOAT` | NOT NULL. Left original-pixel coordinate. |
| `detections` | `y_min` | `FLOAT` | NOT NULL. Top original-pixel coordinate. |
| `detections` | `x_max` | `FLOAT` | NOT NULL. Right original-pixel coordinate. |
| `detections` | `y_max` | `FLOAT` | NOT NULL. Bottom original-pixel coordinate. |
| `detections` | `detection_class` | `VARCHAR(50)` | Detector class. |
| `detections` | `classification_class` | `VARCHAR(50)` | Predicted condition class. |
| `detections` | `detection_confidence` | `FLOAT` | Detector confidence. |
| `detections` | `classification_confidence` | `FLOAT` | Classifier confidence. |
| `detections` | `recommendations` | `TEXT` | Per-fish advice from the original pipeline. |
| `detections` | `uncertain` | `BOOLEAN` | NOT NULL. Original uncertainty flag. |
| `detections` | `top3` | `JSON` | Three alternative classes and confidence values. |

## Initialization and migration

`python prestart.py` waits for PostgreSQL and applies Alembic through revision `0002`. The recognized original unversioned schema is stamped `0001` before the additive migration. Existing rows and primary keys are preserved; their IPs are not assigned to registered accounts. A destructive downgrade is intentionally refused because it would discard account/message data.

`python seed_catalogue.py` idempotently imports `data/examples.json`. These are the same 15 PR1 examples and 21 real detections, without editing their confidence, boxes, uncertainty or attribution. The database is the runtime source for Home, Examples, Analyze's prepared results and detail pages. The frontend's earlier JSON snapshot is retained only for build route names and test fixtures, and is not imported by the active site components.

## API

| Method | Path | Behavior |
|---|---|---|
| POST | /auth/register | Name (2–80), email and password (8–128); creates account and session, 201. |
| POST | /auth/login | Email/password, generic 401 on failure. |
| GET | /auth/me | Current registered account; 401 for a guest. |
| POST | /auth/logout | Revokes the session and expires the cookie, 204. |
| GET | /examples | Public catalogue from PostgreSQL. |
| GET | /examples/{id} | One public example; 404 if missing. |
| POST | /analyze | Existing image upload; registered users save successful results, guests do not. |
| GET | /analyze-result/{task_id} | Poll only a task belonging to the current browser identity. |
| POST | /cancel/{task_id} | Cancel only a task belonging to the current browser identity. |
| GET | /history | Current account's completed analyses, newest first. |
| GET | /history/{id} | Full saved result for its owner. |
| GET | /history/{id}/photo | Owner-checked private photo, no-store. |
| POST | /feedback | Validates and stores a message; 201 and a reference id. |

Unknown/foreign private records return 404, missing/expired authentication returns 401, malformed fields return 422 and duplicate account email returns 409. Maintenance cache routes require a separate `MAINTENANCE_TOKEN`; they are disabled when it is unset. No public list of feedback messages or password hashes is exposed.

## Sessions and queries

Passwords are processed by `pwdlib[argon2]` (Argon2id). Browser sessions use cryptographically random tokens, with only their SHA-256 digest stored in the database. Cookies are HttpOnly and SameSite=Lax. Account sessions last seven days; guest sessions one day. Logout deletes the session row. State-changing browser requests reject foreign Origins. `FRONTEND_ORIGINS` is an explicit allowlist; `COOKIE_SECURE=true` is required when running over HTTPS. Local checks use HTTP on loopback.

SQLAlchemy expressions bind values separately from SQL text, including email, example id, analysis id and owner id. The server checks ownership on the history result, photo, task result and cancellation endpoints. An IP address is not an account credential. No user passwords, database files or session tokens should be committed.

## Durable and guest results

A shared `history_store.store_result` path handles both real worker output and cache hits. It stores all detections, original coordinates, uncertainty and top-three classes in PostgreSQL, and a private photo in `MEDIA_DIR` outside the web root. Private filenames are generated by the server; request filenames cannot choose filesystem paths. Worker cancellation rolls back rows and removes an uncommitted photo. Guest tasks keep only temporary Redis results. Cache hits get a fresh per-upload id and never reuse another account's ownership.

The history and its photos remain readable after Redis loss and service/database restart. This was checked on the actual local PostgreSQL/Redis/API, not just with mocks. Preserving `MEDIA_DIR` is necessary when restarting/recreating the runtime.

## Feedback and interface

The existing preview stays. The user then presses Send message, which saves to PostgreSQL and displays the returned reference number. Fields are disabled while sending. There is no email delivery. Guests can submit a message with NULL user_id; signed-in senders are linked to their account.

The frontend adds `/register/`, `/login/` and `/history/`, plus `/history/{id}/`. Its original logo, Manrope, palette, catalogue filters, HEIC conversion, boxes, crops, top-three predictions, keyboard handling and panel resizing are retained. Data fetches use the existing native-fetch wrapper with cookies. HTML snapshots have a route marker; dynamic history paths mount the correct component rather than hydrating a Home snapshot.

## Local checks

- 73 backend tests pass, one optional `pgserver` test is skipped. SQLite and fake services are used only inside these unit tests.
- Real PostgreSQL checks apply `0001 → 0002`, preserve legacy rows, and pass `alembic check`.
- 60 frontend tests, ESLint and build pass; 23 HTML shells are prerendered.
- Real local models, broker, API and PostgreSQL were used for account and guest analyses. No inference response was mocked in the browser runs.
- Two browser accounts: foreign history, photo, task result and cancellation all return 404. Guest history returns 401. Cache hits preserve full detections in the owner's history.
- History/photo/crop survived restart of API, worker, PostgreSQL and Redis and an explicit flush of local Redis.
- Registration errors, failed login, logout/login, saved feedback and 360 px layouts were checked. No React page errors or horizontal overflow in the final runs.

The report and screenshot evidence are in the separate PR3 coursework folder. Earlier `docs/` architecture documents describe the pre-account baseline; this file is the current PR3 behavior.

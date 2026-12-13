# Room to grow

A calm, mobile-friendly renovation planner. Static frontend on GitHub Pages; private cross-device storage uses a Cloudflare Worker + D1 (free plan, no paid services required).

## Current deployment boundary

The frontend can be published without a backend, but **private board creation is deliberately disabled until a real API URL is configured**. There is no demo mode or local-only substitute. When the backend is missing, the landing page shows an explicit unavailable notice instead of a non-working create button. A public frontend is not proof of working live cloud sync. No actual renovation data or edit links belong in this repository.

## Features

- Phases ordered by urgency; drag phases and groups (including between phases).
- Sequential groups retain manual task order; parallel groups always sort descending by cost, including completed tasks.
- Move tasks across groups with mouse/touch drag or an accessible Move dialog; arrow buttons provide non-drag ordering.
- Add/edit/delete tasks, notes, EUR costs; reversible completion, separate total/completed/remaining costs.
- Integer-cent arithmetic; comma or dot decimal entry; limits validated both client and server.
- No login: 256-bit random private edit capability in the URL fragment. Anyone holding it can read and edit; no recovery if lost.
- Five-second visible-tab sync polling, immediate save, optimistic concurrency checks. Conflicts never overwrite another version. Unsynced drafts are retained in sessionStorage for that tab (not promised after closing it); export before closing.
- JSON import/export. Import replaces the board, explicitly described in the confirmation dialog. Backups exclude the link/token.

## Local verification

Use Node 22.12+ (tested on Node 26).

    npm ci
    npm test
    npx playwright install chromium
    npm run test:e2e
    npm run build

Playwright launches a local Worker with a real local D1 SQLite database and a Vite frontend; it does not mock cloud persistence. Local data stays in ignored .wrangler/. Tests use synthetic data only. Browser tests cover creation, edits, completion and reversal, exact totals, XSS escaping, drag/reorder, parallel sorting, mobile touch, two isolated browser contexts, reload persistence, offline drafts, unauthorized access, validation and simultaneous-write conflicts. Tests do not prove a production backend deployment.

## Connect and deploy the backend

One-time owner action on the Mac running this project:

    cd /Users/niels/.openclaw/workspace/projects/renovation-planner
    npx wrangler login --device --browser=false --scopes account:read workers_scripts:write d1:write

Approve Cloudflare OAuth in the browser using an existing account. This explicit scope list excludes billing, account-wide Workers storage, zones, routes, AI and unrelated products. Wrangler automatically adds offline_access for token refresh. Add user:read only if user identity inspection is needed; it is not required for deploying this Worker/D1 backend. The --device flow avoids a localhost callback and is suitable when approving from a phone. Without --device, the supported callback defaults are localhost:8976 (override with --callback-host/--callback-port). --use-keyring is available for OS-keychain credential storage. No login is started by merely viewing --help or --scopes-list. If an account is needed, the owner must create a free account and accept its terms personally. No billing activation is necessary. Never paste account tokens into chat, frontend code or GitHub variables prefixed VITE_.

Then the deployer can:

1. Run npx wrangler whoami and confirm the intended free account.
2. Run npx wrangler d1 create renovation-planner. Put its database_id into the existing wrangler.jsonc binding, preserving the rest. The UUID is a public resource identifier, not a credential.
3. Run npx wrangler d1 execute renovation-planner --remote --file backend/schema.sql.
4. Run npm run backend:deploy. Keep the existing free Workers plan; stop if an upgrade is required.
5. Set the GitHub Actions repository variable VITE_API_URL to the returned public https://renovation-planner-api.<account>.workers.dev URL (no trailing slash).
6. Dispatch the Deploy planner workflow. Configure GitHub Pages source as GitHub Actions.
7. Verify /health and unauthorized /board, then create a synthetic board from the deployed frontend. Verify two isolated browsers, reload, editing, exact totals and concurrent conflicts against the deployed API. Only then call the planner ready.

The frontend API origin is fixed at build time; private links cannot redirect credentials to a different backend. Changing the API endpoint requires a new trusted frontend deployment. ALLOWED_ORIGIN is https://nivadest.github.io (a web origin, not a path); it controls browser CORS, not authorization.

## Security and operations

- Read and write endpoints require the capability in Authorization, never in the request URL. Only SHA-256 token hashes are persisted in D1. No public board listing. A random incorrect token gets 404, missing/malformed credentials get 401.
- Board data is private by capability, **not end-to-end encrypted**. The Cloudflare account administrator can access the database. People with the private link can replace/delete tasks and export data. Treat it as a password; avoid sharing via public posts, screenshots or URL-scanning services.
- Notes/names are rendered as escaped text. All imported entity identifiers are restricted to safe ASCII. Limits: 50 phases, 200 groups, 1,000 tasks, 5,000 characters per note, 200 KB per board, €100,000,000 maximum per task.
- PUT uses atomic version-checked SQL; no read-then-write race. A lost acknowledgement can require exporting the draft then loading the latest version. There is intentionally no blind force-overwrite conflict button.
- Static assets bundle SortableJS locally; no external analytics, fonts or runtime CDN scripts. Referrer policy is no-referrer. API responses are no-store. Worker observability is disabled; do not enable request-header logging.
- Anonymous board creation is bounded by a 1,000-board hard cap. Free-tier request/DB quotas still apply; quota exhaustion is an availability risk, not a reason to activate billing. Before a broad public launch, add per-IP rate limiting or Turnstile (would need additional configuration). This is a personal-use app, not an unrestricted public board-hosting service.
- Board contents can be cleared through the UI, but account-level record deletion/token rotation is not yet a user feature. If a link is exposed: export, create a new board, import, then have the backend administrator remove the old token-hash row. Do not promise link revocation without doing this.
- Keep private backups. There is no account-based recovery or application-level history.

## Existing solutions considered

SortableJS (MIT, maintained) provides tested touch/pointer drag rather than custom gesture code. Vite builds static assets. Cloudflare Workers + D1 provides server-side authorization and atomic writes on a free tier; GitHub Pages alone cannot safely store private synced task data. No public GitHub issues/gists are used as a database.

# Red Line Arena lightweight participant backend

This folder contains an edge/serverless implementation for the participant-code workflow. It is intentionally separate from the dependency-free static frontend so the game still works locally when no API is deployed.

## Runtime contract

The implementation targets a Cloudflare Pages/Workers-style runtime:

- `serverless/api/answers.js` exports `onRequestPost({ request, env })` for `POST /api/answers`.
- `serverless/api/report.js` exports `onRequestGet({ request, env })` for `GET /api/report`.
- `env.DB` is a D1/SQLite-compatible binding.
- `env.FACILITATOR_REPORT_TOKEN` is a secret of at least 16 characters.
- Apply `schema.sql` once before serving traffic.

If your provider uses a different function convention, keep the request validation, hashing, SQL, and response shape and adapt only the export wrapper.

## Frontend behavior

The browser generates a persistent anonymous participant ID on first visit and stores it with a bounded answer history in `localStorage`; agents do not enter a code or log in. Daily checkpoint answers are added to a bounded queue and sent to `/api/answers` when online. Failed sends remain queued and retry on the next `online` or `visibilitychange` event.

The anonymous participant ID is sent over HTTPS so the endpoint can hash it; only the SHA-256 hash is stored. Legacy `participantCode` payloads remain accepted for queued answers from earlier versions. No names, emails, conversation text, raw Intercom identifiers, or answer text are sent.

## Report request

```bash
curl -H 'Authorization: Bearer $FACILITATOR_REPORT_TOKEN' https://example.com/api/report
```

The report returns per-participant accuracy, active days, five-day completion, weakest code, average handling time, timeout count, and group-level code totals.

The static frontend expects this handler at the same origin as `facilitator.html`. If the handler is not deployed, the dashboard reports that `/api/report` was not found instead of treating an HTML 404 page as report JSON. A 401/403 indicates a missing or incorrect `FACILITATOR_REPORT_TOKEN`; a 5xx indicates a runtime, database binding, or schema problem.

# API contract (proposed)

Switch over in `js/config.js`: `USE_MOCK: false`, `API_URL: "..."`.

- JSON in and out. Signed-in calls send `Authorization: Bearer <token>`.
- Errors: non-2xx status with `{ "message": "text shown to the user" }`.
- The server must check the role and every rule itself. The frontend checks are not security.
- Hash passwords. Approve teacher and assistant sign-ups before they become active.
- Hide purchase and network fields from students on the server.
- The server must allow the frontend's origin (CORS).

The mock functions in `js/api/` show the exact rules and field names for each call.

| Method and path | Body | Returns |
|---|---|---|
| POST /auth/login | id (ID or email), password | { user: {id,name,role,email}, token } |
| POST /auth/signup | id, name, role, email, password | nothing |
| POST /auth/forgot-password | email | nothing |
| GET /rooms | | rooms: id, name, type, os, bestFor, label, active, special, total, usable |
| GET /assets?room=&type= | | assets |
| GET /assets/{tag} | | asset: tag, type, room, seat, lifecycle, status, openIssues[], info{}, connections{}, software[] |
| POST /assets | type, room, tag, info{} | { tag } |
| PATCH /assets/{tag} | section, info{} or connections{} or software{} | nothing |
| POST /assets/{tag}/actions | action: maintenance, release, notWorking, dispose; note | nothing |
| GET /history?tag= | | tag, at, by, action, note (newest first) |
| GET /issues | | assistant: all; others: own |
| POST /issues | tag, title, category, equipment, severity (Low, Medium, High), description, email, files[] (names only for now) | issue with id (`ISS-2026-00001`) |
| POST /issues/{id}/actions | action: accept, reject, resolve, withdraw; note | nothing |
| GET /reservations | | reservations |
| POST /reservations | room, course, needed, date, start, end, note | nothing |
| POST /reservations/{id}/actions | action: confirm, reject, cancel; reason | nothing |
| GET /movements | | assistant: all; others: own |
| POST /movements | tags[], from, to, component, reason, date, type | nothing; the server assigns ids like `MR-2026-0001` |
| POST /movements/{id}/actions | action: accept, decline, arrive; note | nothing |
| GET /recommendations | | recommendations |
| POST /recommendations | tag, part, proposed, specs, compatibility, quantity, urgency (1 to 5), reason, benefit; optional: current, componentNo, maker, currentSpecs, others, url, courses, files[]; an optional `title` is shown when present | nothing |
| POST /recommendations/{id}/support | | nothing |
| POST /recommendations/{id}/review | status: Endorsed, Declined; response | nothing |

## Status names (use exactly)
- Asset: Working, Reported, In process, In maintenance, Not working, In transit, Disposed.
  `lifecycle` is null, "In maintenance", "Not working", "In transit" or "Disposed";
  when null, status comes from open issues.
- Issue: Awaiting verification, In progress, Resolved, Not accepted, Withdrawn
- Reservation: Pending, Confirmed, Rejected, Cancelled
- Movement: Pending approval, In transit, Completed, Declined
- Recommendation: Submitted, Endorsed, Declined

## Still needed on the backend
File upload for issue photos, automatic escalation of old issues, notifications.


## Implemented by the Node.js server (backend/)
Every endpoint above exists. Also:
- `POST /auth/reset-password` { token, password }; `DELETE /auth/me` { password }
- `GET /public/assets/:tag` needs no login: tag, type, room, seat, status, model, lastVerified
- `GET /files/:id` downloads an attachment (sender and lab assistant only)
- Issues and recommendations accept `multipart/form-data` with `files` when files are attached
- Signing up as teacher or assistant returns `{ pending: true }`; the account must be approved first
- Errors are always `{ "message": "..." }` with 400, 401, 403, 404, 409 or 429
- Creating an asset with a serial number already in use returns 409; resend with `confirmDuplicate: true` to save anyway

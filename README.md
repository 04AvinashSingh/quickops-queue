# QuickOps Ops Queue

A small persistent request triage app built with Next.js, TypeScript, and SQLite.

## Setup

Requires Node.js 22.13+ (Node 26 recommended) and npm.

```bash
npm install
npm run dev
```

Open http://localhost:3000. On first start the app creates `quickops.sqlite` in the project directory and loads `seed.json`. Stop and restart the server to verify persistence. To start over, stop the server and delete `quickops.sqlite` plus any `-wal` and `-shm` files.

```bash
npm test
npm run build
npm start
```

## API

- `GET /api/queue` returns `{ agents, requests }`. Each request includes `assignedAgentId` and `unassignedReason`.
- `POST /api/requests` accepts `{ "title": "Fix reporting endpoint", "priority": 2, "skill": "api", "effortPoints": 3 }`. Returns the created request with HTTP 201. Invalid input returns HTTP 400 with a `fields` object; malformed JSON returns HTTP 400.
- `POST /api/assignments/run` returns `{ "assignedCount": 6, "unassignedIds": ["R105", "R106", "R108"] }` for the initial seed. Repeating the run returns `assignedCount: 0`.

## Design Notes

Agents and requests live in SQLite tables. The request row stores the assigned agent ID or an unassigned reason. A meta table makes first-run seeding idempotent. New requests get a server-generated UUID and UTC timestamp.

The assignment operation runs in a SQLite transaction. It subtracts all existing assigned effort from agent capacity, then considers only unassigned requests ordered by priority, timestamp, and ID. For each request it chooses the eligible agent with the greatest capacity after assignment, breaking ties by lowest ID. If none is eligible, it distinguishes a missing skill from insufficient capacity. Existing assignments are preserved on every run.

Assumptions: unassigned reasons may be recalculated on later runs when new work is added; capacity is measured in effort points rather than number of requests; priorities remain fixed after creation. A further improvement would be a request audit log so coordinators could see when and why each assignment decision was made.

## Verification

The tests cover the seed outcome, skill mismatch, insufficient capacity, tie-breaking, request ordering, validation, and a second run with no changes. The expected first run assigns six requests and leaves R105, R106, and R108 unassigned.

## Submission status

Implementation time: 4.5 hours. No planned features are incomplete. A screenshot is included as `screenshot.jpg`.

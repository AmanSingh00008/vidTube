# vidTube

An Express and MongoDB backend in progress for a YouTube-inspired video sharing platform.

## Run locally

Use Node.js 22 or newer and an accessible MongoDB instance.

```sh
npm ci
cp .env.example .env
```

Set `MONGO_URI` in the repository-root `.env` to connect to your MongoDB
server. `MONGO_DB_NAME` selects the database and defaults to `vidTube` when absent.
An explicit name must be non-empty and must not contain whitespace. The
MongoDB server selection defaults to 8 seconds; `MONGO_CONNECT_TIMEOUT_MS`
can configure a 1000–60000 millisecond timeout. The
API listens on `PORT` (default `4000`) after connecting to MongoDB. Set
`CORS_ORIGIN` to your browser client's origin. The sample config supports local
health checks; account authentication and remote uploads require additional
private configuration, not included in the sample. Never commit `.env` or local
variants containing credentials. After editing `.env`, run `npm start`.

```sh
curl --fail http://localhost:4000/api/v1/healthcheck
```

The health endpoint confirms that Express can respond. It does not probe
MongoDB after startup. Use `GET /api/v1/healthcheck/ready` to check Mongoose’s
current connection state (200 connected, 503 otherwise). This is not an active
database ping; both probes use `Cache-Control: no-store`.

## Smoke tests

```sh
npm test
```

The tests start the app on an ephemeral loopback port. They cover the health
response, unknown routes, missing login fields and a signed-out account request.
They do not require MongoDB, Cloudinary, or credentials. Account input tests also confirm missing and non-string registration/login fields are rejected before database lookup.

## Project status

The app currently mounts health and account routes. Video, comment, reaction,
subscription and playlist code exists, but those routers are not integrated
into the startup app. Database-backed account workflows and remote uploads
are not covered by the smoke tests. This is not a deployment guide.

Responses under `/api` handled by Express carry a server-generated `X-Request-Id`, which is logged for
unexpected 500 errors without the request body or token values.

On SIGTERM or SIGINT, readiness immediately reports `503` during draining even if MongoDB remains connected. vidTube drains HTTP requests (ten-second grace period)
and disconnects from MongoDB.
New application requests arriving on existing connections during draining receive a non-cacheable 503 and the connection closes; health probes remain available.

HTTP receive timeouts are explicit: 15 seconds for headers, 300 seconds for the complete request, and 5 seconds of idle keep-alive time. Node checks incomplete connections every second so receive deadlines are enforced on a shorter sweep than its default 30 seconds. These are transport receive limits, not application execution deadlines.

The API logs requests taking at least one second and premature response closes as structured events with request ID and duration. Logs omit URLs, headers, cookies, and request bodies.

Requests rejected by the HTTP server before they reach Express (for example,
partial headers that time out) cannot receive an application request ID or
produce an application timing event. The HTTP regression suite also exercises
correlation of completed and interrupted responses over real sockets.

# AlumiNet Architecture Specification

## Overview
AlumiNet is engineered as a monolithic MERN architecture designed for maintainability, low operational latency, and real-time bi-directional responsiveness.

```
[ Client: React 18 / Vite / Tailwind ]
       │                      ▲
       │ HTTPS REST           │ WebSocket (Socket.io)
       ▼                      │
[ Express.js Gateway ]────────┘
   ├── Security Layer (Helmet, CORS, Rate Limiters)
   ├── Fraud Detection Middleware (IP rate bursts, cumulative scoring)
   ├── JWT Auth Middleware (RBAC: Student, Alumni, Admin)
   │
   ├── Core Services
   │    ├── Matching Engine (Weighted Skills 60% + Interests 40%)
   │    ├── AI Service (Groq SDK: openai/gpt-oss-20b, set by GROQ_MODEL)
   │    └── Notification & Real-Time Handler
   │
   └── Persistence Layer (MongoDB Atlas via Mongoose)
```

## Frontend Architecture
- **Single Page Application:** React 18 with Vite for optimized bundling and instant HMR.
- **State Segregation:** Global stores managed cleanly via Zustand (`authStore`, `socketStore`, `themeStore`), avoiding component re-render cascading.
- **Design System:** Tailwind CSS with responsive layout and glassmorphism styling, anchored to a normalized `15px` root typography scale.

## Backend Architecture
- **MVC Design Pattern:** Separation of concerns across Models, Controllers, Routes, Services, and Middleware.
- **Security & RBAC:** All sensitive routes enforce token verification and role permissions.
- **Automated Fraud Scoring:** Heuristic middleware evaluates request anomalies, with a background decay timer (`decayFraudScores`) running every 24 hours.


## Server folder layout

The server is organised by **feature module**. Everything about one feature (its data, routes, rules and
validation) sits in one folder; the rest of `src/` is shared infrastructure.

```
server/
  src/
    app.js             Express app: middleware, routes, static avatars, error handler (does not listen)
    server.js          Entry point: env check, HTTP server, Socket.io, MongoDB, background jobs, listen
    config/            env.js (loads .env once, checks required variables), db.js
    modules/           One folder per feature (see "The module pattern" below)
      achievements/ admin/ ai/ auth/ chat/ events/ forum/ jobs/
      mentorship/ notifications/ search/ study-groups/ users/ verification/
    middleware/        auth (JWT + roles), fraud detection and login lockout, validate, errorHandler
    services/          Shared infrastructure: emailService, storage (avatar files, local or Cloudinary)
    socket/            Socket.io connection layer: index.js (connection), auth.js (JWT handshake),
                       restriction.js (flagged users can't write), presence.js (who is online).
                       Each module's own events live in the module (modules/chat/chat.socket.js).
    jobs/              Scheduled jobs: fraudDecay.job.js (+ systemState.model.js, the job's bookkeeping)
    utils/             ApiError, asyncHandler, escapeRegex, uploadPaths
  scripts/             seed.js, smoke-test.mjs, migrate-private-uploads.js
  uploads/             Avatars (public) and private documents (outside src/)
```

## The module pattern

Every folder in `src/modules/` follows the same shape, and a request always flows in one direction:

```
request -> routes -> (validator -> validate) -> controller -> service -> model -> database
```

| File | Job |
|---|---|
| `<name>.model.js` | The Mongoose schema (only for modules that own data) |
| `<name>.routes.js` | URL paths, and the middleware in order: authentication and role checks first, then validation |
| `<name>.validator.js` | `express-validator` rules for the body, query and `:id` parameters |
| `<name>.controller.js` | Thin: read the request, call the service, send the response. Wrapped in `asyncHandler`, no `try/catch` |
| `<name>.service.js` | All database logic and business rules. Knows nothing about `req` or `res`. Throws `ApiError` for rule violations |

Rules that keep it consistent:

- **Errors.** Services throw `ApiError(status, message)`. `asyncHandler` passes it to `middleware/errorHandler.js`,
  which answers `{ "error": "..." }` (plus `details` for validation failures). Stack traces are only logged, never sent.
- **Validation.** Rules run after authentication and role checks, so someone who may not call a route never learns
  what it expects. A bad body is a 400 with clear messages. A malformed `:id` is a 404, via `validate.idParam('Thing not found')`.
- **Modules call each other through services**, for example `notifications.service.createNotification` and
  `achievements.service.awardAchievement`, never through another module's controller.
- **Extra files are allowed when a module needs them**: `*.upload.js` (multer setup), `*.socket.js` (Socket.io events),
  `*.access.js`, `*.fields.js`, and for `ai` the prompts, fallbacks and Groq client.
- **Socket events** belong to their module. A module with events exports `register<Name>Handlers(io, socket, ctx)`,
  and `socket/index.js` calls it synchronously on connect, before any `await`, so events sent right after
  connecting are never lost.

To add a feature: create `modules/<name>/`, write the five files above, and mount the routes in `app.js`.

## Checking a change

`node scripts/smoke-test.mjs <baseUrl> --write` (see the header of that file) logs in with the demo accounts, calls an
endpoint of every module and exercises the socket events. Run it before and after a change and compare the output.

## Client folder layout

The client mirrors the server: pages, data access and state are grouped by **feature**, and everything shared lives
in a few small folders.

```
client/src/
  main.jsx             Mounts <App />
  App.jsx              <Providers><AppRouter /></Providers>
  app/
    providers.jsx      Error boundary, toasts, theme, login session restore and the socket that follows it
    router.jsx         Every route, ProtectedRoute (login + role check), the per-role dashboard
  features/<feature>/  auth, dashboard, mentorship, jobs, events, forum, chat, study-groups, ai,
                       profile, verification, notifications, achievements, search
    pages/             One file per screen (what a route renders)
    components/        Pieces that belong to the feature and are reused across pages
                       (for example mentorship/components/BookModal.jsx, ai/components/ChatBot.jsx)
    api.js             The feature's backend calls, for example jobsApi (all built on lib/axios.js)
    store.js           Feature state where there is some: auth/store.js (login), chat/socketStore.js (socket)
  components/
    ui/                Small generic pieces: AvatarImage, Spinner, StatCard, TabBar, EmptyState, ...
    layout/            The app shell: Layout, Sidebar, Header, NotificationBell, GlobalSearch, ErrorBoundary
  lib/                 axios.js (API client with token refresh), tokenRefresh.js, assetUrl.js
  constants/           roles.js, navItems.js (sidebar menu per role)
  store/               themeStore.js (app-wide state that belongs to no feature)
  styles/index.css     Tailwind and the shared component classes
```

Rules of thumb:

- A page only talks to the backend through a feature `api.js` function, never through `axios` directly.
- A component used by more than one page moves out of the page into `components/` (the feature's own, or `components/ui`
  when it is generic). Features may import from other features' `api.js` and `components/`, but not from their pages.
- Page-level data fetching stays in the page for now; shared UI pieces never fetch.

## Lists, pagination and indexes

- **Pagination.** Every list endpoint takes `?page=1&limit=20` (default 20, at most 50; anything invalid falls back to
  the defaults) and answers `{ <items>, total, page, pages }` (`utils/paginate.js`). Chat history is the exception: it
  uses a cursor, `?before=<messageId>&limit=30`, and answers `{ messages, hasMore, nextBefore }`, so older messages
  load as the user scrolls up without gaps or repeats. On the client, `lib/usePagedList.js` and
  `components/ui/LoadMore.jsx` give a list its "Load more" button.
- **Indexes.** Each index is declared next to its schema, with a comment naming the query it serves, and
  `server/tests/indexes.test.js` checks they exist. Mongoose builds missing indexes when the server starts; to also
  drop indexes the models no longer declare, run `npm run indexes:sync` in `server/`.

## Avatars

Profile photos are uploaded files only (`POST /api/users/avatar`, stored by `services/storage`). No avatar is generated: a user with no photo has `avatar: ''`, including seeded and newly registered users. The client `AvatarImage` shows the person's initials (first letter of the first and last name) on a soft colour chosen from the name when there is no photo or the image fails to load. It looks the same at every size.

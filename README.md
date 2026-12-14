<div align="center">

# AlumiNet
### Full-Stack Alumni–Student Mentorship, Real-Time Networking & AI Career Platform

[![React 18](https://img.shields.io/badge/React-18-2563EB?style=for-the-badge&logo=react&logoColor=white)](https://react.dev/)
[![Node.js](https://img.shields.io/badge/Node.js-Express-0F172A?style=for-the-badge&logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![MongoDB](https://img.shields.io/badge/MongoDB-Atlas-16A34A?style=for-the-badge&logo=mongodb&logoColor=white)](https://www.mongodb.com/)
[![Socket.io](https://img.shields.io/badge/Socket.io-Real--Time-1E293B?style=for-the-badge&logo=socketdotio&logoColor=white)](https://socket.io/)
[![Groq AI](https://img.shields.io/badge/Groq-LLM%20Engine-EA580C?style=for-the-badge)](https://console.groq.com/)
[![Cloudinary](https://img.shields.io/badge/Cloudinary-WebP%20Media-3448C5?style=for-the-badge&logo=cloudinary&logoColor=white)](https://cloudinary.com/)
[![Tests](https://img.shields.io/badge/Jest%20%2B%20Supertest-231%20Passing-059669?style=for-the-badge&logo=jest&logoColor=white)](#testing--verification)

*Bridging the gap between students and verified alumni through deterministic skill/interest matching, mutually scheduled 1-on-1 mentorship calls, real-time chat, campus job referrals, and an AI career suite.*

</div>

---

## Visual Tour

| AI Alumni Matching & Directory | Real-Time Direct Messaging |
| :---: | :---: |
| ![Find Alumni](docs/screenshots/find-alumni.jpg) | ![Live Chat](docs/screenshots/live-chat.png) |
| *Weighted skill/interest matching (70%+ threshold) with Cloudinary WebP portraits* | *Socket.io live messaging, typing indicators, read receipts & offline alerts* |

| Alumni Events & Workshops | Campus Discussion Forum |
| :---: | :---: |
| ![Events](docs/screenshots/events.jpg) | ![Forum](docs/screenshots/forum.jpg) |
| *Atomic capacity RSVPs, upcoming/past timelines & email confirmations* | *Categorized threads, pinning, atomic upvoting & AI reply co-pilot* |

| Admin Analytics & User Management | Mobile-First AI Resume Analyzer |
| :---: | :---: |
| ![Admin Dashboard](docs/screenshots/admin-dashboard.png) | ![Mobile Resume Analyzer](docs/screenshots/mobile-resume.png) |
| *30-day activity charts, fraud queue, verifications & separated Students/Alumni tabs* | *Overall score, ATS Fit %, detected & missing keywords, and mobile bottom nav* |

---

## System Architecture

```mermaid
flowchart TB
    subgraph Client["Frontend SPA (React 18 + Vite + Tailwind CSS)"]
        UI["Role-Aware UI Shell<br/>Desktop Sidebar + Mobile Bottom Nav"]
        RQ["TanStack React Query<br/>Route Prefetching & Cache Sync"]
        ZS["Zustand Stores<br/>Auth · Theme · Socket Presence"]
        AX["Axios Client<br/>Single-Flight Refresh Interceptor"]
    end

    subgraph Security["Express Middleware & Security Layer"]
        SEC["Helmet · CORS · Compression · Rate Limiter"]
        AUTH["JWT Auth + 30s Epoch-Invalidated User Cache"]
        RBAC["Role & Verification Guard (Student / Alumni / Admin)"]
        FRAUD["Fraud Scoring Engine + 24h Decay Cron"]
    end

    subgraph API["Modular Domain Services (REST + Socket.io)"]
        M1["Mentorship & Weighted Matching Engine"]
        M2["Real-Time Chat + Sliding-Window Rate Limiter"]
        M3["Groq AI Suite (AlumiBot · ATS Resume · Skill Gap · Interview)"]
        M4["Jobs · Events · Forum · Search · Achievements"]
        M5["Identity Verification · Admin Analytics · Notifications"]
    end

    subgraph External["Data & Cloud Services"]
        DB[("MongoDB Atlas<br/>Indexed Mongoose Schemas")]
        GROQ["Groq LLM API<br/>(openai/gpt-oss-20b)"]
        CLD["Cloudinary CDN<br/>320x320 WebP Profiles & Docs"]
        SMTP["Gmail SMTP<br/>(Nodemailer)"]
    end

    UI --> RQ & ZS
    RQ --> AX
    AX -->|REST HTTPS| SEC
    ZS <-->|WebSockets| M2
    SEC --> AUTH --> RBAC --> FRAUD --> API
    M1 & M2 & M4 & M5 --> DB
    M3 --> GROQ & DB
    M5 --> CLD & SMTP
    M1 & M4 --> SMTP
```

---

## Mutual Mentorship Session Lifecycle

Students can request sessions without locking an alumnus into an arbitrary slot — both sides coordinate in Live Chat, and the alumnus finalizes the date, time, and video meeting link:

```mermaid
sequenceDiagram
    actor Student
    participant UI as AlumiNet Client
    participant API as Mentorship API
    participant Chat as Socket.io Chat
    actor Alumnus

    Student->>UI: Click "Request Session" (preferred time optional)
    UI->>API: POST /api/mentors/sessions (status: pending)
    API-->>Alumnus: In-app notification + Email alert
    Student<<->>Chat: Coordinate mutually convenient slot
    Alumnus<<->>Chat: Agree on date, time & agenda
    Alumnus->>UI: Open "Confirm & Schedule" modal (set time + generate/paste Meet link)
    UI->>API: PUT /api/mentors/sessions/:id (status: confirmed, scheduledAt, meetLink)
    API-->>Student: Confirmation notification + Email with meeting link
    Student->>UI: Copy / Join Meeting link from Dashboard or My Sessions
    Alumnus->>API: Mark Complete (enforced after scheduledAt)
    Student->>API: Submit 1-5 star rating & feedback (once, post-completion)
```

---

## Engineering & Security Highlights

Designed with production reliability, concurrency safety, and clean architecture in mind:

- **Concurrency & Race-Condition Safety:** Atomic MongoDB `$expr` capacity checks on Event RSVPs and Study Groups, and atomic `$addToSet` / `$pull` toggles on Job applications, Job saves, and Forum upvotes to prevent double-click duplicates or overbooking.
- **High-Speed Auth Caching with Zero Stale Bans:** In-memory 30-second user cache (`userCache.js`) with an epoch counter and Mongoose post-write hooks — every deactivation, role change, flag, or verification invalidates the cache immediately while eliminating redundant DB reads on authenticated requests.
- **Hardened Authentication:** Short-lived JWT access tokens (15m) + single-flight frontend refresh (`tokenRefresh.js`), multi-device refresh token rotation (up to 5 active sessions per user), dedicated `passwordResetToken` separated from `emailVerifyToken`, and login-failure IP/email lockouts.
- **Socket.io Security & Reliability:** JWT handshake authentication, per-room access control (`chat.access.js`), payload validation (length + URL scheme checks), per-socket sliding-window rate limiting (20 msgs / 10s), and automatic in-app DM notifications for away/offline users.
- **Cloud Media Optimization:** Swappable storage driver (`local` / `cloudinary`) with magic-byte file verification (`detectImageType`), automatic `320×320` WebP face-cropped compression (~6 KB per profile picture), reference-checked safe deletion, and secure authenticated streaming for private verification documents.
- **Resilient AI Pipeline:** Structured JSON parser (`ai.parse.js`) that strips reasoning blocks/markdown fences, validates & clamps every field, enforces per-user AI rate limits, and degrades gracefully with explicit 503 messages rather than fabricated data.
- **Automated Test Coverage:** **231 integration & unit tests across 23 Jest + Supertest suites** covering auth, token rotation, RBAC, profile privacy, session state machines, atomic RSVPs, jobs, search sanitization, pagination, matching, and AI fallbacks.

---

## Core Modules & API Overview

| Domain | Endpoints | Key Capabilities |
|---|---|---|
| **Auth** | `/api/auth/*` | Register, login, multi-device refresh rotation, email verification, password reset |
| **Users & Profiles** | `/api/users/*` | Public/owner/admin field projections, Cloudinary WebP profile photos, student dashboard summary |
| **Mentorship** | `/api/mentors/*` | Weighted skill (60%) + interest (40%) matching, mutual session requests, scheduling, rescheduling, links, ratings |
| **AI Career Suite** | `/api/ai/*` | Role-aware AlumiBot, PDF/TXT ATS Resume Analyzer (score, ATS fit, keywords), Skill Gap roadmaps, Interview Prep |
| **Real-Time Chat** | `/api/chat/*` + WS | Cursor-paginated history, direct message rooms, typing indicators, read receipts, online presence |
| **Jobs & Events** | `/api/jobs/*`, `/api/events/*` | Referrals with deadline/active guards, atomic RSVPs, host/admin controls |
| **Forum & Search** | `/api/forum/*`, `/api/search` | Categorized Q&A, clamped reply pagination, AI reply suggestions, regex-escaped global search |
| **Verification & Admin** | `/api/verification/*`, `/api/admin/*` | Private document review (Cloudinary/local), 30-day analytics, fraud log resolution, Students/Alumni user management |

---

## Project Structure

```text
Aluminet/
├── client/                         # React 18 + Vite + Tailwind CSS SPA
│   ├── public/favicon.svg          # Custom AlumiNet vector favicon
│   └── src/
│       ├── app/                    # Router, lazy pages, route prefetch/preload, providers
│       ├── components/             # Layout shell (Sidebar, Header, MobileBottomNav) & UI primitives
│       ├── features/               # Feature-sliced modules
│       │   ├── ai/                 # AlumiBot, ATS Resume Analyzer, Skill Gap, Interview Prep
│       │   ├── auth/               # Login, Register, Forgot/Reset Password, Verify Email
│       │   ├── chat/               # Socket store, cache sync, mobile master-detail ChatPage
│       │   ├── dashboard/          # Student, Alumni, Admin Dashboards & AdminUsers
│       │   ├── events/             # Event listing, detail, creation & RSVP
│       │   ├── forum/              # Discussion board & thread detail
│       │   ├── jobs/               # Job & referral board
│       │   ├── mentorship/         # Find Alumni, My Sessions, Request & Confirm modals
│       │   ├── notifications/      # Real-time bell & notification center
│       │   ├── profile/            # Profile view (with photo lightbox) & edit
│       │   └── verification/       # Document submission & admin review queue
│       └── lib/                    # Axios interceptor, single-flight token refresh, query keys
├── server/                         # Node.js + Express + Socket.io API
│   ├── src/
│   │   ├── config/                 # Environment validation & MongoDB connection
│   │   ├── jobs/                   # Scheduled 24h fraud-score decay job
│   │   ├── middleware/             # JWT auth, RBAC, fraud detection, AI rate limit, validation
│   │   ├── modules/                # 13 self-contained domain modules (model/service/controller/routes/validator)
│   │   ├── services/               # Cloudinary/local storage driver & Nodemailer SMTP service
│   │   ├── socket/                 # Socket.io auth, presence tracking & restriction guards
│   │   └── utils/                  # ApiError, pagination, epoch userCache, regex escaping
│   ├── scripts/                    # Database seeding & Cloudinary profile picture setup
│   └── tests/                      # 23 Jest + Supertest test suites (231 tests)
└── docs/screenshots/               # Application UI screenshots
```

---

## Getting Started

### Prerequisites
- **Node.js** v18+
- **MongoDB Atlas** cluster URI
- **Groq API Key** (free tier at [console.groq.com](https://console.groq.com))
- *(Optional)* **Cloudinary** account for cloud media storage & **Gmail App Password** for SMTP emails

### 1. Clone & Install
```bash
git clone https://github.com/rohanvarade976-star/Aluminet.git
cd Aluminet
npm run install:all
```

### 2. Configure Environment Variables
Create `server/.env` (see `server/.env.example`):
```env
PORT=5000
NODE_ENV=development
CLIENT_URL=http://localhost:5173

MONGODB_URI=your_mongodb_atlas_connection_string
JWT_SECRET=your_jwt_secret
JWT_REFRESH_SECRET=your_jwt_refresh_secret
GROQ_API_KEY=your_groq_api_key

STORAGE_DRIVER=cloudinary
CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_api_key
CLOUDINARY_API_SECRET=your_api_secret

EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USER=your_gmail@gmail.com
EMAIL_PASS=your_16_char_app_password
```

### 3. Seed Demo Data & Run
```bash
# Populate demo students, alumni, sessions, jobs, events & forum threads
npm run seed

# Start backend (port 5000) and frontend (port 5173) concurrently
npm run dev
```

---

## Testing & Verification

```bash
# Run all 23 backend Jest + Supertest suites (231 tests)
cd server && npm test

# Run frontend ESLint and production Vite build
cd client && npm run lint && npm run build
```

---

## License
Open-source under the **MIT License**.

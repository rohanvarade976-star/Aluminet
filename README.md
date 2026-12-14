# AlumiNet
### Smart Alumni–Student Mentorship & Career Acceleration Platform

A production-grade, full-stack MERN + Socket.io platform connecting university students with verified alumni through intelligent matching, mutually scheduled 1-on-1 mentorship calls, an AI career suite, real-time messaging, and campus job referrals.

---

## Core Features

| Module | Technical Overview |
|---|---|
| **Intelligent Alumni Matching** | Deterministic weighted overlap engine evaluating technical skill coverage (60%) and career interests (40%) with a 70%+ match threshold. |
| **Mutual Session Scheduling & Video Links** | Students request sessions (optional preferred time) and coordinate slots in Live Chat; alumni confirm the final time, generate/attach video meeting links, or reschedule with automatic notifications and emails. |
| **Generative AI Career Suite** | Powered by Groq (`openai/gpt-oss-20b`, configurable via `GROQ_MODEL`) for role-aware AlumiBot guidance, ATS Resume Analyzer (score, ATS fit %, detected & missing keywords, actionable improvements), Skill Gap roadmaps, and Interview Prep. |
| **Real-Time Messaging** | Socket.io WebSockets with room access checks, sliding-window rate limiting, typing indicators, read receipts, online presence, and offline DM notifications. |
| **Identity Verification & RBAC** | Institutional ID verification workflow separating Student, Alumni, and Admin access levels, with Cloudinary & local private document storage. |
| **Admin Analytics & User Management** | Interactive analytics dashboard, fraud log resolution, verification queue, and dedicated **Users** page with separate Students & Alumni tabs, search, and activation controls. |
| **Job & Referral Board** | Verified alumni post company openings and internal referrals filterable by tech stack, department, and experience level, with atomic apply/save & deadline guards. |
| **Events & Discussion Forum** | Alumni-hosted talks and workshops with atomic capacity RSVPs, plus a categorized campus forum with upvoting, pinning, and AI reply suggestions. |
| **Cloud Media & Mobile-First UI** | Cloudinary WebP profile picture optimization (`320×320`), mobile bottom navigation, slide-over drawer, responsive cards, and light/dark theme support. |

---

## Technology Stack

- **Frontend:** React 18, Vite, Tailwind CSS, TanStack React Query, Zustand, Lucide React, Recharts, React Hot Toast
- **Backend:** Node.js, Express.js (Modular REST API, Jest + Supertest test suite)
- **Database:** MongoDB Atlas, Mongoose ODM
- **Real-Time & Notifications:** Socket.io, Nodemailer (Gmail SMTP)
- **Media & AI:** Cloudinary (`STORAGE_DRIVER=cloudinary`), Groq SDK, `pdf-parse`
- **Security:** JWT (Access + Multi-Device Refresh Token Rotation), Bcrypt.js (12 rounds), Helmet, Express Rate Limit, Express Validator

---

## Getting Started

### Prerequisites
- Node.js (v18+)
- MongoDB Atlas cluster URI
- Free Groq API Key ([console.groq.com](https://console.groq.com))
- Optional: Cloudinary account (`STORAGE_DRIVER=cloudinary`) and Gmail App Password for SMTP emails

### 1. Installation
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
# Seed demo users, sessions, jobs, events, and forum posts
npm run seed

# Start both backend and frontend concurrently
npm run dev
```
- **Frontend:** `http://localhost:5173`
- **Backend API:** `http://localhost:5000`

---

## Testing & Verification
```bash
# Backend Jest integration & unit tests
cd server && npm test

# Frontend lint & production build
cd client && npm run lint && npm run build
```

---

## License
This project is open-source and licensed under the MIT License.

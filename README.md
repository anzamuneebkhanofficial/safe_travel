# Safe Travel

**Safe Travel** is a mobile-first web application that manages a whole journey: route planning, live traffic, weather and air-quality risk scoring, official road advisories, multi-stop itineraries, along-route places, community road reports, live trip sharing, and emergency contacts — **without requiring a user account**.

Pakistan is the first launch country (`PK`), with a country-configurable architecture.

---

## Why Safe Travel?

Travellers normally have to check maps, weather, air quality, road closure notices, places, and emergency numbers in separate apps. Safe Travel brings them into one dark-mode, mobile-first interface with two core promises:

- **Every warning shows its source and data age** (`live`, `forecast`, or `stale`).
- **Missing data is shown as `unknown`, never as safe** — and no route is ever guaranteed completely safe.

---

## Implemented Features

### 1. Journey Planning & Multi-Stop Routes (`/plan`, `/search`, `/stops`, `/departure`)
- **Start & Destination**: Two-stage browser GPS detection (with Wi-Fi/network fallback and Google Geocoding reverse-lookup), Google Places API (New) `AutocompleteSuggestion`, recent searches, or tap-on-map.
- **Up to 10 Intermediate Stops**: Add, reorder, set stay duration (`0–1440` min), mark optional, or optimize stop order (`POST /api/v1/routes/optimize-order`).
- **4 Ranking Modes**: `Balanced` (`0.4 × time + 0.4 × risk + 0.2 × distance`), `Safest`, `Fastest`, and `Shortest` — switching modes re-ranks locally without extra Google API calls.
- **Departure Comparison**: Compare 3 departure times (`now`, `+3h`, `+6h`) by duration, risk score, and top warning.

### 2. Route Safety & Conditions (`/routes`, `/routes/[index]`, `/conditions`, `/preferences`)
- **Risk Scoring Engine (0–100)**: Evaluates fog/visibility, rain, thunderstorms, snow/ice, extreme heat, high wind, US AQI smog, night driving, official advisories, and confirmed community reports.
- **Motorcycle Mode**: Applies a `1.5×` risk multiplier to rain, wind, heat, and smog.
- **Full Closure Exclusion**: Routes intersecting a verified `fullClosure` advisory are marked `Closed` and never recommended.
- **Missing Weather Guard**: If >30% of sampled route points lack weather data, the route is flagged `Weather unknown` and cannot win `Safest`.

### 3. Follow Mode & Navigation (`/follow`, `/reroute`, `/arrived`)
- Live route polyline map with moving vehicle indicator, Screen Wake Lock, GPS step advancement (`< 30 m`), off-route detection (`> 60 m` for 3 fixes → `/reroute`), safe voice hazard/stop alerts (with Mute/Unmute), **Simulate Drive** mode for desktop testing, and **Open in Google Maps** hand-off.

### 4. Places Along Route & Nearby (`/places`, `/places/[placeId]`)
- Search restaurants, fuel stations, EV chargers, hotels, rest areas, hospitals, police, and mechanics **along the active route** (with detour minutes) or **nearby**, filter by `Open now`, and add any place as a stop in one tap.

### 5. Saved Trips, Community Reports, Live Sharing & Help
- **Saved Trips (`/trips`)**: Save, resume, and delete multi-stop trips in PostgreSQL using secret `X-Trip-Token` hashes (no account needed).
- **Community Reports (`/report`)**: Submit road incidents (5/hour device limit) and vote `still_there` / `gone` (3 votes confirm or remove).
- **Live Trip Sharing (`/share/[token]`)**: Share a temporary live location link from `/follow`.
- **Emergency Help (`/help`)**: Verified Pakistan numbers (`130` Motorway Police, `15` Police, `1122` Rescue, `16` Fire) and one-tap GPS coordinate copy.
- **Admin Moderation (`/admin`)**: Password-protected session cookie (`ADMIN_PASSWORD_HASH`) to moderate reports and publish official advisories.
- **Settings & PWA (`/settings`, `/offline`)**: English / Urdu (`dir="rtl"`), `km`/`mi` & `°C`/`°F`, vehicle range, clear device data, and `manifest.webmanifest`.

---

## Architecture & Monorepo Structure

```text
safe-travel/
├── frontend/                 # Next.js 16 (App Router, JavaScript, Tailwind CSS v4)
│   ├── app/                  # Pages (S1–S24) + /api/v1/[...path] proxy Route Handler
│   ├── components/           # UI primitives, SafeMap (Google Maps), BottomNav
│   ├── hooks/                # useGeolocation (two-stage GPS + reverse geocoding)
│   ├── stores/               # Zustand store (persisted preferences, recents, trip state)
│   ├── services/             # Typed API client with timeout & AbortController
│   ├── public/               # manifest.webmanifest
│   ├── .env.example
│   └── .gitignore
├── backend/                  # Express 5 REST API (Node.js ESM)
│   ├── api/index.js          # Vercel Serverless entry point
│   ├── vercel.json           # Vercel serverless routing
│   ├── src/
│   │   ├── controllers/      # routes, places, trips, reports, shares, admin, info
│   │   ├── services/         # scoringService, usageService, cacheService
│   │   ├── integrations/     # Google Routes v2, Weather v1, Air Quality v1
│   │   ├── repositories/     # PostgreSQL queries
│   │   ├── middleware/       # helmet, cors, rateLimiters, adminAuth, errorHandler
│   │   └── validators/       # Zod schemas
│   ├── migrations/           # Raw SQL migrations (8 tables + schema_migrations)
│   ├── scripts/              # migrate.js, seed.js
│   ├── tests/                # Vitest + Supertest unit & integration tests
│   ├── .env.example
│   └── .gitignore
├── .gitignore
└── README.md
```

### Tech Stack
- **Frontend**: Next.js 16 (Turbopack), React 19, Tailwind CSS v4, `@vis.gl/react-google-maps`, TanStack Query, Zustand, Lucide Icons, Sonner.
- **Backend**: Express 5, `pg` (PostgreSQL, raw SQL), Zod, Helmet, CORS, `express-rate-limit`, Pino.
- **External APIs**: Google Maps JavaScript API, Routes API v2, Places API (New), Weather API v1, Air Quality API v1, Geocoding API.

---

## Local Setup & Installation

### Prerequisites
- Node.js 22+ and npm
- PostgreSQL 16+ (local or hosted, e.g., Neon / Supabase)
- Google Cloud project with billing enabled and the APIs listed below

### 1. Clone & Configure Backend
```powershell
git clone https://github.com/anzamuneebkhanofficial/safe_travel.git
cd safe_travel/backend
cp .env.example .env
npm install
```
Edit `backend/.env`:
- `DATABASE_URL`: `postgresql://postgres:YOUR_PASSWORD@localhost:5432/safe_travel`
- `DATABASE_SSL`: `false` for local PostgreSQL (`true` for Neon/Supabase)
- `GOOGLE_MAPS_SERVER_KEY`: Server key with **Routes API**, **Places API (New)**, **Weather API**, **Air Quality API** enabled
- `ADMIN_PASSWORD_HASH`: SHA-256 hex hash of your admin password:
  ```powershell
  node -e "console.log(require('crypto').createHash('sha256').update('YOUR_PASSWORD').digest('hex'))"
  ```
- `SESSION_SECRET` & `HASH_SALT`: Random 32-byte hex strings

Run migrations, seed data, and start the backend:
```powershell
npm run migrate
npm run seed
npm run dev
```

### 2. Configure & Start Frontend
```powershell
cd ../frontend
cp .env.example .env.local
npm install
```
Edit `frontend/.env.local`:
- `NEXT_PUBLIC_GOOGLE_MAPS_BROWSER_KEY`: Browser key with **Maps JavaScript API**, **Places API (New)**, **Geocoding API** enabled
- `NEXT_PUBLIC_GOOGLE_MAP_ID`: Optional Google Cloud Map ID for dark styling
- `API_ORIGIN`: `http://localhost:5000`

Start the frontend:
```powershell
npm run dev
```
Open `http://localhost:3000`.

### 3. Tests & Production Build
```powershell
# Backend tests (Vitest + Supertest)
cd backend; npm test

# Frontend production build
cd frontend; npm run build
```

---

## Deploying to Vercel (Free Tier — 2 Projects)

1. **Host PostgreSQL**: Create a free database on **Neon** or **Supabase**, run `npm run migrate` and `npm run seed` against its `DATABASE_URL` (with `DATABASE_SSL=true`).
2. **Deploy Backend Project**:
   - Import the GitHub repo in Vercel → Set **Root Directory** to `backend`.
   - Add all `backend/.env` variables (`NODE_ENV=production`, `DATABASE_SSL=true`, `FRONTEND_URL=https://your-frontend.vercel.app`, etc.).
   - Deploy (`backend/vercel.json` routes traffic to `backend/api/index.js`).
3. **Deploy Frontend Project**:
   - Import the same GitHub repo in Vercel → Set **Root Directory** to `frontend`.
   - Set `API_ORIGIN=https://your-backend.vercel.app` and your `NEXT_PUBLIC_GOOGLE_MAPS_*` variables.
4. **Update Google Cloud Console**:
   - Add `https://your-frontend.vercel.app/*` to your Browser Key's HTTP referrer restrictions.
   - Keep your Server Key restricted by APIs (not by IP, since Vercel IPs are dynamic).

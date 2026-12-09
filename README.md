# CricScore — Full-Stack Live Cricket Scoring (MERN + Socket.io)

CricScore is a mobile-first, full-width responsive cricket scoring web app built with **MongoDB (Mongoose)**, **Express**, **React (Vite)**, **Node.js**, **Socket.io**, and **Chart.js**.

---

## Features
- **Entry & Auth**: Animated stadium splash screen (with `Skip` and `prefers-reduced-motion`), JWT + `bcryptjs` registration/login, persistent sessions, guest **"Watch without login"** mode, and direct `/?match=CODE` join links.
- **Match Setup & Lock**: Create matches with custom team names, venue, overs (`1–50` + presets `2, 5, 10, 20`), players per team (`2–11`), and max overs per bowler (validated so `maxOvers × players >= overs`). Settings are editable until the first ball is bowled and locked afterwards on the server.
- **Live Squads & Link Join**: 6-character match codes (excluding `0, O, 1, I`), WhatsApp & link sharing, scorer manual add/move/remove, and rate-limited public join via link with role & batting/bowling style tags.
- **Fair Coin Toss**: True 50/50 outcome generated server-side with `crypto.randomInt`, 3D coin flip animation, live Socket.io broadcast, and redo allowed only before play starts.
- **Live Scoring Engine**: Event-sourced `Ball` documents with pure cricket rules in `server/engine/` — wide, no ball (with batter runs & run-out-only dismissal rule), bye, leg bye, strike rotation, over completion, maiden overs, bowler consecutive/max over limits, all 6 wicket types, run out non-credit, multiple undos, automatic innings/match completion, and chase metrics.
- **Celebrations & Sound**: Non-blocking Socket.io-synced `FOUR!`, `SIX!`, `OUT!` (with dismissal type), `50`/`100`, and `HAT-TRICK!` overlays with confetti, sparkles, Web Audio sound effects, and a `localStorage` mute toggle.
- **Scorecards, Charts & Stats**: Live batting/bowling cards, FoW, partnerships, auto ball-by-ball commentary, Chart.js Manhattan & Worm charts, Man of the Match card, Match History, and MongoDB aggregation Career Stats + Leaderboards (with player profile claiming).
- **Security & Themes**: `helmet`, strict CORS (`CLIENT_ORIGIN`), `zod` validation, recursive NoSQL operator sanitization, rate limiting on auth/join/scoring, light/dark CSS variable theme toggle, and Online/Offline reconnect re-fetch.

---

## Folder Structure
```text
cricscore/
  client/   # React + Vite frontend
  server/   # Express + Mongoose + Socket.io backend & Jest tests
  README.md
```

---

## Setup Instructions

### 1. MongoDB Atlas Setup
1. Create a free cluster on [MongoDB Atlas](https://www.mongodb.com/atlas).
2. Under **Database Access**, create a database user with read/write permissions.
3. Under **Network Access**, allow your IP (or `0.0.0.0/0` for cloud hosting).
4. Click **Connect → Drivers** and copy your connection string (`mongodb+srv://...`).

### 2. Server Environment (`server/.env`)
Create `cricscore/server/.env` from `server/.env.example`:
```env
PORT=5000
MONGODB_URI=mongodb+srv://<username>:<password>@cluster0.mongodb.net/cricscore?retryWrites=true&w=majority
JWT_SECRET=use-a-long-random-secret-here
CLIENT_ORIGIN=http://localhost:5173
USE_MEMORY_DB=false
```
*(For quick local testing without MongoDB Atlas, set `USE_MEMORY_DB=true`.)*

### 3. Run Locally
**Backend:**
```bash
cd server
npm install
npm run dev
```

**Frontend (in a second terminal):**
```bash
cd client
npm install
npm run dev
```
Open **http://localhost:5173/**.

### 4. Run Unit Tests (Jest)
```bash
cd server
npm test
```
Runs 26 Jest test cases covering wides, no balls, byes, leg byes, strike rotation, over end, wicket on last ball, all wicket types, run out non-credit, bowler restrictions, undo, innings end, chase, tie, maidens, toss randomness, and match code generation.

---

## Data Models & Event Flow

### Data Models (Mongoose)
- **`User`**: `name`, `email`, `passwordHash` (bcrypt), `role`, `battingStyle`, `bowlingArm`, `bowlingStyle`.
- **`Match`**: `matchCode` (6 chars), `scorerId`, `status` (`setup | live | completed`), `venue`, `settings`, `teams.A` / `teams.B` (with `joinedViaLink` and `linkedUserId`), `toss`, `inningsConfig`, `completedAt`.
- **`Ball`**: `match`, `innings` (`1 | 2`), `sequence`, `over`, `ballInOver`, `strikerId`, `nonStrikerId`, `bowlerId`, `runsOffBat`, `extraType`, `extraRuns`, `isLegal`, `wicket`, `nextBatterId`, `nextBowlerId`. All scorecards, charts, commentary, MOTM, and career stats are derived solely from `Ball` logs.

### Real-Time Event Flow
1. Scorer/spectator opens a match and joins Socket.io room `match:<CODE>`.
2. Scorer action (`POST /api/matches/:code/balls`, `/toss/flip`, `/join`, etc.) is validated and persisted on the server first.
3. Server recomputes authoritative state from `Ball` documents and emits `match:updated` (plus `match:celebration`, `match:toss`, `match:innings-change`, `match:completed`, or `match:undo`) to `match:<CODE>`.
4. Clients re-fetch full state automatically on socket reconnect.

---

## Deployment

### Backend on Render or Railway
1. Push `cricscore/` to GitHub.
2. Create a new **Web Service** on **Render** (or **Railway**) pointing to **Root Directory:** `server`.
3. Build command: `npm install`
4. Start command: `npm start`
5. Add environment variables: `MONGODB_URI`, `JWT_SECRET`, `CLIENT_ORIGIN=https://your-frontend-domain.vercel.app`, `USE_MEMORY_DB=false`.

### Frontend on Vercel or Netlify
1. Create a new project on **Vercel** (or **Netlify**) pointing to **Root Directory:** `client`.
2. Build command: `npm run build` • Output directory: `dist`.
3. Add environment variable: `VITE_API_URL=https://your-backend-service.onrender.com`.
4. Update `CLIENT_ORIGIN` on the backend to match your deployed frontend URL.

---

## Two-Phone / Two-Window Manual Test Checklist
1. **Auth & Entry**: Open app → watch splash animation (or tap Skip) → register Account A on Window 1.
2. **Create & Share**: Create a 2-over match → copy `/?match=CODE` → open it in Window 2 (without logging in).
3. **Live Lobby**: Join a player from Window 2 → confirm Window 1 shows the player with `joined via link` immediately. Add remaining players manually in Window 1 until `>= 2` per team.
4. **Edit Lock**: Edit venue before first ball → verify Window 2 updates.
5. **Coin Toss**: Run **Flip Coin** and pick **Bat/Bowl** → verify Window 2 sees the toss result live.
6. **Live Scoring & Celebrations**: Start match, pick openers, tap `4`, `6`, `Wide`, `No ball → 4`, `Bye → 4`, `Wicket`, and `Undo` → confirm Window 2 updates live, plays `FOUR!`/`SIX!`/`OUT!` banners (never on `Bye → 4` or `Undo`), and hides all keypad buttons.
7. **Complete Match & Analytics**: Finish both innings → check **Charts** (Manhattan & Worm), **Commentary**, **Man of the Match**, **Match History**, and **Stats** leaderboards.

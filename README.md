# CSL eFootball League

Full-stack tournament management website built with **React 19**, **Vite 8**, **Tailwind CSS v4**, **TypeScript**, and **Express**.

## Features Included

- **Brand Identity & Modern UI**: Official CSL Championship Sports League logo, dark broadcast-style hero showcase with live progress bar, responsive 3-zone header, and clean dark footer.
- **12-Player Roster Grid (`Home` & `Players`)**: Red gradient 3D-tilt player cards with circular profile photo, player name, Player ID, group label, team crest logo, subtle sheen hover effect, public search, and group filter (`All / Group A / Group B / Group C`).
- **Player Detail Page**: Displays profile photo, team crest, Player ID, group, seed, bio/note, qualification/champion status, summary counters, and assigned Tournament Bracket positions.
- **Groups (`A`, `B`, `C`)**: Modern red-and-white standings cards with optional group banner artwork, rank index, player photo, mini team emblem, and tabular stats (`P`, `W`, `GD`, `Pts`).
- **Interactive Orthogonal Tournament Bracket**: Exact **12 Players → 6 Qualified → 3 Semifinals → 2 Finalists → 1 Champion** structure with uniform circular markers and crisp orthogonal SVG lines.
  - **Admin View**: Click any red circle to search and assign any registered player across any group, record Semifinal/Final scores and winners, advance winners after confirmation, or clear knockout positions.
  - **Public View**: Display-only bracket with clickable populated player circles to open player profiles.
- **Secure Admin Dashboard**:
  - Salted `scrypt` password authentication (first-run setup claim or `ADMIN_PASSCODE` environment variable) with in-memory HMAC-SHA256 Bearer tokens.
  - **Overview**: KPI counters and knockout assignment progress bar.
  - **Bracket**: Full interactive bracket management.
  - **Players**: Create, edit, delete, search, and filter every player's **name**, **Player ID**, **group** (direct move or 1-click swap with another group's player), **seed**, **profile bio/note**, **profile photo**, and **team image/logo**.
  - **Groups**: Edit group titles/subtitles and jump straight to editing any group member.
  - **Images**: Drag-and-drop Image Management System with client-side optimization, progress bar, preview, replace, and delete across **Player Photos (12)**, **Team Images (12)**, and **Website Images (11)**.
  - **Reset**: Confirmation-protected reset of tournament results.
- **Persistent Storage**: Atomic JSON database (`data/zsl-db.json`) and server-side validated image uploads (`data/uploads/`). No Firebase or external database required.

## Project Structure

```text
.
├── .env.example
├── .gitignore
├── index.html
├── metadata.json
├── package.json
├── README.md
├── server.ts
├── tsconfig.json
├── vite.config.ts
├── data/
│   ├── zsl-db.json              # Persistent tournament & admin state
│   └── uploads/                 # Admin-uploaded JPG/PNG/WEBP files
├── public/
│   └── assets/aistudio/
│       ├── ef87d87c-b0d0-42e5-8cb0-05188a135c1b_37024534.png  # CSL logo crest
│       └── Untitled-1_033b8dc5.jpg                             # Bracket reference image
└── src/
    ├── App.tsx
    ├── index.css
    ├── main.tsx
    ├── assets/images/
    │   ├── player_avatar_one_1798630388667.jpg
    │   ├── player_avatar_two_1798630389076.jpg
    │   ├── player_avatar_three_1798630389271.jpg
    │   ├── player_avatar_four_1798630388280.jpg
    │   ├── zsl_hero_banner_1798630388000.jpg
    │   └── zsl_trophy_showcase_1798630388439.jpg
    ├── shared/
    │   └── types.ts
    ├── lib/
    │   └── api.ts
    └── components/
        ├── AdminDashboard.tsx
        ├── AdminImageManager.tsx
        ├── BracketMatchModal.tsx
        ├── BracketPlayerPickerModal.tsx
        ├── GroupSection.tsx
        ├── PlayerAvatar.tsx
        ├── PlayerCard.tsx
        ├── PlayerDetailView.tsx
        └── TournamentBracket.tsx
```

## API Endpoints

| Method | Endpoint | Auth | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/state` | Public | Fetch full public league state |
| `GET` | `/api/uploads/:filename` | Public | Serve validated uploaded images |
| `GET` | `/api/auth/status` | Public | Check Admin setup/auth status |
| `POST` | `/api/auth/setup` | First-run | Create Admin password (locks once set) |
| `POST` | `/api/auth/login` | Public | Sign in to Admin dashboard |
| `POST` | `/api/auth/logout` | Public | Sign out |
| `POST` | `/api/upload` | Admin | Upload JPG/PNG/WEBP image (max 5 MB) |
| `DELETE` | `/api/upload` | Admin | Delete an unused uploaded image |
| `POST` | `/api/players` | Admin | Add a player |
| `PUT` | `/api/players/:id` | Admin | Edit player name, ID, group/swap, seed, bio, photo, or team image |
| `DELETE` | `/api/players/:id` | Admin | Remove a player |
| `PUT` | `/api/players/:id/image` | Admin | Set player profile photo |
| `DELETE` | `/api/players/:id/image` | Admin | Remove player profile photo |
| `PUT` | `/api/players/:id/team-image` | Admin | Set player team crest/logo |
| `DELETE` | `/api/players/:id/team-image` | Admin | Remove player team crest/logo |
| `PUT` | `/api/groups/:id` | Admin | Update group details |
| `PUT` | `/api/site-images/:slot` | Admin | Set a website image slot (including `logo`) |
| `DELETE` | `/api/site-images/:slot` | Admin | Remove a website image slot |
| `PUT` | `/api/bracket/slot` | Admin | Assign/clear a player in any bracket circle |
| `PUT` | `/api/bracket/match/:key` | Admin | Save SF 1–3 or Final score/winner & advance |
| `POST` | `/api/bracket/reset` | Admin | Clear knockout bracket positions |
| `POST` | `/api/tournament/reset` | Admin | Reset tournament results |

> Legacy backend routes (`/api/matches`, `/api/matches/:id`, `/api/matches/:id/result`) also remain in `server.ts`, though the separate frontend **Matches** page was removed.

## Environment Variables

Copy `.env.example` to `.env`:

```env
GEMINI_API_KEY=""
APP_URL="http://localhost:3000"
ADMIN_PASSCODE=""
```

- Leave `ADMIN_PASSCODE` empty to set the Admin password on first visit via the UI, or set a strong passcode to lock Admin sign-in from environment variables.
- Never commit `.env` or secret credentials to version control.

## Installation & Running in VS Code

**Prerequisites**: Node.js `22+` (LTS recommended) and `npm`.

1. Export/clone the project from GitHub (or download and unzip the repository folder).
2. Open the folder in **VS Code**.
3. Open a terminal (`Ctrl + ~` / `Cmd + ~`) and run:
   ```bash
   cp .env.example .env
   npm install
   npm run dev
   ```
4. Open `http://localhost:3000` in your browser.

### Useful Scripts

- `npm run dev` — Start full-stack Express + Vite dev server on port `3000`.
- `npm run lint` — Type-check TypeScript (`tsc --noEmit`).
- `npm run build` — Build frontend production bundle into `dist/` (also copies `src/assets/`).
- `npm start` — Run production server (`node server.ts`). *Note: requires Node 22+ with TypeScript stripping enabled, or run `npx tsx server.ts` on older Node versions.*

## Deploying Online

Because this project uses an Express backend with file-based persistence (`data/zsl-db.json` and `data/uploads/`), deploy it to a **persistent Node.js host** (e.g., Google Cloud Run via AI Studio **Publish**, Railway, Render, Fly.io, or a VPS with a persistent volume mounted at `/data`):

1. Set `NODE_ENV=production`, `PORT=3000` (or the host-provided port), and optionally `ADMIN_PASSCODE`.
2. Build command: `npm run build`
3. Start command: `npx tsx server.ts` (or `node server.ts` on Node 22.6+).
4. Attach a **persistent disk/volume** mapped to `./data` so uploaded images and player edits survive container restarts.
5. Before publishing publicly, remove or rotate `adminCredential` in `data/zsl-db.json` if you want to claim a fresh password on your live server.

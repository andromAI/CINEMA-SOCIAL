# Cinema Social — Cloudflare Pages starter

A React + TypeScript + Vite starter for a social film and TV community. The current build includes a responsive dark cinematic interface, trending titles, now-playing titles, search, title details, a demo community feed, watchlist interactions, and placeholder navigation for backend-powered features.

## Run locally

```bash
npm install
cp .env.example .env.local
# Add your TMDB API Read Access Token to VITE_TMDB_API_KEY in .env.local
npm run dev
```

Without a TMDB key, the UI runs on sample data. Live search and catalog sections activate when the key is present.

## Build

```bash
npm run build
```

Vite outputs the production site to `dist/`.

## Cloudflare Pages

- Framework preset: **Vite**
- Build command: `npm run build`
- Build output directory: `dist`
- Root directory: `/`

For live TMDB data in a Cloudflare Pages build, configure `VITE_TMDB_API_KEY` as a build-time variable in the Pages project, or inject it in your build environment. Any `VITE_` value is bundled into browser code and is visible to visitors. Do not put private credentials in `VITE_` variables. For a stricter setup, proxy TMDB requests through a server-side Worker and keep its credential server-side.

## Data and backend status

- TMDB integration: read-only client API for trending, now playing, search, and title details.
- Supabase: not connected yet. Sign-in, persistent posts, comments, follows, messaging, and communities are UI placeholders until database schema and policies are added.
- Demo feed content is sample content, not real users.

## Suggested next milestone

Connect Supabase Auth + Postgres + Storage, then implement profiles, follows, posts, likes, comments, watchlists, and community membership with Row Level Security.

## TMDB attribution

This product uses the TMDB API but is not endorsed or certified by TMDB. Review TMDB's current API terms, attribution requirements, image usage rules, and commercial-use requirements before public launch.
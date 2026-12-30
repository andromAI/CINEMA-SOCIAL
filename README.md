# Cinema Social — Cloudflare Pages starter

A React + TypeScript + Vite starter for a social film and TV community. Includes a responsive dark cinematic interface, trending and now-playing titles, search, title details, a demo community feed, watchlist interactions, and Supabase authentication.

## Run locally

```bash
npm install
cp .env.example .env
npm run dev
```

Add the Supabase project URL and publishable key to `.env`. The app can use sample catalog data when no TMDB token is configured.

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

Any `VITE_` value is bundled into browser code and is visible to visitors. Do not put private credentials in `VITE_` variables. Never put a Supabase `service_role` key in this frontend.

## Authentication setup (Supabase)

1. Copy the Project URL and Publishable key from **Project Settings → API** into `.env` as `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`.
2. In **Authentication → URL Configuration**, add local and deployed site URLs to the allowed redirect URLs.
3. In **Authentication → Sign In / Providers**, enable Google and GitHub and enter the OAuth credentials from each provider.
4. Email/password sign-in and sign-up are implemented. Configure email confirmation in Supabase as desired.
5. Restart Vite after editing `.env`.

The publishable key is intended for browser use. Protect database access with Row Level Security.

## Data and backend status

- TMDB integration: read-only client API for trending, now playing, search, and title details.
- Supabase Auth: Google OAuth, GitHub OAuth, and email/password are wired in the client.
- Persistent posts, comments, follows, messaging, and communities remain placeholders until database schema and policies are added.
- Demo feed content is sample content, not real users.

## TMDB attribution

This product uses the TMDB API but is not endorsed or certified by TMDB. Review TMDB's current API terms, attribution requirements, image usage rules, and commercial-use requirements before public launch.

## External ratings

Set `VITE_OMDB_API_KEY` in your local `.env` to enable additional IMDb, Rotten Tomatoes (when supplied by OMDb), and Metacritic ratings alongside TMDB. OMDb's free key is limited to non-commercial use; check its current terms before any monetized launch. `VITE_` values are visible in browser code, so use only keys whose provider terms permit client-side use. Cinema Social member ratings are calculated separately from review ratings and are never blended into third-party scores.

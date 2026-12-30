# API

One Vercel function under `api/`: `api/auth.ts`. Everything else is the SPA calling the GitHub REST API from the browser.

## `/api/auth/*` (Better Auth)
GitHub sign-in, session and access token. See [Architecture → Sign-in](./Architecture.md#sign-in).

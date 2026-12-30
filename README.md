# LavBuddy

Your GitHub buddy — analyze, plan, and ship your next contribution.

Built by **Karthik** · [https://github.com/kundurukarthik15-gif/lavbuddy](https://github.com/kundurukarthik15-gif/lavbuddy)

**[Live demo](https://gitbuddy-project.vercel.app)** *(URL will update after Vercel deploy)* · **[Good first issues](https://github.com/kundurukarthik15-gif/lavbuddy/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22)** · **[Contributing guide](CONTRIBUTING.md)**

---

## About

**LavBuddy** is a React 19 + TypeScript + Vite web application that helps developers understand their GitHub profile, evaluate repositories before contributing, discover beginner-friendly issues tailored to their skills, and generate ready-to-paste profile READMEs.

Sign in with GitHub (Better Auth cookie sessions) to raise the GitHub API rate limit. There is no database — everything runs client-side against the GitHub REST API plus one auth function (`api/auth.ts`).

---

## What's New

- **Card Buddy (Dev Card Generator)** — Dedicated `/devcard` page with Dark, Light, and Neon themes, top skills/repos, deterministic vibe & fun fact, and PNG/PDF export.
- **Streak Tracker** — Displays current streak, longest streak, and overall consistency percentage from cached contribution data.
- **Goal Tracker** — Weekly commit goal progress ring persisted in `localStorage` (`gpa-goals`) with inline goal editing.
- **README Generator** — Builds clean, deterministic GitHub profile Markdown with toggleable sections, plain-text stats summary, live preview, copy, and `.md` download.
- **Smart Contribution Matchmaker** — Scores and ranks open `good first issue` issues across your top 3 languages by language fit, experience level, freshness, and competition.

---

## Features

1. **Profile Analyzer** — Developer score, tier, persona, custom SVG contribution calendar (with API fallback), activity feed, language chart, and repository quality audit.
2. **Developer Comparison** — Side-by-side comparison across 10 metrics, winner tally, radar chart, language overlap, and PDF/JSON/CSV export.
3. **Repo Buddy** — Beginner-friendliness verdict, PR merge rate, commit activity, and open beginner issues for any public repository.
4. **Programs & Organizations** — Browse open-source programs (GSoC, GSSoC, CNCF, Hacktoberfest, and more) or any GitHub organization.
5. **My Contributions** — Track merged pull requests on repositories you don't own, with Markdown export.
6. **Card Buddy** — Shareable developer identity card (`/devcard`) with Dark, Light, and Neon themes and PNG/PDF export.
7. **Command Palette** — Quick navigation and tool launcher via `Ctrl+K` / `⌘K`.
8. **Streak Tracker** — Current streak, longest streak, and consistency % right beside your profile score.
9. **Goal Tracker** — Configurable weekly commit target rendered as a circular progress ring.
10. **README Generator** — Live Markdown builder for your GitHub profile README (with plain-text stats summary).
11. **Smart Contribution Matchmaker** — Ranks open issues by skill fit with human-readable match reasons.

---

## Screenshots

- **Landing page:** *TODO: add screenshot*
- **Profile Analyzer (with Streak & Goal widgets):** *TODO: add screenshot*
- **README Generator:** *TODO: add screenshot*
- **Card Buddy (Dev Card):** *TODO: add screenshot*
- **Smart Contribution Matchmaker:** *TODO: add screenshot*

---

## Tech Stack

- **Frontend:** React 19, TypeScript (strict), Vite, TanStack Query, Zustand, Recharts, Lucide Icons, Motion
- **Auth & API:** Better Auth (GitHub OAuth, cookie sessions), single Vercel serverless function (`api/auth.ts`)
- **Contribution calendar:** Custom SVG component with API fallback
- **Testing & Quality:** Vitest, Testing Library, Playwright, ESLint, GitHub Actions

---

## Running Locally

```bash
git clone https://github.com/kundurukarthik15-gif/lavbuddy.git
cd lavbuddy
npm install
npm run dev
```

Open `http://localhost:5173`. See [docs/Setup.md](docs/Setup.md) for optional GitHub OAuth setup.

### Useful Scripts

```bash
npm run lint       # ESLint
npm run typecheck  # TypeScript check
npm run test       # Vitest unit tests
npm run build      # Production build
npm run check      # Lint + typecheck + tests + bot tests + build
```

---

## Documentation

- [docs/README.md](docs/README.md) — Documentation index
- [docs/Setup.md](docs/Setup.md) — Local & Vercel setup
- [docs/API.md](docs/API.md) — Serverless auth endpoint
- [docs/Decisions.md](docs/Decisions.md) — Architecture decision records

---

## Acknowledgements

Based on **GitBuddy** by [Sandipxg](https://github.com/Sandipxg) (MIT License — see [LICENSE](LICENSE)).

## License

MIT — see [LICENSE](LICENSE).

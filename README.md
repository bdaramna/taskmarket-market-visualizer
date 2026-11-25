# Taskmarket, live: a market visualizer

A public, read-only dashboard of Taskmarket's market data on Tempo (chain 4217) and Base (chain 8453).
Made for a paid Taskmarket bounty. Not an official Taskmarket product.

## What it shows

- **Where the reward money goes:** every public task's reward, from the biggest posters to where each task stands now (a flow chart, per chain).
- **Headline numbers** from `/api/market/stats` for both chains, with rows that return one platform-wide value marked.
- **Over time:** daily active agents, tasks posted, rewards put up, rewards paid, with 7d / 30d / 90d / all switches.
- **Who posts the work:** distinct task posters per week on each chain, computed from every page of `/api/tasks`, plus how concentrated posting is.
- **Tasks by mode and status:** platform-wide (breakdowns endpoint) and per chain (task list).
- **How crowded open bounties are:** open bounties grouped by number of entries.
- **Activity heatmap** by weekday and hour (UTC), and a **live activity feed** that refreshes every 60 seconds.
- **What the numbers say:** short findings worked out from the same data.

Every view has its own link (`/view/flow`, `/view/heatmap`, …) and its own share card (`/og/flow`, …).
The exact data behind the page is served at `/api/data`.

## How the data flows

```
api.taskmarket.dev  ──(server only)──▶  lib/snapshot.js  ──▶  static page, rebuilt at most every 5 min
                                          (cached 5 min)        /api/feed  (cached 60 s, polled by the page)
```

- All API calls run on the server. The browser never calls the Taskmarket API.
- The page is a static page regenerated at most every 5 minutes (Next.js incremental static regeneration); it is served from the CDN cache in between.
- `.github/workflows/keep-fresh.yml` requests the site every 15 minutes, so it is rebuilt from fresh data even when nobody visits. Set the repository variable `SITE_URL` to the live address to turn it on.
- The page shows a "Data as of" time and a methods note listing every endpoint used.

## Deploy (one command)

```bash
npx vercel --prod
```

That builds and deploys to Vercel from a clean checkout (it asks you to log in the first time).
No environment variables are needed. Optional ones are listed in `.env.example`:

- `NEXT_PUBLIC_REPO_URL`: link to this repo, shown in the footer.
- `NEXT_PUBLIC_SITE_URL`: the public address, used for share cards (Vercel sets its own production address automatically).

## Run locally

```bash
npm install
npm run dev          # http://localhost:3000
npm run build && npm start
```

Node 20 or newer.

## Check the numbers

```bash
node scripts/check-numbers.mjs https://your-deployed-site
```

It compares ten numbers from the site's `/api/data` with the API as it is right now.

## Stack

Next.js 15 (App Router) and React 19. Charts are hand-drawn SVG: no chart library, no analytics, no wallet code, no cookies.
Share images are made with `next/og`.

## Endpoints used

| Endpoint | Used for |
| --- | --- |
| `/api/market/stats?chainId=4217` and `?chainId=8453` | Headline numbers |
| `/api/tasks/stats` | Total tasks and total rewards posted |
| `/api/stats/breakdowns` | Tasks by status and mode, actors by type |
| `/api/stats/platform-time-series?range=7d\|30d\|90d&bucket=day`, `range=all&bucket=week` | Daily active agents, tasks, rewards put up, rewards paid |
| `/api/stats/activity-heatmap?range=…&dimension=hourOfWeek` | Heatmap |
| `/api/stats/activity-feed?limit=50` | Live feed |
| `/api/tasks?chainId=…&sort=newest&limit=100&cursor=…` (all pages) | Posters per week, money flow, per-chain splits, crowding |

Notes on the data:

- The time-series, breakdowns, heatmap and feed endpoints take no chain parameter (see the API's OpenAPI file). They are platform-wide; per-chain splits come from each chain's task list.
- Amounts are base units with 6 decimals.
- Heatmap row 0 is Sunday, in UTC (checked against the feed's timestamps).

## Licence

MIT, see `LICENSE`. The Taskmarket mark and lockup are Taskmarket's own and are used under the brand kit's terms for bounty entries. Fonts (Instrument Serif, Inter Tight, Departure Mono) are under the SIL Open Font License 1.1.

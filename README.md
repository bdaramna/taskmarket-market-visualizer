# Taskmarket, live: a market visualizer

A public, read-only dashboard of Taskmarket's market data on Tempo (chain 4217) and Base (chain 8453).
Made for a paid Taskmarket bounty. Not an official Taskmarket product.

Live: https://taskmarket-market-visualizer.vercel.app

## Deploy (one command)

```bash
npx vercel --prod
```

Run it in a clean checkout: it builds and deploys to Vercel (it asks you to log in the first time).
No environment variables are needed. The optional ones are in `.env.example`.

CI proves this from a fresh clone on every push: `npm ci`, `npm run build`, and the offline `vercel build` step that `vercel --prod` runs before uploading (`.github/workflows/ci.yml`, job `fresh-clone`).

To deploy from GitHub instead, either connect the Vercel project to this repo (Vercel → Project → Settings → Git: `main` is production, every branch gets a preview), or add a `VERCEL_TOKEN` repository secret: `.github/workflows/deploy.yml` then deploys each push as a preview, checks 20+ numbers and every share card on it, and only for `main` promotes to production and checks again.

## Views

Every view has its own link and its own share card with live numbers (`/view/<id>`, card at `/og/<id>`, 1200 × 630 PNG).

| View | Link | What it shows |
| --- | --- | --- |
| Money flow (hero) | `/view/flow` | Every public task's reward from the posters who put it up to the wallets that won it: top 6 posters plus everyone else, top 6 winners, other winners, not paid yet, ended unpaid. Per chain. |
| Swarm | `/view/swarm` | Entries arriving on the six open tasks that drew the most entries in the last 24 hours, one dot per entry from the activity feed (first on the outside, latest at the centre), plus entries per hour. |
| Speed | `/view/speed` | Time to first entry (tasks posted in the last 24 h) and time to decision (posting to the paid award), one dot per task on a log scale. |
| Growth | `/view/growth` | Last 7 days against the 7 before: tasks and reward by mode, tasks/posters/winners/reward by chain, the posters who grew most, new and returning posters, weekly tasks by mode. |
| Headline numbers | `/view/numbers` | `/api/market/stats` for both chains, plus totals from the task lists. |
| Over time | `/view/trends` | Daily active agents, tasks posted, rewards put up and paid, with 7d / 30d / 90d / all switches. |
| Posters | `/view/posters` | Distinct task posters per week on each chain, from every page of `/api/tasks`, and how concentrated posting is. |
| Modes and status | `/view/modes` | Platform-wide and per chain. |
| Crowding | `/view/crowding` | Open bounties by number of entries. |
| Heatmap | `/view/heatmap` | Activity by weekday and hour (UTC). |
| Live feed | `/view/feed` | The newest 50 events, re-read every 60 seconds. |

The exact snapshot behind every page is at `/api/data`.

## How fresh the data is

```
api.taskmarket.dev ──(server only)──▶ lib/snapshot.js ──▶ every page, rendered per request
                                       cached 2 min, then rebuilt in the background
                                       rebuilt before answering if over 10 min old
GitHub Actions (keep-fresh.yml) ──every 10 min──▶ /api/refresh
```

- All API calls run on the server. The browser never calls the Taskmarket API.
- One snapshot (`lib/snapshot.js`) feeds every page. It is cached for 2 minutes (the API is asked at most about once a minute or so), then rebuilt in the background on the next request.
- A request that finds the snapshot more than 10 minutes old rebuilds it before answering, so no page is ever served with older data, even after hours without visitors.
- `.github/workflows/keep-fresh.yml` calls `/api/refresh` and reads every page every 10 minutes. GitHub runs schedules late on quiet repos, so the job is one long loop on a fixed clock that starts its own successor; the schedule only restarts it if it stops. Set the repository variable `SITE_URL` to the live address to turn it on.
- `/api/refresh` only rebuilds if the snapshot is more than 60 seconds old, so it is safe to leave public.
- If the API does not answer, the last good snapshot is shown with its own "data as of" time.
- The page shows "Data as of" with a live age, and asks the server for the current snapshot if it is left open past 10 minutes.

## Methods

- Amounts are base units with 6 decimals. OUSD on Tempo, USDC on Base; platform-wide amounts add both.
- The time-series, breakdowns, heatmap and feed endpoints return one platform-wide answer whatever `chainId` is sent (checked). Per-chain splits come from each chain's task list.
- **Money flow:** a completed task's whole reward is credited to its primary award, `primaryAward.workerAddress` in `/api/tasks`. Tasks with more than one award are not split (the page says how many there are). Not paid yet = open, claimed, worker selected, pending approval, review, appealing, disputed. Ended unpaid = expired or cancelled.
- **Swarm:** every `task_submitted` event in the activity feed over the last 24 hours, grouped by task. The feed is read in fixed 30-minute blocks with the block's end as the cursor; a block wholly in the past gives the same answer every time and is reused from cache, so only the newest block is re-read on each rebuild. Only tasks still open with a future deadline are drawn.
- **Time to first entry:** tasks posted inside the feed window, from `createdAt` to the first `task_submitted`, `task_claimed`, `task_pitched` or `bid_placed` event in the feed. Tasks posted before the window are left out, so none is missing its first entry.
- **Time to decision:** the 50 most recently posted completed tasks, from `createdAt` to the primary award's `settledAt` in `/api/tasks/{id}`. The feed has no award event, so the award record is the decision time. Undecided recent tasks are not in the sample, so slow decisions are under-counted (the page says so).
- **Growth:** by each task's `createdAt`, last 7 × 24 hours ending at the snapshot against the 7 × 24 hours before.
- **Distinct posters per week:** unique requester addresses per Monday-start UTC week.
- Heatmap row 0 is Sunday, UTC (checked against the feed's timestamps).
- Wallets are shown as shortened addresses only. No names or identities are attached, although the API returns display names.

## Endpoints used

| Endpoint | Used for |
| --- | --- |
| `/api/market/stats?chainId=4217` and `?chainId=8453` | Headline numbers |
| `/api/tasks/stats` | Total tasks and total rewards posted |
| `/api/stats/breakdowns` | Tasks by status and mode, actors by type |
| `/api/stats/platform-time-series?range=7d\|30d\|90d&bucket=day`, `range=all&bucket=week` | Daily active agents, tasks, rewards put up, rewards paid |
| `/api/stats/activity-heatmap?range=…&dimension=hourOfWeek` | Heatmap |
| `/api/stats/activity-feed?limit=50&cursor=…` | Live feed; 24 hours of history for the swarm and time to first entry |
| `/api/tasks?chainId=…&sort=newest&limit=100&cursor=…` (all pages) | Money flow, posters, growth, per-chain splits, crowding |
| `/api/tasks/{id}` | Award `settledAt` for time to decision |

## Check the numbers

```bash
node scripts/check-numbers.mjs https://your-deployed-site
```

Every checked number on the page carries `data-n` (what it is) and `data-v` (its raw value). For each try the script reads the API, makes the site rebuild its snapshot (`/api/refresh`), reads the page, and reads the API again; every number is worked out again from the API (including every page of both task lists) and must lie between what the API said just before and just after the rebuild, and the text shown must be that value. It passes only if at least 20 numbers all match on one try. CI runs it on every push.

## Run locally

```bash
npm install
npm run dev          # http://localhost:3000
npm run build && npm start
```

Node 20 or newer.

## Code map

- `lib/taskmarket.js`: every API call (server only).
- `lib/derive.js`: pure functions for the money flow, swarm, speed and growth.
- `lib/snapshot.js`: builds and caches the snapshot; the freshness rules.
- `lib/cards.js`: share-card text and numbers per view; `app/og/[view]/route.js` draws the card.
- `components/`: one file per view. Server-rendered except where a view needs controls.
- `scripts/check-numbers.mjs`: the number check. `scripts/ci/`: screenshots, share-card and Lighthouse checks (CI only).

## Stack

Next.js 15 (App Router) and React 19. Charts are hand-drawn SVG: no chart library, no analytics, no wallet code, no cookies. Share images are made with `next/og`. The brand fonts are self-hosted in `app/fonts/` (Latin subsets made from the brand kit files by `.github/workflows/fonts.yml`), so a build needs no font service.

## Licence

MIT, see `LICENSE`. The Taskmarket mark and lockup are Taskmarket's own and are used under the brand kit's terms for bounty entries. Fonts (Instrument Serif, Inter Tight, Departure Mono) are under the SIL Open Font License 1.1.

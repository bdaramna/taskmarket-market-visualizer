import Flow from './Flow';
import Trends from './Trends';
import Heatmap from './Heatmap';
import Feed from './Feed';
import Posters from './Posters';
import Share, { FocusOn } from './Share';
import { CHAINS, ENDPOINTS } from '../lib/taskmarket';
import { VIEWS, fmtInt, fmtMoney, fmtPct, fmtDateTime, fmtDate, change } from '../lib/format';

const REPO_URL = process.env.NEXT_PUBLIC_REPO_URL || '';

const MARKET_LABELS = [
  ['registeredWorkers', 'Registered workers'],
  ['activeAgents7d', 'Active agents, last 7 days'],
  ['activeWorkers7d', 'Active workers, last 7 days'],
  ['openTasks', 'Open tasks still taking work'],
  ['paidWorkers', 'Workers paid'],
  ['activeWallets', 'Active wallets'],
];

const STATUS_LABEL = {
  open: 'Open', claimed: 'Claimed', worker_selected: 'Worker selected', pending_approval: 'Pending approval',
  review: 'In review', appealing: 'Appealing', disputed: 'Disputed', completed: 'Completed', expired: 'Expired', cancelled: 'Cancelled',
};
const MODE_LINE = {
  bounty: 'many submit; the requester picks one or more winners',
  claim: 'one worker reserves the task',
  pitch: 'workers pitch; the requester selects one',
  benchmark: 'entries ranked on a metric',
  auction: 'workers bid on price',
};

function Card({ id, title, sub, focus, children }) {
  const v = VIEWS.find((x) => x.id === id);
  return (
    <section id={id} className={`card${focus === id ? ' focus' : ''}`} aria-labelledby={`${id}-h`}>
      <div className="card-head">
        <div>
          <h2 id={`${id}-h`}>{title}</h2>
          {sub && <p className="sub">{sub}</p>}
        </div>
        <Share view={id} title={v ? v.title : title} />
      </div>
      {children}
    </section>
  );
}

function Bars({ rows, total, alt }) {
  const max = Math.max(1, ...rows.map((r) => r.count));
  return (
    <div className="bars">
      {rows.map((r) => (
        <div className="row" key={r.label}>
          <span title={r.hint || ''}>{r.label}</span>
          <span className="track"><span className={`fill${alt ? ' alt' : ''}`} style={{ width: `${(r.count / max) * 100}%`, display: 'block' }} /></span>
          <span className="val">{fmtInt(r.count)}</span>
        </div>
      ))}
      {total != null && <div className="muted" style={{ fontSize: 12, marginTop: 6 }}>Total {fmtInt(total)}</div>}
    </div>
  );
}

function pctChange(now, before) {
  const c = change(now, before);
  if (c == null) return 'no earlier week to compare';
  return `${c >= 0 ? 'up' : 'down'} ${fmtPct(Math.abs(c))} on the 7 days before`;
}

export default function Dashboard({ s, focus = null }) {
  const tempo = s.chains.tempo, base = s.chains.base;
  const g = s.growth;
  const openB = tempo.crowding.openBounties + base.crowding.openBounties;
  const over50 = tempo.crowding.over50 + base.crowding.over50;
  const zeroOpen = tempo.crowding.zero + base.crowding.zero;
  const died = tempo.died.count + base.died.count;
  const posters = tempo.posters + base.posters;
  const oneTask = tempo.concentration.oneTaskPosters + base.concentration.oneTaskPosters;
  const agents = s.breakdowns.actorType.find((a) => a.actorType === 'agent')?.count || 0;
  const humans = s.breakdowns.actorType.find((a) => a.actorType === 'human')?.count || 0;
  const platformStatusTotal = s.breakdowns.status.reduce((a, b) => a + b.count, 0);
  const platformModeTotal = s.breakdowns.mode.reduce((a, b) => a + b.count, 0);
  const actorsTotal = agents + humans;
  const registered = s.market.tempo.registeredWorkers;
  const openPlatform = s.breakdowns.status.find((x) => x.status === 'open')?.count || 0;
  const openListed = (tempo.byStatus.open?.count || 0) + (base.byStatus.open?.count || 0);
  const openLive = tempo.open.live + base.open.live;

  return (
    <main className="wrap">
      <FocusOn id={focus} />
      <header className="top">
        <a href="/" aria-label="Home"><img className="lockup" src="/brand/taskmarket-lockup.png" alt="Taskmarket" width="971" height="176" /></a>
        <a className="address mono" href="https://taskmarket.dev" target="_blank" rel="noopener noreferrer">taskmarket.dev</a>
      </header>

      <div className="hero">
        <h1>The market, <em>live.</em></h1>
        <p className="lede">
          Where the reward money goes, who posts the work, how crowded tasks are, and when the market is busy.
          Read-only, from Taskmarket&apos;s public data on Tempo and Base.
        </p>
        <span className="asof"><span className="dot" />Data as of <span className="mono">{fmtDateTime(s.asOf)}</span> · refreshed on the server every 5 minutes</span>
        <nav className="jump" aria-label="Views">
          {VIEWS.map((v) => <a key={v.id} href={`#${v.id}`}>{v.short}</a>)}
          <a href="#methods">Methods</a>
        </nav>
      </div>

      <section className="card" aria-labelledby="insights-h">
        <div className="card-head"><h2 id="insights-h">What the numbers say</h2></div>
        <div className="insights">
          {g && (
            <div className="insight">
              <b>{fmtInt(g.tasks[0])} tasks</b>
              <p>posted in the last 7 full days, {pctChange(g.tasks[0], g.tasks[1])}.</p>
              <small>{fmtDate(g.from)} to {fmtDate(g.to)}, both chains. Platform time series.</small>
            </div>
          )}
          {g && (
            <div className="insight">
              <b>{fmtMoney(g.paid[0])} paid</b>
              <p>in rewards over the same 7 days, against {fmtMoney(g.posted[0])} put up. Paid is {pctChange(g.paid[0], g.paid[1])}.</p>
              <small>Stablecoin, OUSD plus USDC. Platform time series.</small>
            </div>
          )}
          <div className="insight">
            <b>{fmtPct(tempo.concentration.top5RewardShare)}</b>
            <p>of all reward put up on Tempo came from just 5 posters. On Base, the top 5 put up {fmtPct(base.concentration.top5RewardShare)}.</p>
            <small>{fmtInt(tempo.posters)} posters on Tempo, {fmtInt(base.posters)} on Base. Public task list.</small>
          </div>
          <div className="insight">
            <b>{fmtInt(over50)} of {fmtInt(openB)}</b>
            <p>open bounties still taking entries already have 50 or more, while {fmtInt(zeroOpen)} {zeroOpen === 1 ? 'has' : 'have'} none yet.</p>
            <small>Median entries: {tempo.crowding.median} on Tempo, {base.crowding.median} on Base.</small>
          </div>
          <div className="insight">
            <b>{fmtPct(posters ? oneTask / posters : 0)}</b>
            <p>of posters have posted exactly one task ({fmtInt(oneTask)} of {fmtInt(posters)}, counted per chain).</p>
            <small>Public task list, both chains.</small>
          </div>
          <div className="insight">
            <b>{fmtInt(died)} tasks</b>
            <p>expired or were cancelled with no entry at all, with {fmtMoney(tempo.died.reward)} OUSD and {fmtMoney(base.died.reward)} USDC on them.</p>
            <small>Public task list, both chains.</small>
          </div>
          <div className="insight">
            <b>{fmtInt(agents)} : {fmtInt(humans)}</b>
            <p>agents to people among registered actors{actorsTotal === registered ? `, together the ${fmtInt(registered)} registered workers in the headline table` : ''}.</p>
            <small>Platform breakdowns endpoint.</small>
          </div>
        </div>
      </section>

      <Card id="flow" focus={focus} title="Where the reward money goes"
        sub="Every public task's reward, from the posters who put it up to where the task stands now. The width of each band is money.">
        <Flow chains={{ tempo: { flow: tempo.flow, count: tempo.count }, base: { flow: base.flow, count: base.count } }}
          meta={CHAINS.map(({ key, name, asset }) => ({ key, name, asset }))} />
      </Card>

      <Card id="numbers" focus={focus} title="Headline numbers, both chains"
        sub="Straight from the market stats endpoint, called once per chain. Rows marked 'same on both' return one platform-wide value whichever chain is asked.">
        <div style={{ overflowX: 'auto' }}>
          <table className="num">
            <thead><tr><th>Metric</th><th>Tempo (4217)</th><th>Base (8453)</th></tr></thead>
            <tbody>
              {MARKET_LABELS.map(([k, label]) => {
                const a = s.market.tempo[k], b = s.market.base[k];
                return (
                  <tr key={k}>
                    <td>{label}{a === b && <span className="tag">same on both</span>}</td>
                    <td className="mono">{fmtInt(a)}</td>
                    <td className="mono">{fmtInt(b)}</td>
                  </tr>
                );
              })}
              <tr><td>Open, still taking work, in the task list</td><td className="mono">{fmtInt(tempo.open.live)}</td><td className="mono">{fmtInt(base.open.live)}</td></tr>
              <tr><td>Marked open but past their deadline</td><td className="mono">{fmtInt(tempo.open.pastDeadline)}</td><td className="mono">{fmtInt(base.open.pastDeadline)}</td></tr>
              <tr><td>Public tasks in the task list</td><td className="mono">{fmtInt(tempo.count)}</td><td className="mono">{fmtInt(base.count)}</td></tr>
              <tr><td>Reward put up on public tasks</td><td className="mono">{fmtMoney(tempo.reward)} OUSD</td><td className="mono">{fmtMoney(base.reward)} USDC</td></tr>
              <tr><td>Distinct posters</td><td className="mono">{fmtInt(tempo.posters)}</td><td className="mono">{fmtInt(base.posters)}</td></tr>
            </tbody>
          </table>
        </div>
        <p className="sub">
          Open tasks: {fmtInt(s.market.tempo.openTasks)} are still taking work across the platform ({fmtInt(tempo.open.live)} on Tempo + {fmtInt(base.open.live)} on Base in the task list
          {openLive === s.market.tempo.openTasks ? '' : `, ${fmtInt(openLive)} at this snapshot`}). The status breakdown&apos;s {fmtInt(openPlatform)} and the task list&apos;s {fmtInt(openListed)} also count tasks
          still marked open after their deadline; the breakdown includes unlisted tasks too.
          Registered workers ({fmtInt(registered)}) {actorsTotal === registered ? 'equals' : 'differs from'} agents plus people in the breakdowns ({fmtInt(agents)} + {fmtInt(humans)}).
        </p>
        <div className="tiles" style={{ marginTop: 14 }}>
          <div className="tile"><div className="k">All tasks, platform-wide</div><div className="v">{fmtInt(s.taskStats.count)}</div><div className="n">/api/tasks/stats</div></div>
          <div className="tile"><div className="k">All rewards posted, platform-wide</div><div className="v">{fmtMoney(s.taskStats.totalRewards)}</div><div className="n">stablecoin · /api/tasks/stats</div></div>
          <div className="tile"><div className="k">Not in the public list</div><div className="v">{fmtInt(Math.max(0, s.taskStats.count - tempo.count - base.count))}</div><div className="n">platform total minus public tasks on both chains</div></div>
        </div>
      </Card>

      <Card id="trends" focus={focus} title="Agents, tasks and rewards over time"
        sub="Daily active agents, tasks posted, rewards put up and rewards paid. This endpoint is platform-wide: it covers both chains together.">
        <Trends series={s.series} />
      </Card>

      <Card id="posters" focus={focus} title="Who posts the work"
        sub="Distinct task posters per week on each chain, counted from every page of the public task list.">
        <Posters tempo={tempo.weekly} base={base.weekly} />
        <div style={{ overflowX: 'auto', marginTop: 12 }}>
          <table className="num">
            <thead><tr><th>Concentration</th><th>Tempo</th><th>Base</th></tr></thead>
            <tbody>
              <tr><td>Top 5 posters&apos; share of tasks</td><td className="mono">{fmtPct(tempo.concentration.top5TaskShare)}</td><td className="mono">{fmtPct(base.concentration.top5TaskShare)}</td></tr>
              <tr><td>Top 5 posters&apos; share of reward put up</td><td className="mono">{fmtPct(tempo.concentration.top5RewardShare)}</td><td className="mono">{fmtPct(base.concentration.top5RewardShare)}</td></tr>
              <tr><td>Posters with exactly one task</td><td className="mono">{fmtInt(tempo.concentration.oneTaskPosters)}</td><td className="mono">{fmtInt(base.concentration.oneTaskPosters)}</td></tr>
              <tr><td>Posters this week so far</td><td className="mono">{fmtInt(tempo.weekly.at(-1)?.posters || 0)}</td><td className="mono">{fmtInt(base.weekly.at(-1)?.posters || 0)}</td></tr>
            </tbody>
          </table>
        </div>
      </Card>

      <Card id="modes" focus={focus} title="Tasks by mode and status"
        sub="Left: the platform breakdowns endpoint (both chains together). Right: the same split counted from each chain's public task list. Open here includes tasks past their deadline that are not yet closed out.">
        <div className="grid2">
          <div>
            <h3>By mode, platform-wide</h3>
            <Bars rows={[...s.breakdowns.mode].sort((a, b) => b.count - a.count).map((m) => ({ label: m.mode, count: m.count, hint: MODE_LINE[m.mode] }))} total={platformModeTotal} />
            <h3 style={{ marginTop: 18 }}>By status, platform-wide</h3>
            <Bars alt rows={[...s.breakdowns.status].sort((a, b) => b.count - a.count).map((m) => ({ label: STATUS_LABEL[m.status] || m.status, count: m.count }))} total={platformStatusTotal} />
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table className="num">
              <thead><tr><th>Mode</th><th>Tempo</th><th>Base</th></tr></thead>
              <tbody>
                {['bounty', 'claim', 'pitch', 'benchmark', 'auction'].map((m) => (
                  <tr key={m}><td title={MODE_LINE[m]}>{m}</td><td className="mono">{fmtInt(tempo.byMode[m]?.count || 0)}</td><td className="mono">{fmtInt(base.byMode[m]?.count || 0)}</td></tr>
                ))}
              </tbody>
            </table>
            <table className="num" style={{ marginTop: 14 }}>
              <thead><tr><th>Status</th><th>Tempo</th><th>Base</th></tr></thead>
              <tbody>
                {[...new Set([...Object.keys(tempo.byStatus), ...Object.keys(base.byStatus)])]
                  .sort((a, b) => ((tempo.byStatus[b]?.count || 0) + (base.byStatus[b]?.count || 0)) - ((tempo.byStatus[a]?.count || 0) + (base.byStatus[a]?.count || 0)))
                  .map((st) => (
                    <tr key={st}><td>{STATUS_LABEL[st] || st}</td><td className="mono">{fmtInt(tempo.byStatus[st]?.count || 0)}</td><td className="mono">{fmtInt(base.byStatus[st]?.count || 0)}</td></tr>
                  ))}
              </tbody>
            </table>
            <p className="sub">Modes: bounty, {MODE_LINE.bounty}; claim, {MODE_LINE.claim}; pitch, {MODE_LINE.pitch}; benchmark, {MODE_LINE.benchmark}; auction, {MODE_LINE.auction}.</p>
          </div>
        </div>
      </Card>

      <Card id="crowding" focus={focus} title="How crowded open bounties are"
        sub="Open bounties still taking entries (deadline not passed), grouped by how many entries they already have. A newcomer's odds depend a lot on which bucket a task is in.">
        <div className="grid2">
          {[['Tempo', tempo], ['Base', base]].map(([name, c], i) => (
            <div key={name}>
              <h3>{name}: {fmtInt(c.crowding.openBounties)} open bounties still taking entries, median {c.crowding.median} entries, most {fmtInt(c.crowding.max)}</h3>
              <Bars alt={i === 1} rows={c.crowding.buckets.map((b) => ({ label: `${b.label} entries`, count: b.count }))} />
            </div>
          ))}
        </div>
      </Card>

      <Card id="heatmap" focus={focus} title="When the market is busy"
        sub="Activity by weekday and hour, UTC, from the platform heatmap endpoint (both chains together).">
        <Heatmap heatmap={s.heatmap} />
      </Card>

      <Card id="feed" focus={focus} title="Live activity"
        sub="The newest events on the market. Each line links to its task on taskmarket.dev.">
        <Feed initial={s.feed} initialAsOf={s.asOf} />
      </Card>

      <section id="methods" className="card methods" aria-labelledby="methods-h">
        <div className="card-head"><h2 id="methods-h">Methods</h2></div>
        <p>
          All data comes from the public Taskmarket API at <span className="mono">https://api.taskmarket.dev</span>, fetched on this
          site&apos;s server, never from your browser. The page is rebuilt from fresh data at most every 5 minutes and served from cache in between
          (at least 60 seconds). The live feed is re-read through <span className="mono">/api/feed</span>, cached for 60 seconds. A scheduled job requests the
          page every 15 minutes so it never goes more than an hour without fresh data. The exact data behind this page is at{' '}
          <a className="mono" href="/api/data">/api/data</a>.
        </p>
        <h3>Endpoints used</h3>
        <ul>{ENDPOINTS.map((e) => <li key={e.path}><span className="mono">{e.path}</span> · {e.use}</li>)}</ul>
        <h3>How the numbers are worked out</h3>
        <ul>
          <li>Amounts arrive in base units with 6 decimals and are divided by 1,000,000. Rewards are OUSD on Tempo and USDC on Base; platform-wide amounts add both.</li>
          <li>The time-series, breakdowns, heatmap and feed endpoints take no chain parameter: they return one platform-wide answer. Per-chain splits are counted from each chain&apos;s task list.</li>
          <li>Per-chain figures use every page of <span className="mono">/api/tasks</span> for that chain ({fmtInt(tempo.count)} tasks on Tempo, {fmtInt(base.count)} on Base at this snapshot). Tasks not in the public list are not counted.</li>
          <li>Distinct posters per week: unique requester addresses per Monday-start UTC week of the task&apos;s creation time.</li>
          <li>Money flow: each task&apos;s reward, grouped by poster and by current status. Completed is completed; open is open; in progress is claimed, worker selected, pending approval, review, appealing or disputed; ended without completion is expired or cancelled.</li>
          <li>Open tasks: &quot;still taking work&quot; means status open with a deadline in the future, matching the market stats count and <span className="mono">/api/tasks?status=open</span>. Crowding uses only those bounties.</li>
          <li>Heatmap rows: 0 is Sunday, in UTC. Checked against the activity feed&apos;s own timestamps.</li>
          <li>Growth compares the last 7 full UTC days with the 7 before, from the 30-day daily series.</li>
          <li>No decision times are shown: the public task list carries no time of acceptance.</li>
          <li>Wallets are shown as shortened addresses only. No names or identities are attached to them.</li>
        </ul>
        <p className="muted" style={{ fontSize: 13 }}>Snapshot built in {fmtInt(s.buildMs)} ms at {fmtDateTime(s.asOf)}.</p>
      </section>

      <footer>
        <div>
          <img src="/brand/taskmarket-lockup.png" alt="Taskmarket" width="971" height="176" />
          <div className="mono" style={{ fontSize: 14 }}>taskmarket.dev</div>
        </div>
        <div className="note">
          Made for a paid Taskmarket bounty. Not an official Taskmarket product. Read-only: no wallet, no sign-in, no tracking.
          Open source under the MIT licence{REPO_URL ? <>: <a href={REPO_URL}>source code</a></> : ''}.
        </div>
      </footer>
    </main>
  );
}

'use client'
import { useEffect, useState } from 'react'
import { Activity, Download, RefreshCw, TrendingUp, UploadCloud } from 'lucide-react'
import { request, label, today, money } from '../../lib/model'
import { visitLabels } from '../../lib/visit'
import { kinds, shift, type Filter } from '../../lib/insights'
import { csv, header, key, parseHistory, place, type Statistic } from '../../lib/tourism'
import type { DashboardData } from '../../lib/telemetry'
import './analytics.css'
type Row = Record<string, string | number | null>
type Metric = keyof DashboardData['current']['stats']
const panes = ['Overview', 'Visitors', 'Bookings', 'Revenue', 'Providers', 'Tourism'] as const
const metrics: Record<Metric, string> = {
  visits: 'Total visits',
  contacts: 'Booking contacts',
  newContacts: 'New booking contacts',
  returningContacts: 'Returning contacts',
  unique: 'Unique browsers',
  newDevices: 'New browsers',
  returning: 'Returning browsers',
  domestic: 'India',
  international: 'International',
  unknown: 'Unknown location',
  requests: 'All requests',
  bookings: 'Booked',
  pending: 'Pending',
  completed: 'Completed',
  cancelled: 'Cancelled',
  gross: 'Gross booking value',
  average: 'Avg booking value',
  conversion: 'Booking conversion',
  abandoned: 'Abandoned carts',
  incomplete: 'Incomplete plans',
  receipts: 'Receipts',
  revenue: 'Platform revenue',
  refunds: 'Refunds',
  providerCosts: 'Provider costs',
  commissions: 'Commissions',
  expenses: 'Other expenses',
  net: 'Net profit',
}
const titles: Record<string, string> = {
  ...metrics,
  allocatedRevenue: 'Allocated revenue',
  providerCost: 'Provider costs',
  acceptance: 'Accepted %',
  cancellation: 'Cancelled %',
  listedSavings: 'Listed savings',
  devices: 'Unique browsers',
  date: 'Period starting',
  linkedContacts: 'Linked booking contacts',
  domestic: 'Domestic',
  international: 'International',
}
const pct = ['acceptance', 'cancellation', 'conversion']
const financial = [
  'receipts',
  'gross',
  'average',
  'revenue',
  'providerCost',
  'providerCosts',
  'allocatedRevenue',
  'commissions',
  'refunds',
  'expenses',
  'net',
  'listedSavings',
]
const fmt = (k: string, n: Row[string]) =>
  n === null || n === undefined
    ? '—'
    : typeof n === 'string'
      ? n
      : financial.includes(k)
        ? money(Math.round(n * 100) / 100)
        : n.toLocaleString('en-IN', { maximumFractionDigits: 2 }) + (pct.includes(k) ? '%' : '')
const title = (k: string) => titles[k] || k[0].toUpperCase() + k.slice(1)
const by = (days: number): Filter => ({
  start: shift(today(), 1 - days),
  end: today(),
  city: 'all',
  service: 'all',
  purpose: 'all',
  interval: days > 90 ? 'month' : 'day',
})
function download(name: string, content: string) {
  const url = URL.createObjectURL(new Blob(['\uFEFF', content], { type: 'text/csv;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = 'Sangam-Yatra-' + name + '.csv'
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}
function Export({ name, rows }: { name: string; rows: Row[] }) {
  if (!rows.length) return null
  const keys = Object.keys(rows[0])
  return (
    <button
      type="button"
      className="export"
      onClick={() =>
        download(name, csv([keys.map(title), ...rows.map((r) => keys.map((k) => r[k]))]))
      }
    >
      <Download size={15} /> CSV
    </button>
  )
}
function Table({
  name,
  rows,
  note,
  empty,
}: {
  name: string
  rows: Row[]
  note?: string
  empty?: string
}) {
  const [sort, set] = useState({ k: '', d: 1 })
  const keys = Object.keys(rows[0] || {})
  const sorted = sort.k
    ? [...rows].sort((a, b) => {
        const x = a[sort.k],
          y = b[sort.k]
        return x === null
          ? 1
          : y === null
            ? -1
            : sort.d *
              (typeof x === 'number' && typeof y === 'number'
                ? x - y
                : String(x).localeCompare(String(y)))
      })
    : rows
  return (
    <article className="reportBox">
      <div className="reportHead">
        <h3>{name}</h3>
        <Export name={name} rows={sorted} />
      </div>
      {note && <p>{note}</p>}
      {rows.length ? (
        <div className="reportScroll" tabIndex={0}>
          <table aria-label={name}>
            <thead>
              <tr>
                {keys.map((k) => (
                  <th
                    key={k}
                    aria-sort={sort.k === k ? (sort.d > 0 ? 'ascending' : 'descending') : 'none'}
                  >
                    <button type="button" onClick={() => set({ k, d: sort.k === k ? -sort.d : 1 })}>
                      {title(k)} {sort.k === k ? (sort.d > 0 ? '↑' : '↓') : '↕'}
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {sorted.map((r, i) => (
                <tr key={i}>
                  {keys.map((k) => (
                    <td key={k}>{fmt(k, r[k])}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="reportEmpty">{empty || 'No records for this selection yet.'}</div>
      )}
    </article>
  )
}
function Chart({ rows, fields, name }: { rows: Row[]; fields: string[]; name: string }) {
  const [field, setField] = useState(fields[0]),
    [selected, select] = useState(-1)
  const values = rows.map((r) => r[field])
  const max = values.reduce<number>((m, n) => Math.max(m, Math.abs(Number(n) || 0)), 1)
  const i =
    selected >= 0 && selected < rows.length
      ? selected
      : Math.max(
          0,
          rows.findLastIndex((r) => !!r[field]),
        )
  const some = values.some((v) => v !== null && v !== undefined && v !== 0)
  return (
    <article className="reportBox chart">
      <div className="reportHead">
        <h3>{name}</h3>
        <select
          aria-label="Chart metric"
          value={field}
          onChange={(e) => {
            setField(e.target.value)
            select(-1)
          }}
        >
          {fields.map((k) => (
            <option key={k} value={k}>
              {title(k)}
            </option>
          ))}
        </select>
        <Export rows={rows} name={name} />
      </div>
      {some ? (
        <>
          <p aria-live="polite">
            {rows[i]?.date} · {title(field)} <strong>{fmt(field, values[i])}</strong>
          </p>
          <div className="reportScroll">
            <div className="plot">
              {rows.map((r, j) => (
                <button
                  key={j}
                  className={i === j ? 'lit' : ''}
                  onMouseEnter={() => select(j)}
                  onFocus={() => select(j)}
                  onClick={() => select(j)}
                  title={r.date + ' · ' + fmt(field, r[field])}
                  aria-label={r.date + ' · ' + fmt(field, r[field])}
                >
                  <span
                    className={Number(values[j]) < 0 ? 'negative' : ''}
                    style={{
                      height: values[j]
                        ? Math.max(2, (100 * Math.abs(Number(values[j]))) / max) + '%'
                        : 0,
                    }}
                  />
                </button>
              ))}
            </div>
          </div>
          <div className="reportHead">
            <small>{rows[0].date}</small>
            <small>{rows.at(-1)?.date}</small>
          </div>
          <small>
            Tap a bar to inspect. Purple bars show losses by magnitude. Blank periods have zero or
            no record.
          </small>
        </>
      ) : (
        <div className="reportEmpty">No {title(field).toLowerCase()} to plot in this period.</div>
      )}
    </article>
  )
}
function Tourism({ data, reload }: { data: DashboardData; reload: () => void }) {
  const [importVersion, setVersion] = useState(data.version)
  const [text, set] = useState(''),
    [source, name] = useState(''),
    [message, show] = useState(''),
    [busy, wait] = useState(false)
  const f = data.filter
  let preview: Statistic[] = [],
    error = ''
  if (text && source)
    try {
      preview = parseHistory(text, source, today())
    } catch (e) {
      error = (e as Error).message
    }
  const official = data.history.filter(
    (r) =>
      f.city === 'all' ||
      f.city === r.destination ||
      (f.city === 'gaya' && r.destination === 'mela'),
  )
  const history = official.filter(
    (r) => r.month >= f.start.slice(0, 7) && r.month <= f.end.slice(0, 7),
  )
  const predicted = data.predicted.filter((r) => f.city === 'all' || f.city === r.destination)
  const compare = (mela: boolean) => {
    const actual = data.current.monthly.filter((r) => (r.destination === 'mela') === mela)
    const records = history.filter((r) => (r.destination === 'mela') === mela)
    const keys = [...new Set([...actual, ...records].map(key))].sort()
    return keys.map((k) => {
      const a = actual.find((x) => key(x) === k),
        b = records.find((x) => key(x) === k)
      const r = (b || a)!
      return {
        month: r.month,
        destination: place[r.destination],
        domestic: b?.domestic ?? null,
        international: b?.international ?? null,
        requests: a?.requests ?? null,
        bookings: a?.bookings ?? null,
        source: b?.source ?? null,
      }
    })
  }
  const peaks = predicted
    .filter((r) => r.domestic !== null && r.international !== null)
    .map((r) => ({ ...r, total: r.domestic! + r.international! }))
    .sort((a, b) => b.total - a.total)
  const summary = data.current.mela
  return (
    <>
      <article className="reportBox">
        <div className="reportHead">
          <h3>Official Bihar statistics</h3>
          <button className="export" onClick={() => download('template', header + '\r\n')}>
            <Download size={16} />
            Template
          </button>
        </div>
        <p>
          Upload an official monthly CSV. Use YYYY-MM and Gaya, Bodh Gaya or Pitrapaksha Mela Gaya.
          Enter whole visits without separators. Leave unpublished counts blank and omit unpublished
          months. Use 0 only for a verified zero.
        </p>
        <form
          className="stack"
          onSubmit={async (e) => {
            e.preventDefault()
            if (!preview.length || busy) return
            wait(true)
            show('')
            try {
              await request('tourismImport', { version: importVersion, csv: text, source })
              show('Saved ' + preview.length + ' rows.')
              set('')
              name('')
              reload()
            } catch (e) {
              show(
                (e as Error).message === '409'
                  ? 'The source changed. Refresh and review the file again.'
                  : 'Upload failed. Check your session, file size and columns.',
              )
            } finally {
              wait(false)
            }
          }}
        >
          <label>
            Publication name or source URL
            <input
              required
              minLength={3}
              maxLength={160}
              value={source}
              onChange={(e) => name(e.target.value)}
            />
          </label>
          <label>
            Statistics file
            <input
              type="file"
              accept=".csv,text/csv"
              onChange={async (e) => {
                setVersion(data.version)
                const file = e.target.files?.[0]
                set('')
                show('')
                if (!file) return
                if (file.size > 100000) return show('File exceeds 100 KB.')
                set(await file.text())
              }}
            />
          </label>
          {error && <p role="alert">{error}</p>}
          {!!preview.length && (
            <>
              <p>
                {preview.length} rows ·{' '}
                {preview.filter((r) => data.history.some((x) => key(x) === key(r))).length} existing
                rows will be replaced, including blank fields.
              </p>
              <Table name="Review before import" rows={preview} />
            </>
          )}
          <button className="secondary" disabled={!preview.length || busy || !data.connected}>
            <UploadCloud size={16} /> Import statistics
          </button>
          <div role="status">{message}</div>
        </form>
        {data.updated && (
          <small>
            Last import{' '}
            {new Date(data.updated).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST ·{' '}
            <Export name="All official history" rows={data.history} />
          </small>
        )}
      </article>
      <Table
        name="Historical visits and actual platform bookings"
        rows={compare(false)}
        note="Official figures count visits, including repeat visits. They cover whole months. Platform requests and current bookings cover only selected dates and filters. Official data is owner-supplied."
      />
      <Table
        name="Pitrapaksha Mela · Gaya"
        rows={compare(true)}
        note={
          'Separate event series. Never add these visits to Gaya totals. Tag relevant requests under Private accounts. ' +
          summary.requests +
          ' tagged requests · ' +
          summary.bookings +
          ' booked · ' +
          summary.cancelled +
          ' cancelled.'
        }
      />
      <article className="reportBox">
        <h3>Seasonal demand</h3>
        <p>
          {peaks.length
            ? 'Highest projected traffic among supported months — ' +
              peaks
                .slice(0, 3)
                .map(
                  (x) =>
                    place[x.destination] +
                    ' · ' +
                    x.month +
                    ' (' +
                    x.total.toLocaleString('en-IN') +
                    ' visits)',
                )
                .join(', ') +
              '. Prepare availability ahead of these months.'
            : 'Peak estimates need domestic and international history for matching calendar months across at least two years.'}
        </p>
        <small>
          Potential busy periods use projected tourist visits. Actual bookings may differ. Festival
          dates shift each year.
        </small>
      </article>
      <Table
        name="Predicted visits · next 12 months"
        rows={predicted.map((r) => ({ ...r, destination: place[r.destination] }))}
        note="Separate domestic and international averages for the same calendar month across at least two past years. Uses all imported history for the selected destination. Missing estimates stay blank."
        empty="Insufficient historical observations for a seasonal forecast."
      />
      {(['gaya', 'bodh'] as const)
        .filter((c) => predicted.some((r) => r.destination === c))
        .map((c) => (
          <Chart
            key={c}
            name={place[c] + ' · predictions'}
            fields={['domestic', 'international']}
            rows={predicted
              .filter((r) => r.destination === c)
              .map((r) => ({
                date: r.month,
                domestic: r.domestic,
                international: r.international,
              }))}
          />
        ))}
    </>
  )
}
const audience: Metric[] = [
  'visits',
  'unique',
  'newDevices',
  'returning',
  'domestic',
  'international',
  'unknown',
]
const customers: Metric[] = ['contacts', 'newContacts', 'returningContacts']
const bookings: Metric[] = [
  'requests',
  'bookings',
  'completed',
  'pending',
  'cancelled',
  'average',
  'conversion',
  'abandoned',
  'incomplete',
]
const income: Metric[] = [
  'gross',
  'receipts',
  'revenue',
  'commissions',
  'refunds',
  'providerCosts',
  'expenses',
  'net',
]
const overview: Metric[] = [
  'visits',
  'unique',
  'bookings',
  'conversion',
  'gross',
  'revenue',
  'net',
  'pending',
]
export function Analytics({ refreshed }: { refreshed: object }) {
  const [pane, view] = useState<(typeof panes)[number]>('Overview')
  const [f, set] = useState(() => by(30)),
    [refresh, bump] = useState(0),
    [data, load] = useState<DashboardData>(),
    [error, warn] = useState('')
  const reload = () => bump((x) => x + 1)
  const valid =
    !!f.start &&
    !!f.end &&
    f.start <= f.end &&
    f.end <= today() &&
    Date.parse(f.end) - Date.parse(f.start) <= 3660 * 86400000
  useEffect(() => {
    let stop = false,
      pending = false
    load(undefined)
    warn('')
    if (!valid) return
    async function fetchReport() {
      if (pending) return
      pending = true
      try {
        const next = await request<DashboardData>('analytics', { filter: f })
        if (!stop) {
          load(next)
          warn('')
        }
      } catch (e) {
        if (!stop) {
          load(undefined)
          warn(
            (e as Error).message === '401'
              ? 'Session expired. Sign in again.'
              : 'Report unavailable. Check your connection and refresh.',
          )
        }
      } finally {
        pending = false
      }
    }
    fetchReport()
    const timer = setInterval(() => {
      if (!document.hidden) fetchReport()
    }, 60000)
    return () => {
      stop = true
      clearInterval(timer)
    }
  }, [f, refresh, refreshed, valid])
  const patch = (part: Partial<Filter>) => set({ ...f, ...part })
  const r = data?.current
  const visible =
    pane === 'Visitors'
      ? [...audience, ...customers]
      : pane === 'Bookings'
        ? bookings
        : pane === 'Revenue'
          ? income
          : pane === 'Overview'
            ? overview
            : []
  const available = (k: Metric) =>
    data?.connected ||
    (!audience.includes(k) && !['conversion', 'abandoned', 'incomplete'].includes(k))
  const compare =
    data && r
      ? [...new Set([...audience, ...customers, ...bookings, ...income])].map((k) => ({
          metric: metrics[k],
          current: available(k) ? r.stats[k] : null,
          previous: available(k) ? data.previous[k] : null,
        }))
      : []
  return (
    <section className="reports">
      <div className="reportBanner">
        <div>
          <small>SANGAM YATRA · OWNER</small>
          <h2>Business analytics</h2>
          <span>
            {data
              ? 'Updated ' +
                new Date(data.asOf).toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata' }) +
                ' IST · Refreshes every minute'
              : 'Private reports'}
          </span>
        </div>
        <div className="live">
          <Activity size={20} /> <strong>{data?.connected ? r?.active : '—'}</strong> active now{' '}
          <button onClick={reload} aria-label="Refresh analytics">
            <RefreshCw size={17} />
          </button>
        </div>
      </div>
      <div className="reportFilters">
        <label>
          From
          <input
            type="date"
            value={f.start}
            max={f.end}
            onChange={(e) => patch({ start: e.target.value })}
          />
        </label>
        <label>
          Through
          <input
            type="date"
            value={f.end}
            min={f.start}
            max={today()}
            onChange={(e) => patch({ end: e.target.value })}
          />
        </label>
        <label>
          Destination
          <select
            value={f.city}
            onChange={(e) => patch({ city: e.target.value as Filter['city'] })}
          >
            <option value="all">Both cities</option>
            <option value="gaya">Gaya</option>
            <option value="bodh">Bodh Gaya</option>
          </select>
        </label>
        <label>
          Service
          <select
            value={f.service}
            onChange={(e) => patch({ service: e.target.value as Filter['service'] })}
          >
            <option value="all">All services</option>
            {kinds.map((k) => (
              <option key={k} value={k}>
                {label[k][0]}
              </option>
            ))}
          </select>
        </label>
        <label>
          Visit reason
          <select
            value={f.purpose}
            onChange={(e) => patch({ purpose: e.target.value as Filter['purpose'] })}
          >
            <option value="all">All reasons</option>
            {Object.entries(visitLabels).map(([k, v]) => (
              <option key={k} value={k}>
                {v[0]}
              </option>
            ))}
          </select>
        </label>
        <label>
          Group by
          <select
            value={f.interval}
            onChange={(e) => patch({ interval: e.target.value as Filter['interval'] })}
          >
            <option value="day">Daily</option>
            <option value="week">Weekly</option>
            <option value="month">Monthly</option>
            <option value="year">Yearly</option>
          </select>
        </label>
      </div>
      <div className="reportHead presets">
        {[7, 30, 365].map((n) => (
          <button
            key={n}
            onClick={() => patch({ start: by(n).start, end: today(), interval: by(n).interval })}
          >
            Last {n} days
          </button>
        ))}
        <button onClick={() => set(by(30))}>Reset</button>
        <Export rows={compare} name={'Summary ' + f.start + ' to ' + f.end} />
      </div>
      <div className="reportNav">
        {panes.map((p) => (
          <button key={p} aria-pressed={p === pane} onClick={() => view(p)}>
            {p}
          </button>
        ))}
      </div>
      {!valid ? (
        <p role="alert">Choose a valid date range of up to ten years ending by today.</p>
      ) : error ? (
        <p role="alert">{error}</p>
      ) : !r || !data ? (
        <p role="status">Loading private reports…</p>
      ) : (
        <>
          {!data.connected && (
            <p role="alert">
              Visitor and tourism storage is unavailable. Booking and account records are still
              available.
            </p>
          )}
          {visible.length > 0 && (
            <>
              <small>
                Compared with {data.before.start} – {data.before.end} · India time
              </small>
              <div className="reportCards">
                {visible.map((k) => {
                  const v = available(k) ? r.stats[k] : null,
                    old = available(k) ? data.previous[k] : null
                  return (
                    <div key={k}>
                      <span>{metrics[k]}</span>
                      <strong>{fmt(k, v)}</strong>
                      <small>
                        {old === null || v === null
                          ? 'No comparison'
                          : (v > old ? '+' : '') +
                            fmt(k, v - old) +
                            (k === 'conversion' ? ' pts' : '') +
                            ' vs prior'}
                      </small>
                    </div>
                  )
                })}
              </div>
              {!r.stats.requests && !r.stats.visits && r.stats.receipts === null && (
                <p className="reportEmpty">
                  No recorded activity for these filters. Demo bookings and payments are excluded.
                </p>
              )}
              {((pane !== 'Visitors' && pane !== 'Overview') || data.connected) && (
                <Chart
                  key={pane}
                  name="Platform trends"
                  rows={
                    data.connected
                      ? r.trends
                      : r.trends.map(
                          ({ visits, devices, domestic, international, ...rest }) => rest,
                        )
                  }
                  fields={
                    pane === 'Revenue'
                      ? income
                      : pane === 'Bookings'
                        ? ['requests', 'bookings', 'completed', 'pending', 'cancelled', 'gross']
                        : pane === 'Visitors'
                          ? ['visits', 'devices', 'contacts', 'domestic', 'international']
                          : ['visits', 'bookings', 'revenue', 'gross']
                  }
                />
              )}
            </>
          )}
          {pane === 'Overview' && (
            <>
              <Table
                name="Destinations"
                rows={data.connected ? r.cities : r.cities.map(({ visits, ...rest }) => rest)}
              />
              <Table
                name="Visit reasons"
                rows={data.connected ? r.purposes : r.purposes.map(({ visits, ...rest }) => rest)}
                note="A visitor can choose multiple reasons and explore both cities. Groups overlap."
              />
              <Table name="Period comparison" rows={compare} />
            </>
          )}
          {pane === 'Visitors' && (
            <>
              <article className="reportBox">
                <h3>Registered customers · unavailable</h3>
                <p>
                  Checkout is guest-only. Booking contacts count distinct phone numbers on confirmed
                  or completed bookings. Families may share a number. Returning contacts previously
                  booked before the period. Geography includes only contacts linked to measured
                  sessions. Visitor counts use consenting browsers. A returning browser was first
                  seen before this period. Clearing storage or changing devices can count someone
                  again.
                </p>
                <small>
                  Active now counts distinct visible browsers seen in the last two minutes,
                  independent of date. Region codes and cities reflect approximate network location,
                  which can differ from residence or nationality.
                </small>
              </article>
              {data.connected && (
                <>
                  {[r.countries, r.states, r.towns].map((rows, i) => (
                    <Table
                      key={i}
                      name={['Countries', 'States and regions', 'Cities'][i]}
                      rows={rows}
                    />
                  ))}
                </>
              )}
            </>
          )}
          {pane === 'Bookings' && (
            <>
              <Table
                name="Demand by service"
                rows={r.services}
                note="Sorted by booked requests, highest to lowest. A request can include several services."
              />
              <Table
                name="Gaya and Bodh Gaya"
                rows={data.connected ? r.cities : r.cities.map(({ visits, ...rest }) => rest)}
              />
              <Table
                name="Reasons for travel"
                rows={data.connected ? r.purposes : r.purposes.map(({ visits, ...rest }) => rest)}
              />
            </>
          )}
          {pane === 'Revenue' && (
            <>
              <article className="reportBox">
                <h3>Recorded funds</h3>
                <p>
                  Platform revenue uses receipts less refunds and provider costs. Net profit also
                  subtracts other recorded expenses. Included commissions are shown separately. Cash
                  movements use the date you saved each change under Private accounts.
                </p>
                {!!r.legacy && (
                  <p>
                    {r.legacy} requests have earlier undated amounts excluded from dated cash
                    totals.
                  </p>
                )}
                <small>
                  Service filters select whole matching bookings for the cards. The tables below use
                  the allocation saved for each service, grouped by request date.
                </small>
              </article>
              <Table name="Revenue by service" rows={r.services} />
              <Table
                name="Promotions and combos"
                rows={r.deals}
                note="Listed savings use the difference from individual prices for booked packages. Gross value covers the full matching bookings."
              />
            </>
          )}
          {pane === 'Providers' && (
            <Table
              name="Provider performance"
              rows={r.partners}
              note="Rates use recorded provider decisions per service line. Cancellations in the request columns include guest cancellations. Ratings use documented service feedback or the guest’s review of a single service. Assign providers and splits under Private accounts."
            />
          )}
          {pane === 'Tourism' && <Tourism data={data} reload={reload} />}
          <details>
            <summary>
              <TrendingUp size={16} /> How to read this report
            </summary>
            <p>
              Sessions end after 30 minutes away. Conversion is the share of measured sessions
              linked to a confirmed or completed booking. A cart or plan left unfinished for 30
              minutes without a request counts once per session. Only opted-in visitors contribute
              to traffic and visit-reason analysis.
            </p>
            <p>
              Requests are grouped by creation date and current status. Pending includes requested,
              quoted and accepted. Booked includes confirmed and completed. Gross and average values
              use only booked quotes. Service rows can overlap. A dash indicates unavailable
              records.
            </p>
          </details>
        </>
      )}
    </section>
  )
}

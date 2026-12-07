'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { createClient } from '@supabase/supabase-js'
import { games } from '@/data/games'
import { shows } from '@/data/shows'
import { movies } from '@/data/movies'
import { sports } from '@/data/sports'
import { BarChart, HBars, Legend, LineChart, SERIES, INK, fmtNum, fmtDay } from './charts'
import type { BarItem, LineSeries } from './charts'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

const TZ = 'America/Chicago'
const C_VIEWS = SERIES[0]
const C_DOWNLOADS = SERIES[1]
const C_WEB = SERIES[2]
const C_DISCORD = SERIES[6]
const C_UNKNOWN = SERIES[3]
const MAX_SELECTED = 6

type Cat = 'Games' | 'Shows' | 'Movies' | 'Sports' | 'Other'
type CatFilter = 'All' | Cat
type Metric = 'views' | 'downloads'

interface Ev { day: string; dow: number; hour: number; slug: string; label: string; cat: Cat; isChar: boolean }
interface ViewEv extends Ev { device: string | null; source: string | null; country: string | null }
interface DlEv extends Ev { method: string; discordId: string | null }

const CAT_BY_PARENT: Record<string, Cat> = {}
;(games as any[]).forEach(g => { CAT_BY_PARENT[g.slug] = 'Games' })
;(shows as any[]).forEach(s => { CAT_BY_PARENT[s.slug] = 'Shows' })
;(movies as any[]).forEach(m => { CAT_BY_PARENT[m.slug] = 'Movies' })
;(sports as any[]).forEach(s => { CAT_BY_PARENT[s.slug] = 'Sports' })

const tzFmt = new Intl.DateTimeFormat('en-US', {
  timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', weekday: 'short', hour: '2-digit', hourCycle: 'h23',
})
const DOW_INDEX: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const WEEKDAY_FULL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

function timeParts(iso: string) {
  const p = tzFmt.formatToParts(new Date(iso))
  const g = (t: string) => p.find(x => x.type === t)?.value ?? '0'
  return {
    day: `${g('year')}-${g('month')}-${g('day')}`,
    dow: DOW_INDEX[g('weekday')] ?? 0,
    hour: parseInt(g('hour'), 10) % 24,
  }
}

function addDays(day: string, n: number) {
  const [y, m, d] = day.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10)
}
function dayList(from: string, to: string) {
  const out: string[] = []
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d)
  return out
}
function dowOfDay(day: string) {
  const [y, m, d] = day.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay()
}
function weekStart(day: string) {
  return addDays(day, -((dowOfDay(day) + 6) % 7))
}
function hourLabel(h: number) {
  return h === 0 ? '12a' : h < 12 ? `${h}a` : h === 12 ? '12p' : `${h - 12}p`
}
function sma(values: number[], window = 7) {
  return values.map((_, i) => {
    const slice = values.slice(Math.max(0, i - window + 1), i + 1)
    return slice.reduce((s, v) => s + v, 0) / slice.length
  })
}
function countBy<T>(items: T[], key: (t: T) => string | null) {
  const m = new Map<string, number>()
  for (const it of items) {
    const k = key(it)
    if (k == null) continue
    m.set(k, (m.get(k) ?? 0) + 1)
  }
  return m
}
function topRows(m: Map<string, number>, limit: number, label: (k: string) => string = k => k) {
  const total = Array.from(m.values()).reduce((s, v) => s + v, 0)
  return Array.from(m.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([k, v]) => ({ label: label(k), value: v, sub: total ? `${Math.round((v / total) * 100)}%` : undefined }))
}

async function fetchAllRows(table: string, cols: string) {
  const out: any[] = []
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase
      .from(table).select(cols)
      .order('created_at', { ascending: true }).order('id', { ascending: true })
      .range(from, from + 999)
    if (error) throw error
    if (!data) break
    out.push(...data)
    if (data.length < 1000) break
  }
  return out
}

function enrich(slug: string, label: string, type: string | null, iso: string) {
  const parent = slug.split('__')[0]
  return { ...timeParts(iso), slug, label: label || slug, cat: CAT_BY_PARENT[parent] ?? ('Other' as Cat), isChar: type === 'character' || slug.includes('__') }
}

const S = {
  card: { background: INK.surface, border: '1px solid #2a1410', borderRadius: 8, padding: '1.1rem 1.25rem' } as React.CSSProperties,
  h2: { fontSize: '1rem', fontWeight: 700, color: INK.primary, margin: 0 } as React.CSSProperties,
  sub: { fontSize: 12, color: INK.secondary, marginTop: 2 } as React.CSSProperties,
  th: { padding: '8px 10px', textAlign: 'left', fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.06em', color: INK.secondary, borderBottom: '1px solid #2a1410', fontWeight: 600 } as React.CSSProperties,
  td: { padding: '8px 10px', fontSize: 13, color: INK.primary, borderBottom: '1px solid #1a0f0a', fontVariantNumeric: 'tabular-nums' } as React.CSSProperties,
  input: { background: '#160c08', border: '1px solid #2a1410', borderRadius: 4, color: INK.primary, padding: '7px 12px', fontSize: 13, outline: 'none', width: '100%' } as React.CSSProperties,
}

function Seg<T extends string>({ value, options, onChange, label }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div role="group" aria-label={label} style={{ display: 'inline-flex', background: '#160c08', border: '1px solid #2a1410', borderRadius: 6, padding: 3, gap: 2 }}>
      {options.map(o => (
        <button key={o.value} onClick={() => onChange(o.value)} aria-pressed={value === o.value}
          style={{
            padding: '5px 12px', fontSize: 12.5, fontWeight: 600, borderRadius: 4, border: 'none', cursor: 'pointer',
            background: value === o.value ? '#3a2a1a' : 'transparent', color: value === o.value ? INK.primary : INK.secondary,
          }}>
          {o.label}
        </button>
      ))}
    </div>
  )
}

function Section({ title, hint, children, right }: { title: string; hint?: string; children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <section style={{ ...S.card, marginBottom: '1.25rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
        <div>
          <h3 style={S.h2}>{title}</h3>
          {hint && <div style={S.sub}>{hint}</div>}
        </div>
        {right}
      </div>
      {children}
    </section>
  )
}

function Tile({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div style={{ ...S.card, flex: '1 1 150px', minWidth: 150 }}>
      <div style={{ fontSize: 11, color: INK.secondary, textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: 6 }}>{label}</div>
      <div style={{ fontSize: 26, fontWeight: 700, color: INK.primary, lineHeight: 1, fontVariantNumeric: 'tabular-nums' }}>{value}</div>
      {sub && <div style={{ fontSize: 12, color: INK.secondary, marginTop: 6 }}>{sub}</div>}
    </div>
  )
}

function deltaText(cur: number, prev: number | null, label: string) {
  if (prev == null) return undefined
  if (prev === 0) return cur > 0 ? `new vs ${label}` : undefined
  const pct = ((cur - prev) / prev) * 100
  return `${pct >= 0 ? '▲' : '▼'} ${Math.abs(Math.round(pct))}% vs ${label}`
}

function countryName(code: string) {
  try { return new Intl.DisplayNames(['en'], { type: 'region' }).of(code) ?? code } catch { return code }
}

const SOURCE_LABELS: Record<string, string> = { direct: 'Direct / unknown', internal: 'Within the site' }
const DEVICE_LABELS: Record<string, string> = { mobile: 'Phone', desktop: 'Desktop', tablet: 'Tablet', bot: 'Bots / crawlers' }

export default function TrafficAnalytics() {
  const [raw, setRaw] = useState<{ views: ViewEv[]; dls: DlEv[] } | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [range, setRange] = useState<'7' | '30' | '90' | 'all'>('all')
  const [cat, setCat] = useState<CatFilter>('All')
  const [scope, setScope] = useState<'all' | 'characters'>('all')
  const [metric, setMetric] = useState<Metric>('views')
  const [cumulative, setCumulative] = useState(false)

  const [selected, setSelected] = useState<{ slug: string; slot: number }[]>([])
  const [charMetric, setCharMetric] = useState<Metric>('views')
  const [smooth, setSmooth] = useState(true)
  const [search, setSearch] = useState('')
  const [detailSlug, setDetailSlug] = useState<string | null>(null)
  const [seeded, setSeeded] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [v, d] = await Promise.all([
        fetchAllRows('view_events', 'id, slug, label, type, created_at, device, referrer, country'),
        fetchAllRows('download_events', 'id, slug, label, type, method, discord_id, created_at'),
      ])
      setRaw({
        views: v.map(r => ({ ...enrich(r.slug, r.label, r.type, r.created_at), device: r.device ?? null, source: r.referrer ?? null, country: r.country ?? null })),
        dls: d.map(r => ({ ...enrich(r.slug, r.label, r.type ?? 'character', r.created_at), method: r.method ?? 'unknown', discordId: r.discord_id ?? null })),
      })
    } catch (e: any) {
      setError(e?.message ?? 'Failed to load analytics history')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  const today = useMemo(() => timeParts(new Date().toISOString()).day, [])

  const base = useMemo(() => {
    if (!raw) return null
    const allDays = [...raw.views, ...raw.dls].map(e => e.day).sort()
    const firstDay = allDays[0] ?? today
    const rangeStart = range === 'all' ? firstDay : (addDays(today, -(Number(range) - 1)) < firstDay ? firstDay : addDays(today, -(Number(range) - 1)))
    const axis = dayList(rangeStart, today)
    const passes = (e: Ev) => (cat === 'All' || e.cat === cat) && (scope === 'all' || e.isChar)
    const views = raw.views.filter(e => passes(e) && e.day >= rangeStart)
    const dls = raw.dls.filter(e => passes(e) && e.day >= rangeStart)

    let prev: { views: number; dls: number } | null = null
    if (range !== 'all') {
      const prevEnd = addDays(rangeStart, -1)
      const prevStart = addDays(rangeStart, -axis.length)
      if (prevStart >= firstDay) {
        prev = {
          views: raw.views.filter(e => passes(e) && e.day >= prevStart && e.day <= prevEnd).length,
          dls: raw.dls.filter(e => passes(e) && e.day >= prevStart && e.day <= prevEnd).length,
        }
      }
    }
    return { firstDay, rangeStart, axis, views, dls, prev }
  }, [raw, range, cat, scope, today])

  const stats = useMemo(() => {
    if (!base) return null
    const vm = countBy(base.views, e => e.day)
    const dm = countBy(base.dls, e => e.day)
    const viewsByDay = base.axis.map(d => vm.get(d) ?? 0)
    const dlsByDay = base.axis.map(d => dm.get(d) ?? 0)
    const complete = base.axis.map((d, i) => ({ day: d, views: viewsByDay[i], downloads: dlsByDay[i] })).filter(r => r.day !== today)
    const rowsAll = base.axis.map((d, i) => ({ day: d, views: viewsByDay[i], downloads: dlsByDay[i] }))
    const bestOf = (m: Metric) => rowsAll.reduce((b, r) => (r[m] > b[m] ? r : b), rowsAll[0])
    const rank = (m: Metric, dir: 1 | -1) => [...complete].sort((a, b) => dir * (b[m] - a[m]) || (a.day < b.day ? 1 : -1)).slice(0, 5)
    const uniqueDownloaders = new Set(base.dls.map(e => e.discordId).filter(Boolean)).size
    return {
      viewsByDay, dlsByDay, complete, rowsAll,
      totalViews: base.views.length, totalDls: base.dls.length,
      activeDays: viewsByDay.filter(v => v > 0).length,
      bestViews: bestOf('views'), bestDls: bestOf('downloads'),
      worstViews: complete.length ? complete.reduce((b, r) => (r.views < b.views ? r : b), complete[0]) : null,
      uniqueDownloaders,
      rank,
    }
  }, [base, today])

  const characters = useMemo(() => {
    if (!raw) return []
    const m = new Map<string, { slug: string; label: string; views: number; downloads: number; cat: Cat }>()
    const touch = (e: Ev, k: 'views' | 'downloads') => {
      if (!e.isChar) return
      const cur = m.get(e.slug) ?? { slug: e.slug, label: e.label, views: 0, downloads: 0, cat: e.cat }
      cur[k]++
      m.set(e.slug, cur)
    }
    raw.views.forEach(e => touch(e, 'views'))
    raw.dls.forEach(e => touch(e, 'downloads'))
    return Array.from(m.values()).sort((a, b) => b.views - a.views)
  }, [raw])

  useEffect(() => {
    if (seeded || !characters.length) return
    const top = characters.slice(0, 3)
    setSelected(top.map((c, i) => ({ slug: c.slug, slot: i })))
    setDetailSlug(top[0]?.slug ?? null)
    setSeeded(true)
  }, [characters, seeded])

  const charLabel = useCallback((slug: string) => characters.find(c => c.slug === slug)?.label ?? slug, [characters])

  const charSeries = useMemo(() => {
    if (!base || !raw) return null
    const slugs = new Set(selected.map(s => s.slug))
    const vm = new Map<string, Map<string, number>>()
    const dm = new Map<string, Map<string, number>>()
    const bump = (store: Map<string, Map<string, number>>, e: Ev) => {
      if (!slugs.has(e.slug) || e.day < base.rangeStart) return
      const inner = store.get(e.slug) ?? new Map<string, number>()
      inner.set(e.day, (inner.get(e.day) ?? 0) + 1)
      store.set(e.slug, inner)
    }
    raw.views.forEach(e => bump(vm, e))
    raw.dls.forEach(e => bump(dm, e))
    return selected.map(s => {
      const vals = (store: Map<string, Map<string, number>>) => base.axis.map(d => store.get(s.slug)?.get(d) ?? 0)
      return { ...s, label: charLabel(s.slug), views: vals(vm), downloads: vals(dm) }
    })
  }, [base, raw, selected, charLabel])

  if (error) {
    return (
      <div style={{ ...S.card, color: INK.primary }}>
        Couldn’t load the analytics history: {error}{' '}
        <button onClick={load} style={{ marginLeft: 8, padding: '4px 12px', cursor: 'pointer' }}>Retry</button>
      </div>
    )
  }
  if (!raw || !base || !stats || !charSeries) {
    return <div style={{ color: INK.secondary, fontSize: 14 }}>Loading full history…</div>
  }

  const dim = loading
  const rangeLabel = range === 'all' ? 'since launch' : `last ${range} days`
  const prevLabel = `previous ${base.axis.length} days`
  const metricColor = metric === 'views' ? C_VIEWS : C_DOWNLOADS
  const metricName = metric === 'views' ? 'views' : 'downloads'

  // ── main chart
  const cum = (arr: number[]) => { let s = 0; return arr.map(v => (s += v)) }
  const viewsSeries: LineSeries[] = cumulative
    ? [{ key: 'v', label: 'Views (cumulative)', color: C_VIEWS, values: cum(stats.viewsByDay), area: true }]
    : [
        { key: 'v', label: 'Views', color: C_VIEWS, values: stats.viewsByDay, area: true, width: 1.5 },
        { key: 'v7', label: '7-day average', color: C_VIEWS, values: sma(stats.viewsByDay), dashed: true, width: 2.5 },
      ]
  const dlSeries: LineSeries[] = cumulative
    ? [{ key: 'd', label: 'Downloads (cumulative)', color: C_DOWNLOADS, values: cum(stats.dlsByDay), area: true }]
    : [
        { key: 'd', label: 'Downloads', color: C_DOWNLOADS, values: stats.dlsByDay, area: true, width: 1.5 },
        { key: 'd7', label: '7-day average', color: C_DOWNLOADS, values: sma(stats.dlsByDay), dashed: true, width: 2.5 },
      ]

  // ── weekday + hour
  const metricEvents: Ev[] = metric === 'views' ? base.views : base.dls
  const completeDays = stats.complete.map(r => r.day)
  const dowTotals = Array(7).fill(0) as number[]
  const dowDays = Array(7).fill(0) as number[]
  completeDays.forEach(d => { dowDays[dowOfDay(d)]++ })
  const completeSet = new Set(completeDays)
  metricEvents.forEach(e => { if (completeSet.has(e.day)) dowTotals[e.dow]++ })
  const dowAvg = [1, 2, 3, 4, 5, 6, 0].map(i => (dowDays[i] ? dowTotals[i] / dowDays[i] : 0))
  const dowMax = Math.max(...dowAvg)
  const dowItems: BarItem[] = WEEKDAYS.map((w, i) => ({
    key: w, label: w, highlight: dowAvg[i] === dowMax && dowMax > 0,
    parts: [{ name: `avg ${metricName}`, color: metricColor, value: Math.round(dowAvg[i] * 10) / 10 }],
  }))
  const hourTotals = Array(24).fill(0) as number[]
  metricEvents.forEach(e => { hourTotals[e.hour]++ })
  const hourMax = Math.max(...hourTotals)
  const hourItems: BarItem[] = hourTotals.map((v, h) => ({
    key: String(h), label: hourLabel(h), highlight: v === hourMax && hourMax > 0,
    parts: [{ name: metricName, color: metricColor, value: v }],
  }))

  // ── downloads by method per week
  const weeks = dayList(weekStart(base.rangeStart), weekStart(today)).filter((_, i) => i % 7 === 0)
  const methodItems: BarItem[] = weeks.map(w => {
    const inWeek = base.dls.filter(e => weekStart(e.day) === w)
    const web = inWeek.filter(e => e.method === 'web').length
    const discord = inWeek.filter(e => e.method === 'discord').length
    const unknown = inWeek.length - web - discord
    return {
      key: w, label: fmtDay(w),
      parts: [
        { name: 'Website', color: C_WEB, value: web },
        { name: 'Discord', color: C_DISCORD, value: discord },
        ...(unknown ? [{ name: 'Unknown', color: C_UNKNOWN, value: unknown }] : []),
      ],
    }
  })
  const webTotal = base.dls.filter(e => e.method === 'web').length
  const discordTotal = base.dls.filter(e => e.method === 'discord').length

  // ── source of views
  const tracked = base.views.filter(e => e.device != null)
  const trackedSince = raw.views.filter(e => e.device != null).map(e => e.day).sort()[0]
  const deviceRows = topRows(countBy(tracked, e => e.device), 5, k => DEVICE_LABELS[k] ?? k)
  const sourceRows = topRows(countBy(tracked, e => e.source), 8, k => SOURCE_LABELS[k] ?? k)
  const countryRows = topRows(countBy(tracked, e => e.country), 8, countryName)

  // ── leaderboard
  const boardMap = countBy(metricEvents.filter(e => e.isChar), e => e.slug)
  const leaderboard = topRows(boardMap, 10, charLabel)

  // ── category split
  const catRows = topRows(countBy(metricEvents, e => e.cat), 5)

  // ── character explorer
  const picker = search.trim()
    ? characters.filter(c => c.label.toLowerCase().includes(search.trim().toLowerCase()) && !selected.some(s => s.slug === c.slug)).slice(0, 8)
    : []
  const addChar = (slug: string) => {
    if (selected.length >= MAX_SELECTED || selected.some(s => s.slug === slug)) return
    const used = new Set(selected.map(s => s.slot))
    const slot = SERIES.findIndex((_, i) => !used.has(i))
    setSelected([...selected, { slug, slot }])
    if (!detailSlug) setDetailSlug(slug)
    setSearch('')
  }
  const removeChar = (slug: string) => {
    const next = selected.filter(s => s.slug !== slug)
    setSelected(next)
    if (detailSlug === slug) setDetailSlug(next[0]?.slug ?? null)
  }
  const explorerSeries: LineSeries[] = charSeries.map(c => ({
    key: c.slug, label: c.label, color: SERIES[c.slot],
    values: smooth ? sma(c[charMetric]) : c[charMetric], width: 2,
  }))
  const detail = charSeries.find(c => c.slug === detailSlug) ?? charSeries[0]
  const detailRows = detail
    ? base.axis.map((d, i) => ({ day: d, views: detail.views[i], downloads: detail.downloads[i] })).filter(r => r.day !== today)
    : []
  const detailBest = [...detailRows].sort((a, b) => b[charMetric] - a[charMetric] || (a.day < b.day ? 1 : -1)).slice(0, 5)
  const detailWorst = [...detailRows].sort((a, b) => a[charMetric] - b[charMetric] || (a.day < b.day ? 1 : -1)).slice(0, 5)

  const peak = (arr: number[]) => {
    let bi = 0
    arr.forEach((v, i) => { if (v > arr[bi]) bi = i })
    return arr.length && arr[bi] > 0 ? `${fmtDay(base.axis[bi])} · ${arr[bi]}` : '—'
  }
  const bestWeekday = (arr: number[]) => {
    const tot = Array(7).fill(0) as number[]
    const cnt = Array(7).fill(0) as number[]
    base.axis.forEach((d, i) => {
      if (d === today) return
      tot[dowOfDay(d)] += arr[i]
      cnt[dowOfDay(d)]++
    })
    const avg = tot.map((t, i) => (cnt[i] ? t / cnt[i] : 0))
    const bi = avg.indexOf(Math.max(...avg))
    return Math.max(...avg) > 0 ? WEEKDAY_FULL[bi] : '—'
  }

  const dayRowStyle = (i: number): React.CSSProperties => ({ background: i % 2 ? 'transparent' : 'rgba(255,255,255,0.02)' })
  const dayTable = (title: string, rows: { day: string; views: number; downloads: number }[]) => (
    <div style={{ flex: '1 1 280px', minWidth: 260 }}>
      <div style={{ ...S.sub, marginBottom: 6, color: INK.primary, fontWeight: 600 }}>{title}</div>
      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <thead><tr><th style={S.th}>Day</th><th style={{ ...S.th, textAlign: 'right' }}>Views</th><th style={{ ...S.th, textAlign: 'right' }}>Downloads</th></tr></thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.day} style={dayRowStyle(i)}>
              <td style={S.td}>{WEEKDAYS[(dowOfDay(r.day) + 6) % 7]}, {fmtDay(r.day, true)}</td>
              <td style={{ ...S.td, textAlign: 'right' }}>{fmtNum(r.views)}</td>
              <td style={{ ...S.td, textAlign: 'right' }}>{fmtNum(r.downloads)}</td>
            </tr>
          ))}
          {!rows.length && <tr><td style={S.td} colSpan={3}>Not enough complete days yet.</td></tr>}
        </tbody>
      </table>
    </div>
  )

  return (
    <div style={{ opacity: dim ? 0.6 : 1, transition: 'opacity 0.2s' }}>
      {/* Filters — one row, scopes everything below except the character explorer's own picks */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center', marginBottom: '1.25rem' }}>
        <Seg label="Date range" value={range} onChange={setRange}
          options={[{ value: '7', label: '7 days' }, { value: '30', label: '30 days' }, { value: '90', label: '90 days' }, { value: 'all', label: 'Since launch' }]} />
        <Seg label="Content type" value={cat} onChange={setCat}
          options={(['All', 'Games', 'Shows', 'Movies', 'Sports'] as CatFilter[]).map(c => ({ value: c, label: c }))} />
        <Seg label="Pages counted" value={scope} onChange={setScope}
          options={[{ value: 'all', label: 'All pages' }, { value: 'characters', label: 'Character pages' }]} />
        <button onClick={load} style={{ background: '#1a0f0a', border: '1px solid #3a1a10', color: INK.primary, borderRadius: 4, padding: '7px 14px', fontSize: 12.5, cursor: 'pointer' }}>↻ Reload</button>
        <span style={{ fontSize: 12, color: INK.secondary }}>
          Data from {fmtDay(base.firstDay, true)} · days are Central time · today is a partial day
        </span>
      </div>

      {/* Headline tiles */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginBottom: '1.25rem' }}>
        <Tile label="Views" value={fmtNum(stats.totalViews)} sub={deltaText(stats.totalViews, base.prev?.views ?? null, prevLabel) ?? rangeLabel} />
        <Tile label="Downloads" value={fmtNum(stats.totalDls)} sub={deltaText(stats.totalDls, base.prev?.dls ?? null, prevLabel) ?? rangeLabel} />
        <Tile label="Downloads per 100 views" value={stats.totalViews ? fmtNum((stats.totalDls / stats.totalViews) * 100, 1) : '—'} sub={scope === 'all' ? 'counts hub pages too' : 'character pages only'} />
        <Tile label="Avg views / day" value={fmtNum(stats.totalViews / base.axis.length, 1)} sub={`${stats.activeDays} of ${base.axis.length} days had traffic`} />
        <Tile label="Best day (views)" value={fmtNum(stats.bestViews.views)} sub={fmtDay(stats.bestViews.day, true)} />
        <Tile label="Best day (downloads)" value={fmtNum(stats.bestDls.downloads)} sub={fmtDay(stats.bestDls.day, true)} />
        <Tile label="Unique downloaders" value={fmtNum(stats.uniqueDownloaders)} sub="signed-in users only" />
      </div>

      {/* Daily traffic */}
      <Section title="Daily traffic" hint="Views and downloads are separate charts so each keeps its own scale."
        right={<Seg label="Mode" value={cumulative ? 'cum' : 'daily'} onChange={v => setCumulative(v === 'cum')} options={[{ value: 'daily', label: 'Per day' }, { value: 'cum', label: 'Cumulative' }]} />}>
        <div style={{ ...S.sub, color: INK.primary, fontWeight: 600, marginBottom: 4 }}>Views per day</div>
        <Legend items={viewsSeries.map(s => ({ label: s.label, color: s.color, dashed: s.dashed }))} />
        <LineChart days={base.axis} series={viewsSeries} height={230} dim={dim} />
        <div style={{ ...S.sub, color: INK.primary, fontWeight: 600, margin: '18px 0 4px' }}>Downloads per day</div>
        <Legend items={dlSeries.map(s => ({ label: s.label, color: s.color, dashed: s.dashed }))} />
        <LineChart days={base.axis} series={dlSeries} height={230} dim={dim} />
        <details style={{ marginTop: 14 }}>
          <summary style={{ cursor: 'pointer', color: INK.secondary, fontSize: 12.5 }}>Show daily data table</summary>
          <div style={{ maxHeight: 320, overflow: 'auto', marginTop: 8 }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead><tr><th style={S.th}>Day</th><th style={{ ...S.th, textAlign: 'right' }}>Views</th><th style={{ ...S.th, textAlign: 'right' }}>Downloads</th></tr></thead>
              <tbody>
                {[...stats.rowsAll].reverse().map((r, i) => (
                  <tr key={r.day} style={dayRowStyle(i)}>
                    <td style={S.td}>{WEEKDAYS[(dowOfDay(r.day) + 6) % 7]}, {fmtDay(r.day, true)}</td>
                    <td style={{ ...S.td, textAlign: 'right' }}>{fmtNum(r.views)}</td>
                    <td style={{ ...S.td, textAlign: 'right' }}>{fmtNum(r.downloads)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </Section>

      {/* Best vs worst days */}
      <Section title="Best days vs slowest days" hint="Complete days only (today is excluded). Ranked by the metric you pick.">
        <div style={{ marginBottom: 12 }}>
          <Seg label="Rank by" value={metric} onChange={setMetric} options={[{ value: 'views', label: 'Views' }, { value: 'downloads', label: 'Downloads' }]} />
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 20 }}>
          {dayTable('Best 5 days', stats.rank(metric, 1))}
          {dayTable('Slowest 5 days', stats.rank(metric, -1))}
        </div>
      </Section>

      {/* Weekday + hour */}
      <Section title="When people show up" hint={`${metric === 'views' ? 'Views' : 'Downloads'} by weekday (average per day) and by hour of day (total), Central time. Brightest label is the peak.`}
        right={<Seg label="Metric" value={metric} onChange={setMetric} options={[{ value: 'views', label: 'Views' }, { value: 'downloads', label: 'Downloads' }]} />}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 24 }}>
          <div style={{ flex: '1 1 320px', minWidth: 280 }}>
            <div style={{ ...S.sub, color: INK.primary, fontWeight: 600, marginBottom: 4 }}>Average per weekday</div>
            <BarChart items={dowItems} height={200} valueDigits={1} dim={dim} />
          </div>
          <div style={{ flex: '2 1 420px', minWidth: 300 }}>
            <div style={{ ...S.sub, color: INK.primary, fontWeight: 600, marginBottom: 4 }}>By hour of day</div>
            <BarChart items={hourItems} height={200} labelEvery={3} dim={dim} />
          </div>
        </div>
      </Section>

      {/* How the site was accessed */}
      <Section title="How people reach the site" hint={trackedSince
        ? `Device, source and country have been recorded since ${fmtDay(trackedSince, true)}; earlier views have no source data. ${fmtNum(tracked.length)} of ${fmtNum(base.views.length)} views in this range have it.`
        : 'Device, source and country are now being recorded on every view — data will appear here as traffic comes in.'}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 28 }}>
          <div style={{ flex: '1 1 260px', minWidth: 240 }}>
            <div style={{ ...S.sub, color: INK.primary, fontWeight: 600, marginBottom: 8 }}>Device</div>
            <HBars rows={deviceRows} color={C_VIEWS} emptyText="No data yet." />
          </div>
          <div style={{ flex: '1 1 260px', minWidth: 240 }}>
            <div style={{ ...S.sub, color: INK.primary, fontWeight: 600, marginBottom: 8 }}>Where visits start</div>
            <HBars rows={sourceRows} color={C_VIEWS} emptyText="No data yet." />
          </div>
          <div style={{ flex: '1 1 260px', minWidth: 240 }}>
            <div style={{ ...S.sub, color: INK.primary, fontWeight: 600, marginBottom: 8 }}>Country</div>
            <HBars rows={countryRows} color={C_VIEWS} emptyText="No data yet." />
          </div>
        </div>
        <div style={{ marginTop: 22 }}>
          <div style={{ ...S.sub, color: INK.primary, fontWeight: 600, marginBottom: 4 }}>
            Downloads by method, per week — website {fmtNum(webTotal)} · Discord {fmtNum(discordTotal)}
          </div>
          <Legend items={[{ label: 'Website', color: C_WEB }, { label: 'Discord', color: C_DISCORD }, ...(base.dls.some(e => e.method !== 'web' && e.method !== 'discord') ? [{ label: 'Unknown', color: C_UNKNOWN }] : [])]} />
          <BarChart items={methodItems} height={200} labelEvery={Math.max(1, Math.ceil(methodItems.length / 8))} dim={dim} />
        </div>
      </Section>

      {/* Leaderboard + categories */}
      <Section title="What’s performing" hint={`Top characters and content types by ${metricName}, ${rangeLabel}.`}
        right={<Seg label="Metric" value={metric} onChange={setMetric} options={[{ value: 'views', label: 'Views' }, { value: 'downloads', label: 'Downloads' }]} />}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 28 }}>
          <div style={{ flex: '2 1 380px', minWidth: 280 }}>
            <div style={{ ...S.sub, color: INK.primary, fontWeight: 600, marginBottom: 8 }}>Top 10 characters</div>
            <HBars rows={leaderboard} color={metricColor} />
          </div>
          <div style={{ flex: '1 1 240px', minWidth: 220 }}>
            <div style={{ ...S.sub, color: INK.primary, fontWeight: 600, marginBottom: 8 }}>By content type</div>
            <HBars rows={catRows} color={metricColor} />
          </div>
        </div>
      </Section>

      {/* Character explorer */}
      <Section title="Character explorer" hint={`Pick up to ${MAX_SELECTED} characters to compare. Uses the date range above; ignores the content-type filter.`}
        right={
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <Seg label="Metric" value={charMetric} onChange={setCharMetric} options={[{ value: 'views', label: 'Views' }, { value: 'downloads', label: 'Downloads' }]} />
            <Seg label="Smoothing" value={smooth ? 'on' : 'off'} onChange={v => setSmooth(v === 'on')} options={[{ value: 'on', label: '7-day avg' }, { value: 'off', label: 'Daily' }]} />
          </div>
        }>
        <div style={{ position: 'relative', maxWidth: 420, marginBottom: 10 }}>
          <input style={S.input} placeholder={selected.length >= MAX_SELECTED ? 'Remove one to add another' : 'Search a character to add…'}
            value={search} onChange={e => setSearch(e.target.value)} disabled={selected.length >= MAX_SELECTED} aria-label="Search characters" />
          {picker.length > 0 && (
            <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 10, background: '#1c110b', border: '1px solid #3a2a1a', borderRadius: 6, marginTop: 4, overflow: 'hidden' }}>
              {picker.map(c => (
                <button key={c.slug} onClick={() => addChar(c.slug)}
                  style={{ display: 'flex', width: '100%', justifyContent: 'space-between', padding: '8px 12px', background: 'transparent', border: 'none', color: INK.primary, fontSize: 13, cursor: 'pointer', textAlign: 'left' }}>
                  <span>{c.label}</span><span style={{ color: INK.secondary }}>{c.cat} · {fmtNum(c.views)} views</span>
                </button>
              ))}
            </div>
          )}
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
          {charSeries.map(c => (
            <span key={c.slug} style={{ display: 'inline-flex', alignItems: 'center', gap: 8, background: '#1c110b', border: '1px solid #3a2a1a', borderRadius: 999, padding: '4px 6px 4px 10px', fontSize: 12.5, color: INK.primary }}>
              <svg width="14" height="8" aria-hidden="true"><line x1="0" y1="4" x2="14" y2="4" stroke={SERIES[c.slot]} strokeWidth="2" /></svg>
              {c.label}
              <button onClick={() => removeChar(c.slug)} aria-label={`Remove ${c.label}`}
                style={{ background: 'transparent', border: 'none', color: INK.secondary, cursor: 'pointer', fontSize: 14, lineHeight: 1, padding: '0 4px' }}>×</button>
            </span>
          ))}
          {!charSeries.length && <span style={{ fontSize: 13, color: INK.secondary }}>No characters selected — search above to add one.</span>}
        </div>

        {charSeries.length > 0 && (
          <>
            <Legend items={explorerSeries.map(s => ({ label: s.label, color: s.color }))} />
            <LineChart days={base.axis} series={explorerSeries} height={260} dim={dim} />

            <div style={{ overflowX: 'auto', marginTop: 16 }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 640 }}>
                <thead>
                  <tr>
                    <th style={S.th}>Character</th>
                    <th style={{ ...S.th, textAlign: 'right' }}>Views</th>
                    <th style={{ ...S.th, textAlign: 'right' }}>Downloads</th>
                    <th style={{ ...S.th, textAlign: 'right' }}>DL / 100 views</th>
                    <th style={S.th}>Peak views day</th>
                    <th style={S.th}>Peak downloads day</th>
                    <th style={S.th}>Best weekday ({charMetric})</th>
                  </tr>
                </thead>
                <tbody>
                  {charSeries.map((c, i) => {
                    const tv = c.views.reduce((s, v) => s + v, 0)
                    const td = c.downloads.reduce((s, v) => s + v, 0)
                    return (
                      <tr key={c.slug} style={dayRowStyle(i)}>
                        <td style={S.td}>
                          <svg width="14" height="8" aria-hidden="true" style={{ marginRight: 8 }}><line x1="0" y1="4" x2="14" y2="4" stroke={SERIES[c.slot]} strokeWidth="2" /></svg>
                          {c.label}
                        </td>
                        <td style={{ ...S.td, textAlign: 'right' }}>{fmtNum(tv)}</td>
                        <td style={{ ...S.td, textAlign: 'right' }}>{fmtNum(td)}</td>
                        <td style={{ ...S.td, textAlign: 'right' }}>{tv ? fmtNum((td / tv) * 100, 1) : '—'}</td>
                        <td style={S.td}>{peak(c.views)}</td>
                        <td style={S.td}>{peak(c.downloads)}</td>
                        <td style={S.td}>{bestWeekday(c[charMetric])}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

            <div style={{ marginTop: 20 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 10 }}>
                <span style={{ ...S.sub, color: INK.primary, fontWeight: 600, marginTop: 0 }}>Best and slowest days for</span>
                <select value={detail?.slug ?? ''} onChange={e => setDetailSlug(e.target.value)} aria-label="Character for best and slowest days"
                  style={{ background: '#160c08', border: '1px solid #2a1410', borderRadius: 4, color: INK.primary, padding: '6px 10px', fontSize: 13 }}>
                  {charSeries.map(c => <option key={c.slug} value={c.slug}>{c.label}</option>)}
                </select>
                <span style={S.sub}>ranked by {charMetric}</span>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 20 }}>
                {dayTable('Best 5 days', detailBest)}
                {dayTable('Slowest 5 days', detailWorst)}
              </div>
            </div>
          </>
        )}
      </Section>
    </div>
  )
}

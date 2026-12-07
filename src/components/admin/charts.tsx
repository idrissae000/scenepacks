'use client'

import { useEffect, useRef, useState } from 'react'

// Dark-surface categorical palette (validated: all checks pass on #191919-class surfaces).
export const SERIES = ['#338ced', '#e76624', '#00a888', '#d28e05', '#e24d8b', '#0aac23', '#9887ef', '#eb6263']
export const INK = { primary: '#efefef', secondary: '#9c9c9c', grid: 'rgba(255,255,255,0.08)', surface: '#120a06' }

export function fmtNum(n: number, digits = 0) {
  if (!Number.isFinite(n)) return '—'
  return n.toLocaleString('en-US', { maximumFractionDigits: digits })
}

export function fmtDay(day: string, withYear = false) {
  const [y, m, d] = day.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-US', {
    timeZone: 'UTC', month: 'short', day: 'numeric', ...(withYear ? { year: 'numeric' } : {}),
  })
}

function useWidth() {
  const ref = useRef<HTMLDivElement>(null)
  const [w, setW] = useState(600)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    setW(el.clientWidth || 600)
    const ro = new ResizeObserver(() => setW(el.clientWidth || 600))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return { ref, w }
}

function niceMax(v: number) {
  if (v <= 0) return 1
  const pow = Math.pow(10, Math.floor(Math.log10(v)))
  const n = v / pow
  const step = n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10
  return step * pow
}

const tooltipBox: React.CSSProperties = {
  position: 'absolute', pointerEvents: 'none', zIndex: 5, minWidth: 130,
  background: '#1c110b', border: '1px solid #3a2a1a', borderRadius: 6, padding: '8px 10px',
  boxShadow: '0 6px 18px rgba(0,0,0,0.5)', fontSize: 12, color: INK.secondary,
}

function KeyLine({ color, dashed }: { color: string; dashed?: boolean }) {
  return (
    <svg width="14" height="8" aria-hidden="true" style={{ flexShrink: 0 }}>
      <line x1="0" y1="4" x2="14" y2="4" stroke={color} strokeWidth="2" strokeDasharray={dashed ? '3 2' : undefined} />
    </svg>
  )
}

export function Legend({ items }: { items: { label: string; color: string; dashed?: boolean }[] }) {
  if (items.length < 2) return null
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 16px', marginBottom: 8 }}>
      {items.map(i => (
        <span key={i.label} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, color: INK.secondary }}>
          <KeyLine color={i.color} dashed={i.dashed} />
          {i.label}
        </span>
      ))}
    </div>
  )
}

export interface LineSeries {
  key: string
  label: string
  color: string
  values: number[]
  dashed?: boolean
  width?: number
  area?: boolean
}

export function LineChart({ days, series, height = 220, dim = false }: {
  days: string[]
  series: LineSeries[]
  height?: number
  dim?: boolean
}) {
  const { ref, w } = useWidth()
  const [hover, setHover] = useState<number | null>(null)
  const pad = { l: 44, r: 14, t: 10, b: 24 }
  const n = days.length
  const iw = Math.max(10, w - pad.l - pad.r)
  const ih = height - pad.t - pad.b
  const max = niceMax(Math.max(1, ...series.flatMap(s => s.values)))
  const x = (i: number) => pad.l + (n > 1 ? (i * iw) / (n - 1) : iw / 2)
  const y = (v: number) => pad.t + ih - (v / max) * ih
  const ticks = [0, 0.25, 0.5, 0.75, 1].map(f => f * max)
  const xTickCount = Math.min(n, Math.max(2, Math.floor(iw / 90)))
  const xTicks = Array.from({ length: xTickCount }, (_, k) => (xTickCount === 1 ? 0 : Math.round((k * (n - 1)) / (xTickCount - 1))))

  const setFromPointer = (clientX: number, rect: DOMRect) => {
    const rel = clientX - rect.left - pad.l
    const i = n > 1 ? Math.round((rel / iw) * (n - 1)) : 0
    setHover(Math.min(n - 1, Math.max(0, i)))
  }

  const tipLeft = hover != null ? (x(hover) > w * 0.6 ? x(hover) - 150 : x(hover) + 12) : 0
  const sortedAtHover = hover != null ? [...series].sort((a, b) => (b.values[hover] ?? 0) - (a.values[hover] ?? 0)) : []

  return (
    <div ref={ref} style={{ position: 'relative', opacity: dim ? 0.5 : 1, transition: 'opacity 0.2s' }}>
      <svg
        width={w} height={height} role="img" tabIndex={0}
        aria-label={`Line chart over ${n} days: ${series.map(s => s.label).join(', ')}`}
        style={{ display: 'block', touchAction: 'pan-y', outline: 'none' }}
        onPointerMove={e => setFromPointer(e.clientX, e.currentTarget.getBoundingClientRect())}
        onPointerDown={e => setFromPointer(e.clientX, e.currentTarget.getBoundingClientRect())}
        onPointerLeave={() => setHover(null)}
        onBlur={() => setHover(null)}
        onKeyDown={e => {
          if (e.key === 'ArrowRight') setHover(h => Math.min(n - 1, (h ?? -1) + 1))
          if (e.key === 'ArrowLeft') setHover(h => Math.max(0, (h ?? n) - 1))
          if (e.key === 'Escape') setHover(null)
        }}
      >
        {ticks.map(t => (
          <g key={t}>
            <line x1={pad.l} x2={w - pad.r} y1={y(t)} y2={y(t)} stroke={INK.grid} />
            <text x={pad.l - 8} y={y(t) + 4} textAnchor="end" fontSize="11" fill={INK.secondary}>{fmtNum(t, t < 10 && t % 1 ? 1 : 0)}</text>
          </g>
        ))}
        {xTicks.map(i => (
          <text key={i} x={x(i)} y={height - 6} textAnchor={i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle'} fontSize="11" fill={INK.secondary}>
            {fmtDay(days[i])}
          </text>
        ))}
        {series.map(s => {
          const d = s.values.map((v, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ')
          return (
            <g key={s.key}>
              {s.area && n > 1 && (
                <path d={`${d} L${x(n - 1).toFixed(1)},${y(0)} L${x(0).toFixed(1)},${y(0)} Z`} fill={s.color} opacity={0.12} />
              )}
              <path d={d} fill="none" stroke={s.color} strokeWidth={s.width ?? 2} strokeLinejoin="round" strokeLinecap="round" strokeDasharray={s.dashed ? '5 4' : undefined} />
            </g>
          )
        })}
        {hover != null && (
          <g>
            <line x1={x(hover)} x2={x(hover)} y1={pad.t} y2={pad.t + ih} stroke={INK.secondary} strokeWidth="1" />
            {series.map(s => (
              <circle key={s.key} cx={x(hover)} cy={y(s.values[hover] ?? 0)} r="4" fill={s.color} stroke={INK.surface} strokeWidth="2" />
            ))}
          </g>
        )}
      </svg>
      {hover != null && (
        <div style={{ ...tooltipBox, top: pad.t, left: tipLeft }}>
          <div style={{ marginBottom: 4 }}>{fmtDay(days[hover], true)}</div>
          {sortedAtHover.map(s => (
            <div key={s.key} style={{ display: 'flex', alignItems: 'center', gap: 6, lineHeight: 1.6 }}>
              <KeyLine color={s.color} dashed={s.dashed} />
              <strong style={{ color: INK.primary, fontVariantNumeric: 'tabular-nums' }}>{fmtNum(s.values[hover] ?? 0, 1)}</strong>
              <span>{s.label}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export interface BarPart { name: string; color: string; value: number }
export interface BarItem { key: string; label: string; parts: BarPart[]; highlight?: boolean }

export function BarChart({ items, height = 200, labelEvery = 1, valueDigits = 0, dim = false }: {
  items: BarItem[]
  height?: number
  labelEvery?: number
  valueDigits?: number
  dim?: boolean
}) {
  const { ref, w } = useWidth()
  const [hover, setHover] = useState<number | null>(null)
  const pad = { l: 44, r: 8, t: 10, b: 24 }
  const iw = Math.max(10, w - pad.l - pad.r)
  const ih = height - pad.t - pad.b
  const totals = items.map(it => it.parts.reduce((s, p) => s + p.value, 0))
  const max = niceMax(Math.max(1, ...totals))
  const slot = iw / Math.max(1, items.length)
  const barW = Math.max(2, Math.min(36, slot - 4))
  const y = (v: number) => pad.t + ih - (v / max) * ih
  const ticks = [0, 0.5, 1].map(f => f * max)
  const tipLeft = hover != null ? (pad.l + slot * (hover + 0.5) > w * 0.6 ? pad.l + slot * (hover + 0.5) - 160 : pad.l + slot * (hover + 0.5) + 10) : 0

  return (
    <div ref={ref} style={{ position: 'relative', opacity: dim ? 0.5 : 1, transition: 'opacity 0.2s' }}>
      <svg width={w} height={height} role="img" aria-label={`Bar chart with ${items.length} bars`} style={{ display: 'block' }} onPointerLeave={() => setHover(null)}>
        {ticks.map(t => (
          <g key={t}>
            <line x1={pad.l} x2={w - pad.r} y1={y(t)} y2={y(t)} stroke={INK.grid} />
            <text x={pad.l - 8} y={y(t) + 4} textAnchor="end" fontSize="11" fill={INK.secondary}>{fmtNum(t, t < 10 && t % 1 ? 1 : 0)}</text>
          </g>
        ))}
        {items.map((it, i) => {
          const cx = pad.l + slot * (i + 0.5)
          let acc = 0
          return (
            <g key={it.key} onPointerEnter={() => setHover(i)} onPointerMove={() => setHover(i)} onFocus={() => setHover(i)} tabIndex={0} style={{ outline: 'none' }}>
              <rect x={cx - slot / 2} y={pad.t} width={slot} height={ih} fill="transparent" />
              {it.parts.map((p, k) => {
                const y0 = y(acc), y1 = y(acc + p.value)
                acc += p.value
                const hgt = Math.max(0, y0 - y1)
                if (hgt <= 0) return null
                const top = k === it.parts.length - 1 || it.parts.slice(k + 1).every(q => q.value <= 0)
                return (
                  <rect key={p.name} x={cx - barW / 2} y={y1} width={barW} height={hgt} rx={top ? 3 : 0}
                    fill={p.color} stroke={INK.surface} strokeWidth={2} opacity={hover == null || hover === i ? 1 : 0.55} />
                )
              })}
              {i % labelEvery === 0 && (
                <text x={cx} y={height - 6} textAnchor="middle" fontSize="11" fill={it.highlight ? INK.primary : INK.secondary} fontWeight={it.highlight ? 700 : 400}>{it.label}</text>
              )}
            </g>
          )
        })}
      </svg>
      {hover != null && items[hover] && (
        <div style={{ ...tooltipBox, top: pad.t, left: tipLeft }}>
          <div style={{ marginBottom: 4 }}>{items[hover].label}</div>
          {items[hover].parts.map(p => (
            <div key={p.name} style={{ display: 'flex', alignItems: 'center', gap: 6, lineHeight: 1.6 }}>
              <KeyLine color={p.color} />
              <strong style={{ color: INK.primary, fontVariantNumeric: 'tabular-nums' }}>{fmtNum(p.value, valueDigits)}</strong>
              <span>{p.name}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export function HBars({ rows, color, valueDigits = 0, emptyText = 'No data in this range.' }: {
  rows: { label: string; value: number; sub?: string }[]
  color: string
  valueDigits?: number
  emptyText?: string
}) {
  if (!rows.length) return <div style={{ color: INK.secondary, fontSize: 13 }}>{emptyText}</div>
  const max = Math.max(1, ...rows.map(r => r.value))
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      {rows.map(r => (
        <div key={r.label} title={`${r.label}: ${fmtNum(r.value, valueDigits)}${r.sub ? ` (${r.sub})` : ''}`}
          style={{ display: 'grid', gridTemplateColumns: 'minmax(80px, 34%) 1fr auto', alignItems: 'center', gap: 10, fontSize: 12.5 }}>
          <span style={{ color: INK.primary, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.label}</span>
          <span style={{ height: 10, background: 'rgba(255,255,255,0.05)', borderRadius: 3, overflow: 'hidden' }}>
            <span style={{ display: 'block', height: '100%', width: `${(r.value / max) * 100}%`, background: color, borderRadius: 3 }} />
          </span>
          <span style={{ color: INK.primary, fontVariantNumeric: 'tabular-nums', minWidth: 48, textAlign: 'right' }}>
            {fmtNum(r.value, valueDigits)}{r.sub && <span style={{ color: INK.secondary }}> · {r.sub}</span>}
          </span>
        </div>
      ))}
    </div>
  )
}

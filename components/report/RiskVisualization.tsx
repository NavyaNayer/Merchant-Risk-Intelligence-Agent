'use client'

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
} from 'recharts'
import { ShieldAlert, AlertCircle, AlertTriangle, Info, Gauge } from 'lucide-react'
import type { MerchantReport } from '@/lib/types'

type RiskFlag = MerchantReport['riskFlags'][number]

interface RiskVisualizationProps {
  riskScore: number
  riskFlags: RiskFlag[]
  confidence: number
}

const SEVERITY_ORDER = ['critical', 'high', 'medium', 'low'] as const

const SEVERITY_COLOR: Record<string, string> = {
  critical: '#DC2626',
  high: '#EA580C',
  medium: '#D97706',
  low: '#16A34A',
}

const SEVERITY_BG: Record<string, string> = {
  critical: 'bg-red-500/10',
  high: 'bg-orange-500/10',
  medium: 'bg-amber-500/10',
  low: 'bg-emerald-500/10',
}

const SEVERITY_TEXT: Record<string, string> = {
  critical: 'text-red-600 dark:text-red-400',
  high: 'text-orange-600 dark:text-orange-400',
  medium: 'text-amber-600 dark:text-amber-400',
  low: 'text-emerald-600 dark:text-emerald-400',
}

const SEVERITY_BORDER: Record<string, string> = {
  critical: 'border-red-500/20',
  high: 'border-orange-500/20',
  medium: 'border-amber-500/20',
  low: 'border-emerald-500/20',
}

const SEVERITY_ICON: Record<string, typeof AlertCircle> = {
  critical: AlertCircle,
  high: AlertCircle,
  medium: AlertTriangle,
  low: Info,
}

const SEVERITY_LABEL: Record<string, string> = {
  critical: 'Critical',
  high: 'High',
  medium: 'Medium',
  low: 'Low',
}

function riskBand(score: number) {
  if (score >= 76) return { label: 'Critical', className: 'bg-red-500/10 text-red-600 dark:text-red-400' }
  if (score >= 51) return { label: 'High', className: 'bg-orange-500/10 text-orange-600 dark:text-orange-400' }
  if (score >= 26) return { label: 'Medium', className: 'bg-amber-500/10 text-amber-600 dark:text-amber-400' }
  return { label: 'Low', className: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400' }
}

function polar(cx: number, cy: number, r: number, deg: number) {
  const rad = (deg * Math.PI) / 180
  return { x: cx + r * Math.cos(rad), y: cy - r * Math.sin(rad) }
}

function RiskGauge({ score }: { score: number }) {
  const cx = 100
  const cy = 100
  const r = 78
  const bands = [
    { from: 180, to: 135, color: '#16A34A' },
    { from: 135, to: 90, color: '#D97706' },
    { from: 90, to: 45, color: '#EA580C' },
    { from: 45, to: 0, color: '#DC2626' },
  ]
  const needleAngle = 180 - (score / 100) * 180
  const tip = polar(cx, cy, r - 14, needleAngle)

  return (
    <svg viewBox="0 0 200 130" className="w-full max-w-[220px]">
      {bands.map((b, i) => {
        const p1 = polar(cx, cy, r, b.from)
        const p2 = polar(cx, cy, r, b.to)
        const large = b.from - b.to > 180 ? 1 : 0
        return (
          <path
            key={i}
            d={`M ${p1.x} ${p1.y} A ${r} ${r} 0 ${large} 1 ${p2.x} ${p2.y}`}
            stroke={b.color}
            strokeWidth={14}
            fill="none"
            opacity={0.9}
          />
        )
      })}
      {[0, 25, 50, 75, 100].map((tick) => {
        const ang = 180 - (tick / 100) * 180
        const inner = polar(cx, cy, r - 18, ang)
        const outer = polar(cx, cy, r - 8, ang)
        return (
          <line
            key={tick}
            x1={inner.x}
            y1={inner.y}
            x2={outer.x}
            y2={outer.y}
            className="stroke-background"
            strokeWidth={2}
          />
        )
      })}
      <line x1={cx} y1={cy} x2={tip.x} y2={tip.y} className="stroke-foreground" strokeWidth={3} strokeLinecap="round" />
      <circle cx={cx} cy={cy} r={6} className="fill-foreground" />
      <text x={cx} y={cy + 34} textAnchor="middle" className="fill-foreground text-3xl font-bold" style={{ fontSize: 28 }}>
        {score}
      </text>
      <text x={cx} y={cy + 52} textAnchor="middle" className="fill-muted-foreground" style={{ fontSize: 10, letterSpacing: '0.05em' }}>
        RISK SCORE / 100
      </text>
    </svg>
  )
}

function ConfidenceDial({ value }: { value: number }) {
  const pct = Math.round(value * 100)
  const r = 40
  const circ = 2 * Math.PI * r
  const offset = circ * (1 - value)
  return (
    <div className="flex flex-col items-center justify-center">
      <svg viewBox="0 0 100 100" className="w-24 h-24">
        <circle cx="50" cy="50" r={r} strokeWidth={8} fill="none" className="stroke-muted" />
        <circle
          cx="50"
          cy="50"
          r={r}
          strokeWidth={8}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={offset}
          transform="rotate(-90 50 50)"
          className="stroke-primary"
        />
        <text x="50" y="55" textAnchor="middle" className="fill-foreground font-bold" style={{ fontSize: 18 }}>
          {pct}%
        </text>
      </svg>
      <span className="text-xs mt-1 tracking-wide text-muted-foreground">CONFIDENCE</span>
    </div>
  )
}

export function RiskVisualization({ riskScore, riskFlags, confidence }: RiskVisualizationProps) {
  const band = riskBand(riskScore)

  const counts: Record<string, number> = { critical: 0, high: 0, medium: 0, low: 0 }
  riskFlags.forEach((f) => {
    const s = (f.severity || '').toLowerCase()
    if (counts[s] !== undefined) counts[s] += 1
  })
  const severityData = SEVERITY_ORDER.map((s) => ({
    severity: s,
    label: SEVERITY_LABEL[s],
    count: counts[s],
  }))

  const topSeverity = SEVERITY_ORDER.find((s) => counts[s] > 0)

  return (
    <div className="rounded-lg border bg-card text-card-foreground shadow-sm p-6 space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-2">
          <Gauge className="h-4 w-4 text-muted-foreground" />
          <h3 className="text-sm font-semibold tracking-wide uppercase text-muted-foreground">
            Risk Assessment
          </h3>
        </div>
        <div className="flex flex-col items-end gap-1">
          <span className={`px-3 py-1 rounded-full text-xs font-semibold ${band.className}`}>
            {band.label} risk
          </span>
          {riskFlags.length > 0 && (
            <span className="text-xs text-muted-foreground">
              {riskFlags.length} flag{riskFlags.length === 1 ? '' : 's'}
              {topSeverity && topSeverity !== 'low' ? ` · led by ${SEVERITY_LABEL[topSeverity].toLowerCase()}` : ''}
            </span>
          )}
        </div>
      </div>

      {/* Instruments */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-8 items-center py-2">
        <div className="flex flex-col items-center gap-2">
          <RiskGauge score={riskScore} />
        </div>
        <div className="flex flex-col items-center gap-2">
          <ConfidenceDial value={confidence} />
        </div>
        <div className="flex flex-col gap-2">
          <span className="text-xs font-medium text-muted-foreground text-center sm:text-left">
            Flags by severity
          </span>
          <div style={{ height: 130 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={severityData} layout="vertical" margin={{ left: 0, right: 16, top: 0, bottom: 0 }}>
                <CartesianGrid horizontal={false} className="stroke-border" />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 10 }} className="fill-muted-foreground" />
                <YAxis
                  type="category"
                  dataKey="label"
                  tick={{ fontSize: 10 }}
                  className="fill-muted-foreground"
                  width={54}
                />
                <Bar dataKey="count" radius={[0, 3, 3, 0]} barSize={14}>
                  {severityData.map((d, i) => (
                    <Cell key={i} fill={SEVERITY_COLOR[d.severity]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Summary chips */}
      {riskFlags.length > 0 && (
        <div className="flex flex-wrap gap-2 border-t border-border pt-4">
          {SEVERITY_ORDER.filter((s) => counts[s] > 0).map((s) => (
            <span
              key={s}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${SEVERITY_BG[s]} ${SEVERITY_TEXT[s]}`}
            >
              <span className="w-1.5 h-1.5 rounded-full" style={{ background: SEVERITY_COLOR[s] }} />
              {counts[s]} {SEVERITY_LABEL[s]}
            </span>
          ))}
        </div>
      )}

      {/* Grouped flag list */}
      {riskFlags.length > 0 ? (
        <div className="space-y-5">
          {SEVERITY_ORDER.filter((s) => counts[s] > 0).map((severity) => {
            const Icon = SEVERITY_ICON[severity]
            const flagsForSeverity = riskFlags.filter(
              (f) => (f.severity || '').toLowerCase() === severity
            )
            return (
              <div key={severity} className="space-y-2">
                <div className="flex items-center gap-2">
                  <Icon className={`h-3.5 w-3.5 ${SEVERITY_TEXT[severity]}`} />
                  <span className={`text-xs font-semibold uppercase tracking-wide ${SEVERITY_TEXT[severity]}`}>
                    {SEVERITY_LABEL[severity]} · {flagsForSeverity.length}
                  </span>
                </div>
                <ul className="space-y-2">
                  {flagsForSeverity.map((f, i) => (
                    <li
                      key={i}
                      className={`rounded-md border px-3 py-2.5 text-sm ${SEVERITY_BG[severity]} ${SEVERITY_BORDER[severity]}`}
                    >
                      <span className="font-semibold">{f.category}</span>
                      <span className="mx-1.5 text-muted-foreground">·</span>
                      <span className="text-muted-foreground">{f.description}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )
          })}
        </div>
      ) : (
        <div className="flex items-center gap-2 text-sm text-muted-foreground border-t border-border pt-4">
          <ShieldAlert className="h-4 w-4" />
          No risk flags detected
        </div>
      )}
    </div>
  )
}
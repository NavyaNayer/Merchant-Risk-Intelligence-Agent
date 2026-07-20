import { ShieldAlert, AlertCircle, AlertTriangle, Info } from 'lucide-react'
import { MerchantReport } from '@/lib/types'

interface CardProps {
  report: MerchantReport
}

const SEVERITY_ORDER: Record<string, number> = { critical: 0, high: 1, medium: 2, low: 3 }

const SEVERITY_STYLES: Record<
  string,
  { card: string; badge: string; icon: typeof AlertCircle }
> = {
  critical: {
    card: 'bg-red-500/10 border-red-500/30',
    badge: 'bg-red-500/15 text-red-600 dark:text-red-400',
    icon: AlertCircle,
  },
  high: {
    card: 'bg-orange-500/10 border-orange-500/30',
    badge: 'bg-orange-500/15 text-orange-600 dark:text-orange-400',
    icon: AlertCircle,
  },
  medium: {
    card: 'bg-amber-500/10 border-amber-500/30',
    badge: 'bg-amber-500/15 text-amber-600 dark:text-amber-400',
    icon: AlertTriangle,
  },
  low: {
    card: 'bg-emerald-500/10 border-emerald-500/30',
    badge: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400',
    icon: Info,
  },
}

const DEFAULT_STYLE = {
  card: 'bg-muted/30 border-border',
  badge: 'bg-muted text-muted-foreground',
  icon: Info,
}

export default function RiskFlagsCard({ report }: CardProps) {
  const flags = report.riskFlags ?? []

  const sorted = [...flags].sort(
    (a, b) => (SEVERITY_ORDER[a.severity] ?? 9) - (SEVERITY_ORDER[b.severity] ?? 9)
  )

  return (
    <div className="bg-card border border-border rounded-lg p-6">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <ShieldAlert className="h-4 w-4 text-muted-foreground" />
          <h2 className="text-xl font-bold">Risk Flags</h2>
        </div>
        {flags.length > 0 && (
          <span className="text-xs text-muted-foreground">{flags.length} flagged</span>
        )}
      </div>

      <div className="space-y-3">
        {sorted.length > 0 ? (
          sorted.map((flag, index) => {
            const style = SEVERITY_STYLES[flag.severity] ?? DEFAULT_STYLE
            const Icon = style.icon
            return (
              <div key={index} className={`border rounded-lg p-3 ${style.card}`}>
                <div className="flex items-center justify-between gap-3 mb-2">
                  <div className="flex items-center gap-2">
                    <Icon className={`h-3.5 w-3.5 shrink-0 ${style.badge.split(' ').slice(1).join(' ')}`} />
                    <p className="font-medium text-sm">{flag.category}</p>
                  </div>
                  <span className={`text-xs uppercase tracking-wider px-2 py-0.5 rounded-full shrink-0 ${style.badge}`}>
                    {flag.severity}
                  </span>
                </div>
                <p className="text-sm text-muted-foreground">{flag.description}</p>
              </div>
            )
          })
        ) : (
          <p className="text-sm text-muted-foreground">No significant risk flags detected</p>
        )}
      </div>
    </div>
  )
}
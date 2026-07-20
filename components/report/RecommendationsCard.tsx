import { Lightbulb, AlertCircle, AlertTriangle, Info } from 'lucide-react'
import { MerchantReport } from '@/lib/types'

interface CardProps {
  report: MerchantReport
}

const PRIORITY_ORDER: Record<string, number> = { high: 0, medium: 1, low: 2 }

const PRIORITY_STYLES: Record<
  string,
  { border: string; bg: string; badge: string; icon: typeof AlertCircle }
> = {
  high: {
    border: 'border-l-4 border-red-500',
    bg: 'bg-red-500/5',
    badge: 'bg-red-500/10 text-red-600 dark:text-red-400',
    icon: AlertCircle,
  },
  medium: {
    border: 'border-l-4 border-amber-500',
    bg: 'bg-amber-500/5',
    badge: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
    icon: AlertTriangle,
  },
  low: {
    border: 'border-l-4 border-emerald-500',
    bg: 'bg-emerald-500/5',
    badge: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
    icon: Info,
  },
}

const DEFAULT_STYLE = {
  border: 'border-l-4 border-muted-foreground/30',
  bg: 'bg-muted/30',
  badge: 'bg-muted text-muted-foreground',
  icon: Info,
}

export default function RecommendationsCard({ report }: CardProps) {
  const recommendations = report.recommendations ?? []

  const sorted = [...recommendations].sort(
    (a, b) => (PRIORITY_ORDER[a.priority] ?? 3) - (PRIORITY_ORDER[b.priority] ?? 3)
  )

  return (
    <div className="bg-card border border-border rounded-lg p-6">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <Lightbulb className="h-4 w-4 text-muted-foreground" />
          <h2 className="text-xl font-bold">Recommendations</h2>
        </div>
        <span className="text-xs text-muted-foreground">{recommendations.length} total</span>
      </div>

      {recommendations.length === 0 ? (
        <p className="text-sm text-muted-foreground">No recommendations generated.</p>
      ) : (
        <div className="space-y-3">
          {sorted.map((rec, index) => {
            const style = PRIORITY_STYLES[rec.priority] ?? DEFAULT_STYLE
            const Icon = style.icon
            return (
              <div key={index} className={`p-3 rounded ${style.border} ${style.bg}`}>
                <div className="flex items-start justify-between gap-3 mb-1">
                  <div className="flex items-start gap-2">
                    <Icon className={`h-3.5 w-3.5 mt-0.5 shrink-0 ${style.badge.split(' ').slice(1).join(' ')}`} />
                    <p className="font-medium text-sm">{rec.title}</p>
                  </div>
                  <span className={`text-xs uppercase tracking-wider px-2 py-0.5 rounded-full shrink-0 ${style.badge}`}>
                    {rec.priority}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground ml-6">{rec.description}</p>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
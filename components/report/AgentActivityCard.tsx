import { Globe, Clock3, Search, ShieldQuestion, Bot } from 'lucide-react'
import { MerchantReport } from '@/lib/types'

interface CardProps {
  report: MerchantReport
}

const TOOL_META: Record<string, { label: string; icon: typeof Globe }> = {
  fetch_page: { label: 'Fetched page', icon: Globe },
  check_domain_age: { label: 'Checked domain age', icon: Clock3 },
  search_web: { label: 'Searched web', icon: Search },
  flag_for_manual_review: { label: 'Flagged for review', icon: ShieldQuestion },
}

export default function AgentActivityCard({ report }: CardProps) {
  const activity = report.agentActivity ?? []

  if (activity.length === 0) return null

  const toolCounts = activity.reduce<Record<string, number>>((acc, entry) => {
    acc[entry.tool] = (acc[entry.tool] ?? 0) + 1
    return acc
  }, {})

  return (
    <div className="bg-card border border-border rounded-lg p-6">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <Bot className="h-4 w-4 text-muted-foreground" />
          <h2 className="text-xl font-bold">Agent Activity</h2>
        </div>
        <span className="text-xs text-muted-foreground">{activity.length} action{activity.length === 1 ? '' : 's'}</span>
      </div>

      {/* Summary chips: what tools were used and how many times */}
      <div className="flex flex-wrap gap-2 mb-4">
        {Object.entries(toolCounts).map(([tool, count]) => {
          const meta = TOOL_META[tool] ?? { label: tool, icon: Bot }
          const Icon = meta.icon
          return (
            <span
              key={tool}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-muted text-muted-foreground"
            >
              <Icon className="h-3 w-3" />
              {meta.label} × {count}
            </span>
          )
        })}
      </div>

      {/* Ordered trace */}
      <ol className="space-y-3">
        {activity.map((entry, i) => {
          const meta = TOOL_META[entry.tool] ?? { label: entry.tool, icon: Bot }
          const Icon = meta.icon
          return (
            <li key={i} className="flex items-start gap-3 text-sm">
              <div className="w-6 h-6 rounded-full bg-muted flex items-center justify-center shrink-0 mt-0.5">
                <Icon className="h-3 w-3 text-muted-foreground" />
              </div>
              <div>
                <span className="font-medium">{meta.label}</span>
                <p className="text-muted-foreground text-xs mt-0.5">{entry.summary}</p>
              </div>
            </li>
          )
        })}
      </ol>
    </div>
  )
}
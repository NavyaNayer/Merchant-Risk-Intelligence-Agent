import { MerchantReport } from '@/lib/types'

interface CardProps {
  report: MerchantReport
}

export default function ReasoningCard({ report }: CardProps) {
  return (
    <div className="bg-card border border-border rounded-lg p-6">
      <h2 className="text-lg font-bold mb-4">Analysis Reasoning</h2>
      <p className="text-sm leading-relaxed text-muted-foreground">{report.analysisReasoning}</p>
      <div className="mt-4 pt-4 border-t border-border">
        <p className="text-xs text-muted-foreground">
          <span className="block font-medium mb-1">Analysis Date</span>
          {new Date(report.analysisDate).toLocaleString()}
        </p>
      </div>
    </div>
  )
}

import { MerchantReport } from '@/lib/types'

interface CardProps {
  report: MerchantReport
}

export default function EvidenceCard({ report }: CardProps) {
  return (
    <div className="bg-card border border-border rounded-lg p-6">
      <h2 className="text-xl font-bold mb-4">Evidence & Verification</h2>
      <div className="space-y-4">
        {report.evidence.map((item, index) => (
          <div key={index} className="pb-4 border-b border-border last:border-b-0 last:pb-0">
            <div className="flex items-start justify-between mb-2">
              <p className="font-medium">{item.source}</p>
              <span className="text-xs bg-primary/20 text-primary px-2 py-1 rounded">
                {(item.confidence * 100).toFixed(0)}% Confidence
              </span>
            </div>
            <p className="text-sm text-muted-foreground">{item.description}</p>
          </div>
        ))}
      </div>
    </div>
  )
}

import { MerchantReport } from '@/lib/types'

interface CardProps {
  report: MerchantReport
}

export default function IndustryCard({ report }: CardProps) {
  return (
    <div className="bg-card border border-border rounded-lg p-6">
      <h2 className="text-xl font-bold mb-4">Industry & Classification</h2>
      <div className="space-y-4">
        <div>
          <p className="text-sm text-muted-foreground mb-1">Industry</p>
          <p className="text-lg font-semibold">{report.industry}</p>
        </div>
        <div>
          <p className="text-sm text-muted-foreground mb-1">Business Model</p>
          <p className="text-lg font-semibold">{report.businessModel}</p>
        </div>
        <div>
          <p className="text-sm text-muted-foreground mb-1">Description</p>
          <p className="text-sm leading-relaxed text-foreground">{report.description}</p>
        </div>
      </div>
    </div>
  )
}

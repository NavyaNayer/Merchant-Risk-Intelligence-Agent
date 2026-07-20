import { MerchantReport } from '@/lib/types'

interface CardProps {
  report: MerchantReport
}

export default function MissingInfoCard({ report }: CardProps) {
  return (
    <div className="bg-card border border-border rounded-lg p-6">
      <h2 className="text-xl font-bold mb-4">Missing Information</h2>
      <p className="text-sm text-muted-foreground mb-4">
        The following information would improve analysis accuracy:
      </p>
      <ul className="space-y-2">
        {report.missingInformation.map((item, index) => (
          <li key={index} className="flex items-start gap-2">
            <span className="text-muted-foreground mt-1">•</span>
            <span className="text-sm">{item}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

import { MerchantReport } from '@/lib/types'

interface CardProps {
  report: MerchantReport
}

export default function BusinessModelCard({ report }: CardProps) {
  return (
    <div className="bg-card border border-border rounded-lg p-6">
      <h2 className="text-xl font-bold mb-4">Business Model Analysis</h2>
      <div className="grid gap-4">
        <div className="flex items-center gap-3">
          <div className="w-2 h-2 rounded-full bg-primary flex-shrink-0" />
          <p className="text-sm">{report.businessModel}</p>
        </div>
        <p className="text-sm text-muted-foreground leading-relaxed">
          This merchant operates as a {report.businessModel.toLowerCase()} entity, indicating a direct relationship with end consumers through their web platform.
        </p>
      </div>
    </div>
  )
}

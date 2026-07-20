import { MerchantReport } from '@/lib/types'

interface CardProps {
  report: MerchantReport
}

export default function FollowUpQuestionsCard({ report }: CardProps) {
  return (
    <div className="bg-card border border-border rounded-lg p-6">
      <h2 className="text-xl font-bold mb-4">Follow-Up Questions</h2>
      <p className="text-sm text-muted-foreground mb-4">
        Recommended questions for merchant verification:
      </p>
      <ol className="space-y-2">
        {report.followUpQuestions.map((question, index) => (
          <li key={index} className="flex gap-3">
            <span className="text-muted-foreground font-medium flex-shrink-0">{index + 1}.</span>
            <span className="text-sm">{question}</span>
          </li>
        ))}
      </ol>
    </div>
  )
}

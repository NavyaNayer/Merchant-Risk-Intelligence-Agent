'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ShieldAlert } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { MerchantReport } from '@/lib/types'

import ReportHeader from '@/components/report/ReportHeader'
import IndustryCard from '@/components/report/IndustryCard'
import BusinessModelCard from '@/components/report/BusinessModelCard'
import EvidenceCard from '@/components/report/EvidenceCard'
import RiskFlagsCard from '@/components/report/RiskFlagsCard'
import MissingInfoCard from '@/components/report/MissingInfoCard'
import PaymentProductsCard from '@/components/report/PaymentProductsCard'
import FollowUpQuestionsCard from '@/components/report/FollowUpQuestionsCard'
import RecommendationsCard from '@/components/report/RecommendationsCard'
import ReasoningCard from '@/components/report/ReasoningCard'
import AgentActivityCard from '@/components/report/AgentActivityCard'

import { RiskVisualization } from '@/components/report/RiskVisualization'
import { PaymentMethodsChart } from '@/components/report/PaymentMethodsChart'

export default function ReportPage() {
  const router = useRouter()

  const [report, setReport] = useState<MerchantReport | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    const stored = sessionStorage.getItem('merchantReport')

    if (!stored) {
      router.replace('/')
      return
    }

    try {
      setReport(JSON.parse(stored))
    } catch {
      router.replace('/')
    } finally {
      setIsLoading(false)
    }
  }, [router])

  if (isLoading) {
    return (
      <main className="min-h-screen flex items-center justify-center">
        <p className="text-muted-foreground">Loading report...</p>
      </main>
    )
  }

  if (!report) {
    return (
      <main className="min-h-screen flex items-center justify-center">
        <div className="text-center space-y-4">
          <p className="text-destructive font-medium">
            Failed to load report.
          </p>

          <Button onClick={() => router.push('/')}>
            Return Home
          </Button>
        </div>
      </main>
    )
  }

  return (
    <main className="min-h-screen bg-background">
      <ReportHeader report={report} />

      <div className="max-w-7xl mx-auto px-4 py-8">

        {/* Manual Review Banner */}

        {report.requiresManualReview && (
          <div className="mb-8 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 flex gap-3">

            <ShieldAlert className="h-5 w-5 text-amber-500 shrink-0 mt-0.5" />

            <div>
              <h3 className="font-semibold text-amber-500">
                Manual Review Required
              </h3>

              <p className="text-sm text-muted-foreground mt-1">
                {report.manualReviewReason ??
                  'The AI identified conditions that require human verification before onboarding.'}
              </p>
            </div>
          </div>
        )}

        <div className="grid gap-8 lg:grid-cols-3">

          {/* LEFT */}

          <div className="lg:col-span-2 space-y-6">

            <IndustryCard report={report} />

            <BusinessModelCard report={report} />

            <RiskVisualization
              riskScore={report.riskScore ?? 0}
              confidence={report.confidence ?? 0}
              riskFlags={report.riskFlags ?? []}
            />

            {report.recommendations?.length > 0 && (
              <RecommendationsCard report={report} />
            )}

            {report.evidence?.length > 0 && (
              <EvidenceCard report={report} />
            )}

            {report.riskFlags?.length > 0 && (
              <RiskFlagsCard report={report} />
            )}

            {report.paymentProducts?.length > 0 && (
              <>
                <PaymentMethodsChart
                  paymentProducts={report.paymentProducts}
                />

                <PaymentProductsCard report={report} />
              </>
            )}

            {report.missingInformation?.length > 0 && (
              <MissingInfoCard report={report} />
            )}

            {report.followUpQuestions?.length > 0 && (
              <FollowUpQuestionsCard report={report} />
            )}
          </div>

          {/* RIGHT */}

          <aside className="space-y-6 lg:sticky lg:top-6 self-start">

            {report.agentActivity?.length > 0 && (
              <AgentActivityCard report={report} />
            )}

            <ReasoningCard report={report} />

            <div className="space-y-3">

              <Button
                className="w-full"
                variant="outline"
                onClick={() => router.push('/')}
              >
                Analyze Another Merchant
              </Button>

              <Button
                variant="ghost"
                className="w-full"
                onClick={() => {
                  sessionStorage.clear()
                  router.push('/')
                }}
              >
                Clear Session
              </Button>

            </div>

          </aside>

        </div>
      </div>
    </main>
  )
}
'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Globe, Clock3, Search, ShieldQuestion, ArrowRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

const SAMPLE_MERCHANTS = ['razorpay.com', 'shopify.com', 'etsy.com', 'bitstarz.com']

const AGENT_TOOLS = [
  {
    icon: Globe,
    label: 'Fetches its own pages',
    description: 'Decides mid-analysis if it needs a pricing, legal, or refund page that wasn\u2019t already found, and goes and gets it.',
  },
  {
    icon: Clock3,
    label: 'Checks domain age',
    description: 'Looks up registration age via RDAP, since a newly-registered domain is a real fraud signal.',
  },
  {
    icon: Search,
    label: 'Searches the open web',
    description: 'Looks for independent signals like complaints or news, and cross-checks the merchant\u2019s exact legal name to avoid mixing up same-named businesses.',
  },
  {
    icon: ShieldQuestion,
    label: 'Escalates when unsure',
    description: 'Flags the merchant for human review instead of guessing when signals genuinely conflict.',
  },
]

export default function Home() {
  const router = useRouter()
  const [url, setUrl] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState('')

  const startAnalysis = (rawUrl: string) => {
    setError('')

    if (!rawUrl.trim()) {
      setError('Please enter a merchant URL')
      return
    }

    const normalized = rawUrl.startsWith('http') ? rawUrl : `https://${rawUrl}`

    try {
      new URL(normalized)
    } catch {
      setError('Please enter a valid URL (e.g., example.com)')
      return
    }

    setIsLoading(true)
    try {
      sessionStorage.setItem('merchantUrl', normalized)
      router.push('/analysis')
    } catch {
      setError('Failed to start analysis')
      setIsLoading(false)
    }
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    startAnalysis(url)
  }

  return (
    <main className="min-h-screen bg-background text-foreground flex items-center justify-center p-4 py-16">
      <div className="w-full max-w-2xl">
        {/* Header */}
        <div className="mb-10 text-center">
          <span className="inline-block text-xs font-semibold tracking-wide uppercase text-muted-foreground bg-muted px-3 py-1 rounded-full mb-4">
            AI Agent, not a form-to-API wrapper
          </span>
          <h1 className="text-4xl md:text-5xl font-bold mb-4 text-pretty">
            Merchant Intelligence Agent
          </h1>
          <p className="text-lg text-muted-foreground text-balance max-w-xl mx-auto">
            Give it a merchant's website. The agent decides for itself what else it needs to check,
            goes and checks it, then produces a payment-onboarding risk report.
          </p>
        </div>

        {/* Input Form */}
        <div className="bg-card border border-border rounded-lg p-8 shadow-lg">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-2">Merchant Website URL</label>
              <Input
                type="text"
                placeholder="example.com or https://example.com"
                value={url}
                onChange={(e) => {
                  setUrl(e.target.value)
                  setError('')
                }}
                disabled={isLoading}
                className="w-full"
              />
            </div>

            {error && <div className="text-destructive text-sm">{error}</div>}

            <Button type="submit" disabled={isLoading} className="w-full" size="lg">
              {isLoading ? 'Starting Analysis...' : 'Analyze Merchant'}
              {!isLoading && <ArrowRight className="ml-2 h-4 w-4" />}
            </Button>
          </form>

          {/* No merchant in mind? Quick-try samples */}
          <div className="mt-4 flex flex-wrap items-center gap-2 text-sm">
            <span className="text-muted-foreground">Nothing in mind? Try:</span>
            {SAMPLE_MERCHANTS.map((sample) => (
              <button
                key={sample}
                type="button"
                onClick={() => {
                  setUrl(sample)
                  startAnalysis(sample)
                }}
                disabled={isLoading}
                className="px-2.5 py-1 rounded-full bg-muted hover:bg-muted/70 text-foreground text-xs font-medium transition-colors disabled:opacity-50"
              >
                {sample}
              </button>
            ))}
          </div>
        </div>

        {/* What the agent can do, shown before running it so the demo is legible */}
        <div className="mt-8 bg-card border border-border rounded-lg p-6">
          <p className="text-xs font-semibold tracking-wide uppercase text-muted-foreground mb-4">
            What the agent can decide to do mid-analysis
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {AGENT_TOOLS.map(({ icon: Icon, label, description }) => (
              <div key={label} className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center shrink-0">
                  <Icon className="h-4 w-4 text-muted-foreground" />
                </div>
                <div>
                  <p className="text-sm font-medium">{label}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">{description}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* What the report actually contains */}
        <div className="mt-6 bg-card border border-border rounded-lg p-6">
          <p className="text-xs font-semibold tracking-wide uppercase text-muted-foreground mb-4">
            What's in the report
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 text-sm">
            <div>
              <span className="font-medium">Risk score &amp; flags</span>
              <p className="text-xs text-muted-foreground mt-0.5">
                0-100 score with a severity breakdown, critical to low.
              </p>
            </div>
            <div>
              <span className="font-medium">Industry &amp; business model</span>
              <p className="text-xs text-muted-foreground mt-0.5">
                What the merchant sells and how they make money, in plain terms.
              </p>
            </div>
            <div>
              <span className="font-medium">Payment products detected</span>
              <p className="text-xs text-muted-foreground mt-0.5">
                Cards, wallets, and other methods found on their checkout.
              </p>
            </div>
            <div>
              <span className="font-medium">Evidence per claim</span>
              <p className="text-xs text-muted-foreground mt-0.5">
                Every finding links back to the specific page it came from.
              </p>
            </div>
            <div>
              <span className="font-medium">Missing information</span>
              <p className="text-xs text-muted-foreground mt-0.5">
                What couldn't be confirmed from public data, called out explicitly.
              </p>
            </div>
            <div>
              <span className="font-medium">Follow-up questions</span>
              <p className="text-xs text-muted-foreground mt-0.5">
                What a risk analyst would still need to ask the merchant directly.
              </p>
            </div>
            <div>
              <span className="font-medium">Recommended actions</span>
              <p className="text-xs text-muted-foreground mt-0.5">
                Prioritized next steps for onboarding, high to low.
              </p>
            </div>
            <div>
              <span className="font-medium">Live agent activity trace</span>
              <p className="text-xs text-muted-foreground mt-0.5">
                Every tool call and the reasoning behind it, in order.
              </p>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="mt-10 text-center text-sm text-muted-foreground">
          <p>Usually 15-30s, longer if the agent decides to fetch extra pages or search the web.</p>
        </div>
      </div>
    </main>
  )
}
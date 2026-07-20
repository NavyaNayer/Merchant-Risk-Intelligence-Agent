'use client'

import { useState, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { Search, Globe, Sparkles, Radar } from 'lucide-react'

interface AnalysisStep {
  id: string
  label: string
  status: 'pending' | 'in-progress' | 'complete'
  duration: number
}

interface ActivityEntry {
  kind: 'call' | 'result' | 'thought'
  tool: string
  summary: string
  at: number
}

const STEP_ICON: Record<string, typeof Search> = {
  search: Search,
  crawl: Globe,
  analyze: Sparkles,
  generate: Radar,
}

export default function AnalysisPage() {
  const router = useRouter()
  const [steps, setSteps] = useState<AnalysisStep[]>([
    { id: 'search', label: 'Searching merchant data', status: 'pending', duration: 0 },
    { id: 'crawl', label: 'Crawling website', status: 'pending', duration: 0 },
    { id: 'analyze', label: 'Analyzing content', status: 'pending', duration: 0 },
    { id: 'generate', label: 'Agent reasoning & report generation', status: 'pending', duration: 0 },
  ])
  const [activity, setActivity] = useState<ActivityEntry[]>([])
  const [url, setUrl] = useState('')
  const [error, setError] = useState('')
  const [elapsed, setElapsed] = useState(0)
  const startedAt = useRef<number>(0)
  const stepStartedAt = useRef<Record<string, number>>({})

  useEffect(() => {
    const merchantUrl = sessionStorage.getItem('merchantUrl')
    if (!merchantUrl) {
      router.push('/')
      return
    }
    setUrl(merchantUrl)
    startedAt.current = Date.now()

    const tick = setInterval(() => {
      setElapsed(Date.now() - startedAt.current)
    }, 250)

    const markStep = (id: string, status: AnalysisStep['status']) => {
      if (status === 'in-progress') stepStartedAt.current[id] = Date.now()
      setSteps((prev) =>
        prev.map((step) =>
          step.id === id
            ? {
                ...step,
                status,
                duration: status === 'complete' ? Date.now() - (stepStartedAt.current[id] ?? Date.now()) : step.duration,
              }
            : step
        )
      )
    }

    const pushActivity = (entry: Omit<ActivityEntry, 'at'>) => {
      setActivity((prev) => [...prev, { ...entry, at: Date.now() }])
    }

    const performAnalysis = async () => {
      try {
        const response = await fetch('/api/analyze', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url: merchantUrl }),
        })

        if (!response.body) {
          throw new Error('No response stream from server')
        }

        const reader = response.body.getReader()
        const decoder = new TextDecoder()
        let buffer = ''

        while (true) {
          const { done, value } = await reader.read()
          if (done) break

          buffer += decoder.decode(value, { stream: true })
          const lines = buffer.split('\n')
          buffer = lines.pop() ?? '' // keep incomplete trailing line for next chunk

          for (const line of lines) {
            if (!line.trim()) continue

            let event: any
            try {
              event = JSON.parse(line)
            } catch {
              continue // ignore malformed line rather than crashing the stream reader
            }

            switch (event.type) {
              case 'stage':
                markStep(event.id, event.status === 'start' ? 'in-progress' : 'complete')
                break

              case 'thought':
                pushActivity({ kind: 'thought', tool: 'agent', summary: event.text })
                break

              case 'tool_call':
                pushActivity({ kind: 'call', tool: event.tool, summary: event.summary })
                break

              case 'tool_result':
                pushActivity({ kind: 'result', tool: event.tool, summary: event.summary })
                break

              case 'complete':
                sessionStorage.setItem('merchantReport', JSON.stringify(event.data))
                router.push('/report')
                return

              case 'error':
                throw new Error(event.error || 'Analysis failed')
            }
          }
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Analysis failed')
      } finally {
        clearInterval(tick)
      }
    }

    performAnalysis()

    return () => clearInterval(tick)
  }, [router])

  const elapsedLabel = (elapsed / 1000).toFixed(1)
  const isGenerating = steps.find((s) => s.id === 'generate')?.status === 'in-progress'

  return (
    <main className="min-h-screen bg-background text-foreground p-4 md:p-8">
      <div className="max-w-2xl mx-auto">
        {/* Header */}
        <div className="mb-10">
          <h1 className="text-3xl font-bold mb-2">Analyzing Merchant</h1>
          <p className="text-muted-foreground text-sm break-all">{url}</p>
        </div>

        {/* Timeline */}
        <div className="space-y-6">
          {steps.map((step, index) => {
            const Icon = STEP_ICON[step.id]
            return (
              <div key={step.id} className="flex gap-4">
                <div className="flex flex-col items-center">
                  <div
                    className={`w-10 h-10 rounded-full border-2 flex items-center justify-center text-sm font-bold transition-all ${
                      step.status === 'complete'
                        ? 'bg-primary border-primary text-primary-foreground'
                        : step.status === 'in-progress'
                          ? 'border-primary bg-transparent text-primary animate-pulse'
                          : 'border-muted bg-muted text-muted-foreground'
                    }`}
                  >
                    {step.status === 'complete' ? '✓' : <Icon className="h-4 w-4" />}
                  </div>
                  {index < steps.length - 1 && (
                    <div
                      className={`w-1 h-12 mt-2 transition-all ${
                        step.status === 'complete' || step.status === 'in-progress' ? 'bg-primary' : 'bg-muted'
                      }`}
                    />
                  )}
                </div>

                <div className="flex-1 py-2">
                  <p className="font-medium">{step.label}</p>
                  {step.status === 'complete' && (
                    <p className="text-xs text-muted-foreground mt-1">
                      Completed in {(step.duration / 1000).toFixed(1)}s
                    </p>
                  )}
                  {step.status === 'in-progress' && step.id !== 'generate' && (
                    <p className="text-xs text-primary mt-1">Processing...</p>
                  )}

                  {/* Live agent activity feed, nested under the generate step */}
                  {step.id === 'generate' && isGenerating && (
                    <div className="mt-3 space-y-1.5 border-l-2 border-primary/20 pl-3">
                      {activity.length === 0 && (
                        <p className="text-xs text-muted-foreground animate-pulse">
                          Agent is assessing what it has so far...
                        </p>
                      )}
                      {activity.map((entry, i) => (
                        <p
                          key={i}
                          className={`text-xs ${
                            entry.kind === 'call'
                              ? 'text-primary font-medium'
                              : entry.kind === 'thought'
                                ? 'text-muted-foreground italic'
                                : 'text-muted-foreground pl-3'
                          }`}
                        >
                          {entry.kind === 'call' ? '→ ' : entry.kind === 'thought' ? '' : '✓ '}
                          {entry.summary}
                        </p>
                      ))}
                      <p className="text-xs text-muted-foreground pt-1">{elapsedLabel}s elapsed</p>
                    </div>
                  )}
                </div>
              </div>
            )
          })}
        </div>

        {/* Error State */}
        {error && (
          <div className="mt-8 p-4 bg-destructive/10 border border-destructive/20 rounded-lg">
            <p className="text-destructive text-sm">{error}</p>
            <button onClick={() => router.push('/')} className="mt-3 text-sm text-destructive hover:underline">
              Return to home
            </button>
          </div>
        )}

        {/* Status message */}
        {!error && !isGenerating && (
          <div className="mt-12 p-4 bg-card border border-border rounded-lg">
            <p className="text-sm text-muted-foreground text-center">Analysis in progress...</p>
          </div>
        )}
      </div>
    </main>
  )
}
'use client'

import { CreditCard } from 'lucide-react'
import type { MerchantReport } from '@/lib/types'

type PaymentProduct = MerchantReport['paymentProducts'][number]

interface PaymentMethodsChartProps {
  paymentProducts: PaymentProduct[]
}

export function PaymentMethodsChart({ paymentProducts }: PaymentMethodsChartProps) {
  const detected = paymentProducts.filter((p) => p.status === 'detected').length
  const total = paymentProducts.length

  return (
    <div className="rounded-lg border bg-card text-card-foreground shadow-sm p-6">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <CreditCard className="h-4 w-4 text-muted-foreground" />
          <h3 className="text-sm font-semibold tracking-wide uppercase text-muted-foreground">
            Payment Methods
          </h3>
        </div>
        <span className="text-xs text-muted-foreground">
          {detected}/{total} detected
        </span>
      </div>

      <div className="space-y-3">
        {paymentProducts.map((p, i) => {
          const isDetected = p.status === 'detected'
          return (
            <div key={i}>
              <div className="flex items-center justify-between text-sm mb-1">
                <span className="font-medium">{p.name}</span>
                <span
                  className={`text-xs px-2 py-0.5 rounded-full ${
                    isDetected
                      ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                      : 'bg-muted text-muted-foreground'
                  }`}
                >
                  {p.status}
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                <div
                  className={`h-1.5 rounded-full ${isDetected ? 'bg-emerald-500' : 'bg-muted-foreground/30'}`}
                  style={{ width: isDetected ? '100%' : '20%' }}
                />
              </div>
              {p.indicators?.length > 0 && (
                <p className="text-xs text-muted-foreground mt-1">
                  {p.indicators.join(', ')}
                </p>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
import { MerchantReport } from '@/lib/types'

interface CardProps {
  report: MerchantReport
}

const getStatusColor = (status: string) => {
  switch (status) {
    case 'detected':
      return 'bg-green-500/20 text-green-400'
    case 'likely':
      return 'bg-blue-500/20 text-blue-400'
    case 'possible':
      return 'bg-yellow-500/20 text-yellow-400'
    default:
      return 'bg-gray-500/20 text-gray-400'
  }
}

export default function PaymentProductsCard({ report }: CardProps) {
  return (
    <div className="bg-card border border-border rounded-lg p-6">
      <h2 className="text-xl font-bold mb-4">Payment Products</h2>
      <div className="space-y-4">
        {report.paymentProducts.map((product, index) => (
          <div key={index} className="pb-4 border-b border-border last:border-b-0 last:pb-0">
            <div className="flex items-center justify-between mb-2">
              <p className="font-medium">{product.name}</p>
              <span className={`text-xs px-2 py-1 rounded ${getStatusColor(product.status)}`}>
                {product.status}
              </span>
            </div>
            <ul className="space-y-1">
              {product.indicators.map((indicator, i) => (
                <li key={i} className="text-sm text-muted-foreground flex items-center gap-2">
                  <span>✓</span>
                  <span>{indicator}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  )
}

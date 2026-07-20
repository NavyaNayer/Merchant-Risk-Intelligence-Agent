export type AnalysisStatus = 'idle' | 'loading' | 'analyzing' | 'complete' | 'error'

export interface Evidence {
  source: string
  description: string
  confidence: number // 0-1
}

export interface RiskFlag {
  category: string
  severity: 'low' | 'medium' | 'high'
  description: string
}

export interface PaymentProduct {
  name: string
  status: 'detected' | 'likely' | 'possible'
  indicators: string[]
}

export interface Recommendation {
  title: string
  description: string
  priority: 'high' | 'medium' | 'low'
}

export interface MerchantReport {
  merchantName: string
  website: string
  industry: string
  businessModel: string
  description: string
  evidence: Evidence[]
  riskFlags: RiskFlag[]
  missingInformation: string[]
  paymentProducts: PaymentProduct[]
  followUpQuestions: string[]
  recommendations: Recommendation[]
  analysisReasoning: string
  analysisDate: string
  confidence: number // 0-1
  riskScore?: number // 0-100
}

export interface AnalysisResponse {
  status: AnalysisStatus
  data?: MerchantReport
  error?: string
  currentStep?: string
}

export type CalculatorCategory = 'generic' | 'insurance' | 'business' | 'brokerage'

export type CalculatorRole = 'guest' | 'customer' | 'business' | 'broker' | 'staff'

export type InputKind = 'currency' | 'percentage' | 'number' | 'integer'

export type OutputFormat = 'currency' | 'percentage' | 'number' | 'months' | 'years'

export type VisualisationType = 'comparison-bar' | 'line' | 'gauge' | 'none'

export type CalculatorActionId =
  | 'reset'
  | 'save'
  | 'compare'
  | 'share'
  | 'askAva'
  | 'requestQuote'
  | 'requestReview'

export type DisplayMode = 'mini' | 'drawer' | 'workspace'

export type CalculationMode = 'linked' | 'snapshot'

export type DataSourceKind =
  | 'actual_policy'
  | 'insurer_quote'
  | 'user_assumption'
  | 'illustrative'
  | 'forecast'
  | 'not_supplied'

export interface CalculatorInputDef {
  id: string
  label: string
  kind: InputKind
  min: number
  max: number
  step: number
  defaultValue: number | null
  presets?: number[]
  required?: boolean
  help?: string
}

export interface CalculatorOutputDef {
  id: string
  label: string
  formula: string
  format: OutputFormat
  primary?: boolean
}

export interface CalculatorVisualisation {
  type: VisualisationType
  fields: string[]
}

export interface CalculatorDefinition {
  id: string
  name: string
  category: CalculatorCategory
  description: string
  version: number
  roles: CalculatorRole[]
  inputs: CalculatorInputDef[]
  outputs: CalculatorOutputDef[]
  visualisation: CalculatorVisualisation
  howCalculated: string
  assumptions: string[]
  disclaimer: string
  actions: CalculatorActionId[]
  fieldMappings?: Record<string, string>
}

export type InputValues = Record<string, number | null>

export interface OutputValue {
  id: string
  value: number | null
  error?: string
}

export interface EngineResult {
  calculatorId: string
  inputs: InputValues
  outputs: Record<string, OutputValue>
  primary: OutputValue | null
  missing: string[]
  errors: string[]
}

export interface LinkedDelta {
  inputId: string
  label: string
  saved: number | null
  latest: number | null
}

export interface PrefillContext {
  itemId?: string
  itemLabel?: string
  itemType?: string
  assetValue?: number | null
  insuredValue?: number | null
  premium?: number | null
  premiumFrequency?: string | null
  excess?: number | null
  extras?: Record<string, number | null>
}

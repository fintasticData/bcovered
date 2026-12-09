/** Deterministic analytical skill registry — LLM never invents numeric results. */

export type AnalyticalSkillId = 'descriptive' | 'variance_compare' | 'join_validate'

export type AnalyticalSkillDef = {
  id: AnalyticalSkillId
  label: string
  description: string
  inputs: string[]
  outputs: string[]
  audiences: Array<'broker' | 'ceo' | 'sales'>
}

export const AZ_ANALYTICAL_SKILLS: AnalyticalSkillDef[] = [
  {
    id: 'descriptive',
    label: 'Descriptive profile',
    description: 'Row counts, null rates, distinct keys, date ranges',
    inputs: ['dataset'],
    outputs: ['profile_summary'],
    audiences: ['broker', 'ceo', 'sales'],
  },
  {
    id: 'variance_compare',
    label: 'Variance compare',
    description: 'Compare two numeric columns row-wise (declared vs valuation)',
    inputs: ['dataset', 'leftColumn', 'rightColumn'],
    outputs: ['variance_grid', 'variance_chart'],
    audiences: ['broker', 'ceo'],
  },
  {
    id: 'join_validate',
    label: 'Join validate',
    description: 'Check join key coverage between uploaded rows and catalogue entity keys',
    inputs: ['dataset', 'joinField', 'targetKeys'],
    outputs: ['match_rate', 'unmatched_rows'],
    audiences: ['broker', 'ceo', 'sales'],
  },
]

export function findSkill(id: string): AnalyticalSkillDef | undefined {
  return AZ_ANALYTICAL_SKILLS.find((s) => s.id === id)
}

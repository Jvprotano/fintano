import type { ExchangeSettings, ForecastPoint, GoalSummary } from '../types'
import { summarizeGoals, type GoalContext } from './goals'
import { holdingPurpose, usableHoldingValue, type FinancialHolding } from './investments'
import { incomeAllocationParts } from './goalFunding'
import type { ReconciledOccurrence } from './forecastCoverage'

export interface SourceContribution { type: 'holding' | 'goal'; id: string; amount: number; protectedAmount?: number }

/** As metas observam suas fontes, nunca o crescimento do patrimônio líquido agregado. */
export function projectGoalSources(input: {
  points: ForecastPoint[]; holdings: FinancialHolding[]; goals: GoalSummary[]
  contributions: Record<string, SourceContribution[]>; items: ReconciledOccurrence[]
  annualReturnPct: number; conditional: boolean; startAssets: number
  protectedContributions?: Record<string, number>
  exchangeSettings?: ExchangeSettings
}) {
  const holdings = input.holdings.map((holding) => structuredClone(holding))
  const balances = Object.fromEntries(input.goals.map((goal) => [goal.id, goal.ownBalance]))
  let free = Math.max(0, input.startAssets - holdings.reduce((sum, holding) => sum + holding.marketValue, 0) - Object.values(balances).reduce((sum, value) => sum + value, 0))
  const rate = Math.pow(1 + input.annualReturnPct / 100, 1 / 12) - 1
  let previousAssets = input.startAssets
  return input.points.map((point, index) => {
    if (index > 0) {
      free *= 1 + rate
      for (const holding of holdings) {
        holding.marketValue *= 1 + rate
        if (holding.fx) holding.fx.balance *= 1 + rate
        if (holding.pension?.employerBalance !== undefined) holding.pension.employerBalance *= 1 + rate
        if (holding.pension?.employerRestrictedBalance !== undefined) holding.pension.employerRestrictedBalance *= 1 + rate
      }
      for (const id of Object.keys(balances)) balances[id] *= 1 + rate
    }
    const sources = input.contributions[point.month] ?? []
    let assigned = 0
    let protectedAssigned = 0
    for (const source of sources) {
      const holding = holdings.find((row) => source.type === 'holding' && row.id === source.id)
      if (holding) {
        holding.marketValue += source.amount
        if (holding.fx) holding.fx.balance += source.amount / holding.fx.rate
        if (holding.pension && source.protectedAmount) {
          if (holding.pension.employerBalance !== undefined) holding.pension.employerBalance += source.protectedAmount
          if (holding.pension.employerRestrictedBalance !== undefined) holding.pension.employerRestrictedBalance += source.protectedAmount
        }
        assigned += source.amount
        protectedAssigned += source.protectedAmount ?? 0
      } else if (source.type === 'goal' && balances[source.id] !== undefined) { balances[source.id] += source.amount; assigned += source.amount }
    }
    free += Math.max(0, point.contribution - assigned - Math.max(0, (input.protectedContributions?.[point.month] ?? 0) - protectedAssigned))
    let incomeAssigned = 0
    let incomeTotal = 0
    if (input.conditional) for (const item of input.items.filter((row) => row.event.kind === 'income' && (index === 0 ? row.month <= point.month : row.month === point.month))) {
      if (!item.savedAmount || item.cancelled) continue
      incomeTotal += item.remainingAmount * (item.event.savedPct ?? 100) / 100
      for (const part of incomeAllocationParts(item)) if (balances[part.goalId] !== undefined) {
        balances[part.goalId] += part.expected; incomeAssigned += part.expected
      }
    }
    free += Math.max(0, incomeTotal - incomeAssigned)
    const summarize = () => {
      const portfolio = holdings.filter((holding) => holdingPurpose(holding) === 'portfolio')
      const context: GoalContext = {
        reserveBalance: holdings.filter((holding) => holdingPurpose(holding) === 'emergency_fund').reduce((sum, holding) => sum + usableHoldingValue(holding), 0),
        investmentsBalance: portfolio.reduce((sum, holding) => sum + usableHoldingValue(holding), 0),
        holdings: portfolio.map((holding) => ({ ...holding, marketValue: usableHoldingValue(holding) })),
        classBalances: [...new Set(portfolio.map((holding) => holding.assetClassId))].map((id) => ({ id, name: id, marketValue: portfolio.filter((holding) => holding.assetClassId === id).reduce((sum, holding) => sum + usableHoldingValue(holding), 0) })),
        goalOwnBalances: balances, assetsBalance: point.properties, debtBalance: point.debt,
      }
      const goals = input.goals.map((goal) => ({
        ...goal, transactions: [{ id: 'projection', amount: balances[goal.id], date: `${point.month}-01`, kind: 'opening_balance' as const }],
      }))
      return summarizeGoals(goals, context, point.month, input.exchangeSettings)
    }

    let expense = Math.max(0, previousAssets * (index > 0 ? 1 + rate : 1) + point.contribution + incomeTotal - point.assets)
    const freeUsed = Math.min(free, expense)
    free -= freeUsed
    expense -= freeUsed
    let goals = summarize()
    if (expense > 0) {
      // Cada posição pode ter uma parte destinada e outra disponível para as saídas gerais.
      const allocatedByHolding = new Map<string, number>()
      for (const goal of goals) for (const allocation of goal.holdingAllocations) {
        allocatedByHolding.set(allocation.holdingId, (allocatedByHolding.get(allocation.holdingId) ?? 0) + allocation.allocated)
      }
      const portions = holdings.map((holding) => {
        const usable = usableHoldingValue(holding)
        const reserved = Math.min(usable, allocatedByHolding.get(holding.id) ?? 0)
        return { holding, reserved, unassigned: usable - reserved }
      })
      const unassignedTotal = portions.reduce((sum, portion) => sum + portion.unassigned, 0)
      const reservedTotal = portions.reduce((sum, portion) => sum + portion.reserved, 0) + Object.values(balances).reduce((sum, value) => sum + value, 0)
      const unassignedFraction = unassignedTotal > 0 ? Math.min(1, expense / unassignedTotal) : 0
      const reservedFraction = reservedTotal > 0 ? Math.min(1, Math.max(0, expense - unassignedTotal) / reservedTotal) : 0
      for (const { holding, reserved, unassigned } of portions) {
        const used = unassigned * unassignedFraction + reserved * reservedFraction
        if (used <= 0) continue
        if (holding.pension?.employerBalance !== undefined) {
          const personal = holding.marketValue - holding.pension.employerBalance
          holding.pension.employerBalance -= Math.max(0, used - personal)
        }
        if (holding.fx) holding.fx.balance *= 1 - used / holding.marketValue
        holding.marketValue -= used
      }
      for (const id of Object.keys(balances)) balances[id] *= 1 - reservedFraction
      goals = summarize()
    }
    previousAssets = point.assets
    return { month: point.month, goals }
  })
}

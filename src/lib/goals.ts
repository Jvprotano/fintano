import type {
  FinancialGoal,
  GoalHoldingAllocationSummary,
  GoalInclusion,
  GoalInclusionType,
  GoalSummary,
} from '../types'
import { GOAL_PRESET_COLORS } from '../types/constants'
import { finiteNumber, ledgerBalance, monthKey, monthsBetween, normalizeLedger, nowIso, uid } from './shared'
import { effectiveExchangeRate, goalTargetInBrl } from './exchange'
import type { ExchangeSettings } from '../types/exchange'

// ---------------------------------------------------------------------------
// Metas.
//
// Uma meta pode ser de duas naturezas, e a diferença importa para o patrimônio
// não ser contado duas vezes:
//
//  · **meta de poupança** — junta dinheiro próprio num livro-razão ("Viagem
//    Japão"). Esse saldo é dinheiro novo e soma ao patrimônio.
//  · **meta de patrimônio** — mede saldos que já existem em outros módulos
//    ("9 mil até dezembro", contando reserva e investimentos). Aqui a meta não
//    guarda nada: ela *engloba*. Some ao patrimônio seria duplicar.
//
// Por isso `ownBalance` (o que a própria meta guarda) e `includedBalance` (o que
// ela apenas observa) andam separados: só o primeiro entra no patrimônio.
// ---------------------------------------------------------------------------

const INCLUSION_TYPES: GoalInclusionType[] = [
  'reserve',
  'investments',
  'goals',
  'class',
  'holding',
  'debts',
  'assets',
]

export const INCLUSION_LABELS: Record<Exclude<GoalInclusionType, 'class' | 'holding'>, string> = {
  reserve: 'Reserva de emergência',
  investments: 'Investimentos',
  goals: 'Outras metas',
  assets: 'Bens',
  debts: '− Dívidas',
}

/** Tudo que já está cadastrado e pode ser englobado por uma meta. */
export interface GoalContext {
  reserveBalance: number
  investmentsBalance: number
  classBalances: { id: string; name: string; marketValue: number }[]
  holdings: {
    id: string
    name: string
    institution?: string
    fx?: { currency: 'EUR' | 'USD'; balance: number; rate: number }
    marketValue: number
  }[]
  /** Saldo do livro-razão de cada meta, indexado por id. */
  goalOwnBalances: Record<string, number>
  /** Valor de mercado dos bens — imóvel, veículo. */
  assetsBalance: number
  /** Saldo devedor total — entra na meta com sinal negativo. */
  debtBalance: number
}

export const EMPTY_GOAL_CONTEXT: GoalContext = {
  reserveBalance: 0,
  investmentsBalance: 0,
  classBalances: [],
  holdings: [],
  goalOwnBalances: {},
  assetsBalance: 0,
  debtBalance: 0,
}

function normalizeInclusions(raw: unknown): GoalInclusion[] {
  if (!Array.isArray(raw)) return []
  const seen = new Set<string>()
  const inclusions: GoalInclusion[] = []

  for (const item of raw as Partial<GoalInclusion>[]) {
    if (!item || !INCLUSION_TYPES.includes(item.type as GoalInclusionType)) continue
    const type = item.type as GoalInclusionType
    const id = type === 'class' || type === 'holding' ? item.id : undefined
    if ((type === 'class' || type === 'holding') && !id) continue
    const key = `${type}:${id ?? ''}`
    if (seen.has(key)) continue
    seen.add(key)
    inclusions.push(
      id
        ? {
            type,
            id,
            ...(type === 'holding' && finiteNumber(item.foreignAmount) > 0 && (item.foreignCurrency === 'EUR' || item.foreignCurrency === 'USD')
              ? { foreignAmount: item.foreignAmount, foreignCurrency: item.foreignCurrency }
              : type === 'holding' && finiteNumber(item.amount) > 0
              ? { amount: finiteNumber(item.amount) }
              : {}),
          }
        : { type },
    )
  }

  // "Investimentos" já cobre qualquer classe: manter as duas confundiria a conta.
  return inclusions.some((item) => item.type === 'investments')
    ? inclusions.filter((item) => item.type !== 'class')
    : inclusions
}

export function normalizeGoal(raw: Partial<FinancialGoal> | undefined, index = 0): FinancialGoal {
  const normalizedIncludes = normalizeInclusions(raw?.includes)
  const inferredKind = normalizedIncludes.some((item) => item.type !== 'holding')
    ? 'tracking'
    : 'funding'
  const kind = raw?.kind === 'funding' || raw?.kind === 'tracking' ? raw.kind : inferredKind
  const includes = normalizedIncludes.filter((item) =>
    kind === 'funding' ? item.type === 'holding' : item.type !== 'holding',
  )

  return {
    id: raw?.id || uid(),
    name: raw?.name?.trim() || 'Meta',
    groupName: kind === 'funding' ? raw?.groupName?.trim() || undefined : undefined,
    targetAmount: Math.max(0, finiteNumber(raw?.targetAmount)),
    currency: raw?.currency === 'EUR' || raw?.currency === 'USD' ? raw.currency : 'BRL',
    marginPct: raw?.currency === 'EUR' || raw?.currency === 'USD' ? Math.min(100, Math.max(0, finiteNumber(raw?.marginPct))) : 0,
    targetMonth: /^\d{4}-\d{2}$/.test(raw?.targetMonth ?? '') ? raw?.targetMonth : undefined,
    color: raw?.color || GOAL_PRESET_COLORS[index % GOAL_PRESET_COLORS.length],
    transactions: normalizeLedger(raw?.transactions, nowIso(), 'goal'),
    createdAt: raw?.createdAt || nowIso(),
    completedAt: raw?.completedAt || undefined,
    kind,
    includes: includes.length ? includes : undefined,
    archivedAt: raw?.archivedAt && Number.isFinite(Date.parse(raw.archivedAt))
      ? raw.archivedAt : undefined,
  }
}

/** Saldo e rótulo de cada fonte englobada por uma meta. */
function resolveTrackingInclusions(goal: FinancialGoal, context: GoalContext) {
  let balance = 0
  const labels: string[] = []

  for (const inclusion of goal.includes ?? []) {
    if (inclusion.type === 'reserve') {
      balance += context.reserveBalance
      labels.push(INCLUSION_LABELS.reserve)
    } else if (inclusion.type === 'investments') {
      balance += context.investmentsBalance
      labels.push(INCLUSION_LABELS.investments)
    } else if (inclusion.type === 'goals') {
      // Só o saldo próprio das outras metas — o que elas englobam já foi somado
      // aqui pelas inclusões desta meta, ou não pertence a ela.
      for (const [id, own] of Object.entries(context.goalOwnBalances)) {
        if (id !== goal.id) balance += own
      }
      labels.push(INCLUSION_LABELS.goals)
    } else if (inclusion.type === 'assets') {
      balance += context.assetsBalance
      labels.push(INCLUSION_LABELS.assets)
    } else if (inclusion.type === 'debts') {
      // Uma meta de patrimônio *líquido* desconta o que você deve. Junto com
      // "Bens", vira o balanço completo; sozinha, mede só o dinheiro.
      balance -= context.debtBalance
      labels.push(INCLUSION_LABELS.debts)
    } else if (inclusion.type === 'class') {
      const assetClass = context.classBalances.find((item) => item.id === inclusion.id)
      if (!assetClass) continue
      balance += assetClass.marketValue
      labels.push(assetClass.name)
    }
  }

  return { balance, labels }
}

export function isFullHoldingAllocation(inclusion: GoalInclusion) {
  return inclusion.amount === undefined && inclusion.foreignAmount === undefined
}

/** Equivalente da destinação na avaliação atual da posição, sem custo de compra. */
export function holdingAllocationValue(inclusion: GoalInclusion, holding: GoalContext['holdings'][number]) {
  if (inclusion.foreignAmount !== undefined) {
    if (!holding.fx || inclusion.foreignCurrency !== holding.fx.currency) return 0
    const rate = holding.fx.balance > 0 ? holding.marketValue / holding.fx.balance : holding.fx.rate
    return Math.max(0, inclusion.foreignAmount * rate)
  }
  return Math.max(0, finiteNumber(inclusion.amount, holding.marketValue))
}

/** Limite de destinação depois de respeitar os vínculos das outras metas. */
export function holdingAllocationCapacity(
  holding: GoalContext['holdings'][number],
  otherAllocations: GoalInclusion[],
) {
  const claimedByOthers = otherAllocations.reduce((sum, inclusion) => sum + holdingAllocationValue(inclusion, holding), 0)
  const maximum = Math.max(0, holding.marketValue - claimedByOthers)
  const rate = holding.fx && holding.fx.balance > 0 && holding.marketValue > 0
    ? holding.marketValue / holding.fx.balance
    : holding.fx?.rate ?? 1

  return { maximum, rate }
}

function resolveHoldingAllocations(
  goal: FinancialGoal,
  context: GoalContext,
  remainingByHolding: Map<string, number>,
) {
  const allocations: GoalHoldingAllocationSummary[] = []

  for (const inclusion of goal.includes ?? []) {
    if (inclusion.type !== 'holding' || !inclusion.id) continue
    const holding = context.holdings.find((item) => item.id === inclusion.id)
    if (!holding) continue

    const requested = holdingAllocationValue(inclusion, holding)
    const available = Math.max(0, remainingByHolding.get(holding.id) ?? holding.marketValue)
    const allocated = Math.min(requested, available, holding.marketValue)
    remainingByHolding.set(holding.id, Math.max(0, available - allocated))
    allocations.push({
      holdingId: holding.id,
      holdingName: holding.name,
      institution: holding.institution,
      requested,
      allocated,
      unavailable: Math.max(0, Math.round((requested - allocated) * 100) / 100),
    })
  }

  return allocations
}

export function summarizeGoals(
  goals: FinancialGoal[],
  context: GoalContext = EMPTY_GOAL_CONTEXT,
  currentMonth = monthKey(),
  exchangeSettings?: ExchangeSettings,
): GoalSummary[] {
  const remainingByHolding = new Map(
    context.holdings.map((holding) => [holding.id, Math.max(0, holding.marketValue)]),
  )

  return goals.map((goal) => {
    const ownBalance = Math.max(0, ledgerBalance(goal.transactions))
    const holdingAllocations =
      !goal.archivedAt && goal.kind === 'funding'
        ? resolveHoldingAllocations(goal, context, remainingByHolding)
        : []
    const allocatedBalance = holdingAllocations.reduce(
      (sum, allocation) => sum + allocation.allocated,
      0,
    )
    const tracked =
      !goal.archivedAt && goal.kind === 'tracking'
        ? resolveTrackingInclusions(goal, context)
        : { balance: 0, labels: [] }
    const includedBalance = allocatedBalance + tracked.balance
    const includedLabels = [
      ...holdingAllocations.map((allocation) => allocation.holdingName),
      ...tracked.labels,
    ]
    // Pode ficar negativo: uma meta de patrimônio líquido com mais dívida que ativo.
    const current = ownBalance + includedBalance
    const exchangeRate = effectiveExchangeRate(goal.currency, exchangeSettings)
    const targetAmountBrl = goalTargetInBrl(goal, exchangeSettings)
    const ownedInCurrency = holdingAllocations.reduce((sum, allocation) => {
      const holding = context.holdings.find((row) => row.id === allocation.holdingId)
      const inclusion = goal.includes?.find((row) => row.type === 'holding' && row.id === allocation.holdingId)
      if (holding?.fx?.currency === goal.currency && inclusion?.foreignAmount !== undefined && allocation.requested > 0) {
        return sum + inclusion.foreignAmount * Math.min(1, allocation.allocated / allocation.requested)
      }
      return sum + (holding?.fx && holding.fx.currency === goal.currency && holding.marketValue > 0 ? (allocation.allocated === holding.marketValue ? holding.fx.balance : holding.fx.balance * allocation.allocated / holding.marketValue) : 0)
    }, 0)
    const ownedValue = holdingAllocations.reduce((sum, allocation) => {
      const holding = context.holdings.find((row) => row.id === allocation.holdingId)
      return sum + (holding?.fx && holding.fx.currency === goal.currency ? allocation.allocated : 0)
    }, 0)
    const currentInTargetCurrency = exchangeRate === null ? (current === ownedValue ? ownedInCurrency : null) : ownedInCurrency + (current - ownedValue) / exchangeRate
    const targetInCurrency = goal.targetAmount * (1 + (goal.marginPct ?? 0) / 100)
    const nativeRemaining = currentInTargetCurrency === null ? null : Math.max(0, targetInCurrency - currentInTargetCurrency)
    const coveredBrl = exchangeRate === null ? current : (currentInTargetCurrency ?? 0) * exchangeRate
    const remaining = targetAmountBrl === null ? null : Math.max(0, Math.round((targetAmountBrl - coveredBrl) * 100) / 100)
    const monthsLeft = goal.targetMonth ? monthsBetween(currentMonth, goal.targetMonth) : null
    // O mês corrente ainda conta como uma chance de aportar.
    const monthsAvailable = monthsLeft === null ? 0 : Math.max(1, monthsLeft + 1)

    return {
      ...goal,
      ownBalance,
      includedBalance,
      includedLabels,
      holdingAllocations,
      allocatedBalance,
      trackingBalance: tracked.balance,
      current,
      targetAmountBrl,
      exchangeRate,
      currentInTargetCurrency,
      ownedInTargetCurrency: ownedInCurrency,
      remainingInTargetCurrency: nativeRemaining,
      remaining,
      progress:
        currentInTargetCurrency === null ? null : targetInCurrency > 0
          ? Math.max(0, Math.min(100, (currentInTargetCurrency / targetInCurrency) * 100))
          : 0,
      monthsLeft,
      suggestedMonthly: remaining === null ? null : monthsLeft !== null && monthsLeft >= 0 ? remaining / monthsAvailable : 0,
      isComplete: currentInTargetCurrency !== null && targetInCurrency > 0 && currentInTargetCurrency >= targetInCurrency,
    }
  })
}

/** Ritmo em centavos, arredondado para cima para cobrir o objetivo no prazo. */
export function goalMonthlySaving(goal: GoalSummary): number | null {
  if (goal.remaining === null || goal.monthsLeft === null || goal.monthsLeft < 0 || goal.targetAmount <= 0) return null
  return Math.ceil(Math.round(goal.remaining * 100) / (goal.monthsLeft + 1)) / 100
}

/** Soma necessidades individuais, sem usar a sobra de uma meta para cobrir outra. */
export function summarizeGoalNeeds(goals: GoalSummary[]) {
  const active = goals.filter((goal) => !goal.archivedAt)
  const targets = active.filter((goal) => goal.targetAmount > 0)
  const pending = targets.filter((goal) => goal.remaining === null || goal.remaining > 0)
  const unpriced = targets.filter((goal) => goal.remaining === null).length
  const withoutTarget = active.length - targets.length
  const withoutDeadline = pending.filter((goal) => goal.monthsLeft === null).length
  const overdue = pending.filter((goal) => goal.monthsLeft !== null && goal.monthsLeft < 0).length
  return {
    remaining: targets.reduce((sum, goal) => sum + Math.round((goal.remaining ?? 0) * 100), 0) / 100,
    monthly: targets.reduce((sum, goal) => sum + Math.round((goalMonthlySaving(goal) ?? 0) * 100), 0) / 100,
    unpriced, withoutTarget, withoutDeadline, overdue,
    remainingPartial: unpriced > 0 || withoutTarget > 0,
    monthlyPartial: unpriced > 0 || withoutTarget > 0 || withoutDeadline > 0 || overdue > 0,
    hasPricedTargets: targets.some((goal) => goal.remaining !== null),
  }
}

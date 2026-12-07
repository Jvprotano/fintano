import { legacyInvoiceIdentificationError } from '../lib/legacyInvoiceIdentification'
import type {
  Asset,
  BudgetArea,
  CostCategory,
  CardThirdParty,
  CreditCardAccount,
  CreditCardEntry,
  CreditCardSettings,
  Debt,
  EmergencyFundState,
  ExpectedEvent,
  ExpectedEventTerms,
  FinanceScenario,
  FinancialGoal,
  ForecastAssumptions,
  InvestmentAssetClass,
  LedgerEntry,
  MonthlyActuals,
  MonthlySnapshot,
} from '../types'
import { BUDGET_AREAS, DEFAULT_INVESTMENT_CLASSES } from '../types/constants'
import { normalizeActiveCycle } from '../lib/activeCycle'
import {
  cardEntrySpendingMonth,
  normalizePaidInvoiceSnapshots,
  type PaidInvoiceSnapshot,
} from '../lib/cardCycleAccounting'
import {
  inferDueMonthFromPaymentDate,
  normalizeCardAccount,
  normalizeCreditCardEntry,
  normalizeCreditCardSettings,
} from '../lib/creditCards'
import { normalizeActuals } from '../lib/actuals'
import { normalizeAsset } from '../lib/assets'
import { normalizeDebt } from '../lib/debts'
import {
  DEFAULT_ASSUMPTIONS,
  normalizeAssumptions,
  normalizeExpectedEvent,
} from '../lib/forecast'
import { normalizeGoal } from '../lib/goals'
import { FOREIGN_CURRENCIES, normalizeExchangeSettings, validExchangeDate } from '../lib/exchange'
import type { ExchangeSettings } from '../types/exchange'
import { normalizeSnapshot } from '../lib/history'
import {
  holdingPurpose,
  normalizeAssetClass,
  normalizeEmergencyFund,
  normalizeHolding,
  valueForeignHolding,
  type FinancialHolding,
} from '../lib/investments'
import {
  calculateScenario,
  convertLegacyScenario,
  normalizeScenario,
  type LegacyScenario,
} from '../lib/scenario'
import { addMonths, classifyLegacyLedgerEntry, finiteNumber, isLedgerEntryKind, normalizeText } from '../lib/shared'
import {
  LEGACY_DOMAIN_KEYS,
  REPOSITORY_SCHEMA_VERSION,
  type RepositoryCollection,
  type RepositoryDocument,
} from './repository'
import type {
  BackupInspection,
  BackupValidationIssue,
  CardAccountV7,
  CycleClosureV7,
  DomainLedgerEntryV7,
  FinTanoBackupV7,
  FinTanoBackupV8,
  FinTanoBackupV9,
  LedgerOwnerType,
  MoneyCents,
  MonthKey,
  CyclePlanV7,
  InvestmentValuationV7,
  PlanningTemplateV7,
  ForecastTermsV9,
} from './backupSchemaV7'
import { normalizeMonthlyPlan, planAsScenario, type MonthlyPlan } from '../lib/monthlyPlans'

type BackupCarryover = {
  valuations: InvestmentValuationV7[]
  cyclePlans: CyclePlanV7[]
  activeScenarioFingerprint?: string
}

export interface LegacyBackupPayloadLike {
  app?: string
  version?: number
  exportedAt?: string
  localStorage?: Record<string, string>
}

const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/
const ISO_RE = /^\d{4}-\d{2}-\d{2}T/

export const toCents = (amount: unknown): MoneyCents => Math.round(finiteNumber(amount) * 100)
export const fromCents = (amount: unknown): number => Math.round(finiteNumber(amount)) / 100

function validMonth(value: unknown, fallback: MonthKey): MonthKey {
  return typeof value === 'string' && MONTH_RE.test(value) ? value : fallback
}

/** Converte datas brasileiras legadas sem deixar o runtime interpretar mês e dia ao acaso. */
export function normalizePersistedInstant(value: unknown, fallback = new Date().toISOString()): string {
  if (typeof value !== 'string' || !value.trim()) return fallback
  if (ISO_RE.test(value) && !Number.isNaN(Date.parse(value))) return new Date(value).toISOString()
  const match = value.match(
    /^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?/,
  )
  if (!match) return fallback
  const [, day, month, year, hour = '12', minute = '00', second = '00'] = match
  const iso = `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}T${hour.padStart(2, '0')}:${minute}:${second}-03:00`
  return Number.isNaN(Date.parse(iso)) ? fallback : new Date(iso).toISOString()
}

function monthFromInstant(value: string, fallback: MonthKey): MonthKey {
  const direct = value.slice(0, 7)
  if (MONTH_RE.test(direct)) return direct
  const match = value.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/)
  return match ? `${match[3]}-${match[2].padStart(2, '0')}` : fallback
}

function collection<T>(document: RepositoryDocument, key: RepositoryCollection, fallback: T): T {
  const value = document.collections[key]
  return value === undefined ? fallback : (value as T)
}

function areaMapToCents(source: Partial<Record<BudgetArea, number>> | undefined) {
  return Object.fromEntries(
    BUDGET_AREAS.map((area) => [area, toCents(source?.[area])]),
  ) as Record<BudgetArea, MoneyCents>
}

function areaMapFromCents(source: Partial<Record<BudgetArea, MoneyCents>> | undefined) {
  return Object.fromEntries(
    BUDGET_AREAS.map((area) => [area, fromCents(source?.[area])]),
  ) as Record<BudgetArea, number>
}

function ledgerToV7(
  ownerType: LedgerOwnerType,
  ownerId: string,
  entries: LedgerEntry[],
  fallbackMonth: MonthKey,
): DomainLedgerEntryV7[] {
  return entries.map((entry) => {
    const occurredAt = normalizePersistedInstant(entry.date)
    const legacy = entry.kind ? undefined : classifyLegacyLedgerEntry(entry, ownerType)
    return {
      id: entry.id,
      ownerType,
      ownerId,
      kind: entry.kind ?? legacy!.kind,
      kindSource: entry.kindSource ?? legacy?.kindSource,
      amountCents: toCents(entry.amount),
      competenceMonth: validMonth(
        entry.cycleMonth,
        monthFromInstant(entry.date, fallbackMonth),
      ),
      occurredAt,
      recordedAt: entry.recordedAt,
      operationId: entry.operationId,
      cashTreatment: entry.cashTreatment,
      linkedCostId: entry.linkedCostId,
      payrollMonth: entry.payrollMonth,
      contributor: entry.contributor,
      foreignAmount: entry.foreignAmount,
      foreignCurrency: entry.foreignCurrency,
      ...(entry.pensionEmployerAmount !== undefined ? { pensionEmployerAmountCents: toCents(entry.pensionEmployerAmount) } : {}),
      note: entry.note?.trim() || undefined,
    }
  })
}

function ledgerFromV7(entries: DomainLedgerEntryV7[], ownerType: LedgerOwnerType, ownerId: string) {
  return entries
    .filter((entry) => entry.ownerType === ownerType && entry.ownerId === ownerId)
    .map<LedgerEntry>((entry) => ({
      id: entry.id,
      amount: fromCents(entry.amountCents),
      cycleMonth: entry.competenceMonth,
      date: entry.occurredAt,
      recordedAt: entry.recordedAt,
      operationId: entry.operationId,
      cashTreatment: entry.cashTreatment,
      linkedCostId: entry.linkedCostId,
      payrollMonth: entry.payrollMonth,
      contributor: entry.contributor,
      foreignAmount: entry.foreignAmount,
      foreignCurrency: entry.foreignCurrency,
      ...(entry.pensionEmployerAmountCents !== undefined ? { pensionEmployerAmount: fromCents(entry.pensionEmployerAmountCents) } : {}),
      kind: entry.kind,
      kindSource: entry.kindSource ?? (entry.kind === 'opening_balance' && entry.amountCents > 0
        ? 'legacy_ambiguous' : undefined),
      note:
        entry.note ||
        (entry.kind === 'opening_balance' ? 'Saldo inicial' : undefined),
    }))
}

function ensureAccounts(
  stored: CreditCardAccount[],
  entries: CreditCardEntry[],
  settings: CreditCardSettings,
): CreditCardAccount[] {
  const accounts = stored.map(normalizeCardAccount)
  const names = new Set(accounts.map((account) => normalizeText(account.name)))
  const accountIds = new Set(accounts.map((account) => account.id))
  const dueDay = Number(settings.paymentDate.match(/\d{1,2}/)?.[0] ?? 5)
  for (const entry of entries) {
    if (entry.accountId && accountIds.has(entry.accountId)) continue
    if (names.has(normalizeText(entry.cardName))) continue
    accounts.push(
      normalizeCardAccount({
        id: `migrated-card-${normalizeText(entry.cardName).replace(/[^a-z0-9]+/g, '-')}`,
        name: entry.cardName,
        closingDay: 30,
        dueDay,
        limit: 0,
      }),
    )
    names.add(normalizeText(entry.cardName))
  }
  return accounts
}

function forecastTermsToBackup(terms: ExpectedEventTerms): ForecastTermsV9 {
  const { amount, ...rest } = terms
  return { ...rest, amountCents: toCents(amount) }
}
function forecastTermsFromBackup(terms: ForecastTermsV9): ExpectedEventTerms {
  const { amountCents, ...rest } = terms
  return { ...rest, amount: fromCents(amountCents) }
}

function snapshotToClosure(raw: Partial<MonthlySnapshot>): CycleClosureV7 {
  const snapshot = normalizeSnapshot(raw)
  const employerKnown = snapshot.employerInvestmentKnown
  return {
    id: snapshot.id,
    month: snapshot.month,
    closedAt: normalizePersistedInstant(snapshot.closedAt),
    planningTemplateId: snapshot.scenarioId,
    planningTemplateNameAtClose: snapshot.scenarioName,
    plan: {
      availableForBudgetCents: toCents(snapshot.availableForBudget),
      costsCents: toCents(snapshot.costsPlanned),
      wantsCents: toCents(snapshot.wantsPlanned),
      personalInvestmentCents: toCents(snapshot.investedPlanned),
      cardCents: toCents(snapshot.cardPlanned),
    },
    cash: {
      paycheckCents: toCents(snapshot.paycheckInAccount),
      thirdPartyAdvancedCents: toCents(snapshot.thirdPartyAdvanced ?? 0),
      reimbursementsReceivedCents: toCents(snapshot.reimbursementsReceived ?? 0),
      extraIncomeCents: toCents(snapshot.extraIncome),
      extraIncomeEntries: snapshot.extraIncomeEntries.map((entry) => ({
        id: entry.id,
        name: entry.name,
        amountCents: toCents(entry.amount),
        sourceForecastEventId: entry.sourceEventId,
        sourceOccurrenceId: entry.sourceOccurrenceId,
        occurredAt: entry.occurredAt,
      })),
      extraExpenseCents: toCents(snapshot.extraExpense),
      extraExpenseEntries: snapshot.extraExpenseEntries.map((entry) => ({
        id: entry.id,
        name: entry.name,
        amountCents: toCents(entry.amount),
        sourceForecastEventId: entry.sourceEventId,
        sourceOccurrenceId: entry.sourceOccurrenceId,
        occurredAt: entry.occurredAt,
      })),
      costsCents: toCents(snapshot.costs),
      wantsCents: toCents(snapshot.wants),
      leftoverCents: toCents(snapshot.cashLeftover),
    },
    investments: {
      payrollPersonalCents: toCents(snapshot.payrollInvested),
      employerCents: employerKnown ? toCents(snapshot.employerInvested) : null,
      directAtCloseCents: toCents(snapshot.directInvestedAtClose),
      openingBalanceCents: toCents(snapshot.openingBalance),
    },
    balanceSheetMark: {
      financialAssetsCents: toCents(snapshot.grossAssets),
      physicalAssetsCents: toCents(snapshot.physicalAssets),
      liabilitiesCents: toCents(snapshot.liabilities),
      securedLiabilitiesCents: toCents(snapshot.securedLiabilities),
      emergencyFundCents: toCents(snapshot.emergencyFund),
    },
    costByCategoryCents: Object.fromEntries(
      Object.entries(snapshot.costsByCategory).map(([key, value]) => [key, toCents(value)]),
    ) as Partial<Record<CostCategory, MoneyCents>>,
    wantAllocations: snapshot.wantAllocations.map((item) => ({
      id: item.id,
      name: item.name,
      plannedCents: toCents(item.planned),
      actualCents: toCents(item.actual),
      paidWith: item.paidWith === 'card' ? 'card' : 'account',
    })),
    card: {
      personalTotalCents: toCents(snapshot.cardPersonalTotal),
      personalByAreaCents: Object.fromEntries(
        Object.entries(snapshot.cardByArea).map(([key, value]) => [key, toCents(value)]),
      ) as Partial<Record<BudgetArea, MoneyCents>>,
    },
    note: snapshot.note,
    corrections: snapshot.corrections,
    planEstimated: snapshot.planEstimated,
    investmentPlanCaptured: snapshot.investmentPlanCaptured,
  }
}

function closureToSnapshot(closure: CycleClosureV7): MonthlySnapshot {
  const availableForBudget = fromCents(closure.plan.availableForBudgetCents)
  const extraIncome = fromCents(closure.cash.extraIncomeCents)
  const extraExpense = fromCents(closure.cash.extraExpenseCents)
  const costs = fromCents(closure.cash.costsCents)
  const wants = fromCents(closure.cash.wantsCents)
  const payrollInvested = fromCents(closure.investments.payrollPersonalCents)
  const directInvestedAtClose = fromCents(closure.investments.directAtCloseCents)
  const invested = payrollInvested + directInvestedAtClose
  return normalizeSnapshot({
    id: closure.id,
    month: closure.month,
    closedAt: closure.closedAt,
    scenarioId: closure.planningTemplateId,
    scenarioName: closure.planningTemplateNameAtClose,
    availableForBudget,
    paycheckInAccount: fromCents(closure.cash.paycheckCents),
    extraIncome,
    thirdPartyAdvanced: fromCents(closure.cash.thirdPartyAdvancedCents ?? 0),
    reimbursementsReceived: fromCents(closure.cash.reimbursementsReceivedCents ?? 0),
    extraIncomeEntries: closure.cash.extraIncomeEntries.map((entry) => ({
      id: entry.id,
      name: entry.name,
      amount: fromCents(entry.amountCents),
      sourceEventId: entry.sourceForecastEventId,
      sourceOccurrenceId: entry.sourceOccurrenceId,
      occurredAt: entry.occurredAt,
    })),
    extraExpense,
    extraExpenseEntries: closure.cash.extraExpenseEntries.map((entry) => ({
      id: entry.id,
      name: entry.name,
      amount: fromCents(entry.amountCents),
      sourceEventId: entry.sourceForecastEventId,
      sourceOccurrenceId: entry.sourceOccurrenceId,
      occurredAt: entry.occurredAt,
    })),
    costs,
    costsPlanned: fromCents(closure.plan.costsCents),
    wants,
    wantsPlanned: fromCents(closure.plan.wantsCents),
    wantAllocations: closure.wantAllocations.map((item) => ({
      id: item.id,
      name: item.name,
      planned: fromCents(item.plannedCents),
      actual: fromCents(item.actualCents),
      paidWith: item.paidWith,
      includedInCardPlan: false,
    })),
    payrollInvested,
    employerInvested: fromCents(closure.investments.employerCents),
    employerInvestmentKnown: closure.investments.employerCents !== null,
    directInvestedAtClose,
    openingBalance: fromCents(closure.investments.openingBalanceCents),
    investmentProjectionVersion: 1,
    invested,
    investmentPlanCaptured: closure.investmentPlanCaptured ?? true,
    investedPlanned: fromCents(closure.plan.personalInvestmentCents),
    balance:
      fromCents(closure.cash.paycheckCents) + extraIncome + fromCents(closure.cash.reimbursementsReceivedCents ?? 0) - fromCents(closure.cash.thirdPartyAdvancedCents ?? 0) - extraExpense - costs - wants - directInvestedAtClose,
    savingsRate: availableForBudget + extraIncome > 0 ? (invested / (availableForBudget + extraIncome)) * 100 : 0,
    costsByCategory: Object.fromEntries(
      Object.entries(closure.costByCategoryCents).map(([key, value]) => [key, fromCents(value)]),
    ),
    grossAssets: fromCents(closure.balanceSheetMark.financialAssetsCents),
    physicalAssets: fromCents(closure.balanceSheetMark.physicalAssetsCents),
    liabilities: fromCents(closure.balanceSheetMark.liabilitiesCents),
    securedLiabilities: fromCents(closure.balanceSheetMark.securedLiabilitiesCents),
    netWorth:
      fromCents(closure.balanceSheetMark.financialAssetsCents) +
      fromCents(closure.balanceSheetMark.physicalAssetsCents) -
      fromCents(closure.balanceSheetMark.liabilitiesCents),
    emergencyFund: fromCents(closure.balanceSheetMark.emergencyFundCents),
    cardPersonalTotal: fromCents(closure.card.personalTotalCents),
    cardPlanned: fromCents(closure.plan.cardCents),
    cardByArea: Object.fromEntries(
      Object.entries(closure.card.personalByAreaCents).map(([key, value]) => [key, fromCents(value)]),
    ),
    cashLeftover: fromCents(closure.cash.leftoverCents),
    note: closure.note,
    corrections: closure.corrections,
    planEstimated: closure.planEstimated,
  })
}

function scenarioToTemplate(scenario: FinanceScenario): PlanningTemplateV7 {
  return {
    id: scenario.id, name: scenario.name,
    createdAt: normalizePersistedInstant(scenario.createdAt),
    updatedAt: normalizePersistedInstant(scenario.updatedAt),
    salaryCents: toCents(scenario.salaryNet), salaryInputMode: scenario.salaryInputMode,
    investmentTargetCents: scenario.plannedInvestmentAmount == null ? null :
      toCents(scenario.plannedInvestmentAmount),
    costs: scenario.costs.map((cost) => ({
      id: cost.id, name: cost.name, amountCents: toCents(cost.value), category: cost.category,
      sharedAmountCents: cost.sharedAmount === undefined ? undefined : toCents(cost.sharedAmount),
      sharedWith: cost.sharedWith, paidWith: cost.paidWith === 'card' ? 'card' : 'account',
      archivedAt: cost.archivedAt,
    })),
    wants: scenario.wants.map((want) => ({
      id: want.id, name: want.name, plannedAmountCents: toCents(want.plannedAmount),
      kind: want.kind,
      paidWith: want.paidWith === 'account' ? 'account' : 'card',
      includedInCardPlan: want.includedInCardPlan, archivedAt: want.archivedAt,
    })),
    payrollDeductions: scenario.deductions.map((deduction) => ({
      id: deduction.id, name: deduction.name, amountCents: toCents(deduction.value),
      type: deduction.type, employerContributionCents: toCents(deduction.employerContribution),
      linkedHoldingId: deduction.linkedHoldingId,
    })),
    budgetModel: { selectedId: scenario.selectedModelId, customPercentages: {
      needs: scenario.customModel.n, wants: scenario.customModel.d,
      investments: scenario.customModel.i,
    } },
    investmentAllocation: scenario.diversification,
    contributionDestinations: scenario.contributionDestinations?.map(({ type, id, amount }) => ({ type, id, amountCents: toCents(amount) })),
  }
}

export function repositoryToBackupV7(
  document: RepositoryDocument,
  exportedAt = new Date().toISOString(),
): FinTanoBackupV7 {
  const activeCycle = normalizeActiveCycle(collection(document, 'activeCycle', undefined))
  const scenarios = collection<FinanceScenario[]>(document, 'scenarios', []).map(normalizeScenario)
  const activeScenarioId = collection(document, 'activeScenarioId', scenarios[0]?.id ?? '')
  const actuals = collection<MonthlyActuals[]>(document, 'actuals', []).map(normalizeActuals)
  const settings = normalizeCreditCardSettings(
    collection<CreditCardSettings>(document, 'cardSettings', {
      paymentDate: '05/01',
      personalSpendingLimit: 0,
      currentDueMonth: activeCycle.month,
    }),
  )
  const currentDueMonth = settings.currentDueMonth ?? inferDueMonthFromPaymentDate(settings.paymentDate)
  const entries = collection<CreditCardEntry[]>(document, 'cardEntries', []).map(
    normalizeCreditCardEntry,
  )
  const accounts = ensureAccounts(
    collection<CreditCardAccount[]>(document, 'cardAccounts', []),
    entries,
    settings,
  )
  const accountByName = new Map(accounts.map((account) => [normalizeText(account.name), account]))
  const emergency = normalizeEmergencyFund(
    collection<EmergencyFundState>(document, 'emergencyFund', {
      current: 0,
      targetMonths: 6,
      transactions: [],
    }),
  )
  const storedHoldings = collection<FinancialHolding[]>(document, 'investmentHoldings', []).map(
    normalizeHolding,
  valueForeignHolding,
  )
  let legacyReserveId = 'legacy-reserve'
  while (storedHoldings.some((holding) => holding.id === legacyReserveId)) legacyReserveId += '-copy'
  // Instalações antigas ainda podem ter a reserva no bucket anterior ao primeiro render.
  // A exportação também precisa preservá-la antes que o effect de migração execute.
  const holdings = emergency.current > 0 && !storedHoldings.some((holding) => holdingPurpose(holding) === 'emergency_fund')
    ? [...storedHoldings, normalizeHolding({
      id: legacyReserveId,
      name: 'Reserva migrada', assetClassId: 'renda-fixa', purpose: 'emergency_fund',
      marketValue: emergency.current, transactions: emergency.transactions,
    })]
    : storedHoldings
  const goals = collection<FinancialGoal[]>(document, 'goals', []).map((goal, index) =>
    normalizeGoal(goal, index),
  )
  const debts = collection<Debt[]>(document, 'debts', []).map(normalizeDebt)
  const fallbackMonth = activeCycle.month
  const ledgerEntries = [
    ...holdings.flatMap((holding) =>
      ledgerToV7('holding', holding.id, holding.transactions, fallbackMonth),
    ),
    ...goals.flatMap((goal) => ledgerToV7('goal', goal.id, goal.transactions, fallbackMonth)),
    ...debts.flatMap((debt) => ledgerToV7('debt', debt.id, debt.transactions, fallbackMonth)),
  ]
  const closures = collection<Partial<MonthlySnapshot>[]>(document, 'history', []).map(
    snapshotToClosure,
  )
  const cyclePlans: CyclePlanV7[] = closures.map((closure) => ({
    id: `cycle-plan-${closure.month}`,
    month: closure.month,
    planningTemplateId: closure.planningTemplateId,
    status: 'closed',
    capturedAt: closure.closedAt,
    totals: { ...closure.plan },
  }))
  if (!cyclePlans.some((plan) => plan.month === activeCycle.month)) {
    const activeScenario = scenarios.find((scenario) => scenario.id === activeScenarioId)
    if (activeScenario) {
      const metrics = calculateScenario(activeScenario, emergency)
      cyclePlans.push({
        id: `cycle-plan-${activeCycle.month}`,
        month: activeCycle.month,
        planningTemplateId: activeScenario.id,
        status: 'open',
        capturedAt: exportedAt,
        totals: {
          availableForBudgetCents: toCents(metrics.availableForBudget),
          costsCents: toCents(metrics.totalCosts),
          wantsCents: toCents(metrics.totalWantsAmount),
          personalInvestmentCents: toCents(metrics.totalPlannedInvestment),
          cardCents: toCents(metrics.plannedOnCard),
        },
      })
    }
  }

  return {
    app: 'fintano',
    schemaVersion: REPOSITORY_SCHEMA_VERSION,
    exportedAt,
    currency: 'BRL',
    timezone: 'America/Sao_Paulo',
    profile: {
      activeCycle,
      activePlanningTemplateId: activeScenarioId,
    },
    planning: {
      templates: scenarios.map(scenarioToTemplate),
      cycles: cyclePlans,
    },
    actuals: {
      cycles: actuals.map((cycle) => ({
        month: cycle.month,
        ...(cycle.payrollPensionLegacy ? { payrollPensionLegacy: true } : {}),
        ...(cycle.paycheck ? { paycheck: { amountCents: toCents(cycle.paycheck.amount),
          payrollInvestmentCents: toCents(cycle.paycheck.payrollInvestment),
          employerInvestmentCents: toCents(cycle.paycheck.employerInvestment),
          ...(cycle.paycheck.pensionAllocations ? { pensionAllocations: cycle.paycheck.pensionAllocations.map((row) => ({
            holdingId: row.holdingId, personalWeightCents: toCents(row.personalWeight), employerWeightCents: toCents(row.employerWeight),
          })) } : {}),
          origin: cycle.paycheck.origin } } : {}),
        costPayments: Object.entries(cycle.costs).map(([planItemId, amount]) => ({
          planItemId,
          amountCents: toCents(amount),
          origin: cycle.costOrigins?.[planItemId] ?? 'manual',
          ...(cycle.costAdjustments?.[planItemId]?.length ? { adjustments:
            cycle.costAdjustments[planItemId].map(({ id, delta, recordedAt }) => ({ id, deltaCents: toCents(delta), recordedAt })),
          } : {}),
        })),
        wantPayments: Object.entries(cycle.wants).map(([planItemId, amount]) => ({
          planItemId,
          amountCents: toCents(amount),
          origin: cycle.wantOrigins?.[planItemId] ?? 'manual',
        })),
        cashMovements: [
          ...cycle.extraIncome.map((entry) => ({
            id: entry.id,
            kind: 'income' as const,
            name: entry.name,
            amountCents: toCents(entry.amount),
            sourceForecastEventId: entry.sourceEventId,
            sourceOccurrenceId: entry.sourceOccurrenceId,
            occurredAt: entry.occurredAt,
          })),
          ...cycle.extraExpenses.map((entry) => ({
            id: entry.id,
            kind: 'expense' as const,
            name: entry.name,
            amountCents: toCents(entry.amount),
            sourceForecastEventId: entry.sourceEventId,
            sourceOccurrenceId: entry.sourceOccurrenceId,
            occurredAt: entry.occurredAt,
          })),
        ],
      })),
    },
    cards: {
      currentDueMonth,
      personalSpendingLimitCents: toCents(settings.personalSpendingLimit),
      accounts: accounts.map<CardAccountV7>((account) => ({
        id: account.id,
        name: account.name,
        currentDueMonth: account.currentDueMonth ?? currentDueMonth,
        confirmedEmptyDueMonths: account.confirmedEmptyDueMonths,
        dueMonthOffset: account.dueMonthOffset,
        calendarCorrections: account.calendarCorrections,
        closingDay: account.closingDay,
        dueDay: account.dueDay,
        limitCents: toCents(account.limit),
      })),
      charges: entries.map((entry) => {
        const account = accounts.find((item) => item.id === entry.accountId) ?? accountByName.get(normalizeText(entry.cardName)) ?? accounts[0]
        const dueMonth = entry.dueMonth ?? (entry.cycle === 'current' ? account?.currentDueMonth ?? currentDueMonth : addMonths(account?.currentDueMonth ?? currentDueMonth, 1))
        return {
          id: entry.id,
          accountId: account?.id ?? '',
          description: entry.description,
          purchaseDate: entry.purchaseDate,
          spendingMonth: validMonth(
            (entry as CreditCardEntry & { spendingMonth?: string }).spendingMonth,
            cardEntrySpendingMonth(entry, currentDueMonth),
          ),
          dueMonth,
          amountCents: toCents(entry.amount),
          personalAmountCents: toCents(entry.personalAmount),
          remainingAmountCents: toCents(entry.remainingAmount),
          budgetArea: entry.budgetArea,
          ownerName: entry.ownerName || undefined,
          ownerNote: entry.ownerNote || undefined,
          installmentNumber: entry.installmentCurrent,
          installmentCount: entry.installmentTotal,
          recurring: entry.isRecurring,
          prepaid: entry.isPrepaid,
          reserved: entry.isReserved,
          generatedFromChargeId: entry.sourceEntryId,
          entryType: entry.entryType,
          creditSource: entry.creditSource,
          cashCycleMonth: entry.cashCycleMonth,
          originCreditId: entry.originCreditId,
          sourceForecastOccurrenceId: entry.sourceForecastOccurrenceId,
        }
      }),
      statements: normalizePaidInvoiceSnapshots(
        collection<PaidInvoiceSnapshot[]>(document, 'cardPaidInvoices', []),
      ).map((statement) => ({
        id: statement.id ?? `statement-${statement.dueMonth}`,
        accountId: statement.accountId ?? null,
        dueMonth: statement.dueMonth,
        totalCents: statement.total === null ? null : toCents(statement.total),
        personalTotalCents: toCents(statement.personalTotal),
        paidAt: normalizePersistedInstant(statement.paidAt),
        identification: statement.identification && {
          recordedAt: statement.identification.recordedAt, reason: statement.identification.reason,
          cards: statement.identification.cards.map((row) => ({ accountId: row.accountId,
            totalCents: toCents(row.total), personalTotalCents: toCents(row.personalTotal),
            others: row.others.map((person) => ({ name: person.name, amountCents: toCents(person.amount) })) })),
        },
        calendarAdjustments: statement.calendarAdjustments?.map(({ totalDelta, personalDelta, referenceTotal, referencePersonalTotal, ...row }) => ({ ...row, totalDeltaCents: toCents(totalDelta), personalDeltaCents: toCents(personalDelta), referenceTotalCents: toCents(referenceTotal), referencePersonalTotalCents: toCents(referencePersonalTotal) })),
        charges: statement.entries?.map((entry) => ({
          id: entry.id,
          accountId: entry.accountId ?? statement.accountId ?? '',
          description: entry.description,
          purchaseDate: entry.purchaseDate,
          spendingMonth: cardEntrySpendingMonth(entry, statement.dueMonth),
          dueMonth: entry.dueMonth ?? statement.dueMonth,
          amountCents: toCents(entry.amount), personalAmountCents: toCents(entry.personalAmount),
          remainingAmountCents: toCents(entry.remainingAmount), budgetArea: entry.budgetArea,
          ownerName: entry.ownerName, ownerNote: entry.ownerNote,
          installmentNumber: entry.installmentCurrent, installmentCount: entry.installmentTotal,
          recurring: entry.isRecurring, prepaid: entry.isPrepaid, reserved: entry.isReserved, generatedFromChargeId: entry.sourceEntryId,
          entryType: entry.entryType, creditSource: entry.creditSource, cashCycleMonth: entry.cashCycleMonth,
          originCreditId: entry.originCreditId, sourceForecastOccurrenceId: entry.sourceForecastOccurrenceId,
        })),
        forecastOccurrences: statement.forecastOccurrences?.map((item) => ({ id: item.id, amountCents: toCents(item.amount) })),
        credits: statement.credits?.map((credit) => ({
          id: credit.id,
          accountId: credit.accountId ?? accountByName.get(normalizeText(credit.cardName))?.id ?? accounts[0]?.id ?? '',
          description: credit.description,
          date: credit.purchaseDate,
          amountCents: toCents(credit.amount),
          source: credit.source,
          cashCycleMonth: credit.cashCycleMonth,
          originCreditId: credit.originCreditId,
        })),
        spending: statement.spending.map((row) => ({
          month: row.spendingMonth,
          spentPersonalCents: toCents(row.spentPersonalTotal),
          duePersonalCents: toCents(row.duePersonalTotal),
          personalByAreaCents: areaMapToCents(row.personalByArea),
          unclassifiedPersonalCents: toCents(row.unclassifiedPersonal),
        })),
      })),
    },
    investments: {
      reserveTargetMonths: emergency.targetMonths,
      classes: collection<InvestmentAssetClass[]>(
        document,
        'investmentClasses',
        DEFAULT_INVESTMENT_CLASSES,
      ).map((item, index) => normalizeAssetClass(item, index)),
      holdings: holdings.map((holding) => ({
        id: holding.id,
        name: holding.name,
        assetClassId: holding.assetClassId,
        institution: holding.institution,
        valuationDate: holding.valuationDate,
        purpose: holdingPurpose(holding),
        benchmark: holding.benchmark,
        liquidity: holding.liquidity,
        ...(holding.pension ? { pension: {
          ...(holding.pension.employerBalance !== undefined ? { employerBalanceCents: toCents(holding.pension.employerBalance) } : {}),
          ...(holding.pension.employerRestrictedBalance !== undefined ? { employerRestrictedBalanceCents: toCents(holding.pension.employerRestrictedBalance) } : {}),
        } } : {}),
        archivedAt: holding.archivedAt,
      })),
      valuations: holdings.map((holding) => ({
        id: `valuation-${holding.id}-${exportedAt}`,
        holdingId: holding.id,
        asOf: exportedAt,
        valueCents: toCents(holding.marketValue),
        source: 'current_position' as const,
      })),
      ledgerEntries,
    },
    balanceSheet: {
      assets: collection<Asset[]>(document, 'assets', []).map(normalizeAsset).map((asset) => ({
        id: asset.id,
        name: asset.name,
        kind: asset.kind,
        currentValueCents: toCents(asset.value),
        valuationDate: asset.valuationDate,
        annualAppreciationPct: asset.annualAppreciationPct,
        rentEquivalentCents:
          asset.rentEquivalent === undefined ? undefined : toCents(asset.rentEquivalent),
        createdAt: normalizePersistedInstant(asset.createdAt),
        note: asset.note,
        archivedAt: asset.archivedAt,
      })),
      debts: debts.map((debt) => ({
        id: debt.id,
        name: debt.name,
        kind: debt.kind,
        currentBalanceCents: toCents(debt.balance),
        valuationDate: debt.valuationDate,
        monthlyRatePct: debt.monthlyRatePct,
        installmentCents: toCents(debt.installment),
        remainingInstallments: debt.remainingInstallments,
        linkedPlanCostId: debt.linkedCostId,
        linkedAssetId: debt.linkedAssetId,
        createdAt: normalizePersistedInstant(debt.createdAt),
        settledAt: debt.settledAt ? normalizePersistedInstant(debt.settledAt) : undefined,
        archivedAt: debt.archivedAt,
      })),
    },
    goals: goals.map((goal) => ({
      id: goal.id,
      name: goal.name,
      groupName: goal.groupName,
      targetAmountCents: toCents(goal.targetAmount),
      currency: goal.currency,
      marginPct: goal.marginPct,
      targetMonth: goal.targetMonth,
      color: goal.color,
      createdAt: normalizePersistedInstant(goal.createdAt),
      completedAt: goal.completedAt ? normalizePersistedInstant(goal.completedAt) : undefined,
      archivedAt: goal.archivedAt,
      kind: goal.kind === 'tracking' ? 'tracking' : 'funding',
      includes: (goal.includes ?? []).map((item) => ({
        type: item.type,
        id: item.id,
        amountCents: item.amount === undefined ? undefined : toCents(item.amount),
        foreignAmount: item.foreignAmount,
        foreignCurrency: item.foreignCurrency,
      })),
    })),
    forecast: {
      events: collection<ExpectedEvent[]>(document, 'forecastEvents', [])
        .map(normalizeExpectedEvent)
        .map((event) => ({
          id: event.id,
          name: event.name,
          kind: event.kind,
          amountCents: toCents(event.amount),
          month: event.month,
          date: event.date,
          recurrence: event.recurrence,
          groupId: event.groupId,
          cashTreatment: event.cashTreatment,
          cardDueMonth: event.cardDueMonth,
          confirmed: event.confirmed,
          cancelled: event.cancelled,
          planLink: event.planLink,
          futureChanges: event.futureChanges && Object.fromEntries(Object.entries(event.futureChanges).map(([month, terms]) => [month, forecastTermsToBackup(terms)])),
          occurrenceOverrides: event.occurrenceOverrides && Object.fromEntries(
            Object.entries(event.occurrenceOverrides).map(([month, override]) => [month, {
              date: override.date, month: override.month,
              amountCents: override.amount === undefined ? undefined : toCents(override.amount),
              cancelled: override.cancelled,
              realizedAmountCents: override.realizedAmount === undefined ? undefined : toCents(override.realizedAmount),
              realizedAt: override.realizedAt,
              terms: override.terms && forecastTermsToBackup(override.terms),
              links: override.links,
              goalAllocations: override.goalAllocations?.map((item) => ({ goalId: item.goalId, amountCents: toCents(item.amount) })),
            }]),
          ),
          savedPct: event.savedPct,
          goalId: event.goalId,
          note: event.note,
          createdAt: normalizePersistedInstant(event.createdAt),
        })),
      assumptions: (() => {
        const assumptions = normalizeAssumptions(
          collection<ForecastAssumptions>(document, 'forecastAssumptions', DEFAULT_ASSUMPTIONS),
        )
        return {
          monthlyContributionCents:
            assumptions.monthlyContribution === null
              ? null
              : toCents(assumptions.monthlyContribution),
          annualReturnPct: assumptions.annualReturnPct,
          inflationPct: assumptions.inflationPct,
          showInRealTerms: assumptions.showInRealTerms,
          includeLeftover: assumptions.includeLeftover,
          reinvestFreedInstallments: assumptions.reinvestFreedInstallments,
          horizonMonths: assumptions.horizonMonths,
        }
      })(),
    },
    history: {
      closures,
    },
  }
}

function templateToScenario(template: PlanningTemplateV7): FinanceScenario {
  return normalizeScenario({
      id: template.id,
      name: template.name,
      createdAt: template.createdAt,
      updatedAt: template.updatedAt,
      salaryNet: fromCents(template.salaryCents),
      salaryInputMode: template.salaryInputMode,
      plannedInvestmentAmount: template.investmentTargetCents == null ? null :
        fromCents(template.investmentTargetCents),
      costs: template.costs.map((cost) => ({
        id: cost.id,
        name: cost.name,
        value: fromCents(cost.amountCents),
        category: cost.category,
        sharedAmount:
          cost.sharedAmountCents === undefined ? undefined : fromCents(cost.sharedAmountCents),
        sharedWith: cost.sharedWith,
        paidWith: cost.paidWith,
        archivedAt: cost.archivedAt,
      })),
      wants: template.wants.map((want) => ({
        id: want.id,
        name: want.name,
        kind: want.kind,
        plannedAmount: fromCents(want.plannedAmountCents),
        paidWith: want.paidWith,
        includedInCardPlan: want.includedInCardPlan,
        archivedAt: want.archivedAt,
      })),
      deductions: template.payrollDeductions.map((deduction) => ({
        id: deduction.id,
        name: deduction.name,
        value: fromCents(deduction.amountCents),
        type: deduction.type,
        employerContribution: fromCents(deduction.employerContributionCents),
        linkedHoldingId: deduction.linkedHoldingId,
      })),
      selectedModelId: template.budgetModel.selectedId,
      customModel: {
        n: template.budgetModel.customPercentages.needs,
        d: template.budgetModel.customPercentages.wants,
        i: template.budgetModel.customPercentages.investments,
      },
      diversification: template.investmentAllocation,
      contributionDestinations: template.contributionDestinations?.map(({ type, id, amountCents }) => ({ type, id, amount: fromCents(amountCents) })),
    })
}

export function backupV7ToRepository(backup: FinTanoBackupV7): RepositoryDocument {
  const accounts: CreditCardAccount[] = backup.cards.accounts.map((account) => ({
    id: account.id,
    name: account.name,
    currentDueMonth: account.currentDueMonth ?? backup.cards.currentDueMonth,
    confirmedEmptyDueMonths: account.confirmedEmptyDueMonths,
    dueMonthOffset: account.dueMonthOffset,
    calendarCorrections: account.calendarCorrections,
    closingDay: account.closingDay,
    dueDay: account.dueDay,
    limit: fromCents(account.limitCents),
  }))
  const accountById = new Map(accounts.map((account) => [account.id, account]))
  const scenarios: FinanceScenario[] = backup.planning.templates.map(templateToScenario)
  const actuals: MonthlyActuals[] = backup.actuals.cycles.map((cycle) => ({
    month: cycle.month,
    ...(cycle.payrollPensionLegacy ? { payrollPensionLegacy: true } : {}),
    ...(cycle.paycheck ? { paycheck: { amount: fromCents(cycle.paycheck.amountCents),
      payrollInvestment: fromCents(cycle.paycheck.payrollInvestmentCents),
      employerInvestment: fromCents(cycle.paycheck.employerInvestmentCents),
      ...(cycle.paycheck.pensionAllocations ? { pensionAllocations: cycle.paycheck.pensionAllocations.map((row) => ({
        holdingId: row.holdingId, personalWeight: fromCents(row.personalWeightCents), employerWeight: fromCents(row.employerWeightCents),
      })) } : {}),
      origin: cycle.paycheck.origin ?? 'manual' } } : {}),
    costs: Object.fromEntries(
      cycle.costPayments.map((item) => [item.planItemId, fromCents(item.amountCents)]),
    ),
    costOrigins: Object.fromEntries(cycle.costPayments.map((item) =>
      [item.planItemId, item.origin ?? 'manual'])),
    costAdjustments: Object.fromEntries(cycle.costPayments.filter((item) => item.adjustments?.length)
      .map((item) => [item.planItemId, item.adjustments!.map(({ id, deltaCents, recordedAt }) =>
        ({ id, delta: fromCents(deltaCents), recordedAt }))])),
    wants: Object.fromEntries(
      cycle.wantPayments.map((item) => [item.planItemId, fromCents(item.amountCents)]),
    ),
    wantOrigins: Object.fromEntries(cycle.wantPayments.map((item) =>
      [item.planItemId, item.origin ?? 'manual'])),
    extraIncome: cycle.cashMovements
      .filter((item) => item.kind === 'income')
      .map((item) => ({
        id: item.id,
        name: item.name,
        amount: fromCents(item.amountCents),
        sourceEventId: item.sourceForecastEventId,
        sourceOccurrenceId: item.sourceOccurrenceId,
        occurredAt: item.occurredAt,
      })),
    extraExpenses: cycle.cashMovements
      .filter((item) => item.kind === 'expense')
      .map((item) => ({
        id: item.id,
        name: item.name,
        amount: fromCents(item.amountCents),
        sourceEventId: item.sourceForecastEventId,
        sourceOccurrenceId: item.sourceOccurrenceId,
        occurredAt: item.occurredAt,
      })),
  }))
  const latestValuationByHolding = new Map<string, (typeof backup.investments.valuations)[number]>()
  for (const valuation of backup.investments.valuations) {
    const current = latestValuationByHolding.get(valuation.holdingId)
    if (!current || valuation.asOf > current.asOf) {
      latestValuationByHolding.set(valuation.holdingId, valuation)
    }
  }
  const holdings: FinancialHolding[] = backup.investments.holdings.map((holding) => ({
    id: holding.id,
    name: holding.name,
    assetClassId: holding.assetClassId,
    institution: holding.institution,
    fx: holding.fx,
    marketValue: fromCents(latestValuationByHolding.get(holding.id)?.valueCents),
    valuationDate: holding.valuationDate,
    transactions: ledgerFromV7(backup.investments.ledgerEntries, 'holding', holding.id),
    purpose: holding.purpose,
    benchmark: holding.benchmark,
    liquidity: holding.liquidity,
    ...(holding.pension ? { pension: {
      ...(holding.pension.employerBalanceCents !== undefined ? { employerBalance: fromCents(holding.pension.employerBalanceCents) } : {}),
      ...(holding.pension.employerRestrictedBalanceCents !== undefined ? { employerRestrictedBalance: fromCents(holding.pension.employerRestrictedBalanceCents) } : {}),
    } } : {}),
    archivedAt: holding.archivedAt,
  }))
  const goals: FinancialGoal[] = backup.goals.map((goal) => ({
    id: goal.id,
    name: goal.name,
    groupName: goal.groupName,
    targetAmount: fromCents(goal.targetAmountCents),
    currency: goal.currency,
    marginPct: goal.marginPct,
    targetMonth: goal.targetMonth,
    color: goal.color,
    transactions: ledgerFromV7(backup.investments.ledgerEntries, 'goal', goal.id),
    createdAt: goal.createdAt,
    completedAt: goal.completedAt,
    archivedAt: goal.archivedAt,
    kind: goal.kind,
    includes: goal.includes.map((item) => ({
      type: item.type,
      id: item.id,
      amount: item.amountCents === undefined ? undefined : fromCents(item.amountCents),
      foreignAmount: item.foreignAmount,
      foreignCurrency: item.foreignCurrency,
    })),
  }))
  const debts: Debt[] = backup.balanceSheet.debts.map((debt) => ({
    id: debt.id,
    name: debt.name,
    kind: debt.kind,
    balance: fromCents(debt.currentBalanceCents),
    valuationDate: debt.valuationDate,
    monthlyRatePct: debt.monthlyRatePct,
    installment: fromCents(debt.installmentCents),
    remainingInstallments: debt.remainingInstallments,
    linkedCostId: debt.linkedPlanCostId,
    linkedAssetId: debt.linkedAssetId,
    archivedAt: debt.archivedAt,
    transactions: ledgerFromV7(backup.investments.ledgerEntries, 'debt', debt.id),
    createdAt: debt.createdAt,
    settledAt: debt.settledAt,
  }))
  const firstDueDay = accounts[0]?.dueDay || backup.profile.activeCycle.cardDueHintDay
  const paymentDate = `${String(firstDueDay).padStart(2, '0')}/${backup.cards.currentDueMonth.slice(5)}`
  const cardEntries: CreditCardEntry[] = backup.cards.charges.map((charge) => {
    const account = accountById.get(charge.accountId)
    const cycle = charge.dueMonth === (account?.currentDueMonth ?? backup.cards.currentDueMonth) ? 'current' : 'next'
    return {
      id: charge.id,
      cycle,
      accountId: charge.accountId,
      dueMonth: charge.dueMonth,
      description: charge.description,
      purchaseDate: charge.purchaseDate,
      cardName: account?.name ?? 'Cartão',
      amount: fromCents(charge.amountCents),
      personalAmount: fromCents(charge.personalAmountCents),
      remainingAmount: fromCents(charge.remainingAmountCents),
      budgetArea: charge.budgetArea,
      ownerName: charge.ownerName,
      ownerNote: charge.ownerNote,
      installmentCurrent: charge.installmentNumber,
      installmentTotal: charge.installmentCount,
      isRecurring: charge.recurring,
      isPrepaid: charge.prepaid,
      isReserved: charge.reserved,
      autoGenerated: charge.generatedFromChargeId ? true : undefined,
      sourceEntryId: charge.generatedFromChargeId,
      entryType: charge.entryType,
      creditSource: charge.creditSource,
      cashCycleMonth: charge.cashCycleMonth,
      originCreditId: charge.originCreditId,
      sourceForecastOccurrenceId: charge.sourceForecastOccurrenceId,
      spendingMonth: charge.spendingMonth,
    } as CreditCardEntry
  })

  return {
    schemaVersion: REPOSITORY_SCHEMA_VERSION,
    updatedAt: new Date().toISOString(),
    collections: {
      activeCycle: backup.profile.activeCycle,
      activeScenarioId: backup.profile.activePlanningTemplateId,
      scenarios,
      actuals,
      assets: backup.balanceSheet.assets.map<Asset>((asset) => ({
        id: asset.id,
        name: asset.name,
        kind: asset.kind,
        value: fromCents(asset.currentValueCents),
        valuationDate: asset.valuationDate,
        annualAppreciationPct: asset.annualAppreciationPct,
        rentEquivalent:
          asset.rentEquivalentCents === undefined
            ? undefined
            : fromCents(asset.rentEquivalentCents),
        createdAt: asset.createdAt,
        note: asset.note,
        archivedAt: asset.archivedAt,
      })),
      debts,
      cardAccounts: accounts,
      cardEntries,
      cardPaidInvoices: backup.cards.statements.map<PaidInvoiceSnapshot>((statement) => ({
        id: statement.id,
        accountId: statement.accountId,
        dueMonth: statement.dueMonth,
        total: statement.totalCents === null ? null : fromCents(statement.totalCents),
        personalTotal: fromCents(statement.personalTotalCents),
        paidAt: statement.paidAt,
        identification: statement.identification && {
          recordedAt: statement.identification.recordedAt, reason: statement.identification.reason,
          cards: statement.identification.cards.map((row) => ({ accountId: row.accountId,
            total: fromCents(row.totalCents), personalTotal: fromCents(row.personalTotalCents),
            others: row.others.map((person) => ({ name: person.name, amount: fromCents(person.amountCents) })) })),
        },
        calendarAdjustments: statement.calendarAdjustments?.map(({ totalDeltaCents, personalDeltaCents, referenceTotalCents, referencePersonalTotalCents, ...row }) => ({ ...row, totalDelta: fromCents(totalDeltaCents), personalDelta: fromCents(personalDeltaCents), referenceTotal: fromCents(referenceTotalCents), referencePersonalTotal: fromCents(referencePersonalTotalCents) })),
        entries: statement.charges?.map((charge) => ({
          id: charge.id, accountId: charge.accountId, dueMonth: charge.dueMonth,
          spendingMonth: charge.spendingMonth,
          cycle: 'current', description: charge.description, purchaseDate: charge.purchaseDate,
          cardName: accountById.get(charge.accountId)?.name ?? 'Cartão',
          amount: fromCents(charge.amountCents), personalAmount: fromCents(charge.personalAmountCents),
          remainingAmount: fromCents(charge.remainingAmountCents), budgetArea: charge.budgetArea,
          ownerName: charge.ownerName, ownerNote: charge.ownerNote,
          installmentCurrent: charge.installmentNumber, installmentTotal: charge.installmentCount,
          isRecurring: charge.recurring, isPrepaid: charge.prepaid, isReserved: charge.reserved,
          sourceEntryId: charge.generatedFromChargeId, entryType: charge.entryType,
          creditSource: charge.creditSource, cashCycleMonth: charge.cashCycleMonth,
          originCreditId: charge.originCreditId, sourceForecastOccurrenceId: charge.sourceForecastOccurrenceId,
        })),
        forecastOccurrences: statement.forecastOccurrences?.map((item) => ({ id: item.id, amount: fromCents(item.amountCents) })),
        credits: statement.credits?.map((credit) => ({
          id: credit.id,
          accountId: credit.accountId,
          cardName: accountById.get(credit.accountId)?.name ?? 'Cartão',
          description: credit.description,
          purchaseDate: credit.date,
          amount: fromCents(credit.amountCents),
          source: credit.source,
          cashCycleMonth: credit.cashCycleMonth,
          originCreditId: credit.originCreditId,
        })),
        spending: statement.spending.map((row) => ({
          spendingMonth: row.month,
          spentPersonalTotal: fromCents(row.spentPersonalCents),
          duePersonalTotal: fromCents(row.duePersonalCents),
          personalByArea: areaMapFromCents(row.personalByAreaCents),
          unclassifiedPersonal: fromCents(row.unclassifiedPersonalCents),
        })),
      })),
      cardSettings: {
        paymentDate,
        personalSpendingLimit: fromCents(backup.cards.personalSpendingLimitCents),
        currentDueMonth: backup.cards.currentDueMonth,
      },
      emergencyFund: {
        current: 0,
        targetMonths: backup.investments.reserveTargetMonths,
        transactions: [],
      },
      forecastAssumptions: {
        monthlyContribution:
          backup.forecast.assumptions.monthlyContributionCents === null
            ? null
            : fromCents(backup.forecast.assumptions.monthlyContributionCents),
        annualReturnPct: backup.forecast.assumptions.annualReturnPct,
        inflationPct: backup.forecast.assumptions.inflationPct,
        showInRealTerms: backup.forecast.assumptions.showInRealTerms,
        includeLeftover: backup.forecast.assumptions.includeLeftover,
        reinvestFreedInstallments: backup.forecast.assumptions.reinvestFreedInstallments,
        horizonMonths: backup.forecast.assumptions.horizonMonths,
      },
      forecastEvents: backup.forecast.events.map<ExpectedEvent>((event) => ({
        id: event.id,
        name: event.name,
        kind: event.kind,
        amount: fromCents(event.amountCents),
        month: event.month,
        date: event.date,
        recurrence: event.recurrence,
        groupId: event.groupId,
        cashTreatment: event.cashTreatment,
        cardDueMonth: event.cardDueMonth,
        confirmed: event.confirmed,
        cancelled: event.cancelled,
        planLink: event.planLink,
        futureChanges: event.futureChanges && Object.fromEntries(Object.entries(event.futureChanges).map(([month, terms]) => [month, forecastTermsFromBackup(terms)])),
        occurrenceOverrides: event.occurrenceOverrides && Object.fromEntries(
          Object.entries(event.occurrenceOverrides).map(([month, override]) => [month, {
            date: override.date, month: override.month,
            amount: override.amountCents === undefined ? undefined : fromCents(override.amountCents),
            cancelled: override.cancelled,
            realizedAmount: override.realizedAmountCents === undefined ? undefined : fromCents(override.realizedAmountCents),
            realizedAt: override.realizedAt,
            terms: override.terms && forecastTermsFromBackup(override.terms),
            links: override.links,
            goalAllocations: override.goalAllocations?.map((item) => ({ goalId: item.goalId, amount: fromCents(item.amountCents) })),
          }]),
        ),
        savedPct: event.savedPct,
        goalId: event.goalId,
        note: event.note,
        createdAt: event.createdAt,
      })),
      goals,
      history: backup.history.closures.map(closureToSnapshot),
      investmentClasses: backup.investments.classes,
      investmentHoldings: holdings,
      backupCarryover: {
        valuations: backup.investments.valuations,
        cyclePlans: backup.planning.cycles,
        activeScenarioFingerprint: JSON.stringify(scenarios.find((scenario) =>
          scenario.id === backup.profile.activePlanningTemplateId)),
      } satisfies BackupCarryover,
    },
  }
}

function parseLegacyCollection<T>(storage: Record<string, string>, key: string, fallback: T): T {
  const raw = storage[key]
  if (raw === undefined) return fallback
  try {
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

export function legacyPayloadToRepository(payload: LegacyBackupPayloadLike): RepositoryDocument {
  const storage = payload.localStorage ?? {}
  const collections: Partial<Record<RepositoryCollection, unknown>> = {}
  for (const [collectionName, storageKey] of Object.entries(LEGACY_DOMAIN_KEYS) as [
    RepositoryCollection,
    string,
  ][]) {
    if (storage[storageKey] === undefined) continue
    collections[collectionName] = parseLegacyCollection(storage, storageKey, null)
  }

  if (!Array.isArray(collections.scenarios)) {
    const legacy = parseLegacyCollection<LegacyScenario[]>(storage, 'uf_scenarios_v2', [])
    if (Array.isArray(legacy) && legacy.length) {
      collections.scenarios = legacy.map(convertLegacyScenario)
      collections.activeScenarioId = parseLegacyCollection(
        storage,
        'uf_active_scenario_v2',
        legacy[0]?.id ?? '',
      )
    }
  }

  const entries = Array.isArray(collections.cardEntries)
    ? (collections.cardEntries as CreditCardEntry[])
    : []
  if (!Array.isArray(collections.cardAccounts) && entries.length) {
    const settings = normalizeCreditCardSettings(
      (collections.cardSettings as CreditCardSettings | undefined) ?? {
        paymentDate: '05/01',
        personalSpendingLimit: 0,
      },
    )
    collections.cardAccounts = ensureAccounts([], entries, settings)
  }
  if (!Array.isArray(collections.cardPaidInvoices)) {
    const legacyInvoice = parseLegacyCollection<Partial<PaidInvoiceSnapshot> | null>(
      storage,
      'uf_credit_card_last_paid_invoice_v1',
      null,
    )
    collections.cardPaidInvoices = legacyInvoice ? [legacyInvoice] : []
  }

  return {
    schemaVersion: REPOSITORY_SCHEMA_VERSION,
    updatedAt: payload.exportedAt ?? new Date().toISOString(),
    collections,
  }
}

function isBackupV7(value: unknown): value is FinTanoBackupV7 {
  if (!value || typeof value !== 'object') return false
  const candidate = value as Partial<FinTanoBackupV7>
  return (
    candidate.app === 'fintano' &&
    candidate.schemaVersion === 7 &&
    candidate.currency === 'BRL' &&
    candidate.timezone === 'America/Sao_Paulo' &&
    !!candidate.profile &&
    Array.isArray(candidate.planning?.templates) &&
    Array.isArray(candidate.planning?.cycles) &&
    Array.isArray(candidate.actuals?.cycles) &&
    Array.isArray(candidate.cards?.accounts) &&
    Array.isArray(candidate.cards?.charges) &&
    Array.isArray(candidate.investments?.holdings) &&
    Array.isArray(candidate.investments?.valuations) &&
    Array.isArray(candidate.investments?.ledgerEntries) &&
    Array.isArray(candidate.forecast?.events) &&
    Array.isArray(candidate.goals) &&
    Array.isArray(candidate.balanceSheet?.debts) &&
    Array.isArray(candidate.history?.closures)
  )
}

function inspectV9(backup: FinTanoBackupV9, migratedFromVersion: number | null): BackupInspection {
  const issues: BackupValidationIssue[] = []
  const add = (
    severity: BackupValidationIssue['severity'],
    code: string,
    message: string,
    entityId?: string,
  ) => issues.push({ severity, code, message, entityId })

  const ids = (items: { id: string }[], label: string) => {
    const seen = new Set<string>()
    for (const item of items) {
      if (!item.id) add('error', 'missing_id', `${label} sem ID.`)
      else if (seen.has(item.id)) add('error', 'duplicate_id', `${label} com ID duplicado.`, item.id)
      seen.add(item.id)
    }
    return seen
  }
  const templateIds = ids(backup.planning.templates, 'Planejamento')
  for (const cycle of backup.actuals.cycles) {
    for (const payment of cycle.costPayments) {
      if (payment.adjustments === undefined) continue
      if (!Array.isArray(payment.adjustments)) {
        add('error', 'cost_adjustments_invalid', 'Lançamentos do custo têm formato inválido.', payment.planItemId)
        continue
      }
      const seen = new Set<string>()
      for (const entry of payment.adjustments) {
        if (!entry || typeof entry.id !== 'string' || !entry.id || seen.has(entry.id) ||
          !Number.isSafeInteger(entry.deltaCents) || entry.deltaCents === 0 ||
          typeof entry.recordedAt !== 'string' || !Number.isFinite(Date.parse(entry.recordedAt))) {
          add('error', 'cost_adjustments_invalid', 'Lançamento do custo inválido.', payment.planItemId)
        }
        if (entry) seen.add(entry.id)
      }
    }
    if (cycle.paycheck && (!Number.isSafeInteger(cycle.paycheck.amountCents) || cycle.paycheck.amountCents < 0 ||
      !Number.isSafeInteger(cycle.paycheck.payrollInvestmentCents) || cycle.paycheck.payrollInvestmentCents < 0 ||
      !Number.isSafeInteger(cycle.paycheck.employerInvestmentCents) || cycle.paycheck.employerInvestmentCents < 0)) {
      add('error', 'paycheck_invalid', 'Folha recebida possui valor inválido.', cycle.month)
    }
  }
  ids(backup.planning.cycles, 'Plano mensal')
  if (backup.planning.monthlyPlans !== undefined && !Array.isArray(backup.planning.monthlyPlans)) {
    add('error', 'monthly_plans_invalid', 'Planos operacionais têm formato inválido.')
  }
  const fullPlans = Array.isArray(backup.planning.monthlyPlans) ? backup.planning.monthlyPlans : []
  ids(fullPlans, 'Plano operacional')
  const fullPlanMonths = new Set<string>()
  for (const plan of fullPlans) {
    if (plan.fixedReference !== undefined) {
      const reference = plan.fixedReference
      const template = reference?.template
      if (!reference || !Number.isFinite(Date.parse(reference.fixedAt)) || !template ||
        !template.id || !Array.isArray(template.costs) || !Array.isArray(template.wants) ||
        !Array.isArray(template.payrollDeductions) || !Array.isArray(template.investmentAllocation) ||
        !template.budgetModel) {
        add('error', 'fixed_plan_invalid', 'Referência do plano fixado está incompleta ou inválida.', plan.id)
      }
    }
    if (plan.data?.investmentTargetCents != null &&
      (!Number.isSafeInteger(plan.data.investmentTargetCents) || plan.data.investmentTargetCents < 0)) {
      add('error', 'investment_target_invalid', 'Aporte planejado inválido.', plan.id)
    }
    if (fullPlanMonths.has(plan.month)) add('error', 'monthly_plan_month_duplicate', 'Há dois planos operacionais na mesma competência.', plan.id)
    fullPlanMonths.add(plan.month)
    if (!MONTH_RE.test(plan.month) || !Number.isFinite(Date.parse(plan.createdAt)) ||
      !Number.isFinite(Date.parse(plan.updatedAt)) || !plan.sourceTemplateId ||
      !plan.data || !Array.isArray(plan.data.costs) || !Array.isArray(plan.data.wants) ||
      !Array.isArray(plan.data.payrollDeductions) || !Array.isArray(plan.data.investmentAllocation) ||
      !plan.data.budgetModel) {
      add('error', 'monthly_plan_invalid', 'Plano operacional está incompleto ou inválido.', plan.id)
    }
  }
  const accountIds = ids(backup.cards.accounts, 'Cartão')
  for (const account of backup.cards.accounts) {
    if (account.dueMonthOffset !== undefined && account.dueMonthOffset !== 0 && account.dueMonthOffset !== 1) add('error', 'card_calendar_invalid', 'Calendário do cartão inválido.', account.id)
    if (account.calendarCorrections !== undefined && (!Array.isArray(account.calendarCorrections) || account.calendarCorrections.some((row) =>
      !row || typeof row.id !== 'string' || !row.id || typeof row.reason !== 'string' || !row.reason.trim() || typeof row.correctedAt !== 'string' || !Number.isFinite(Date.parse(row.correctedAt)) ||
      !MONTH_RE.test(row.beforeDueMonth) || !MONTH_RE.test(row.afterDueMonth) ||
      ![0, 1].includes(row.beforeOffset) || ![0, 1].includes(row.afterOffset) || typeof row.includedPaidInvoices !== 'boolean'))) add('error', 'card_calendar_correction_invalid', 'Revisão de calendário inválida.', account.id)
  }
  if (backup.cards.thirdParties !== undefined && !Array.isArray(backup.cards.thirdParties)) {
    add('error', 'third_parties_invalid', 'Adiantamentos a terceiros têm formato inválido.')
  }
  const thirdParties = Array.isArray(backup.cards.thirdParties) ? backup.cards.thirdParties : []
  ids(thirdParties, 'Adiantamento a terceiro')
  const thirdPartyEntryIds = new Set<string>()
  const paymentIds = new Set<string>()
  for (const row of thirdParties) {
    if (!row.entryId || thirdPartyEntryIds.has(row.entryId) || !accountIds.has(row.accountId) ||
      !MONTH_RE.test(row.dueMonth) || !MONTH_RE.test(row.cashMonth) || !['user', 'third_party'].includes(row.fundedBy) ||
      !Number.isSafeInteger(row.amountCents) || row.amountCents <= 0 || !Array.isArray(row.payments)) {
      add('error', 'third_party_invalid', 'Compra ou valor do adiantamento a terceiro inválido.', row.id)
    }
    thirdPartyEntryIds.add(row.entryId)
    let received = 0
    for (const payment of Array.isArray(row.payments) ? row.payments : []) {
      if (!payment.id || paymentIds.has(payment.id) || !Number.isSafeInteger(payment.amountCents) || payment.amountCents <= 0 ||
        !MONTH_RE.test(payment.cycleMonth) || !validCalendarDate(payment.occurredOn)) {
        add('error', 'reimbursement_invalid', 'Devolução de terceiro inválida.', row.id)
      }
      paymentIds.add(payment.id)
      received += payment.amountCents
    }
    if (received > row.amountCents || row.fundedBy === 'third_party' && received > 0) {
      add('error', 'reimbursement_excess', 'Devolução excede o adiantamento registrado.', row.id)
    }
  }
  const holdingIds = ids(backup.investments.holdings, 'Posição')
  for (const holding of backup.investments.holdings) {
    const pension = holding.pension
    if (pension && (typeof pension !== 'object' ||
      pension.employerBalanceCents !== undefined && (!Number.isSafeInteger(pension.employerBalanceCents) || pension.employerBalanceCents < 0 || pension.employerBalanceCents > holding.currentValueCents) ||
      pension.employerRestrictedBalanceCents !== undefined && (!Number.isSafeInteger(pension.employerRestrictedBalanceCents) || pension.employerRestrictedBalanceCents < 0 || pension.employerBalanceCents === undefined || pension.employerRestrictedBalanceCents > pension.employerBalanceCents))) {
      add('error', 'pension_balance_invalid', 'Divisão ou carência da previdência inválida.', holding.id)
    }
    if (!Number.isSafeInteger(holding.currentValueCents) || holding.currentValueCents < 0) {
      add('error', 'holding_current_invalid', 'Posição possui valor atual inválido.', holding.id)
    }
  }
  const classIds = ids(backup.investments.classes, 'Classe de ativo')
  for (const cycle of backup.actuals.cycles) {
    const allocations = cycle.paycheck?.pensionAllocations
    if (cycle.payrollPensionLegacy !== undefined && typeof cycle.payrollPensionLegacy !== 'boolean' ||
      allocations !== undefined && (!Array.isArray(allocations) || allocations.some((row) => !row || !holdingIds.has(row.holdingId) ||
        !Number.isSafeInteger(row.personalWeightCents) || row.personalWeightCents < 0 || !Number.isSafeInteger(row.employerWeightCents) || row.employerWeightCents < 0) ||
        new Set(allocations.map((row) => row.holdingId)).size !== allocations.length)) {
      add('error', 'pension_allocations_invalid', 'Destinos automáticos da previdência inválidos.', cycle.month)
    }
  }
  const assetIds = ids(backup.balanceSheet.assets, 'Bem')
  const costIds = new Set(backup.planning.templates.flatMap((template) => template.costs.map((cost) => cost.id)))
  ids(backup.investments.valuations, 'Avaliação de posição')
  const goalIds = ids(backup.goals, 'Meta')
  for (const row of [...backup.investments.holdings, ...backup.balanceSheet.assets, ...backup.balanceSheet.debts]) {
    if (row.valuationDate !== undefined && !validCalendarDate(row.valuationDate)) add('error', 'evaluation_date_invalid', 'Data da avaliação inválida.', row.id)
  }
  for (const template of [...backup.planning.templates, ...fullPlans.map((plan) => plan.data), ...fullPlans.flatMap((plan) => plan.fixedReference ? [plan.fixedReference.template] : [])]) {
    if (!template) continue
    const rows = template.contributionDestinations
    if (rows !== undefined && !Array.isArray(rows)) { add('error', 'contribution_destinations_invalid', 'Destinos de aporte inválidos.'); continue }
    const seen = new Set<string>()
    for (const row of rows ?? []) {
      const key = `${row?.type}:${row?.id}`
      if (!row || !['holding', 'goal'].includes(row.type) || !row.id || seen.has(key) || !Number.isSafeInteger(row.amountCents) || row.amountCents <= 0 || !(row.type === 'holding' ? holdingIds : goalIds).has(row.id)) {
        add('error', 'contribution_destination_invalid', 'Destino de aporte repetido, inexistente ou com valor inválido.')
      }
      seen.add(key)
    }
  }
  for (const goal of backup.goals) {
    for (const inclusion of goal.includes ?? []) {
      if (inclusion.foreignAmount !== undefined || inclusion.foreignCurrency !== undefined) {
        const holding = backup.investments.holdings.find((item) => item.id === inclusion.id)
        if (inclusion.type !== 'holding' || inclusion.amountCents !== undefined ||
          !Number.isFinite(inclusion.foreignAmount) || inclusion.foreignAmount! <= 0 ||
          !Number.isSafeInteger(Math.round(inclusion.foreignAmount! * 100)) ||
          Math.abs(inclusion.foreignAmount! * 100 - Math.round(inclusion.foreignAmount! * 100)) > 0.00001 ||
          !['EUR', 'USD'].includes(inclusion.foreignCurrency ?? '') || !holding?.fx ||
          holding.fx.currency !== inclusion.foreignCurrency) {
          add('error', 'goal_allocation_currency_invalid', 'Destinação em moeda inválida ou incompatível com a posição.', goal.id)
        }
      }
      if (inclusion.type === 'holding' && inclusion.id && !holdingIds.has(inclusion.id)) {
        add('warning', 'goal_holding_missing', 'Meta aponta para posição inexistente.', goal.id)
      }
      if (inclusion.type === 'class' && inclusion.id && !classIds.has(inclusion.id)) {
        add('warning', 'goal_class_missing', 'Meta aponta para classe inexistente.', goal.id)
      }
    }
  }
  for (const debt of backup.balanceSheet.debts) {
    if (debt.linkedPlanCostId && !costIds.has(debt.linkedPlanCostId)) {
      add('warning', 'debt_cost_missing', 'Dívida aponta para custo inexistente.', debt.id)
    }
    if (debt.linkedAssetId && !assetIds.has(debt.linkedAssetId)) {
      add('warning', 'debt_asset_missing', 'Dívida aponta para bem inexistente.', debt.id)
    }
  }
  for (const asset of backup.balanceSheet.assets) {
    if (asset.archivedAt && !Number.isFinite(Date.parse(asset.archivedAt))) {
      add('error', 'asset_archive_invalid', 'Bem tem data de arquivamento inválida.', asset.id)
    }
  }
  for (const event of backup.forecast.events) {
    const checkTerms = (terms: ForecastTermsV9 | undefined, month: string) => {
      if (!MONTH_RE.test(month) || !terms || typeof terms !== 'object' || typeof terms.name !== 'string' || !terms.name.trim() || terms.kind !== event.kind ||
        !Number.isSafeInteger(terms.amountCents) || terms.amountCents <= 0 || !MONTH_RE.test(terms.month) ||
        terms.date && (!validCalendarDate(terms.date) || terms.date.slice(0, 7) !== terms.month) ||
        terms.cashTreatment === 'card' && (!terms.cardDueMonth || !MONTH_RE.test(terms.cardDueMonth) || terms.cardDueMonth < terms.month) ||
        terms.planLink && (!['cost', 'want'].includes(terms.planLink.type) || !terms.planLink.id)) {
        add('error', 'forecast_terms_invalid', 'Definição preservada ou revisão da previsão inválida.', event.id)
      }
    }
    if (event.cancelled !== undefined && typeof event.cancelled !== 'boolean') add('error', 'forecast_cancelled_invalid', 'Cancelamento da previsão inválido.', event.id)
    if (event.futureChanges !== undefined && (!event.futureChanges || typeof event.futureChanges !== 'object' || Array.isArray(event.futureChanges))) add('error', 'forecast_revisions_invalid', 'Revisões da previsão inválidas.', event.id)
    else for (const [month, terms] of Object.entries(event.futureChanges ?? {})) checkTerms(terms, month)
    for (const [month, override] of Object.entries(event.occurrenceOverrides ?? {})) {
      if (override.terms) checkTerms(override.terms, month)
      if (override.goalAllocations !== undefined) {
        const allocations = override.goalAllocations
        const seen = new Set<string>()
        let total = 0
        if (!Array.isArray(allocations) || event.kind !== 'income') add('error', 'goal_income_invalid', 'Divisão de entrada entre metas inválida.', event.id)
        else for (const allocation of allocations) {
          if (!allocation || typeof allocation.goalId !== 'string' || !goalIds.has(allocation.goalId) ||
            backup.goals.find((goal) => goal.id === allocation.goalId)?.kind === 'tracking' || seen.has(allocation.goalId) ||
            !Number.isSafeInteger(allocation.amountCents) || allocation.amountCents <= 0) {
            add('error', 'goal_income_allocation_invalid', 'A divisão deve identificar metas de acumulação distintas e valores positivos em centavos.', event.id)
          } else { seen.add(allocation.goalId); total += allocation.amountCents }
        }
        const revision = Object.entries(event.futureChanges ?? {}).filter(([key]) => key <= month).sort(([a], [b]) => b.localeCompare(a))[0]?.[1]
        const amount = override.amountCents ?? override.terms?.amountCents ?? revision?.amountCents ?? event.amountCents
        const savedPct = override.terms?.savedPct ?? revision?.savedPct ?? event.savedPct ?? 100
        if (!Number.isFinite(savedPct) || savedPct < 0 || savedPct > 100 || total > Math.round(amount * savedPct / 100)) add('error', 'goal_income_overallocated', 'A soma destinada às metas excede a parte guardada desta entrada.', event.id)
      }
      if (override.links !== undefined && !Array.isArray(override.links)) add('error', 'forecast_links_invalid', 'Vínculos da ocorrência inválidos.', event.id)
      const keys = new Set<string>()
      for (const link of Array.isArray(override.links) ? override.links : []) {
        if (!link || typeof link.id !== 'string' || !link.id || !['cost', 'want', 'cash', 'card', 'movement'].includes(link.type) ||
          ['cost', 'want', 'cash'].includes(link.type) && (!('month' in link) || !MONTH_RE.test(link.month)) || link.type === 'movement' && (!['holding', 'goal', 'debt'].includes(link.ownerType) || !link.ownerId)) {
          add('error', 'forecast_link_invalid', 'Referência de fato inválida na ocorrência.', event.id)
          continue
        }
        const key = JSON.stringify(link)
        if (keys.has(key)) add('error', 'forecast_link_duplicate', 'O mesmo fato aparece duas vezes na ocorrência.', event.id)
        keys.add(key)
      }
    }
    if (event.goalId && !goalIds.has(event.goalId)) {
      add('warning', 'forecast_goal_missing', 'Evento aponta para meta inexistente.', event.id)
    }
  }
  for (const holding of backup.investments.holdings) {
    if (holding.archivedAt && !Number.isFinite(Date.parse(holding.archivedAt))) {
      add('error', 'holding_archive_invalid', 'Posição tem data de arquivamento inválida.', holding.id)
    }
  }
  for (const goal of backup.goals) {
    if (goal.groupName !== undefined && typeof goal.groupName !== 'string') add('error', 'goal_group_invalid', 'Nome do grupo de metas inválido.', goal.id)
    if (goal.currency !== undefined && !['BRL', 'EUR', 'USD'].includes(goal.currency)) add('error', 'goal_currency_invalid', 'Moeda da meta inválida.', goal.id)
    if (goal.marginPct !== undefined && (typeof goal.marginPct !== 'number' || !Number.isFinite(goal.marginPct) || goal.marginPct < 0 || goal.marginPct > 100 || (goal.currency ?? 'BRL') === 'BRL' && goal.marginPct !== 0)) add('error', 'goal_margin_invalid', 'Margem da meta inválida.', goal.id)
    if (!Number.isSafeInteger(goal.targetAmountCents) || goal.targetAmountCents < 0) add('error', 'goal_target_invalid', 'Valor-alvo da meta inválido.', goal.id)
    if (goal.archivedAt && !Number.isFinite(Date.parse(goal.archivedAt))) {
      add('error', 'goal_archive_invalid', 'Meta tem data de arquivamento inválida.', goal.id)
    }
  }
  for (const debt of backup.balanceSheet.debts) {
    if (debt.archivedAt && !Number.isFinite(Date.parse(debt.archivedAt))) {
      add('error', 'debt_archive_invalid', 'Dívida tem data de arquivamento inválida.', debt.id)
    }
  }
  for (const template of [...backup.planning.templates, ...fullPlans.flatMap((plan) =>
    plan.fixedReference?.template && Array.isArray(plan.fixedReference.template.costs) &&
    Array.isArray(plan.fixedReference.template.wants) ? [plan.fixedReference.template] : [])]) {
    if (template.investmentTargetCents != null &&
      (!Number.isSafeInteger(template.investmentTargetCents) || template.investmentTargetCents < 0)) {
      add('error', 'investment_target_invalid', 'Aporte planejado inválido.', template.id)
    }
    for (const cost of template.costs) {
      if (cost.archivedAt && !Number.isFinite(Date.parse(cost.archivedAt))) {
        add('error', 'cost_archive_invalid', 'Custo tem data de arquivamento inválida.', cost.id)
      }
    }
    for (const want of template.wants) {
      if (want.archivedAt && !Number.isFinite(Date.parse(want.archivedAt))) {
        add('error', 'want_archive_invalid', 'Desejo tem data de arquivamento inválida.', want.id)
      }
    }
  }
  const fundIds = ids(backup.forecast.funds, 'Grupo de compromisso')
  ids(backup.forecast.events, 'Evento esperado')
  const debtIds = ids(backup.balanceSheet.debts, 'Dívida')
  ids(backup.cards.charges, 'Cobrança')
  ids(backup.investments.ledgerEntries, 'Movimentação')
  ids(backup.history.closures, 'Fechamento')

  for (const event of backup.forecast.events) {
    if (event.groupId && !fundIds.has(event.groupId)) {
      add('error', 'forecast_fund_missing', 'Evento aponta para grupo inexistente.', event.id)
    }
    if (event.date && event.date.slice(0, 7) !== event.month) {
      add('error', 'forecast_date_month_mismatch', 'Data do evento não corresponde ao mês.', event.id)
    }
    if (event.date && !validCalendarDate(event.date)) {
      add('error', 'forecast_date_invalid', 'Data inválida no evento esperado.', event.id)
    }
    if (event.amountCents <= 0) {
      add('error', 'forecast_amount_invalid', 'Evento esperado precisa ter valor positivo.', event.id)
    }
    if (event.cashTreatment === 'card' && event.cardDueMonth && event.cardDueMonth < event.month) {
      add('error', 'forecast_card_due_invalid', 'Fatura não pode vencer antes da cobrança.', event.id)
    }
    for (const [originalMonth, override] of Object.entries(event.occurrenceOverrides ?? {})) {
      if (!MONTH_RE.test(originalMonth) || (override.date && !validCalendarDate(override.date)) ||
        (override.month && !MONTH_RE.test(override.month)) ||
        (override.date && override.month && override.date.slice(0, 7) !== override.month) ||
        (override.realizedAt && !validCalendarDate(override.realizedAt)) ||
        (override.realizedAmountCents !== undefined && override.realizedAmountCents <= 0)) {
        add('error', 'forecast_override_invalid', 'Ajuste de ocorrência tem mês ou data inválida.', event.id)
      }
    }
  }
  const usedFundingGoals = new Set<string>()
  for (const fund of backup.forecast.funds) {
    if (fund.reservedAmountCents < 0) add('error', 'forecast_fund_negative', 'Valor reservado não pode ser negativo.', fund.id)
    if (fund.goalId && !goalIds.has(fund.goalId)) add('warning', 'forecast_fund_goal_missing', 'A meta vinculada ao grupo não existe mais; o valor manual continua disponível.', fund.id)
    if (fund.goalId && usedFundingGoals.has(fund.goalId)) add('error', 'forecast_goal_reused', 'A mesma meta não pode financiar dois grupos.', fund.id)
    if (fund.goalId) usedFundingGoals.add(fund.goalId)
  }

  const plannedMonths = new Set<string>()
  for (const plan of backup.planning.cycles) {
    if (plannedMonths.has(plan.month)) add('error', 'cycle_plan_month_duplicate', 'Há mais de um plano para a mesma competência.', plan.id)
    plannedMonths.add(plan.month)
    if (!MONTH_RE.test(plan.month) || !Number.isFinite(Date.parse(plan.capturedAt))) {
      add('error', 'cycle_plan_date_invalid', 'Plano mensal tem competência ou data inválida.', plan.id)
    }
    if (!templateIds.has(plan.planningTemplateId)) {
      add('warning', 'cycle_plan_template_missing', 'Plano mensal aponta para modelo inexistente.', plan.id)
    }
  }

  if (!templateIds.has(backup.profile.activePlanningTemplateId)) {
    add('error', 'active_template_missing', 'O planejamento ativo não existe no arquivo.')
  }
  if (backup.profile.recurringTemplateId && !templateIds.has(backup.profile.recurringTemplateId)) {
    add('error', 'recurring_template_missing', 'O modelo recorrente não existe no arquivo.')
  }
  for (const charge of backup.cards.charges) {
    if (!accountIds.has(charge.accountId)) {
      add('error', 'card_reference_missing', 'Cobrança aponta para cartão inexistente.', charge.id)
    }
  }
  for (const statement of backup.cards.statements) {
    if (statement.identification !== undefined && (statement.accountId !== null ||
      legacyInvoiceIdentificationError(statement.identification, accountIds, statement.totalCents, statement.personalTotalCents, true))) {
      add('error', 'legacy_identification_invalid', 'Identificação do pagamento antigo inválida: confira cartões, pessoas e somas com o original.', statement.id)
    }
    if (statement.calendarAdjustments !== undefined && (!Array.isArray(statement.calendarAdjustments) || statement.accountId !== null || statement.calendarAdjustments.some((row) =>
      !row || typeof row.id !== 'string' || !row.id || !accountIds.has(row.accountId) || typeof row.reason !== 'string' || !row.reason.trim() ||
      typeof row.correctedAt !== 'string' || !Number.isFinite(Date.parse(row.correctedAt)) || !Number.isSafeInteger(row.totalDeltaCents) || !Number.isSafeInteger(row.personalDeltaCents) ||
      !Number.isSafeInteger(row.referenceTotalCents) || row.referenceTotalCents < 0 || !Number.isSafeInteger(row.referencePersonalTotalCents) || row.referencePersonalTotalCents < 0 || row.referencePersonalTotalCents > row.referenceTotalCents))) add('error', 'legacy_calendar_adjustment_invalid', 'Diferença de calendário da fatura antiga inválida.', statement.id)
    if (statement.accountId && !accountIds.has(statement.accountId)) {
      add('error', 'card_statement_reference_missing', 'Fatura aponta para cartão inexistente.', statement.id)
    }
    for (const charge of statement.charges ?? []) {
      if (!accountIds.has(charge.accountId)) {
        add('error', 'card_statement_charge_reference_missing', 'Detalhe da fatura aponta para cartão inexistente.', charge.id)
      }
    }
    for (const credit of statement.credits ?? []) {
      if (!accountIds.has(credit.accountId)) {
        add('error', 'card_credit_reference_missing', 'Abatimento aponta para cartão inexistente.', credit.id)
      }
    }
  }
  for (const entry of backup.investments.ledgerEntries) {
    if (entry.payrollMonth !== undefined || entry.contributor !== undefined) {
      if (!MONTH_RE.test(entry.payrollMonth ?? '') || entry.payrollMonth !== entry.competenceMonth ||
        !['personal', 'employer'].includes(entry.contributor ?? '') || entry.ownerType !== 'holding' || entry.kind !== 'contribution' || entry.amountCents <= 0 || entry.operationId) {
        add('error', 'payroll_entry_invalid', 'Aporte automático da folha inválido.', entry.id)
      }
    }
    if (entry.pensionEmployerAmountCents !== undefined && (!Number.isSafeInteger(entry.pensionEmployerAmountCents) || entry.pensionEmployerAmountCents > 0 ||
      entry.pensionEmployerAmountCents < entry.amountCents || entry.ownerType !== 'holding' || !['withdrawal', 'transfer_out'].includes(entry.kind) || !entry.operationId)) {
      add('error', 'pension_withdrawal_invalid', 'Parcela empresarial do resgate inválida.', entry.id)
    }
    if (entry.operationId !== undefined && (typeof entry.operationId !== 'string' || !entry.operationId.trim()) ||
      entry.cashTreatment !== undefined && (!['extra', 'planned_cost'].includes(entry.cashTreatment) || entry.ownerType !== 'debt' || entry.kind !== 'amortization') ||
      entry.cashTreatment === 'planned_cost' && !entry.linkedCostId) {
      add('error', 'movement_link_invalid', 'Vínculo ou tratamento de caixa do movimento inválido.', entry.id)
    }
    if (!isLedgerEntryKind(entry.kind)) {
      add('error', 'ledger_kind_invalid', 'Movimento possui tipo inválido.', entry.id)
    }
    if (entry.recordedAt && !Number.isFinite(Date.parse(entry.recordedAt))) {
      add('error', 'ledger_recorded_at_invalid', 'Movimento possui instante de registro inválido.', entry.id)
    }
    const ownerExists =
      (entry.ownerType === 'holding' && holdingIds.has(entry.ownerId)) ||
      (entry.ownerType === 'goal' && goalIds.has(entry.ownerId)) ||
      (entry.ownerType === 'debt' && debtIds.has(entry.ownerId))
    if (!ownerExists) {
      add('error', 'ledger_owner_missing', 'Movimentação aponta para entidade inexistente.', entry.id)
    }
  }
  const operations = new Map<string, DomainLedgerEntryV7[]>()
  for (const entry of backup.investments.ledgerEntries) if (entry.operationId) operations.set(entry.operationId, [...(operations.get(entry.operationId) ?? []), entry])
  for (const [id, entries] of operations) {
    const transfer = entries.some((entry) => entry.kind === 'transfer_in' || entry.kind === 'transfer_out')
    const paired = entries.length === 2 && entries[0].competenceMonth === entries[1].competenceMonth && entries[0].occurredAt === entries[1].occurredAt
    const validTransfer = paired && entries.some((entry) => entry.kind === 'transfer_in' && entry.amountCents > 0) && entries.some((entry) => entry.kind === 'transfer_out' && entry.amountCents < 0) && entries[0].amountCents + entries[1].amountCents === 0
    const validAmortization = paired && entries.some((entry) => entry.kind === 'withdrawal') && entries.some((entry) => entry.kind === 'amortization' && entry.cashTreatment === 'extra') && entries[0].amountCents === entries[1].amountCents && entries[0].amountCents < 0
    if (transfer ? !validTransfer : entries.length !== 1 && !validAmortization) add('error', 'movement_pair_invalid', 'Operação possui movimentos vinculados incompletos ou divergentes.', id)
  }
  for (const valuation of backup.investments.valuations) {
    if (!Number.isFinite(Date.parse(valuation.asOf))) {
      add('error', 'valuation_date_invalid', 'Avaliação de posição tem data inválida.', valuation.id)
    }
    if (!holdingIds.has(valuation.holdingId)) {
      add('error', 'valuation_holding_missing', 'Avaliação aponta para posição inexistente.', valuation.id)
    }
  }
  for (const template of backup.planning.templates) {
    for (const deduction of template.payrollDeductions) {
      if (deduction.type === 'previdencia_privada' && !deduction.linkedHoldingId) {
        add(
          'warning',
          'pension_holding_missing',
          `A previdência “${deduction.name}” ainda não está vinculada a uma posição patrimonial.`,
          deduction.id,
        )
      } else if (deduction.linkedHoldingId && !holdingIds.has(deduction.linkedHoldingId)) {
        add(
          'error',
          'pension_holding_invalid',
          'Previdência aponta para uma posição inexistente.',
          deduction.id,
        )
      }
    }
  }
  for (const closure of backup.history.closures) {
    if (closure.planEstimated !== undefined && typeof closure.planEstimated !== 'boolean' ||
      closure.investmentPlanCaptured !== undefined && typeof closure.investmentPlanCaptured !== 'boolean') {
      add('error', 'history_origin_invalid', 'Origem da comparação histórica inválida.', closure.id)
    }
    if (closure.corrections !== undefined && (!Array.isArray(closure.corrections) || closure.corrections.some((item) =>
      !item || typeof item.id !== 'string' || !item.id || typeof item.reason !== 'string' || !item.reason.trim() ||
      typeof item.correctedAt !== 'string' || !Number.isFinite(Date.parse(item.correctedAt)) ||
      !Array.isArray(item.revisedMonths) || !item.revisedMonths.length || item.revisedMonths.some((month) => !/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) ||
      !Array.isArray(item.changes) || !item.changes.length || item.changes.some((change) =>
        !change || ['label', 'before', 'after', 'source'].some((key) => typeof change[key as keyof typeof change] !== 'string'))))) {
      add('error', 'history_corrections_invalid', 'Registro de correção histórica inválido.', closure.id)
    }
    if (!templateIds.has(closure.planningTemplateId)) {
      add(
        'warning',
        'closure_template_missing',
        `Fechamento ${closure.month} preserva o nome do planejamento, mas o modelo original não existe mais.`,
        closure.id,
      )
    }
    if (closure.investments.employerCents === null) {
      add(
        'warning',
        'employer_contribution_unknown',
        `Contrapartida da empresa não informada em ${closure.month}.`,
        closure.id,
      )
    }
  }

  if (backup.exchangeSettings !== undefined) {
    const settings = backup.exchangeSettings
    const positive = (value: unknown) => typeof value === 'number' && Number.isFinite(value) && value > 0
    const instant = (value: unknown) => typeof value === 'string' && Number.isFinite(Date.parse(value))
    if (!settings || typeof settings !== 'object' || Array.isArray(settings) || typeof settings.autoUpdate !== 'boolean' || !settings.currencies || typeof settings.currencies !== 'object' || Array.isArray(settings.currencies) || Object.keys(settings.currencies).some((currency) => !FOREIGN_CURRENCIES.includes(currency as typeof FOREIGN_CURRENCIES[number]))) {
      add('error', 'exchange_settings_invalid', 'Configuração de câmbio inválida.')
    } else for (const currency of FOREIGN_CURRENCIES) {
      const row = settings.currencies[currency]
      if (!row || typeof row !== 'object' || Array.isArray(row) || typeof row.costsPct !== 'number' || !Number.isFinite(row.costsPct) || row.costsPct < 0 || row.costsPct > 100 ||
        row.manualRate !== undefined && (!positive(row.manualRate) || !instant(row.manualUpdatedAt)) || row.manualUpdatedAt !== undefined && !instant(row.manualUpdatedAt) ||
        row.reference !== undefined && (!row.reference || typeof row.reference !== 'object' || Array.isArray(row.reference) || !positive(row.reference.rate) || !validExchangeDate(row.reference.date) || !instant(row.reference.fetchedAt))) {
        add('error', 'exchange_quote_invalid', `Cotação ou custos inválidos para ${currency}.`)
      }
    }
  }

  for (const holding of backup.investments.holdings) {
    const fx = holding.fx
    if (fx !== undefined && (!fx || !['EUR', 'USD'].includes(fx.currency) || !Number.isFinite(fx.balance) || fx.balance < 0 ||
      !Number.isSafeInteger(Math.round(fx.balance * 100)) || Math.abs(fx.balance * 100 - Math.round(fx.balance * 100)) > 0.00001 || !Number.isFinite(fx.rate) || fx.rate <= 0 || holding.pension)) add('error', 'holding_fx_invalid', 'Saldo em moeda estrangeira inválido.', holding.id)
  }
  for (const entry of backup.investments.ledgerEntries) {
    if ((entry.foreignAmount !== undefined || entry.foreignCurrency !== undefined) &&
      (!Number.isFinite(entry.foreignAmount) || !entry.foreignAmount || Math.abs(entry.foreignAmount * 100 - Math.round(entry.foreignAmount * 100)) > 0.00001 ||
       !['EUR', 'USD'].includes(entry.foreignCurrency ?? '') || entry.ownerType !== 'holding' || !entry.operationId || Math.sign(entry.foreignAmount) !== Math.sign(entry.amountCents) ||
       backup.investments.holdings.find((holding) => holding.id === entry.ownerId)?.fx?.currency !== entry.foreignCurrency)) add('error', 'ledger_fx_invalid', 'Quantidade estrangeira do movimento inválida.', entry.id)
  }
  const scanMoney = (value: unknown, path: string) => {
    if (Array.isArray(value)) {
      value.forEach((item, index) => scanMoney(item, `${path}[${index}]`))
      return
    }
    if (!value || typeof value !== 'object') return
    for (const [key, child] of Object.entries(value)) {
      const nextPath = path ? `${path}.${key}` : key
      if (
        key.endsWith('Cents') &&
        child !== null &&
        child !== undefined &&
        typeof child !== 'object' &&
        !Number.isInteger(child)
      ) {
        add('error', 'money_not_integer', `${nextPath} precisa ser inteiro em centavos.`)
      }
      scanMoney(child, nextPath)
    }
  }
  scanMoney(backup, '')

  return {
    backup,
    migratedFromVersion,
    issues,
    counts: {
      planningTemplates: backup.planning.templates.length,
      cyclePlans: backup.planning.cycles.length,
      monthlyPlans: fullPlans.length,
      cyclesWithActuals: backup.actuals.cycles.length,
      cardCharges: backup.cards.charges.length,
      holdings: backup.investments.holdings.length,
      valuations: backup.investments.valuations.length,
      ledgerEntries: backup.investments.ledgerEntries.length,
      closures: backup.history.closures.length,
    },
  }
}

export function inspectBackupPayload(payload: unknown): BackupInspection {
  if (isBackupV9(payload)) return inspectV9(payload, null)
  if (isBackupV8(payload)) return inspectV9(migrateV8ToV9(payload), 8)
  if (isBackupV7(payload)) return inspectV9(migrateV8ToV9(migrateV7ToV8(payload)), 7)
  if (!payload || typeof payload !== 'object') throw new Error('Backup inválido.')
  const legacy = payload as LegacyBackupPayloadLike
  if (!legacy.localStorage || typeof legacy.localStorage !== 'object') {
    throw new Error('O arquivo não contém dados reconhecidos do FinTano.')
  }
  const backup = repositoryToBackupV9(
    legacyPayloadToRepository(legacy),
    legacy.exportedAt ?? new Date().toISOString(),
  )
  return inspectV9(backup, typeof legacy.version === 'number' ? legacy.version : 6)
}

function migrateV7ToV8(backup: FinTanoBackupV7): FinTanoBackupV8 {
  return { ...backup, schemaVersion: 8, forecast: { ...backup.forecast, funds: [] } }
}

function migrateV8ToV9(backup: FinTanoBackupV8): FinTanoBackupV9 {
  const latestByHolding = new Map<string, InvestmentValuationV7>()
  for (const valuation of backup.investments.valuations) {
    const current = latestByHolding.get(valuation.holdingId)
    if (!current || valuation.asOf > current.asOf) latestByHolding.set(valuation.holdingId, valuation)
  }
  return { ...backup, schemaVersion: 9, investments: {
    ...backup.investments,
    holdings: backup.investments.holdings.map((holding) => ({
      ...holding, currentValueCents: latestByHolding.get(holding.id)?.valueCents ?? 0,
    })),
  } }
}

function isBackupV8(value: unknown): value is FinTanoBackupV8 {
  if (!value || typeof value !== 'object') return false
  const candidate = value as Partial<FinTanoBackupV8>
  return candidate.app === 'fintano' && candidate.schemaVersion === 8 &&
    candidate.currency === 'BRL' && candidate.timezone === 'America/Sao_Paulo' &&
    Array.isArray(candidate.forecast?.events) && Array.isArray(candidate.forecast?.funds) &&
    Array.isArray(candidate.planning?.templates) && Array.isArray(candidate.planning?.cycles) &&
    Array.isArray(candidate.actuals?.cycles) && Array.isArray(candidate.cards?.accounts) &&
    Array.isArray(candidate.cards?.charges) && Array.isArray(candidate.cards?.statements) &&
    Array.isArray(candidate.investments?.holdings) && Array.isArray(candidate.investments?.valuations) &&
    Array.isArray(candidate.investments?.ledgerEntries) && Array.isArray(candidate.balanceSheet?.debts) &&
    Array.isArray(candidate.goals) &&
    Array.isArray(candidate.history?.closures)
}

function isBackupV9(value: unknown): value is FinTanoBackupV9 {
  if (!value || typeof value !== 'object') return false
  const candidate = value as Partial<FinTanoBackupV9>
  return candidate.schemaVersion === 9 &&
    isBackupV8({ ...candidate, schemaVersion: 8 })
}

function validCalendarDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(`${value}T12:00:00Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
}

export function repositoryToBackupV8(document: RepositoryDocument, exportedAt = new Date().toISOString()): FinTanoBackupV8 {
  const base = repositoryToBackupV7(document, exportedAt)
  const carryover = document.collections.backupCarryover as Partial<BackupCarryover> | undefined
  const previousValuations = Array.isArray(carryover?.valuations) ? carryover.valuations : []
  const valuations = [...previousValuations]
  for (const current of base.investments.valuations) {
    const latest = previousValuations
      .filter((item) => item.holdingId === current.holdingId)
      .sort((a, b) => b.asOf.localeCompare(a.asOf))[0]
    if (latest?.valueCents === current.valueCents) continue
    valuations.push({ ...current, id: valuations.some((item) => item.id === current.id)
      ? `${current.id}-${valuations.length}` : current.id })
  }
  const previousPlans = Array.isArray(carryover?.cyclePlans) ? carryover.cyclePlans : []
  const activeScenarios = collection<FinanceScenario[]>(document, 'scenarios', [])
  const currentScenarioFingerprint = JSON.stringify(activeScenarios.find((scenario) =>
    scenario.id === document.collections.activeScenarioId))
  const activeScenarioEdited = carryover?.activeScenarioFingerprint !== undefined &&
    carryover.activeScenarioFingerprint !== currentScenarioFingerprint
  const cyclePlans = [...previousPlans]
  for (const current of base.planning.cycles) {
    const index = cyclePlans.findIndex((item) => item.month === current.month)
    if (index < 0) cyclePlans.push(current)
    else if (current.status === 'open' && activeScenarioEdited &&
      JSON.stringify(cyclePlans[index].totals) !== JSON.stringify(current.totals)) {
      cyclePlans[index] = { ...current, id: cyclePlans[index].id }
    }
  }
  const funds = Array.isArray(document.collections.forecastFunds)
    ? document.collections.forecastFunds as { id: string; name: string; reservedAmount: number; goalId?: string }[] : []
  return {
    ...base,
    schemaVersion: 8,
    planning: { ...base.planning, cycles: cyclePlans },
    investments: { ...base.investments, valuations },
    forecast: { ...base.forecast, funds: funds.map((fund) => ({
      id: fund.id, name: fund.name, reservedAmountCents: toCents(fund.reservedAmount), goalId: fund.goalId,
    })) },
  }
}

export function backupV8ToRepository(backup: FinTanoBackupV8): RepositoryDocument {
  const base = backupV7ToRepository({ ...backup, schemaVersion: 7 })
  base.collections.forecastFunds = backup.forecast.funds.map((fund) => ({
    id: fund.id, name: fund.name, reservedAmount: fromCents(fund.reservedAmountCents), goalId: fund.goalId,
  }))
  return base
}

export function repositoryToBackupV9(document: RepositoryDocument, exportedAt = new Date().toISOString()): FinTanoBackupV9 {
  const base = repositoryToBackupV8(document, exportedAt)
  const holdings = collection<FinancialHolding[]>(document, 'investmentHoldings', []).map((raw) => valueForeignHolding(normalizeHolding(raw), normalizeExchangeSettings(document.collections.exchangeSettings as ExchangeSettings | undefined)))
  const currentById = new Map(holdings.map((holding) => [holding.id, toCents(holding.marketValue)]))
  const monthlyPlans = Array.isArray(document.collections.monthlyPlans)
    ? (document.collections.monthlyPlans as MonthlyPlan[]).map((raw) => {
      const plan = normalizeMonthlyPlan(raw)
      const { id: _id, name: _name, createdAt: _createdAt, updatedAt: _updatedAt, ...data } =
        scenarioToTemplate(planAsScenario(plan))
      void _id; void _name; void _createdAt; void _updatedAt
      return { id: plan.id, month: plan.month, sourceTemplateId: plan.sourceTemplateId,
        sourceTemplateName: plan.sourceTemplateName, createdAt: plan.createdAt,
        updatedAt: plan.updatedAt, customized: plan.customized, data,
        fixedReference: plan.fixedReference ? { fixedAt: plan.fixedReference.fixedAt,
          template: scenarioToTemplate(plan.fixedReference.scenario) } : undefined }
    }) : undefined
  return {
    ...base, schemaVersion: 9,
    exchangeSettings: document.collections.exchangeSettings === undefined ? undefined : normalizeExchangeSettings(document.collections.exchangeSettings as ExchangeSettings),
    cards: { ...base.cards, thirdParties: collection<CardThirdParty[]>(document, 'cardThirdParties', []).map(({ amount, payments, ...row }) => ({
      ...row, amountCents: toCents(amount), payments: payments.map(({ amount, ...payment }) => ({ ...payment, amountCents: toCents(amount) })),
    })) },
    profile: { ...base.profile, recurringTemplateId: typeof document.collections.recurringTemplateId === 'string'
      ? document.collections.recurringTemplateId : base.profile.activePlanningTemplateId },
    planning: { ...base.planning, monthlyPlans },
    investments: { ...base.investments, holdings: base.investments.holdings.map((holding) => ({
      ...holding,
      fx: holdings.find((row) => row.id === holding.id)?.fx,
      currentValueCents: currentById.get(holding.id) ??
        base.investments.valuations.find((item) => item.holdingId === holding.id)?.valueCents ?? 0,
    })) },
  }
}

export function backupV9ToRepository(backup: FinTanoBackupV9): RepositoryDocument {
  const base = backupV8ToRepository({ ...backup, schemaVersion: 8 })
  if (backup.exchangeSettings !== undefined) base.collections.exchangeSettings = normalizeExchangeSettings(backup.exchangeSettings)
  base.collections.cardThirdParties = (backup.cards.thirdParties ?? []).map(({ amountCents, payments, ...row }) => ({
    ...row, amount: fromCents(amountCents), payments: payments.map(({ amountCents, ...payment }) => ({ ...payment, amount: fromCents(amountCents) })),
  }))
  base.collections.recurringTemplateId = backup.profile.recurringTemplateId ?? backup.profile.activePlanningTemplateId
  const currentById = new Map(backup.investments.holdings.map((holding) => [holding.id, fromCents(holding.currentValueCents)]))
  base.collections.investmentHoldings = (base.collections.investmentHoldings as FinancialHolding[]).map((holding) => ({
    ...holding, marketValue: currentById.get(holding.id) ?? holding.marketValue,
  }))
  if (Array.isArray(backup.planning.monthlyPlans)) {
    base.collections.monthlyPlans = backup.planning.monthlyPlans.map((plan) => normalizeMonthlyPlan({
      ...templateToScenario({ ...plan.data, id: plan.sourceTemplateId,
        name: plan.sourceTemplateName, createdAt: plan.createdAt, updatedAt: plan.updatedAt }),
      id: plan.id, month: plan.month, sourceTemplateId: plan.sourceTemplateId,
      sourceTemplateName: plan.sourceTemplateName, createdAt: plan.createdAt,
      updatedAt: plan.updatedAt, customized: plan.customized,
      fixedReference: plan.fixedReference ? { fixedAt: plan.fixedReference.fixedAt,
        scenario: templateToScenario(plan.fixedReference.template) } : undefined,
    }))
  }
  return base
}

export function createEmptyBackupV7(exportedAt = new Date().toISOString()): FinTanoBackupV7 {
  const month = new Date().toISOString().slice(0, 7)
  return repositoryToBackupV7(
    {
      schemaVersion: 7,
      updatedAt: exportedAt,
      collections: {
        activeCycle: { month, salaryHintDay: 1, cardDueHintDay: 5 },
        activeScenarioId: '',
        scenarios: [],
      },
    },
    exportedAt,
  )
}

export function createEmptyBackupV8(exportedAt = new Date().toISOString()): FinTanoBackupV8 {
  return migrateV7ToV8(createEmptyBackupV7(exportedAt))
}

export function createEmptyBackupV9(exportedAt = new Date().toISOString()): FinTanoBackupV9 {
  return migrateV8ToV9(createEmptyBackupV8(exportedAt))
}

export function migratedBackupFileName(originalName: string): string {
  const base = originalName.replace(/\.json$/i, '')
  return `${base}-v9.json`
}

export function migrationReport(inspection: BackupInspection) {
  return {
    schemaVersion: 9,
    migratedFromVersion: inspection.migratedFromVersion,
    generatedAt: new Date().toISOString(),
    counts: inspection.counts,
    issues: inspection.issues,
  }
}

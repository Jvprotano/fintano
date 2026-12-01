import { useState } from 'react'
import { Archive, CheckCircle2, ChevronDown, Flag, Landmark, Layers, Link2, Plus, RotateCcw, Trash2 } from 'lucide-react'
import { CurrencyInput } from './CurrencyInput'
import { GoalTargetEditor, GoalTargetFields, type GoalTargetDraft } from './GoalTargetFields'
import { LedgerList, LedgerMoveForm } from './Ledger'
import { EmptyState, Meter, Panel, PanelHeader, PrimaryButton, SecondaryButton, SegmentedControl, Tag } from './ui'
import { formatCurrency, formatMonthKey, formatMonths, inputClass } from '../lib/format'
import { goalMonthlySaving, holdingAllocationCapacity, holdingAllocationValue, isFullHoldingAllocation, INCLUSION_LABELS, summarizeGoalNeeds } from '../lib/goals'
import { usableHoldingValue } from '../lib/investments'
import { useFinancasStore, useInvestmentsStore } from '../context/financasStore'
import type { GoalInclusion, GoalKind, GoalSummary } from '../types'

const NET_WORTH_INCLUSIONS: GoalInclusion[] = [
  { type: 'reserve' }, { type: 'investments' }, { type: 'goals' },
]

function TrackingSourcePicker({ selected, onToggle, classes, hasAssets, hasDebts }: {
  selected: GoalInclusion[]
  onToggle: (inclusion: GoalInclusion) => void
  classes: { id: string; name: string; color: string }[]
  hasAssets: boolean
  hasDebts: boolean
}) {
  const isOn = (inclusion: GoalInclusion) => selected.some(
    (item) => item.type === inclusion.type && (item.id ?? '') === (inclusion.id ?? ''),
  )
  const allInvestments = isOn({ type: 'investments' })
  const options: { inclusion: GoalInclusion; label: string; color?: string; muted?: boolean }[] = [
    { inclusion: { type: 'reserve' }, label: INCLUSION_LABELS.reserve },
    { inclusion: { type: 'investments' }, label: INCLUSION_LABELS.investments },
    { inclusion: { type: 'goals' }, label: INCLUSION_LABELS.goals },
    ...classes.map((item) => ({
      inclusion: { type: 'class' as const, id: item.id }, label: item.name,
      color: item.color, muted: allInvestments,
    })),
    ...(hasAssets ? [{ inclusion: { type: 'assets' as const }, label: INCLUSION_LABELS.assets }] : []),
    ...(hasDebts ? [{ inclusion: { type: 'debts' as const }, label: INCLUSION_LABELS.debts }] : []),
  ]

  return <div className="flex flex-wrap gap-1.5">
    {options.map(({ inclusion, label, color, muted }) => {
      const on = isOn(inclusion) && !muted
      return <button
        key={`${inclusion.type}:${inclusion.id ?? ''}`}
        type="button"
        disabled={muted}
        onClick={() => onToggle(inclusion)}
        className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-35 ${on ? 'border-primary-500/60 bg-primary-500/10 text-primary-200' : 'border-dark-border bg-dark-input text-dark-text-muted hover:text-dark-text'}`}
      >
        {color && <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: color }} />}
        {label}
      </button>
    })}
  </div>
}

function FundingSources({ goal }: { goal: GoalSummary }) {
  const { summary, goals, setGoalHoldingAllocation } = useInvestmentsStore()
  const storageKey = `fintano.goal-hidden-holdings.${goal.id}`
  const [hiddenIds, setHiddenIds] = useState<string[]>(() => {
    try {
      const stored: unknown = JSON.parse(localStorage.getItem(storageKey) ?? '[]')
      return Array.isArray(stored) ? stored.filter((id) => typeof id === 'string') : []
    } catch {
      return []
    }
  })
  const holdings = summary.allHoldings.filter((holding) => holding.purpose !== 'emergency_fund')
  const linkedIds = new Set(goal.includes?.filter((item) => item.type === 'holding').map((item) => item.id))
  const hiddenHoldings = holdings.filter((holding) => hiddenIds.includes(holding.id) && !linkedIds.has(holding.id))
  const visibleHoldings = holdings.filter((holding) => !hiddenHoldings.includes(holding))

  function setHoldingHidden(holdingId: string, hidden: boolean) {
    const next = hiddenIds.filter((id) => id !== holdingId)
    if (hidden) next.push(holdingId)
    try {
      if (next.length > 0) localStorage.setItem(storageKey, JSON.stringify(next))
      else localStorage.removeItem(storageKey)
    } catch {
      // A preferência ainda vale enquanto esta seção estiver aberta.
    }
    setHiddenIds(next)
  }

  if (holdings.length === 0) {
    return <div className="rounded-lg border border-dashed border-dark-border p-3 text-xs leading-relaxed text-dark-text-muted">
      Cadastre uma posição de investimento para dizer onde está o dinheiro desta meta. A reserva
      não é oferecida aqui porque ela já tem uma finalidade própria.
    </div>
  }

  return <div className="space-y-2">
    {visibleHoldings.map((holding) => {
      const inclusion = goal.includes?.find(
        (item) => item.type === 'holding' && item.id === holding.id,
      )
      const full = !!inclusion && isFullHoldingAllocation(inclusion)
      const currency = holding.fx?.currency ?? 'BRL'
      const goalCurrency = goal.currency ?? 'BRL'
      const legacy = !!holding.fx && inclusion?.amount !== undefined
      const saveAmount = (value: number) => setGoalHoldingAllocation(goal.id, holding.id, holding.fx
        ? { foreignAmount: value, foreignCurrency: holding.fx.currency } : value)
      const otherGoals = goals
        .filter((item) => item.id !== goal.id && item.kind === 'funding')
        .filter((item) => item.includes?.some((source) => source.type === 'holding' && source.id === holding.id))
      const otherAllocations = otherGoals.flatMap((item) => item.includes ?? [])
        .filter((item) => item.type === 'holding' && item.id === holding.id)
      const usable = usableHoldingValue(holding)
      const usableHolding = { ...holding, marketValue: usable }
      const { maximum, rate } = holdingAllocationCapacity(usableHolding, otherAllocations)
      const current = inclusion?.foreignAmount ?? Math.round((inclusion?.amount ?? 0) / rate * 100) / 100
      const convertible = Math.min(current, Math.round(maximum / rate * 100) / 100)
      const exclusiveElsewhere = otherAllocations.some(isFullHoldingAllocation)
      const currentClaim = inclusion ? holdingAllocationValue(inclusion, usableHolding) : 0
      // Exibe somente centavos que ainda cabem, inclusive quando uma destinação legada vale uma fração de centavo na moeda.
      const freeAmount = full || exclusiveElsewhere ? 0 : Math.max(0, Math.floor((maximum - currentClaim) / rate * 100 + 1e-7) / 100)
      const canUseFreeAmount = freeAmount > 0 && !goal.archivedAt
      const nextAmount = Math.round((current + freeAmount) * 100) / 100
      const addedBrl = Math.min(maximum, nextAmount * rate) - currentClaim
      const addedInGoalCurrency = currency === goalCurrency
        ? addedBrl / rate
        : goal.exchangeRate === null ? null : addedBrl / goal.exchangeRate
      const projectedTotal = canUseFreeAmount && goal.currentInTargetCurrency !== null && addedInGoalCurrency !== null
        ? goal.currentInTargetCurrency + addedInGoalCurrency
        : null
      const projectedRemaining = projectedTotal !== null && goal.targetAmount > 0
        ? Math.max(0, goal.targetAmount * (1 + (goal.marginPct ?? 0) / 100) - projectedTotal)
        : null

      return <div key={holding.id} className="grid gap-3 rounded-lg border border-dark-border/70 bg-dark-input/35 p-3 lg:grid-cols-[1fr_220px] lg:items-center">
        <div className="min-w-0">
          <p className="truncate text-xs font-semibold text-dark-text">{holding.name}</p>
          <p className="mt-0.5 text-xs text-dark-text-muted">
            {holding.institution || 'Instituição não informada'} · {holding.fx ? `${formatCurrency(holding.fx.balance, currency)} na posição · ≈ ${formatCurrency(holding.marketValue)}` : `${formatCurrency(holding.marketValue)} na posição`}
          </p>
          <p className="mt-1.5 text-xs text-dark-text-secondary">
            Sem destinação em metas <strong className={`ml-1 tabular-nums ${freeAmount > 0 ? 'text-primary-400' : 'text-dark-text'}`}>{formatCurrency(freeAmount, currency)}</strong>
          </p>
          {canUseFreeAmount && <p className="mt-1 text-xs tabular-nums text-dark-text-secondary">
            {projectedTotal === null ? 'Informe a cotação para ver o saldo da meta após a destinação.' : <>
              A meta ficaria com <strong className="text-dark-text">{formatCurrency(projectedTotal, goalCurrency)}</strong>
              {projectedRemaining !== null && ` · Faltariam ${formatCurrency(projectedRemaining, goalCurrency)}`}
            </>}
          </p>}
          {full && <p className="mt-1 text-xs text-dark-text-muted">Aportes, resgates e rendimentos atualizam esta meta automaticamente.</p>}
          {otherGoals.length > 0 && <p className="mt-1 text-xs text-dark-text-muted">Para usar 100%, remova antes o vínculo em: {otherGoals.map((item) => `${item.name}${item.archivedAt ? ' (arquivada)' : ''}`).join(', ')}.</p>}
          {!inclusion && <button type="button" onClick={() => setHoldingHidden(holding.id, true)} aria-label={`Ocultar ${holding.name} nesta meta`} className="mt-2 text-xs text-dark-text-secondary hover:text-dark-text hover:underline">Ocultar nesta meta</button>}
        </div>
        <div className="space-y-2">
          <label className="flex items-center gap-2 text-xs text-dark-text-secondary">
            <input type="checkbox" className="accent-primary-500" checked={full} disabled={!full && otherGoals.length > 0} onChange={(event) => event.target.checked ? setGoalHoldingAllocation(goal.id, holding.id, 'full') : saveAmount(holding.fx?.balance ?? usable)} />
            100% da posição
          </label>
          {full ? <p className="text-sm font-semibold tabular-nums text-dark-text">{formatCurrency(holding.fx?.balance ?? goal.holdingAllocations.find((item) => item.holdingId === holding.id)?.allocated ?? 0, currency)} <span className="text-xs font-normal text-dark-text-muted">automático</span></p> : <div>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-dark-text-muted">Valor fixo destinado ({currency})</span>
              {exclusiveElsewhere ? <span className="text-xs text-dark-text-muted">Posição exclusiva de outra meta</span> : <CurrencyInput currency={currency} ariaLabel={`Valor destinado a ${goal.name} de ${holding.name} em ${currency}`} value={current} onChange={saveAmount} className="!py-1.5" />}
            </label>
            {legacy && <div className="mt-2 space-y-1 text-xs text-dark-text-muted">
              <p>Salvo em reais: {formatCurrency(inclusion.amount!)}. Editar ou usar o saldo livre fixa a quantidade em {currency}.</p>
              {!exclusiveElsewhere && convertible > 0 && <SecondaryButton onClick={() => saveAmount(convertible)}>Fixar {formatCurrency(convertible, currency)}</SecondaryButton>}
            </div>}
          </div>}
          {(canUseFreeAmount || inclusion) && <div className="flex flex-wrap items-center gap-2">
            {canUseFreeAmount && <SecondaryButton onClick={() => saveAmount(nextAmount)}>Somar {formatCurrency(freeAmount, currency)} à meta</SecondaryButton>}
            {inclusion && <button type="button" onClick={() => saveAmount(0)} className="text-xs text-dark-text-muted hover:text-rose-300">Remover vínculo</button>}
          </div>}
        </div>
      </div>
    })}
    {hiddenHoldings.length > 0 && <details className="rounded-lg border border-dark-border/60 bg-dark-input/25 p-3">
      <summary className="cursor-pointer text-xs font-medium text-dark-text-secondary">Posições ocultas ({hiddenHoldings.length})</summary>
      <ul className="mt-2 divide-y divide-dark-border/60">
        {hiddenHoldings.map((holding) => <li key={holding.id} className="flex items-center justify-between gap-3 py-2 text-xs">
          <span className="min-w-0 text-dark-text">{holding.name}{holding.institution && <span className="text-dark-text-muted"> · {holding.institution}</span>}</span>
          <button type="button" onClick={() => setHoldingHidden(holding.id, false)} aria-label={`Mostrar ${holding.name} nesta meta`} className="shrink-0 text-dark-text-secondary hover:text-dark-text hover:underline">Mostrar nesta meta</button>
        </li>)}
      </ul>
    </details>}
  </div>
}

function GoalRow({ goal }: { goal: GoalSummary }) {
  const { addGoalTransaction, removeGoalTransaction, setGoalTransactionCycle, resolveGoalKind, removeGoal, restoreGoal, deleteEmptyGoal, updateGoal, toggleGoalInclusion, summary } = useInvestmentsStore()
  const { activeCycle } = useFinancasStore()
  const [expanded, setExpanded] = useState(false)
  const [deleteError, setDeleteError] = useState('')
  const kind = goal.kind ?? 'funding'
  const foreign = !!goal.currency && goal.currency !== 'BRL'
  const lateBy = goal.monthsLeft !== null && goal.monthsLeft < 0 ? -goal.monthsLeft : 0
  const unavailable = goal.holdingAllocations.reduce((sum, item) => sum + item.unavailable, 0)
  const monthlySaving = goalMonthlySaving(goal)

  return <div className="rounded-xl border border-dark-border/70 bg-dark-surface/40">
    <button type="button" onClick={() => setExpanded((prev) => !prev)} aria-expanded={expanded} className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-white/[0.03]">
      <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: goal.color }} />
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1.5 truncate text-sm font-semibold text-dark-text">
          {goal.name}
          {goal.isComplete && <CheckCircle2 size={13} className="shrink-0 text-primary-400" aria-label={foreign ? 'Coberta pelo câmbio utilizado' : 'Concluída'} />}
        </p>
        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-dark-text-muted">
          <Tag>{kind === 'funding' ? <><Link2 size={10} /> Dinheiro destinado</> : <><Layers size={10} /> Indicador</>}</Tag>
          {goal.archivedAt && <Tag>Arquivada</Tag>}
          {goal.archivedAt && goal.ownBalance > 0 && <Tag>Saldo ainda no patrimônio</Tag>}
          {goal.targetMonth && <Tag>{formatMonthKey(goal.targetMonth)}</Tag>}
          {goal.groupName && <Tag>{goal.groupName}</Tag>}
          {goal.includedLabels.length > 0 && <span className="truncate">{goal.includedLabels.join(' + ')}</span>}
          {lateBy > 0 && !goal.isComplete && <span className="text-amber-400">{formatMonths(lateBy)} atrasada</span>}
        </div>
      </div>
      <div className="shrink-0 text-right">
        <p className="text-sm font-semibold tabular-nums text-dark-text">{foreign ? formatCurrency(goal.targetAmount, goal.currency) : formatCurrency(goal.current)}</p>
        {foreign && <p className="mt-1 text-xs tabular-nums text-dark-text-secondary">{formatCurrency(goal.current)} destinados{goal.currentInTargetCurrency !== null ? ` ≈ ${formatCurrency(goal.currentInTargetCurrency, goal.currency)}` : ''}</p>}
        <p className="text-xs tabular-nums text-dark-text-muted">
          {goal.targetAmount > 0 ? goal.progress === null ? 'Aguardando cotação em Configurações' : foreign ? `${goal.progress.toFixed(0)}% do objetivo${goal.marginPct ? ` · margem ${goal.marginPct}%` : ''}` : `${goal.progress.toFixed(0)}% de ${formatCurrency(goal.targetAmount)}` : 'sem valor-alvo'}
        </p>
        {goal.targetAmount > 0 && goal.remaining !== null && <p className="mt-1 text-xs tabular-nums text-dark-text-secondary">
          Falta {foreign ? `${formatCurrency(goal.remainingInTargetCurrency, goal.currency)} ≈ ` : ''}{formatCurrency(goal.remaining)}
        </p>}
        {!goal.archivedAt && monthlySaving !== null && monthlySaving > 0 && <p className="mt-1 text-xs tabular-nums text-dark-text-secondary">Guardar {formatCurrency(monthlySaving)}/mês</p>}
      </div>
      <ChevronDown size={15} className={`shrink-0 text-dark-text-muted transition-transform ${expanded ? 'rotate-180' : ''}`} />
    </button>

    {goal.targetAmountBrl !== null && goal.targetAmountBrl > 0 && <div className="px-4 pb-3"><Meter value={goal.current} max={goal.targetAmountBrl} color={goal.color} overIsBad={false} /></div>}

    {expanded && <div className="space-y-4 border-t border-dark-border/60 px-4 py-4">
      <label className="block max-w-md"><span className="mb-1 block text-xs text-dark-text-muted">Nome</span><input value={goal.name} onChange={(event) => updateGoal(goal.id, { name: event.target.value })} className={`${inputClass} !py-1.5`} /></label>
      <GoalTargetEditor goal={goal} />
      {foreign && <p className="text-xs text-dark-text-muted">{goal.ownedInTargetCurrency > 0 ? `${formatCurrency(goal.ownedInTargetCurrency, goal.currency)} já disponíveis nesta moeda nas posições vinculadas. O restante equivale aos outros saldos pelo custo de compra configurado.` : 'O equivalente indica quanto os reais destinados comprariam pelo câmbio utilizado. Informe o saldo em moeda na posição quando ela já guarda euros ou dólares.'}</p>}

      {kind === 'funding' ? <div>
        <div className="mb-2">
          <p className="text-xs font-semibold text-dark-text">Onde está o dinheiro desta meta</p>
          <p className="mt-0.5 text-xs leading-relaxed text-dark-text-muted">Destine um valor fixo ou marque 100% para acompanhar automaticamente a posição inteira. O patrimônio conta esse dinheiro uma única vez. Na previdência, só entra o saldo utilizável.</p>
        </div>
        <FundingSources goal={goal} />
      </div> : <div>
        <p className="mb-2 text-xs font-semibold text-dark-text">O que este indicador mede</p>
        <TrackingSourcePicker selected={goal.includes ?? []} onToggle={(inclusion) => toggleGoalInclusion(goal.id, inclusion)} classes={summary.classes} hasAssets={summary.physicalAssets > 0} hasDebts={summary.liabilities > 0} />
      </div>}

      {unavailable > 0 && <p className="rounded-lg border border-amber-500/25 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">{formatCurrency(unavailable)} deixou de estar coberto porque o saldo de uma posição caiu. Ajuste a destinação acima.</p>}

      <div className="grid grid-cols-2 gap-2 text-xs">
        <div className="rounded-md bg-dark-input/60 px-2.5 py-2"><span className="block text-dark-text-muted">{kind === 'funding' ? 'Em posições' : 'Valor medido'}</span><strong className="tabular-nums text-dark-text">{formatCurrency(kind === 'funding' ? goal.allocatedBalance : goal.trackingBalance)}</strong></div>
        <div className="rounded-md bg-dark-input/60 px-2.5 py-2"><span className="block text-dark-text-muted">Sem posição</span><strong className="tabular-nums text-dark-text">{formatCurrency(goal.ownBalance)}</strong></div>
      </div>

      {kind === 'funding' && <details className="rounded-lg border border-dark-border/60 bg-dark-input/25 p-3">
        <summary className="cursor-pointer text-xs font-medium text-dark-text-secondary">Dinheiro sem posição cadastrada</summary>
        <p className="mt-2 text-xs leading-relaxed text-dark-text-muted">Use somente para dinheiro guardado fora das posições acima. Se ele está em CDB, ETF ou caixinha, cadastre a posição e destine o valor para evitar uma origem indefinida.</p>
        <div className="mt-3 space-y-3">
          <LedgerMoveForm
            onMove={(amount, note, cycleMonth, occurredOn) =>
              addGoalTransaction(goal.id, amount, note, cycleMonth, occurredOn)
            }
            inLabel="Guardar"
            outLabel="Resgatar"
            disableOut={goal.ownBalance <= 0}
            cycleMonth={activeCycle.month}
          />
          <LedgerList
            transactions={goal.transactions}
            onRemove={(id) => removeGoalTransaction(goal.id, id)}
            onCycleMonthChange={(id, cycleMonth) =>
              setGoalTransactionCycle(goal.id, id, cycleMonth)
            }
            onKindChange={(id, entryKind) => resolveGoalKind(goal.id, id, entryKind)}
            inLabel="Guardado"
            outLabel="Resgatado"
          />
        </div>
      </details>}

      <button type="button" onClick={() => goal.archivedAt ? restoreGoal(goal.id) : removeGoal(goal.id)} className="inline-flex items-center gap-1.5 text-xs font-medium text-dark-text-muted transition-colors hover:text-dark-text">{goal.archivedAt ? <RotateCcw size={13} /> : <Archive size={13} />} {goal.archivedAt ? 'Restaurar meta' : 'Arquivar meta'}</button>
      {goal.transactions.length === 0 && (goal.includes?.length ?? 0) === 0 && <button type="button" onClick={() => {
        if (!deleteEmptyGoal(goal.id)) setDeleteError('Exclusão recusada: um evento ou compromisso ainda está vinculado a esta meta.')
      }} className="ml-3 inline-flex items-center gap-1.5 text-xs text-dark-text-muted hover:text-rose-400"><Trash2 size={13} /> Excluir cadastro vazio</button>}
      {deleteError && <p role="alert" className="text-xs text-amber-200">{deleteError}</p>}
    </div>}
  </div>
}

export function GoalsSection() {
  const { goals, addGoal, summary } = useInvestmentsStore()
  const { activeCycle } = useFinancasStore()
  const [open, setOpen] = useState(false)
  const [kind, setKind] = useState<GoalKind>('funding')
  const [name, setName] = useState('')
  const [target, setTarget] = useState<GoalTargetDraft>({ targetAmount: 0, currency: 'BRL', marginPct: 0 })
  const [createError, setCreateError] = useState('')
  const [includes, setIncludes] = useState<GoalInclusion[]>([])

  const toggleInclusion = (inclusion: GoalInclusion) => setIncludes((prev) => {
    const matches = (item: GoalInclusion) => item.type === inclusion.type && (item.id ?? '') === (inclusion.id ?? '')
    return prev.some(matches) ? prev.filter((item) => !matches(item)) : [...prev, inclusion]
  })
  const selectKind = (next: GoalKind) => {
    setKind(next)
    setIncludes(next === 'tracking' ? NET_WORTH_INCLUSIONS : [])
  }
  const handleAdd = () => {
    if (!name.trim()) return
    if (target.currency !== 'BRL' && target.targetAmount <= 0) { setCreateError('Informe o valor do objetivo na moeda escolhida.'); return }
    if (!addGoal({ name, ...target, kind, includes })) { setCreateError('Não foi possível salvar a meta. Seu cadastro foi mantido para tentar novamente.'); return }
    setCreateError('')
    setName(''); setTarget({ targetAmount: 0, currency: 'BRL', marginPct: 0 }); setIncludes([]); setKind('funding'); setOpen(false)
  }
  const activeGoals = goals.filter((goal) => !goal.archivedAt)
  const archivedGoals = goals.filter((goal) => goal.archivedAt)
  const needs = summarizeGoalNeeds(goals)

  return <Panel>
    <PanelHeader
      title="Metas"
      icon={<Flag size={16} />}
      description="Acompanhe quanto falta e quanto guardar por mês para cumprir o prazo de cada meta."
      actions={<SecondaryButton onClick={() => setOpen((prev) => !prev)}><Plus size={14} /> Nova meta</SecondaryButton>}
    />

    {activeGoals.length > 0 && <div className="mt-4 rounded-xl border border-dark-border/70 bg-dark-input/35 p-4">
      <dl className="grid grid-cols-2 gap-6">
        <div><dt className="text-xs text-dark-text-muted">Total que falta{needs.remainingPartial ? ' · parcial' : ''}</dt><dd className="mt-1 text-xl font-semibold tabular-nums text-dark-text">{needs.hasPricedTargets ? formatCurrency(needs.remaining) : 'A definir'}</dd></div>
        <div><dt className="text-xs text-dark-text-muted">Guardar por mês{needs.monthlyPartial ? ' · parcial' : ''}</dt><dd className="mt-1 text-xl font-semibold tabular-nums text-dark-text">{needs.hasPricedTargets && (!needs.monthlyPartial || needs.monthly > 0) ? formatCurrency(needs.monthly) : 'A definir'}</dd></div>
      </dl>
      <p className="mt-3 text-xs leading-relaxed text-dark-text-secondary">Soma das necessidades de cada meta, incluindo indicadores. Ritmo a partir de {formatMonthKey(activeCycle.month)} até cada prazo, incluindo o mês final; diminui conforme as metas são cumpridas.</p>
      <p className="mt-1 text-xs leading-relaxed text-dark-text-muted">Sem antecipar rendimentos ou entradas previstas. Metas em moeda estrangeira usam o câmbio e a margem configurados.</p>
      {needs.monthlyPartial && <p className="mt-2 text-xs leading-relaxed text-amber-200">{[
        needs.unpriced > 0 ? `${needs.unpriced} meta(s) sem cotação: falta e ritmo pendentes` : '',
        needs.withoutTarget > 0 ? `${needs.withoutTarget} meta(s) sem valor-alvo: fora dos totais` : '',
        needs.withoutDeadline > 0 ? `${needs.withoutDeadline} meta(s) sem prazo: fora do ritmo mensal` : '',
        needs.overdue > 0 ? `${needs.overdue} meta(s) com prazo vencido: falta incluída no total, revise o prazo para calcular o ritmo` : '',
      ].filter(Boolean).join(' · ')}.</p>}
    </div>}

    {open && <div className="mt-4 space-y-3 rounded-xl border border-dark-border bg-dark-surface/60 p-4">
      <SegmentedControl options={[{ value: 'funding' as const, label: 'Objetivo com dinheiro' }, { value: 'tracking' as const, label: 'Indicador patrimonial' }]} value={kind} onChange={selectKind} />
      <p className="text-xs leading-relaxed text-dark-text-muted">{kind === 'funding' ? 'Para viagem, entrada, carro ou outro objetivo: depois de criar, escolha quanto de cada posição pertence a ele.' : 'Para acompanhar um marco amplo, como patrimônio líquido ou total investido, sem reservar dinheiro específico.'}</p>
      <label className="block max-w-md"><span className="mb-1 block text-xs text-dark-text-muted">Nome</span><input autoFocus value={name} onChange={(event) => setName(event.target.value)} placeholder={kind === 'funding' ? 'ex.: Gastar Europa' : 'ex.: Patrimônio 2027'} className={inputClass} /></label>
      <GoalTargetFields value={target} onChange={setTarget} />
      {createError && <p role="alert" className="text-xs text-rose-200">{createError}</p>}
      {kind === 'tracking' && <div><span className="mb-1.5 block text-xs text-dark-text-muted">Saldos que entram no indicador</span><TrackingSourcePicker selected={includes} onToggle={toggleInclusion} classes={summary.classes} hasAssets={summary.physicalAssets > 0} hasDebts={summary.liabilities > 0} /></div>}
      <div className="flex gap-2"><PrimaryButton onClick={handleAdd} disabled={!name.trim()}><Plus size={15} /> Criar meta</PrimaryButton><SecondaryButton onClick={() => setOpen(false)}>Cancelar</SecondaryButton></div>
    </div>}

    <div className="mt-4">{activeGoals.length === 0 ? <EmptyState icon={<Landmark size={24} />} title="Nenhuma meta ativa">Crie um objetivo e depois indique em quais posições o dinheiro está. Assim o patrimônio não é duplicado e cada real ganha uma finalidade clara.</EmptyState> : <div className="space-y-2">{activeGoals.map((goal) => <GoalRow key={goal.id} goal={goal} />)}</div>}</div>
    {archivedGoals.length > 0 && <details className="mt-4 rounded-xl border border-dark-border-subtle bg-dark-surface/30 p-3">
      <summary className="cursor-pointer text-sm font-medium text-dark-text-secondary">Metas arquivadas ({archivedGoals.length})</summary>
      <p className="mt-2 text-xs leading-relaxed text-dark-text-muted">O livro-razão permanece no Histórico. Saldos próprios ainda fazem parte do patrimônio.</p>
      <div className="mt-3 space-y-2">{archivedGoals.map((goal) => <GoalRow key={goal.id} goal={goal} />)}</div>
    </details>}
  </Panel>
}

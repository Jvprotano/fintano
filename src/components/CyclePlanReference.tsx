import { useCallback, useState } from 'react'
import { useFinancasStore } from '../context/financasStore'
import { usePlanningWorkspace } from '../context/planningStore'
import { repositoryRevision } from '../data/repositoryCommand'
import { formatCurrency, formatDate, formatMonthKey } from '../lib/format'
import type { FinanceScenario } from '../types'
import { ConfirmationDialog, SecondaryButton } from './ui'

export function CyclePlanReference() {
  const { scenarios, activeCycle, metrics, planComparison, history } = useFinancasStore()
  const { selectedId, hasChanges, select } = usePlanningWorkspace()
  const [error, setError] = useState('')
  const [review, setReview] = useState<{
    source: Pick<FinanceScenario, 'id' | 'name' | 'updatedAt'>
    revision: string | null
  } | null>(null)
  const closeReview = useCallback(() => setReview(null), [])
  const month = formatMonthKey(activeCycle.month)
  const closed = history.snapshots.some((item) => item.month === activeCycle.month)
  const rows = [
    ['Salário na conta', planComparison.paycheck, metrics.paycheckInAccount],
    ['Contas fora do cartão', planComparison.costs, metrics.costsOnAccount],
    ['Desejos fora do cartão', planComparison.wants, metrics.wantsOnAccount],
    ['Cartão', planComparison.card, metrics.plannedOnCard],
    ['Investimentos pessoais', planComparison.invested, metrics.totalPlannedInvestment],
  ] as const
  if (selectedId) {
    return (
      <div className="border-t border-dark-border-subtle pt-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs leading-relaxed text-dark-text-muted">
            {closed ? `O ciclo de ${month} está fechado.`
              : planComparison.fixedAt ? `O ciclo de ${month} já tem uma referência fixada.`
              : hasChanges ? 'Salve o rascunho para poder usar estes valores no ciclo.'
              : `Use este cenário se quiser adotá-lo como plano e referência de ${month}.`}
          </p>
          {!closed && !planComparison.fixedAt && !hasChanges && <SecondaryButton onClick={() => {
            const { id, name, updatedAt } = scenarios.activeScenarioAll
            setError('')
            setReview({ source: { id, name, updatedAt }, revision: repositoryRevision() })
          }}>Revisar para usar e fixar</SecondaryButton>}
        </div>
        {error && <p role="alert" className="mt-2 text-xs text-rose-200">{error}</p>}
        <ConfirmationDialog
          open={review !== null}
          title={`Usar e fixar o cenário em ${month}?`}
          description={review && <div className="space-y-3">
            <p>O cenário <strong>{review.source.name}</strong> substituirá o plano de {month}. Seus valores serão fixados como referência para o Histórico.</p>
            <table className="w-full text-xs tabular-nums">
              <thead className="text-dark-text-muted">
                <tr><th scope="col" className="pb-1 text-left font-medium">Valores planejados</th><th scope="col" className="pb-1 text-right font-medium">Plano do ciclo</th><th scope="col" className="pb-1 text-right font-medium">Cenário</th></tr>
              </thead>
              <tbody>{rows.map(([label, current, proposed]) => (
                <tr key={label} className="border-t border-dark-border-subtle">
                  <th scope="row" className="py-1 pr-2 text-left font-normal">{label}</th>
                  <td className="py-1 text-right whitespace-nowrap">{formatCurrency(current)}</td>
                  <td className="py-1 pl-2 text-right whitespace-nowrap">{formatCurrency(proposed)}</td>
                </tr>
              ))}</tbody>
            </table>
            <p>Recebimentos, pagamentos e o modelo dos próximos ciclos permanecem como estão.</p>
          </div>}
          confirmLabel="Usar e fixar neste ciclo"
          onClose={closeReview}
          onConfirm={() => {
            if (!review) return
            const result = scenarios.useAndFixScenario(review.source, review.revision)
            if (result.ok) select(null)
            else setError(result.message)
          }}
        />
      </div>
    )
  }
  return (
    <div className="border-t border-dark-border-subtle pt-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="min-w-0 text-xs leading-relaxed text-dark-text-muted">
          {planComparison.fixedAt
            ? `Plano de ${month} fixado em ${formatDate(planComparison.fixedAt)}. Ajustes preservam essa referência para o Histórico.`
            : closed ? 'Ciclo fechado. Consulte a comparação em Histórico.'
            : 'Fixe o plano para comparar sua intenção original com o realizado ao fechar o ciclo. Isso não atualiza o modelo dos próximos meses.'}
        </p>
        {!planComparison.fixedAt && !closed && <SecondaryButton onClick={() => {
          setError(scenarios.fixCurrentPlan(repositoryRevision()) ? '' : 'Não foi possível fixar o plano. Confira o armazenamento e tente novamente.')
        }}>Fixar plano do ciclo</SecondaryButton>}
      </div>
      {planComparison.fixedAt && <details className="mt-2 text-xs">
        <summary className="cursor-pointer font-medium text-dark-text-secondary">Consultar plano fixado</summary>
        <div className="mt-3 space-y-2">{rows.map(([label, fixed, current]) => (
          <div key={label} className="flex flex-wrap justify-between gap-x-4 gap-y-1 border-b border-dark-border-subtle pb-2">
            <span className="text-dark-text-secondary">{label}</span>
            <span className="tabular-nums text-dark-text-muted">fixado {formatCurrency(fixed)}{Math.abs(current - fixed) > 0.005 && ` · ajustado ${formatCurrency(current)}`}</span>
          </div>
        ))}</div>
      </details>}
      {error && <p role="alert" className="mt-2 text-xs text-rose-200">{error}</p>}
    </div>
  )
}

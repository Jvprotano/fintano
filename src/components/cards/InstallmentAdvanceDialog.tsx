import { useId, useLayoutEffect, useRef, useState } from 'react'
import { formatCurrency } from '../../lib/format'
import type { CreditCardEntry } from '../../types'
import { FormField, PrimaryButton, SecondaryButton } from '../ui'

export function InstallmentAdvanceDialog({ entry, max, onConfirm, onClose }: {
  entry: CreditCardEntry
  max: number
  onConfirm: (count: number) => boolean
  onClose: () => void
}) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const descriptionId = useId()
  const [quantity, setQuantity] = useState('1')
  const [saveFailed, setSaveFailed] = useState(false)
  const count = Number(quantity)
  const valid = Number.isInteger(count) && count >= 1 && count <= max

  useLayoutEffect(() => {
    const dialog = dialogRef.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      onKeyDown={(event) => event.stopPropagation()}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      className="app-modal app-panel-shadow fixed inset-0 m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-2xl border border-dark-border bg-dark-card p-5 text-dark-text shadow-2xl shadow-black/50 backdrop:bg-black/65 backdrop:backdrop-blur-sm"
    >
      <h2 id={titleId} className="text-base font-semibold tracking-tight">Antecipar parcelas</h2>
      <p id={descriptionId} className="mt-2 text-sm leading-relaxed text-dark-text-secondary">
        <strong className="font-medium text-dark-text">{entry.description}</strong>
        {' · '}{max} {max === 1 ? 'parcela restante' : 'parcelas restantes'}
      </p>
      <form
        className="mt-5 space-y-4"
        onSubmit={(event) => {
          event.preventDefault()
          if (!valid) return
          if (onConfirm(count)) onClose()
          else setSaveFailed(true)
        }}
      >
        <div className="flex flex-wrap items-end gap-2">
          <FormField label="Quantidade de parcelas">
            <input
              type="number"
              min={1}
              max={max}
              required
              value={quantity}
              onChange={(event) => setQuantity(event.target.value)}
              className="app-field min-h-10 w-full px-3 py-2 text-sm tabular-nums"
            />
          </FormField>
          {max > 1 && <SecondaryButton onClick={() => setQuantity(String(max))}>Todas ({max})</SecondaryButton>}
        </div>
        <p className="flex items-baseline justify-between gap-3 text-sm text-dark-text-secondary">
          Valor a antecipar
          <strong className="text-base font-semibold tabular-nums text-dark-text">{valid ? formatCurrency(count * entry.amount) : '—'}</strong>
        </p>
        {saveFailed && <p role="alert" className="text-sm text-rose-200">Não foi possível antecipar as parcelas. Confira o estado dos dados antes de tentar novamente.</p>}
        <div className="flex justify-end gap-2">
          <SecondaryButton onClick={onClose}>Cancelar</SecondaryButton>
          <PrimaryButton type="submit" disabled={!valid}>Confirmar antecipação</PrimaryButton>
        </div>
      </form>
    </dialog>
  )
}

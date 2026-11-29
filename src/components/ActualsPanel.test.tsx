// @vitest-environment jsdom
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { CostAdjustmentControl } from './ActualsPanel'

describe('CostAdjustmentControl', () => {
  it('adiciona valores em sequência após confirmar pelo botão', async () => {
    const user = userEvent.setup()
    const onAdjust = vi.fn().mockReturnValue(true)
    render(<CostAdjustmentControl costName="Supermercado" onAdjust={onAdjust} />)

    const toggle = screen.getByRole('button', { name: 'Adicionar valor a Supermercado' })
    await user.click(toggle)
    const input = screen.getByRole<HTMLInputElement>('textbox', { name: 'Valor para adicionar em Supermercado' })
    await user.type(input, '30000')
    await user.click(
      screen.getByRole('button', { name: 'Confirmar valor para adicionar em Supermercado' }),
    )

    expect(document.activeElement).toBe(input)
    expect(input.value).toBe('')
    await user.keyboard('1250{Enter}')

    expect(onAdjust.mock.calls).toEqual([[300], [12.5]])
    await user.click(toggle)
    expect(screen.queryByRole('textbox')).toBeNull()
  })

  it('subtrai valores em sequência com Enter', async () => {
    const user = userEvent.setup()
    const onAdjust = vi.fn().mockReturnValue(true)
    render(<CostAdjustmentControl costName="Farmácia" onAdjust={onAdjust} />)

    await user.click(screen.getByRole('button', { name: 'Diminuir valor de Farmácia' }))
    const input = screen.getByRole('textbox', { name: 'Valor para diminuir em Farmácia' })
    await user.type(input, '5050{Enter}')
    await user.keyboard('1250{Enter}{Enter}')

    expect(onAdjust.mock.calls).toEqual([[-50.5], [-12.5]])
    expect(document.activeElement).toBe(input)
  })
})

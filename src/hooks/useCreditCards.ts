import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { readRepositoryDocument, useRepositoryState, type RepositoryDocument } from '../data/repository'
import { repositoryRevision, runRepositoryCommand, type CommandResult } from '../data/repositoryCommand'
import type {
  CreditCardAccount,
  CardThirdParty,
  CreditCardEntry,
  CreditCardSettings,
} from '../types'
import {
  buildRemainingInstallmentsAmount,
  calculateCreditCardSummary,
  carryUnappliedCredits,
  describeCardCycles,
  inferDueMonthFromPaymentDate,
  normalizeCreditCardSettings,
  normalizeCardAccount,
  normalizeCreditCardEntry,
  syncGeneratedNextEntries,
  unregisteredCardNames,
} from '../lib/creditCards'
import {
  createPaidInvoiceSnapshot,
  normalizePaidInvoiceSnapshots,
  summarizeInvoiceEntries,
  withCardEntrySpendingMonth,
  type PaidInvoiceSnapshot,
} from '../lib/cardCycleAccounting'
import { addMonths, monthKey, uid } from '../lib/shared'
import { normalizeActiveCycle } from '../lib/activeCycle'
import { createAutoBackupNow } from '../lib/backup'
import { normalizeText } from '../lib/shared'
import { cardCycleForDueMonth, cardDueMonthForCycle } from '../lib/cardCalendar'
import { pendingCardInvoices } from '../lib/cardCycleView'
import { saveCardCalendar } from '../data/cardCalendarCommand'

function defaultSettingsForCycle(month: string, dueDay = 5): CreditCardSettings {
  const currentDueMonth = month
  return { paymentDate: `${String(dueDay).padStart(2, '0')}/${currentDueMonth.slice(5)}`,
    currentDueMonth, personalSpendingLimit: 1500 }
}

type EntryWithSpendingMonth = CreditCardEntry & { spendingMonth?: string }

function expectedSpendingMonth(entry: CreditCardEntry, currentDueMonth: string) {
  if (entry.spendingMonth) return entry.spendingMonth
  return addMonths(entry.dueMonth ?? (entry.cycle === 'current' ? currentDueMonth : addMonths(currentDueMonth, 1)), -1)
}

function hasExpectedSpendingMonth(entry: CreditCardEntry, currentDueMonth: string) {
  return (entry as EntryWithSpendingMonth).spendingMonth === expectedSpendingMonth(entry, currentDueMonth)
}

function normalizeEntryForDueMonth(entry: CreditCardEntry, currentDueMonth: string): CreditCardEntry {
  const spendingMonth = (entry as EntryWithSpendingMonth).spendingMonth
  const normalized = normalizeCreditCardEntry(entry)
  const withStoredMonth = { ...normalized,
    dueMonth: normalized.dueMonth ?? (normalized.cycle === 'current' ? currentDueMonth : addMonths(currentDueMonth, 1)),
    ...(spendingMonth ? { spendingMonth } : {}),
  }
  return withCardEntrySpendingMonth(withStoredMonth, currentDueMonth)
}

export function migrateCardIdentityInDocument(document: RepositoryDocument): RepositoryDocument {
  const active = normalizeActiveCycle(document.collections.activeCycle as Parameters<typeof normalizeActiveCycle>[0])
  const settings = normalizeCreditCardSettings((document.collections.cardSettings as CreditCardSettings | undefined) ??
    defaultSettingsForCycle(active.month, active.cardDueHintDay))
  const dueMonth = settings.currentDueMonth ?? active.month
  const entries = Array.isArray(document.collections.cardEntries) ? document.collections.cardEntries as CreditCardEntry[] : []
  const stored = Array.isArray(document.collections.cardAccounts) ? document.collections.cardAccounts as CreditCardAccount[] : []
  const accounts: CreditCardAccount[] = stored.map((account) => ({ ...normalizeCardAccount(account),
    currentDueMonth: account.currentDueMonth ?? dueMonth }))
  const byName = new Map(accounts.map((account) => [normalizeText(account.name), account]))
  const migrated = entries.map((entry) => {
    let account = accounts.find((item) => item.id === entry.accountId)
    if (!account) account = byName.get(normalizeText(entry.cardName))
    if (!account) {
      const name = entry.cardName?.trim() || 'Cartão'
      const created = normalizeCardAccount({ id: uid(), name, closingDay: 30,
        dueDay: Number(settings.paymentDate.slice(0, 2)) || 5, limit: 0, currentDueMonth: dueMonth })
      account = created
      accounts.push(created)
      byName.set(normalizeText(name), created)
    }
    return normalizeEntryForDueMonth({ ...entry, accountId: account.id,
      dueMonth: entry.dueMonth ?? (entry.cycle === 'current' ? account.currentDueMonth ?? dueMonth : addMonths(account.currentDueMonth ?? dueMonth, 1)) }, dueMonth)
  })
  return { ...document, collections: { ...document.collections,
    cardAccounts: accounts, cardEntries: migrated } }
}

function normalizeEntriesForDueMonth(entries: CreditCardEntry[], currentDueMonth: string) {
  return entries.map((entry) => normalizeEntryForDueMonth(entry, currentDueMonth))
}

function syncEntriesForDueMonth(entries: CreditCardEntry[], currentDueMonth: string) {
  const normalized = normalizeEntriesForDueMonth(entries, currentDueMonth)
  // A próxima fatura é formada no mês em que a fatura atual vence.
  return normalizeEntriesForDueMonth(
    syncGeneratedNextEntries(normalized, currentDueMonth),
    currentDueMonth,
  )
}

function openInvoiceEntries(entries: CreditCardEntry[], dueMonth: string) {
  const nextDueMonth = addMonths(dueMonth, 1)
  const currentAndNext = entries.filter((entry) => entry.dueMonth === dueMonth || entry.dueMonth === nextDueMonth)
  return [
    ...entries.filter((entry) => !currentAndNext.includes(entry)),
    ...syncEntriesForDueMonth(currentAndNext.map((entry) => entry.dueMonth === dueMonth
      ? { ...entry, cycle: 'current', autoGenerated: false, sourceEntryId: undefined }
      : { ...entry, cycle: 'next' }), dueMonth),
  ]
}

function cardRemovalBlock(
  account: CreditCardAccount,
  accounts: CreditCardAccount[],
  entries: CreditCardEntry[],
  paidInvoices: PaidInvoiceSnapshot[],
  thirdParties: CardThirdParty[],
) {
  const name = normalizeText(account.name)
  const belongsToCard = (entry: Pick<CreditCardEntry, 'accountId' | 'cardName'>) =>
    entry.accountId === account.id ||
    (!accounts.some(({ id }) => id === entry.accountId) && normalizeText(entry.cardName ?? '') === name)
  if (entries.some(belongsToCard)) return 'Tem lançamentos.'
  if (paidInvoices.some((invoice) => invoice.accountId === account.id ||
    invoice.entries?.some(belongsToCard) || invoice.credits?.some(belongsToCard) ||
    invoice.identification?.cards.some(({ accountId }) => accountId === account.id) ||
    invoice.calendarAdjustments?.some(({ accountId }) => accountId === account.id))) return 'Tem histórico de faturas.'
  if (thirdParties.some(({ accountId }) => accountId === account.id)) return 'Tem registros de terceiros.'
  return null
}

export function advanceEmptyInvoicesAtClose(document: RepositoryDocument, cycleMonth: string): RepositoryDocument {
  const accounts = document.collections.cardAccounts as CreditCardAccount[] | undefined
  if (!accounts?.length) return document
  let entries = document.collections.cardEntries as CreditCardEntry[] | undefined ?? []
  let advanced = false
  const nextAccounts = accounts.map((account) => {
    const through = cardDueMonthForCycle(account, cycleMonth)
    const openMonth = account.currentDueMonth
    if (!openMonth || openMonth > through || entries.some((entry) =>
      entry.accountId === account.id && entry.dueMonth && entry.dueMonth >= openMonth && entry.dueMonth <= through)) return account
    const nextDueMonth = addMonths(through, 1)
    const opening = entries.filter((entry) => entry.accountId === account.id && entry.dueMonth && entry.dueMonth >= nextDueMonth)
    if (opening.some((entry) => entry.dueMonth === nextDueMonth)) {
      entries = [...entries.filter((entry) => !opening.includes(entry)), ...openInvoiceEntries(opening, nextDueMonth)]
    }
    advanced = true
    return { ...account, currentDueMonth: nextDueMonth }
  })
  return advanced ? { ...document, collections: { ...document.collections, cardAccounts: nextAccounts, cardEntries: entries } } : document
}

export function payInvoiceInDocument(
  document: RepositoryDocument,
  expectedDueMonth: string,
  accountId?: string,
): RepositoryDocument | null {
  const migrated = migrateCardIdentityInDocument(document)
  const accounts = migrated.collections.cardAccounts as CreditCardAccount[]
  const account = accountId ? accounts.find((item) => item.id === accountId) : accounts.length === 1 ? accounts[0] : undefined
  const openMonth = account?.currentDueMonth
  if (!account || !openMonth || expectedDueMonth < openMonth) return null
  const accountEntries = migrated.collections.cardEntries as CreditCardEntry[]
  const matching = accountEntries.filter((entry) => entry.accountId === account.id)
  const current = matching.filter((entry) => entry.dueMonth === expectedDueMonth)
  if (!current.length || matching.some((entry) => entry.dueMonth && entry.dueMonth >= openMonth &&
    entry.dueMonth < expectedDueMonth)) return null
  const existing = normalizePaidInvoiceSnapshots(migrated.collections.cardPaidInvoices)
  if (existing.some((item) => item.accountId === account.id && item.dueMonth === expectedDueMonth)) return null
  const totals = summarizeInvoiceEntries(current)
  const snapshot = createPaidInvoiceSnapshot({ entries: current.map((entry) => ({ ...entry, cycle: 'current' })),
    currentDueMonth: expectedDueMonth, accountId: account.id,
    total: totals.total, personalTotal: totals.personalTotal })
  const nextDueMonth = addMonths(expectedDueMonth, 1)
  const normalized = syncEntriesForDueMonth(matching.map((entry) => ({ ...entry,
    cycle: entry.dueMonth === expectedDueMonth ? 'current' : 'next' })), expectedDueMonth)
  const next = normalized.filter((entry) => entry.dueMonth === nextDueMonth)
  const carried = carryUnappliedCredits(normalized.filter((entry) => entry.dueMonth === expectedDueMonth))
    .map((entry) => normalizeEntryForDueMonth({ ...entry, accountId: account.id, dueMonth: nextDueMonth,
      spendingMonth: entry.spendingMonth ? addMonths(entry.spendingMonth, 1) : undefined }, nextDueMonth))
  return { ...migrated, collections: { ...migrated.collections,
    cardAccounts: accounts.map((item) => item.id === account.id ? { ...item, currentDueMonth: nextDueMonth } : item),
    cardEntries: [...accountEntries.filter((entry) => entry.accountId !== account.id || entry.dueMonth! < expectedDueMonth),
      ...openInvoiceEntries([...next, ...carried, ...matching.filter((entry) => entry.dueMonth! > nextDueMonth)], nextDueMonth)],
    cardPaidInvoices: [...existing, snapshot].sort((a, b) => a.paidAt.localeCompare(b.paidAt)),
  } }
}

export function useCreditCards(activeCycleMonth = monthKey(), cardDueHintDay = 5) {
  const [migrationError, setMigrationError] = useState('')
  const [entryError, setEntryError] = useState('')
  const [storedSettings, setSettingsRaw] = useRepositoryState<CreditCardSettings>(
    'cardSettings',
    () => defaultSettingsForCycle(activeCycleMonth, cardDueHintDay),
  )
  const settings = useMemo(() => normalizeCreditCardSettings(storedSettings), [storedSettings])
  useEffect(() => {
    if (readRepositoryDocument().collections.cardSettings === undefined) {
      setSettingsRaw(defaultSettingsForCycle(activeCycleMonth, cardDueHintDay))
    }
  }, [activeCycleMonth, cardDueHintDay, setSettingsRaw])
  const currentDueMonth =
    settings.currentDueMonth ?? inferDueMonthFromPaymentDate(settings.paymentDate)

  const [storedEntries, setEntries] = useRepositoryState<CreditCardEntry[]>('cardEntries', [])
  const entries = useMemo(
    () =>
      Array.isArray(storedEntries)
        ? normalizeEntriesForDueMonth(storedEntries, currentDueMonth)
        : [],
    [currentDueMonth, storedEntries],
  )

  const [storedAccounts, setStoredAccounts] = useRepositoryState<CreditCardAccount[]>(
    'cardAccounts',
    [],
  )
  const accounts = useMemo(
    () => (Array.isArray(storedAccounts) ? storedAccounts.map(normalizeCardAccount) : []),
    [storedAccounts],
  )

  /* eslint-disable react-hooks/set-state-in-effect -- Esta sincronização migra o armazenamento externo e relata falhas de backup/gravação; não deriva valores financeiros do estado. */
  useEffect(() => {
    const document = readRepositoryDocument()
    const rawAccounts = Array.isArray(document.collections.cardAccounts) ? document.collections.cardAccounts as CreditCardAccount[] : []
    const rawEntries = Array.isArray(document.collections.cardEntries) ? document.collections.cardEntries as CreditCardEntry[] : []
    if (!rawAccounts.some((account) => !account.currentDueMonth) &&
      !rawEntries.some((entry) => !entry.accountId || !entry.dueMonth)) {
      setMigrationError('')
      return
    }
    if (!createAutoBackupNow(window.localStorage)) {
      setMigrationError('Não foi possível guardar a cópia anterior dos cartões. Nenhuma migração foi aplicada; exporte um backup antes de continuar.')
      return
    }
    const result = runRepositoryCommand({ id: 'card-identity-v2', apply: migrateCardIdentityInDocument })
    if (!result.ok) setMigrationError(result.message)
  }, [storedAccounts, storedEntries])

  /* eslint-enable react-hooks/set-state-in-effect */

  const [storedPaidInvoices] = useRepositoryState<PaidInvoiceSnapshot[]>(
    'cardPaidInvoices',
    [],
  )
  const paidInvoices = useMemo(
    () => normalizePaidInvoiceSnapshots(storedPaidInvoices),
    [storedPaidInvoices],
  )
  const lastPaidInvoice = paidInvoices.length ? paidInvoices[paidInvoices.length - 1] : null
  const [thirdParties] = useRepositoryState<CardThirdParty[]>('cardThirdParties', [])

  // Repara backups antigos e também a migração anterior que tentou inferir o mês
  // pela data da compra. A fronteira correta é o bucket da fatura: current = ciclo
  // anterior ao vencimento; next = ciclo do vencimento atual.
  useEffect(() => {
    if (!Array.isArray(storedEntries) || storedEntries.some((entry) => !entry.accountId || !entry.dueMonth) ||
      storedEntries.every((entry) => hasExpectedSpendingMonth(entry, currentDueMonth))) {
      return
    }
    setEntries((prev) => normalizeEntriesForDueMonth(prev, currentDueMonth))
  }, [currentDueMonth, setEntries, storedEntries])

  // A geração da próxima fatura roda a cada mutação, mas dados que chegam
  // prontos (backup importado, outro dispositivo) nunca passaram por uma.
  const syncedOnMount = useRef(false)
  useEffect(() => {
    if (syncedOnMount.current || entries.length === 0 || entries.some((entry) => !entry.accountId)) return
    syncedOnMount.current = true
    setEntries((prev) => syncEntriesForDueMonth(prev, currentDueMonth))
  }, [currentDueMonth, entries, setEntries])

  const addEntry = useCallback((entry: Omit<CreditCardEntry, 'id'>) => {
    const result = runRepositoryCommand({ id: uid(), apply: (source) => {
      const document = migrateCardIdentityInDocument(source)
      const rawAccounts = document.collections.cardAccounts as CreditCardAccount[]
      const account = rawAccounts.find((item) => item.id === entry.accountId) ??
        rawAccounts.find((item) => normalizeText(item.name) === normalizeText(entry.cardName))
      if (!account) return null
      const dueMonth = entry.dueMonth ?? (entry.cycle === 'current' ?
        account.currentDueMonth ?? currentDueMonth : addMonths(account.currentDueMonth ?? currentDueMonth, 1))
      if (normalizePaidInvoiceSnapshots(document.collections.cardPaidInvoices)
        .some((invoice) => invoice.accountId === account.id && invoice.dueMonth === dueMonth)) {
        throw new Error('Esta fatura já foi paga. Registre a compra no próximo ciclo.')
      }
      const cycle = dueMonth === account.currentDueMonth ? 'current' : 'next'
      const next = [...normalizeEntriesForDueMonth(document.collections.cardEntries as CreditCardEntry[], currentDueMonth),
        normalizeEntryForDueMonth({ ...entry, cycle, id: uid(), accountId: account.id, cardName: account.name, dueMonth,
          spendingMonth: cardCycleForDueMonth(account, dueMonth) }, currentDueMonth)]
      return { ...document, collections: { ...document.collections,
        cardEntries: cycle === 'current' ? syncEntriesForDueMonth(next, currentDueMonth) : next,
      } }
    } })
    setEntryError(result.ok ? '' : result.message)
    return result.ok
  }, [currentDueMonth])

  const updateEntry = useCallback(
    (id: string, patch: Partial<Omit<CreditCardEntry, 'id'>>) => {
      const result = runRepositoryCommand({ id: uid(), apply: (document) => {
        const prev = document.collections.cardEntries as CreditCardEntry[] ?? []
        const normalizedPrev = normalizeEntriesForDueMonth(prev, currentDueMonth)
        const target = normalizedPrev.find((entry) => entry.id === id)
        if (!target) return null

        // Editar um lançamento gerado automaticamente o torna manual,
        // para a edição não ser descartada na próxima sincronização.
        const effectivePatch =
          target.cycle === 'next' && target.autoGenerated
            ? { ...patch, autoGenerated: false }
            : patch
        const nextEntries = normalizedPrev.map((entry) => {
          if (entry.id !== id) return entry
          const chosen = effectivePatch.accountId
            ? accounts.find((item) => item.id === effectivePatch.accountId)
            : effectivePatch.cardName && effectivePatch.cardName !== entry.cardName
              ? accounts.find((item) => normalizeText(item.name) === normalizeText(effectivePatch.cardName ?? ''))
              : accounts.find((item) => item.id === entry.accountId)
          const dueMonth = chosen && chosen.id !== entry.accountId ? cardDueMonthForCycle(chosen, entry.spendingMonth ?? expectedSpendingMonth(entry, currentDueMonth)) : entry.dueMonth
          if (chosen?.id !== entry.accountId && normalizePaidInvoiceSnapshots(document.collections.cardPaidInvoices)
            .some((invoice) => invoice.accountId === chosen?.id && invoice.dueMonth === dueMonth)) {
            throw new Error('A fatura de destino já foi paga. Escolha outro cartão ou o próximo ciclo.')
          }
          return normalizeEntryForDueMonth({ ...entry, ...effectivePatch,
            accountId: chosen?.id ?? entry.accountId,
            cardName: chosen?.name ?? entry.cardName,
            cycle: dueMonth === chosen?.currentDueMonth ? 'current' : 'next',
            dueMonth }, currentDueMonth)
        })

        const synced = target.cycle === 'current' ? syncEntriesForDueMonth(nextEntries, currentDueMonth) : nextEntries
        return { ...document, collections: { ...document.collections, cardEntries: synced } }
      } })
      setEntryError(result.ok ? '' : result.message)
      return result.ok
    },
    [accounts, currentDueMonth],
  )

  const removeEntry = useCallback(
    (id: string) => {
      return setEntries((prev) => {
        const normalizedPrev = normalizeEntriesForDueMonth(prev, currentDueMonth)
        const target = normalizedPrev.find((entry) => entry.id === id)
        const nextEntries = normalizedPrev.filter((entry) => entry.id !== id)
        return target?.cycle === 'current'
          ? syncEntriesForDueMonth(nextEntries, currentDueMonth)
          : nextEntries
      })
    },
    [currentDueMonth, setEntries],
  )

  const restoreEntry = useCallback((entry: CreditCardEntry) => runRepositoryCommand({ id: uid(), apply: (document) => {
    const entries = document.collections.cardEntries as CreditCardEntry[] ?? []
    if (entries.some((row) => row.id === entry.id)) return null
    const account = (document.collections.cardAccounts as CreditCardAccount[] ?? []).find((row) => row.id === entry.accountId)
    if (!account || entry.dueMonth !== account.currentDueMonth && entry.dueMonth !== addMonths(account.currentDueMonth!, 1)) return null
    const next = [...entries, entry]
    return { ...document, collections: { ...document.collections, cardEntries: entry.cycle === 'current'
      ? syncEntriesForDueMonth(next, currentDueMonth) : next } }
  } }).ok, [currentDueMonth])

  const anticipateInstallments = useCallback(
    (id: string, count: number) => {
      return setEntries((prev) => {
        const normalizedPrev = normalizeEntriesForDueMonth(prev, currentDueMonth)
        const entry = normalizedPrev.find((item) => item.id === id)
        if (
          !entry ||
          entry.cycle !== 'current' ||
          !entry.installmentCurrent ||
          !entry.installmentTotal
        ) {
          return prev
        }

        const current = entry.installmentCurrent
        const total = entry.installmentTotal
        const quantity = Math.min(Math.max(1, Math.floor(count)), total - current)
        if (quantity < 1) return prev

        // Cada parcela antecipada vira um lançamento próprio na mesma competência.
        const anticipated = Array.from({ length: quantity }, (_, index) => {
          const installment = current + index + 1
          return normalizeEntryForDueMonth(
            {
              ...entry,
              id: uid(),
              installmentCurrent: installment,
              remainingAmount:
                installment === current + quantity
                  ? buildRemainingInstallmentsAmount(entry.amount, installment, total)
                  : 0,
            },
            currentDueMonth,
          )
        })

        return syncEntriesForDueMonth(
          [
            ...normalizedPrev.map((item) =>
              item.id === id ? { ...item, remainingAmount: 0 } : item,
            ),
            ...anticipated,
          ],
          currentDueMonth,
        )
      })
    },
    [currentDueMonth, setEntries],
  )

  const payInvoice = useCallback((accountId?: string, expectedRevision?: string | null): CommandResult => {
    const account = accountId ? accounts.find((item) => item.id === accountId) : accounts.length === 1 ? accounts[0] : undefined
    if (!account) return { ok: false, reason: 'rejected', message: 'Escolha um cartão para pagar.' }
    const pending = pendingCardInvoices(entries, paidInvoices, [account], cardDueMonthForCycle(account, activeCycleMonth))[0]
    if (!pending) return { ok: false, reason: 'rejected', message: 'Este cartão está sem faturas pendentes no ciclo.' }
    const { dueMonth } = pending
    return runRepositoryCommand({
      id: `pay-invoice:${account.id}:${dueMonth}`,
      expectedRevision,
      apply: (document) => payInvoiceInDocument(document, dueMonth, account.id),
    })
  }, [
    accounts, activeCycleMonth, entries, paidInvoices,
  ])

  const setSettings = useCallback(
    (next: CreditCardSettings) => {
      return setSettingsRaw(normalizeCreditCardSettings(next))
    },
    [setSettingsRaw],
  )

  const setDueMonth = useCallback((month: string, accountId: string, expectedRevision?: string | null) =>
    saveCardCalendar({ accountId, openDueMonth: month,
      dueMonthOffset: accounts.find((row) => row.id === accountId)?.dueMonthOffset ?? 1,
      includePaidInvoices: false, reason: 'Correção da atribuição da fatura aberta' }, expectedRevision ?? repositoryRevision()).ok,
  [accounts])

  const addAccount = useCallback(
    (input: { name: string; closingDay: number; dueDay: number; limit?: number; dueMonthOffset?: 0 | 1 }) => {
      const trimmed = input.name.trim()
      if (!trimmed) return false
      return setStoredAccounts((prev) => [
        ...(Array.isArray(prev) ? prev : []),
        normalizeCardAccount({ ...input, name: trimmed, id: uid(), currentDueMonth: cardDueMonthForCycle(input, activeCycleMonth) }),
      ])
    },
    [activeCycleMonth, setStoredAccounts],
  )

  const updateAccount = useCallback(
    (id: string, patch: Partial<Omit<CreditCardAccount, 'id'>>) => {
      runRepositoryCommand({ id: uid(), apply: (document) => {
        const rawAccounts = Array.isArray(document.collections.cardAccounts) ? document.collections.cardAccounts as CreditCardAccount[] : []
        const account = rawAccounts.find((item) => item.id === id)
        if (!account) return null
        const updated = normalizeCardAccount({ ...account, ...patch })
        const rawEntries = Array.isArray(document.collections.cardEntries) ? document.collections.cardEntries as CreditCardEntry[] : []
        return { ...document, collections: { ...document.collections,
          cardAccounts: rawAccounts.map((item) => item.id === id ? updated : item),
          cardEntries: rawEntries.map((entry) => entry.accountId === id ? { ...entry, cardName: updated.name } : entry),
        } }
      } })
    },
    [],
  )

  const accountRemovalBlocks = useMemo(() => new Map(accounts.map((account) => [
    account.id, cardRemovalBlock(account, accounts, entries, paidInvoices, thirdParties),
  ])), [accounts, entries, paidInvoices, thirdParties])

  const removeAccount = useCallback((id: string, expectedRevision?: string | null): CommandResult =>
    runRepositoryCommand({ id: `remove-card:${id}`, expectedRevision, apply: (document) => {
      const storedAccounts = document.collections.cardAccounts as CreditCardAccount[] ?? []
      const account = storedAccounts.find((item) => item.id === id)
      if (!account) throw new Error('O cartão já foi removido.')
      const block = cardRemovalBlock(account, storedAccounts, document.collections.cardEntries as CreditCardEntry[] ?? [],
        normalizePaidInvoiceSnapshots(document.collections.cardPaidInvoices), document.collections.cardThirdParties as CardThirdParty[] ?? [])
      if (block) throw new Error(`Não foi possível remover ${account.name}. ${block}`)
      return { ...document, collections: { ...document.collections, cardAccounts: storedAccounts.filter((item) => item.id !== id) } }
    } }), [])

  const summary = useMemo(() => calculateCreditCardSummary(entries, settings), [entries, settings])
  const cycles = useMemo(() => describeCardCycles(accounts, summary), [accounts, summary])
  const unregistered = useMemo(() => unregisteredCardNames(entries, accounts), [entries, accounts])

  return {
    entries,
    migrationError,
    entryError,
    settings,
    accounts,
    cycles,
    unregistered,
    summary,
    paidInvoices,
    lastPaidInvoice,
    addAccount,
    updateAccount,
    accountRemovalBlocks,
    removeAccount,
    addEntry,
    updateEntry,
    removeEntry,
    restoreEntry,
    anticipateInstallments,
    payInvoice,
    setSettings,
    setDueMonth,
  }
}

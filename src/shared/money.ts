/**
 * Integer-cent money math.
 *
 * NEVER store or add money as a float: 0.1 + 0.2 !== 0.3 in IEEE 754, and an
 * invoice whose lines don't add up destroys trust faster than any crash.
 * Everything here works in whole cents; we only convert to a decimal string at
 * the display edge.
 *
 * This module is imported by BOTH the renderer (live totals preview) and the
 * main process (the totals actually persisted). Same function, same result —
 * the number the user saw is the number that got frozen into the row.
 */

import type { LineItem, LineItemInput } from './types'

export type Cents = number

/** Major units (12.34) -> cents (1234). Tolerates strings from text inputs. */
export function toCents(value: number | string): Cents {
  const n = typeof value === 'number' ? value : Number.parseFloat(value)
  if (!Number.isFinite(n)) return 0
  return Math.round(n * 100)
}

/** Cents (1234) -> major units (12.34). Display only — never accumulate this. */
export function fromCents(cents: Cents): number {
  return cents / 100
}

/** qty * rate, rounded once, at the line level. */
export function lineAmountCents(qty: number, rateCents: Cents): Cents {
  if (!Number.isFinite(qty)) return 0
  return Math.round(qty * rateCents)
}

export interface Totals {
  lineItems: LineItem[]
  subtotalCents: Cents
  taxCents: Cents
  totalCents: Cents
}

/**
 * The single source of truth for "what does this invoice add up to".
 *
 * Rounding happens exactly twice: once per line, once on the tax. The result is
 * stored, not recomputed on read — so changing this function in 2027 cannot
 * alter a document someone already paid against.
 */
export function computeTotals(items: LineItemInput[], taxRatePercent: number): Totals {
  const lineItems: LineItem[] = items.map((item) => {
    const rateCents = toCents(item.rate)
    return {
      description: item.description.trim(),
      qty: item.qty,
      rateCents,
      amountCents: lineAmountCents(item.qty, rateCents)
    }
  })

  const subtotalCents = lineItems.reduce((sum, li) => sum + li.amountCents, 0)
  const rate = Number.isFinite(taxRatePercent) ? taxRatePercent : 0
  const taxCents = Math.round((subtotalCents * rate) / 100)

  return {
    lineItems,
    subtotalCents,
    taxCents,
    totalCents: subtotalCents + taxCents
  }
}

/** '$1,800.00'. Falls back to a plain decimal if the currency code is unknown. */
export function formatMoney(cents: Cents, currency = 'USD'): string {
  try {
    return new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(fromCents(cents))
  } catch {
    return `${currency} ${fromCents(cents).toFixed(2)}`
  }
}

/** '1800.00' — for editable inputs, where a currency symbol would be in the way. */
export function formatAmount(cents: Cents): string {
  return fromCents(cents).toFixed(2)
}

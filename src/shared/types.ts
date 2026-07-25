/**
 * The shape of everything that crosses the IPC boundary.
 *
 * RULES for this file:
 *  1. Zero imports from 'node:*', 'electron', or the DOM. Both bundles import it.
 *  2. Only structured-cloneable types. IPC serializes with the structured clone
 *     algorithm — plain objects, arrays, numbers, strings, booleans, null.
 *     No class instances, no functions, no Date objects (we use ISO strings).
 *  3. Money is always `Cents` (integer). See money.ts.
 */

/** A line item as the user typed it. `rate` is in MAJOR units (e.g. 1800.5). */
export interface LineItemInput {
  description: string
  qty: number
  rate: number
}

/**
 * A line item as frozen onto a saved invoice. `amountCents` is stored even
 * though it's derivable — a future change to rounding must not silently rewrite
 * historical documents.
 */
export interface LineItem {
  description: string
  qty: number
  rateCents: number
  amountCents: number
}

/** Mutable "current state" of the business. Lives in the single settings row. */
export interface Settings {
  businessName: string
  businessAddress: string
  businessEmail: string
  logoDataUrl: string | null
  defaultTaxRate: number
  invoicePrefix: string
  nextSeq: number
  currency: string
  updatedAt: string
}

export type UpdateSettingsInput = Omit<Settings, 'nextSeq' | 'updatedAt'>

/**
 * A saved invoice: a complete, self-contained snapshot.
 *
 * Note there is no `clientId` and no join anywhere. Business name, logo, client
 * details, tax rate and every total are COPIES taken at issue time. This is the
 * whole reason editing settings later can never mutate a past invoice.
 */
export interface Invoice {
  id: number
  seq: number
  invoiceNumber: string

  issueDate: string // 'YYYY-MM-DD'
  dueDate: string | null

  // ❄️ frozen business snapshot
  businessName: string
  businessAddress: string
  businessEmail: string
  logoDataUrl: string | null

  // ❄️ frozen client snapshot
  clientName: string
  clientAddress: string
  clientEmail: string

  // ❄️ frozen line items (parsed from the line_items_json TEXT column)
  lineItems: LineItem[]

  // ❄️ frozen money
  subtotalCents: number
  taxRate: number
  taxCents: number
  totalCents: number
  currency: string

  notes: string
  createdAt: string
}

/** Row shape for the list page — deliberately narrow, no line items. */
export interface InvoiceListItem {
  id: number
  seq: number
  invoiceNumber: string
  issueDate: string
  clientName: string
  totalCents: number
  currency: string
}

export interface ListInvoicesQuery {
  /** Matches client name OR invoice number, case-insensitive substring. */
  search?: string
  limit?: number
  offset?: number
}

/**
 * What the renderer sends to create an invoice.
 *
 * Note what is NOT here: invoice number, business details, and all totals.
 * Those are derived in main. The renderer cannot forge an invoice number or a
 * total that disagrees with the line items.
 */
export interface CreateInvoiceInput {
  issueDate: string
  dueDate: string | null
  clientName: string
  clientAddress: string
  clientEmail: string
  lineItems: LineItemInput[]
  taxRate: number
  notes: string
}

export interface ExportPdfResult {
  saved: boolean
  path?: string
}

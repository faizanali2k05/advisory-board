import { getDb } from './connection'
import { formatInvoiceNumber, getSettings } from './settings.repo'
import {
  toInvoice,
  toInvoiceListItem,
  type InvoiceListRow,
  type InvoiceRow
} from './rows'
import { computeTotals } from '@shared/money'
import type {
  CreateInvoiceInput,
  Invoice,
  InvoiceListItem,
  ListInvoicesQuery
} from '@shared/types'

let stmts: ReturnType<typeof prepare> | null = null

function prepare() {
  const db = getDb()
  return {
    getById: db.prepare<[number], InvoiceRow>(`SELECT * FROM invoices WHERE id = ?`),

    /**
     * Both search axes in one statement. The `:search = ''` short-circuit means
     * the unfiltered list uses the same prepared statement as a search.
     *
     * A leading-wildcard LIKE can't use an index, so this is a table scan — which
     * is irrelevant here: scanning 50k rows in-process is sub-millisecond. If it
     * ever matters, the upgrade is an FTS5 virtual table, not a rewrite.
     */
    list: db.prepare<{ search: string; limit: number; offset: number }, InvoiceListRow>(`
      SELECT id, seq, invoice_number, issue_date, client_name, total_cents, currency
      FROM invoices
      WHERE (
        :search = ''
        OR client_name    LIKE '%' || :search || '%' COLLATE NOCASE
        OR invoice_number LIKE '%' || :search || '%' COLLATE NOCASE
      )
      ORDER BY issue_date DESC, seq DESC
      LIMIT :limit OFFSET :offset
    `),

    insert: db.prepare<{
      seq: number
      invoiceNumber: string
      issueDate: string
      dueDate: string | null
      businessName: string
      businessAddress: string
      businessEmail: string
      logoDataUrl: string | null
      clientName: string
      clientAddress: string
      clientEmail: string
      lineItemsJson: string
      subtotalCents: number
      taxRate: number
      taxCents: number
      totalCents: number
      currency: string
      notes: string
    }>(`
      INSERT INTO invoices (
        seq, invoice_number, issue_date, due_date,
        business_name, business_address, business_email, logo_data_url,
        client_name, client_address, client_email,
        line_items_json,
        subtotal_cents, tax_rate, tax_cents, total_cents, currency,
        notes
      ) VALUES (
        :seq, :invoiceNumber, :issueDate, :dueDate,
        :businessName, :businessAddress, :businessEmail, :logoDataUrl,
        :clientName, :clientAddress, :clientEmail,
        :lineItemsJson,
        :subtotalCents, :taxRate, :taxCents, :totalCents, :currency,
        :notes
      )
    `),

    bumpNextSeq: db.prepare<[number]>(`UPDATE settings SET next_seq = ? WHERE id = 1`)
  }
}

function s() {
  if (!stmts) stmts = prepare()
  return stmts
}

export function getInvoice(id: number): Invoice | null {
  const row = s().getById.get(id)
  return row ? toInvoice(row) : null
}

export function listInvoices(query: ListInvoicesQuery): InvoiceListItem[] {
  const rows = s().list.all({
    search: (query.search ?? '').trim(),
    limit: query.limit ?? 200,
    offset: query.offset ?? 0
  })
  return rows.map(toInvoiceListItem)
}

/** Read-only peek at the next number. Does NOT reserve it. */
export function peekNextInvoiceNumber(): string {
  const settings = getSettings()
  return formatInvoiceNumber(settings.invoicePrefix, settings.nextSeq)
}

/**
 * Create an invoice.
 *
 * Everything that makes an invoice a permanent record happens here, atomically:
 *
 *  1. Read the current counter and the current business profile.
 *  2. Reserve the number by bumping the counter.
 *  3. Recompute totals from the line items — server-side. The renderer's numbers
 *     are a preview; these are the ones that get stored. Same shared function,
 *     so they always agree.
 *  4. COPY the business profile onto the row rather than referencing it.
 *  5. Freeze the line items as a JSON text snapshot.
 *
 * The whole thing is wrapped in db.transaction(), so two windows clicking Save at
 * the same instant can never both get INV-0007 — and if the INSERT fails for any
 * reason, the counter bump rolls back with it.
 *
 * Note that gaps are permanent and that is CORRECT for accounting: burning a
 * number is far better than ever reusing one.
 */
export function createInvoice(input: CreateInvoiceInput): Invoice {
  const db = getDb()

  const run = db.transaction((data: CreateInvoiceInput): number => {
    const settings = getSettings()
    const seq = settings.nextSeq
    const invoiceNumber = formatInvoiceNumber(settings.invoicePrefix, seq)

    s().bumpNextSeq.run(seq + 1)

    const totals = computeTotals(data.lineItems, data.taxRate)

    const result = s().insert.run({
      seq,
      invoiceNumber,
      issueDate: data.issueDate,
      dueDate: data.dueDate,

      // ❄️ copies, not references
      businessName: settings.businessName,
      businessAddress: settings.businessAddress,
      businessEmail: settings.businessEmail,
      logoDataUrl: settings.logoDataUrl,

      clientName: data.clientName.trim(),
      clientAddress: data.clientAddress,
      clientEmail: data.clientEmail,

      // ❄️ the frozen text snapshot
      lineItemsJson: JSON.stringify(totals.lineItems),

      subtotalCents: totals.subtotalCents,
      taxRate: data.taxRate,
      taxCents: totals.taxCents,
      totalCents: totals.totalCents,
      currency: settings.currency,

      notes: data.notes
    })

    return Number(result.lastInsertRowid)
  })

  const id = run(input)
  const created = getInvoice(id)
  if (!created) throw new Error('invoice was inserted but could not be read back')
  return created
}

export function countInvoices(): number {
  const row = getDb()
    .prepare<[], { n: number }>(`SELECT COUNT(*) AS n FROM invoices`)
    .get()
  return row?.n ?? 0
}

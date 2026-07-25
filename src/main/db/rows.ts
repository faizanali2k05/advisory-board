/**
 * The snake_case <-> camelCase seam.
 *
 * SQLite rows come back with column names verbatim. Rather than sprinkle
 * `row.client_name` through the app, we convert exactly once, here, and every
 * layer above deals only in the shared `Invoice` / `Settings` types.
 */

import type { Invoice, InvoiceListItem, LineItem, Settings } from '@shared/types'

export interface SettingsRow {
  business_name: string
  business_address: string
  business_email: string
  logo_data_url: string | null
  default_tax_rate: number
  invoice_prefix: string
  next_seq: number
  currency: string
  updated_at: string
}

export interface InvoiceRow {
  id: number
  seq: number
  invoice_number: string
  issue_date: string
  due_date: string | null
  business_name: string
  business_address: string
  business_email: string
  logo_data_url: string | null
  client_name: string
  client_address: string
  client_email: string
  line_items_json: string
  subtotal_cents: number
  tax_rate: number
  tax_cents: number
  total_cents: number
  currency: string
  notes: string
  created_at: string
}

export interface InvoiceListRow {
  id: number
  seq: number
  invoice_number: string
  issue_date: string
  client_name: string
  total_cents: number
  currency: string
}

export function toSettings(row: SettingsRow): Settings {
  return {
    businessName: row.business_name,
    businessAddress: row.business_address,
    businessEmail: row.business_email,
    logoDataUrl: row.logo_data_url,
    defaultTaxRate: row.default_tax_rate,
    invoicePrefix: row.invoice_prefix,
    nextSeq: row.next_seq,
    currency: row.currency,
    updatedAt: row.updated_at
  }
}

/**
 * A corrupt JSON blob must not take down the whole invoice list, so parsing is
 * defensive: we'd rather render an invoice with zero visible lines (its frozen
 * totals still display correctly) than throw.
 */
function parseLineItems(json: string, invoiceNumber: string): LineItem[] {
  try {
    const parsed = JSON.parse(json)
    if (!Array.isArray(parsed)) return []
    return parsed.filter(
      (li): li is LineItem =>
        li != null &&
        typeof li.description === 'string' &&
        typeof li.qty === 'number' &&
        typeof li.rateCents === 'number' &&
        typeof li.amountCents === 'number'
    )
  } catch {
    console.error(`[db] unparseable line_items_json on invoice ${invoiceNumber}`)
    return []
  }
}

export function toInvoice(row: InvoiceRow): Invoice {
  return {
    id: row.id,
    seq: row.seq,
    invoiceNumber: row.invoice_number,
    issueDate: row.issue_date,
    dueDate: row.due_date,
    businessName: row.business_name,
    businessAddress: row.business_address,
    businessEmail: row.business_email,
    logoDataUrl: row.logo_data_url,
    clientName: row.client_name,
    clientAddress: row.client_address,
    clientEmail: row.client_email,
    lineItems: parseLineItems(row.line_items_json, row.invoice_number),
    subtotalCents: row.subtotal_cents,
    taxRate: row.tax_rate,
    taxCents: row.tax_cents,
    totalCents: row.total_cents,
    currency: row.currency,
    notes: row.notes,
    createdAt: row.created_at
  }
}

export function toInvoiceListItem(row: InvoiceListRow): InvoiceListItem {
  return {
    id: row.id,
    seq: row.seq,
    invoiceNumber: row.invoice_number,
    issueDate: row.issue_date,
    clientName: row.client_name,
    totalCents: row.total_cents,
    currency: row.currency
  }
}

import { getDb } from './connection'
import { toSettings, type SettingsRow } from './rows'
import type { Settings, UpdateSettingsInput } from '@shared/types'

/**
 * Statements are prepared once and reused. Preparing is where SQLite parses and
 * plans the query, so hoisting it out of the call path is the single biggest
 * better-sqlite3 performance habit. They're created lazily because the database
 * doesn't exist until after app.whenReady().
 */
let stmts: ReturnType<typeof prepare> | null = null

function prepare() {
  const db = getDb()
  return {
    get: db.prepare<[], SettingsRow>(`SELECT * FROM settings WHERE id = 1`),

    update: db.prepare<{
      businessName: string
      businessAddress: string
      businessEmail: string
      logoDataUrl: string | null
      defaultTaxRate: number
      invoicePrefix: string
      currency: string
    }>(`
      UPDATE settings SET
        business_name    = :businessName,
        business_address = :businessAddress,
        business_email   = :businessEmail,
        logo_data_url    = :logoDataUrl,
        default_tax_rate = :defaultTaxRate,
        invoice_prefix   = :invoicePrefix,
        currency         = :currency,
        updated_at       = datetime('now')
      WHERE id = 1
    `)
  }
}

function s() {
  if (!stmts) stmts = prepare()
  return stmts
}

export function getSettings(): Settings {
  const row = s().get.get()
  // The migration seeds row 1, and the CHECK constraint guarantees it's the only
  // one — so this is genuinely unreachable rather than defensively pessimistic.
  if (!row) throw new Error('settings row is missing — database is corrupt')
  return toSettings(row)
}

export function updateSettings(input: UpdateSettingsInput): Settings {
  s().update.run({
    businessName: input.businessName,
    businessAddress: input.businessAddress,
    businessEmail: input.businessEmail,
    logoDataUrl: input.logoDataUrl,
    defaultTaxRate: input.defaultTaxRate,
    invoicePrefix: input.invoicePrefix,
    currency: input.currency
  })
  return getSettings()
}

/** 'INV-' + 7 -> 'INV-0007' */
export function formatInvoiceNumber(prefix: string, seq: number): string {
  return `${prefix}${String(seq).padStart(4, '0')}`
}

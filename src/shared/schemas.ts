/**
 * Zod schemas, shared by both processes — but used for two different jobs:
 *
 *  - The renderer uses `invoiceFormSchema` with React Hook Form for live,
 *    field-level validation feedback.
 *  - The main process re-validates with `createInvoiceInputSchema` before it
 *    touches SQLite.
 *
 * Yes, that's validating twice. Do it anyway. The renderer is a browser context;
 * treat anything arriving over IPC as untrusted input, exactly as you would treat
 * an HTTP request body in Express. Renderer validation is UX; main validation is
 * correctness.
 */

import { z } from 'zod'
import type { CreateInvoiceInput } from './types'

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/

/** Rejects '2026-02-31' — a regex alone would let it through. */
const isRealDate = (value: string): boolean => {
  if (!ISO_DATE.test(value)) return false
  const [y, m, d] = value.split('-').map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d))
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d
}

const isoDate = z.string().refine(isRealDate, 'Use a valid date (YYYY-MM-DD)')

/** Empty string allowed; anything non-empty must look like an email. */
const optionalEmail = z
  .string()
  .refine((v) => v === '' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), 'Enter a valid email')

// ---------------------------------------------------------------------------
// Line items
// ---------------------------------------------------------------------------

export const lineItemInputSchema = z.object({
  description: z.string().trim().min(1, 'Description is required'),
  // Registered with { valueAsNumber: true } in RHF, so an empty box arrives as
  // NaN — which z.number() rejects. That's the behaviour we want.
  qty: z.number().gt(0, 'Qty must be greater than 0').lte(1_000_000, 'Qty is too large'),
  rate: z.number().min(0, 'Rate cannot be negative').lte(100_000_000, 'Rate is too large')
})

// ---------------------------------------------------------------------------
// The form (renderer <-> React Hook Form)
// ---------------------------------------------------------------------------

export const invoiceFormSchema = z.object({
  issueDate: isoDate,
  // In the form an empty due date is '', not null — <input type="date"> gives ''.
  dueDate: z.string().refine((v) => v === '' || isRealDate(v), 'Use a valid date (YYYY-MM-DD)'),
  clientName: z.string().trim().min(1, 'Client name is required'),
  clientAddress: z.string(),
  clientEmail: optionalEmail,
  lineItems: z.array(lineItemInputSchema).min(1, 'Add at least one line item'),
  taxRate: z.number().min(0, 'Tax cannot be negative').max(100, 'Tax cannot exceed 100%'),
  notes: z.string()
})

export type InvoiceFormValues = z.infer<typeof invoiceFormSchema>

// ---------------------------------------------------------------------------
// The wire format (renderer -> main)
// ---------------------------------------------------------------------------

// Messages are spelled out because these are what surface in a toast when main
// rejects a payload — "Invalid input" tells the user nothing.
export const createInvoiceInputSchema = z.object({
  issueDate: isoDate,
  dueDate: isoDate.nullable(),
  clientName: z.string().trim().min(1, 'Client name is required'),
  clientAddress: z.string(),
  clientEmail: optionalEmail,
  lineItems: z.array(lineItemInputSchema).min(1, 'Add at least one line item'),
  taxRate: z
    .number()
    .min(0, 'Tax cannot be negative')
    .max(100, 'Tax cannot exceed 100%'),
  notes: z.string()
})

/** Bridges the two shapes: '' becomes null at the boundary, once, here. */
export function formToCreateInput(values: InvoiceFormValues): CreateInvoiceInput {
  return {
    issueDate: values.issueDate,
    dueDate: values.dueDate === '' ? null : values.dueDate,
    clientName: values.clientName.trim(),
    clientAddress: values.clientAddress,
    clientEmail: values.clientEmail,
    lineItems: values.lineItems,
    taxRate: values.taxRate,
    notes: values.notes
  }
}

// ---------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------

export const updateSettingsInputSchema = z.object({
  businessName: z.string().trim().min(1, 'Business name is required'),
  businessAddress: z.string(),
  businessEmail: optionalEmail,
  logoDataUrl: z
    .string()
    .refine((v) => v.startsWith('data:image/'), 'Logo must be an image data URL')
    .nullable(),
  defaultTaxRate: z.number().min(0, 'Tax cannot be negative').max(100, 'Tax cannot exceed 100%'),
  invoicePrefix: z.string().max(16, 'Prefix is too long'),
  currency: z.string().length(3, 'Use a 3-letter code, e.g. USD')
})

export type SettingsFormValues = z.infer<typeof updateSettingsInputSchema>

export const listInvoicesQuerySchema = z.object({
  search: z.string().optional(),
  limit: z.number().int().positive().max(500).optional(),
  offset: z.number().int().min(0).optional()
})

export const invoiceIdSchema = z.number().int().positive()

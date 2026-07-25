/** The "routes" for everything invoice-shaped. */

import { IPC } from '@shared/ipc'
import {
  createInvoiceInputSchema,
  invoiceIdSchema,
  listInvoicesQuerySchema
} from '@shared/schemas'
import { handle, handleWith } from './handle'
import {
  createInvoice,
  getInvoice,
  listInvoices,
  peekNextInvoiceNumber
} from '../db/invoices.repo'

export function registerInvoiceHandlers(): void {
  handleWith(IPC.invoicesList, listInvoicesQuerySchema, (query) => listInvoices(query))

  handleWith(IPC.invoicesGet, invoiceIdSchema, (id) => getInvoice(id))

  handleWith(IPC.invoicesCreate, createInvoiceInputSchema, (input) => createInvoice(input))

  handle(IPC.invoicesPeekNextNumber, () => peekNextInvoiceNumber())
}

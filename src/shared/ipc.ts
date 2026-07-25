/**
 * The IPC contract. This is the "API spec" both sides compile against.
 *
 * Think of it as your OpenAPI document, except it's enforced by tsc instead of
 * by hope. `IpcApi` is implemented once in the preload (as thin ipcRenderer
 * calls) and satisfied once in main (as ipcMain.handle registrations). Rename a
 * method or change an argument type and BOTH bundles fail to build — which is
 * exactly the safety net you lose the moment you start passing raw strings to
 * ipcRenderer.invoke() by hand.
 */

import type {
  CreateInvoiceInput,
  ExportPdfResult,
  Invoice,
  InvoiceListItem,
  ListInvoicesQuery,
  Settings,
  UpdateSettingsInput
} from './types'

/** Channel names. Namespaced 'domain:action' so they read like REST routes. */
export const IPC = {
  invoicesList: 'invoices:list',
  invoicesGet: 'invoices:get',
  invoicesCreate: 'invoices:create',
  invoicesPeekNextNumber: 'invoices:peekNextNumber',

  settingsGet: 'settings:get',
  settingsUpdate: 'settings:update',

  systemPickLogo: 'system:pickLogo',
  systemExportPdf: 'system:exportPdf',
  systemPrint: 'system:print'
} as const

export type IpcChannel = (typeof IPC)[keyof typeof IPC]

/**
 * Every method returns a Promise. better-sqlite3 is synchronous inside main, but
 * ipcRenderer.invoke() is always async — there is a process hop in between.
 */
export interface IpcApi {
  invoices: {
    list(query: ListInvoicesQuery): Promise<InvoiceListItem[]>
    get(id: number): Promise<Invoice | null>
    /** Returns the fully-hydrated saved invoice, including its assigned number. */
    create(input: CreateInvoiceInput): Promise<Invoice>
    /**
     * Read-only preview of the number the NEXT invoice will get.
     * Does not reserve it — the real allocation happens inside create()'s
     * transaction, so two windows can never collide.
     */
    peekNextNumber(): Promise<string>
  }

  settings: {
    get(): Promise<Settings>
    update(input: UpdateSettingsInput): Promise<Settings>
  }

  system: {
    /** Native file picker; returns a data: URL, or null if cancelled. */
    pickLogo(): Promise<string | null>
    /** Renders the current window's print stylesheet to a real A4 PDF. */
    exportPdf(suggestedFileName: string): Promise<ExportPdfResult>
    /** Opens the OS print dialog. */
    print(): Promise<{ ok: boolean }>
  }
}

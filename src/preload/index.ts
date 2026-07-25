/**
 * The airlock.
 *
 * The preload script runs in a privileged context that can see both `electron`
 * and the renderer's `window`, but contextIsolation keeps the two worlds in
 * separate V8 contexts. contextBridge is the only legal door between them, and it
 * deep-clones everything that passes through.
 *
 * KEEP THIS FILE DUMB. No validation, no business logic, no database. Every
 * function here should be a one-line forward to ipcRenderer.invoke. Logic added
 * here is logic running with elevated privileges next to untrusted page content —
 * put it in main instead.
 *
 * The `IpcApi` annotation below is what makes the whole scheme safe: if main and
 * this file ever disagree about a signature, tsc fails the build rather than
 * letting you discover it as `undefined is not a function` at runtime.
 */

import { contextBridge, ipcRenderer } from 'electron'
import { IPC, type IpcApi, type IpcChannel } from '@shared/ipc'

/**
 * When a main-process handler rejects, Electron rewraps the message as
 *   "Error invoking remote method 'invoices:create': Error: <real message>"
 * which is useless in a toast. Unwrapping here — the one place every call passes
 * through — means the renderer sees the message main actually threw.
 */
async function invoke<T>(channel: IpcChannel, ...args: unknown[]): Promise<T> {
  try {
    return (await ipcRenderer.invoke(channel, ...args)) as T
  } catch (err) {
    const raw = err instanceof Error ? err.message : String(err)
    const match = /^Error invoking remote method '[^']*':\s*(?:Error:\s*)?([\s\S]*)$/.exec(raw)
    throw new Error(match ? match[1] : raw)
  }
}

const api: IpcApi = {
  invoices: {
    list: (query) => invoke(IPC.invoicesList, query),
    get: (id) => invoke(IPC.invoicesGet, id),
    create: (input) => invoke(IPC.invoicesCreate, input),
    peekNextNumber: () => invoke(IPC.invoicesPeekNextNumber)
  },

  settings: {
    get: () => invoke(IPC.settingsGet),
    update: (input) => invoke(IPC.settingsUpdate, input)
  },

  system: {
    pickLogo: () => invoke(IPC.systemPickLogo),
    exportPdf: (suggestedFileName) => invoke(IPC.systemExportPdf, suggestedFileName),
    print: () => invoke(IPC.systemPrint)
  }
}

if (process.contextIsolated) {
  contextBridge.exposeInMainWorld('api', api)
} else {
  // Only reachable if contextIsolation were disabled — it isn't, but failing
  // loudly beats a silently missing window.api.
  // @ts-expect-error the global is declared, not present, at this point
  window.api = api
}

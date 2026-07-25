import { registerInvoiceHandlers } from './invoices.handlers'
import { registerSettingsHandlers } from './settings.handlers'
import { registerSystemHandlers } from './system.handlers'

/**
 * Mount every "route". Called once, after app.whenReady().
 *
 * ipcMain.handle throws if a channel is registered twice, so this must not run
 * per-window — handlers are global to the process, and the specific window is
 * derived from event.sender where it matters.
 */
export function registerIpc(): void {
  registerInvoiceHandlers()
  registerSettingsHandlers()
  registerSystemHandlers()
  console.log('[ipc] handlers registered')
}

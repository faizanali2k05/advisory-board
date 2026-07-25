/**
 * Teaches the renderer that `window.api` exists and exactly what shape it has.
 *
 * This file is the reason autocomplete works on `window.api.invoices.` inside
 * React components — and the reason a typo there is a compile error rather than a
 * runtime crash.
 */

import type { IpcApi } from '@shared/ipc'

declare global {
  interface Window {
    api: IpcApi
  }
}

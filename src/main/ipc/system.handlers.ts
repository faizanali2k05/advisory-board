/**
 * Native-capability handlers: file picker, PDF export, print dialog.
 *
 * These are the things a browser tab simply cannot do, and the clearest
 * demonstration of why main exists. `dialog`, `fs` and `webContents.printToPDF`
 * are all main-process-only APIs.
 */

import { basename, extname } from 'node:path'
import { readFile, writeFile } from 'node:fs/promises'
import { BrowserWindow, dialog, type IpcMainInvokeEvent } from 'electron'
import { z } from 'zod'
import { IPC } from '@shared/ipc'
import type { ExportPdfResult } from '@shared/types'
import { handle, handleWith } from './handle'

/** Logos are inlined into every invoice row as a data URL, so keep them small. */
const MAX_LOGO_BYTES = 1_500_000

const MIME_BY_EXT: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml'
}

function windowFrom(event: IpcMainInvokeEvent): BrowserWindow {
  const win = BrowserWindow.fromWebContents(event.sender)
  if (!win) throw new Error('no window is associated with this request')
  return win
}

async function pickLogo(event: IpcMainInvokeEvent): Promise<string | null> {
  const { canceled, filePaths } = await dialog.showOpenDialog(windowFrom(event), {
    title: 'Choose a logo',
    properties: ['openFile'],
    filters: [{ name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg'] }]
  })

  if (canceled || filePaths.length === 0) return null

  const filePath = filePaths[0]
  const ext = extname(filePath).toLowerCase()
  const mime = MIME_BY_EXT[ext]
  if (!mime) throw new Error(`Unsupported image type: ${ext}`)

  const buffer = await readFile(filePath)
  if (buffer.byteLength > MAX_LOGO_BYTES) {
    throw new Error(
      `That logo is ${(buffer.byteLength / 1_000_000).toFixed(1)} MB. ` +
        `Please use an image under ${MAX_LOGO_BYTES / 1_000_000} MB.`
    )
  }

  // A data URL means the logo travels with the invoice row — so a saved invoice
  // still renders correctly after the original file is moved or deleted.
  return `data:${mime};base64,${buffer.toString('base64')}`
}

/**
 * Render the CURRENT window to a real A4 PDF.
 *
 * printToPDF honours the page's print stylesheet, which is why the very same
 * `print.css` that drives Ctrl+P also drives this. `marginType: 'none'` hands all
 * margin control to the CSS so both paths produce identical output.
 */
async function exportPdf(
  suggestedFileName: string,
  event: IpcMainInvokeEvent
): Promise<ExportPdfResult> {
  const win = windowFrom(event)

  const safeName = basename(suggestedFileName).replace(/[^\w.\- ]+/g, '_')
  const { canceled, filePath } = await dialog.showSaveDialog(win, {
    title: 'Export invoice as PDF',
    defaultPath: safeName.endsWith('.pdf') ? safeName : `${safeName}.pdf`,
    filters: [{ name: 'PDF', extensions: ['pdf'] }]
  })

  if (canceled || !filePath) return { saved: false }

  const data = await win.webContents.printToPDF({
    pageSize: 'A4',
    printBackground: true,
    margins: { marginType: 'none' }
  })

  await writeFile(filePath, data)
  return { saved: true, path: filePath }
}

/** Opens the OS print dialog. Also respects print.css. */
function print(event: IpcMainInvokeEvent): Promise<{ ok: boolean }> {
  const win = windowFrom(event)
  return new Promise((resolve, reject) => {
    win.webContents.print({ silent: false, printBackground: true }, (success, failureReason) => {
      // `success: false` with no reason means the user cancelled the dialog,
      // which is a normal outcome and must not surface as an error.
      if (!success && failureReason && failureReason !== 'cancelled') {
        reject(new Error(failureReason))
        return
      }
      resolve({ ok: success })
    })
  })
}

export function registerSystemHandlers(): void {
  handle(IPC.systemPickLogo, (event) => pickLogo(event))
  handleWith(IPC.systemExportPdf, z.string().min(1), (name, event) => exportPdf(name, event))
  handle(IPC.systemPrint, (event) => print(event))
}

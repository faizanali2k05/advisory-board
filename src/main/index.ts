import { join } from 'node:path'
import { app, shell, BrowserWindow } from 'electron'
import { electronApp, is, optimizer } from '@electron-toolkit/utils'
import { registerIpc } from './ipc'
import { closeDb, getDb } from './db/connection'

function createWindow(): BrowserWindow {
  const win = new BrowserWindow({
    width: 1200,
    height: 820,
    minWidth: 900,
    minHeight: 600,
    show: false,
    autoHideMenuBar: true,
    backgroundColor: '#ffffff',
    title: 'BillSmith',
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      // ---- The security posture. Do not relax these. ----
      // sandbox:false is required because our preload uses a bundled module
      // graph; it does NOT re-enable Node in the renderer.
      sandbox: false,
      // No `require` in the renderer. Any XSS would otherwise become arbitrary
      // filesystem access — which is precisely why the database lives in main
      // behind an explicit IPC surface instead of being imported by React.
      nodeIntegration: false,
      contextIsolation: true,
      webSecurity: true
    }
  })

  // Avoid the white flash: wait until the renderer has painted.
  win.on('ready-to-show', () => win.show())

  if (is.dev) {
    // Renderer console output lands in DevTools, not your terminal — which makes a
    // React crash look like a mysteriously blank window. Forwarding it to main's
    // stdout means `npm run dev` shows you the actual stack trace.
    const levels = ['debug', 'info', 'warning', 'error'] as const
    win.webContents.on('console-message', (event) => {
      const level = levels[event.level as unknown as number] ?? event.level
      console.log(`[renderer:${level}] ${event.message}`)
      if (event.sourceId) console.log(`    at ${event.sourceId}:${event.lineNumber}`)
    })
    win.webContents.on('render-process-gone', (_e, details) => {
      console.error('[renderer] process gone:', details.reason, details.exitCode)
    })
    win.webContents.on('preload-error', (_e, preloadPath, error) => {
      console.error(`[preload] failed at ${preloadPath}:`, error)
    })
  }

  // Any target="_blank" or window.open goes to the real browser, never an
  // in-app window we'd have to secure.
  win.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url)
    return { action: 'deny' }
  })

  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    win.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    win.loadFile(join(__dirname, '../renderer/index.html'))
  }

  return win
}

app.whenReady().then(() => {
  electronApp.setAppUserModelId('com.faizanali.billsmith')

  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window)
  })

  // Open the DB and run migrations BEFORE the first window exists, so the
  // renderer's very first query can't race an unmigrated schema.
  getDb()
  registerIpc()

  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  // macOS convention is to stay alive with no windows.
  if (process.platform !== 'darwin') app.quit()
})

// Checkpoint the WAL and close cleanly so the .db file on disk is always whole.
app.on('will-quit', () => {
  closeDb()
})

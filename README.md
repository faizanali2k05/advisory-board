# BillSmith

A cross-platform desktop invoice/receipt generator. Electron + React + TypeScript,
SQLite in the main process, typed IPC across the bridge, and an A4 print layout that
drives both Ctrl+P and PDF export from one stylesheet.

## Commands

```bash
npm install          # no native rebuild step needed — see §2 below
npm run dev          # HMR on the renderer, auto-restart on main/preload changes
npm run typecheck    # both sides: tsconfig.node.json + tsconfig.web.json
npm run build        # typecheck + bundle all three targets into out/
npm run build:win    # package an NSIS installer (also :mac / :linux)
```

The database lives at `app.getPath('userData')`:

| OS | Path |
|---|---|
| Windows | `%APPDATA%\billsmith\billsmith.db` |
| macOS | `~/Library/Application Support/billsmith/billsmith.db` |
| Linux | `~/.config/billsmith/billsmith.db` |

Delete that folder to reset to a clean state.

---

## The two things that trip up React devs on Electron

### 1. Why the database must live in the main process

Electron is **two processes**, not one app:

| | Main | Renderer |
|---|---|---|
| Runtime | Node.js | Chromium |
| Count | Exactly one | One per window |
| Can do | `fs`, native modules, OS dialogs | DOM, React |
| Analogy | Your Express server | Your browser tab |

Four reasons the DB cannot live in the renderer:

1. **There is no `require`.** The renderer runs with `nodeIntegration: false` and
   `contextIsolation: true`. `import Database from 'better-sqlite3'` in React code
   fails — it's a native `.node` binary and Chromium has no loader for it. Turning
   `nodeIntegration` on to "fix" this is how Electron apps get RCE'd: any XSS becomes
   arbitrary filesystem access. Don't.
2. **better-sqlite3 is synchronous by design.** That's a feature in main (no callback
   overhead, real transactions) and a disaster in the renderer, where a sync query
   blocks the thread that paints your UI.
3. **One writer, one connection.** SQLite in WAL mode is happiest with a single owning
   connection. One window today is three tomorrow, each fighting for write locks. Main
   is the natural singleton — see [`src/main/db/connection.ts`](src/main/db/connection.ts).
4. **It forces a clean boundary.** Behind IPC, your renderer talks to a typed async API
   shaped exactly like REST-over-`fetch`. Your React instincts transfer unchanged, which
   is why TanStack Query slots in with zero friction.

**The mental model:**

```
React component
  └─ useQuery(['invoices'])              ← TanStack Query, same as always
       └─ window.api.invoices.list()     ← preload, via contextBridge
            └─ ipcRenderer.invoke('invoices:list')
                 ═══ process boundary, structured-clone serialization ═══
                      └─ ipcMain.handle('invoices:list')   ← the "route"
                           └─ invoicesRepo.list()          ← the "controller"
                                └─ better-sqlite3          ← the "driver"
```

`src/main/ipc/` is your routes; `src/main/db/` is your data layer. Two consequences:

- **Everything crossing IPC must be structured-cloneable** — plain objects, arrays,
  numbers, strings. No class instances, no functions. This codebase passes dates as ISO
  **strings** for exactly that reason.
- **Every call is async.** Sync inside main; `invoke()` still returns a Promise.

### 2. The native module rebuild step — and why this project doesn't need one

The classic Electron failure, which you will find in every tutorial:

```
Error: The module '...better_sqlite3.node' was compiled against a different
Node.js version using NODE_MODULE_VERSION 141. This version of Node.js
requires NODE_MODULE_VERSION 148.
```

A C++ addon built against V8's ABI is tied to one specific `NODE_MODULE_VERSION`. Your
system Node and Electron's embedded Node have different ones, so a module installed for
your Node won't load in Electron. The traditional fix is
`npx electron-builder install-app-deps`, which rebuilds native deps against Electron's ABI.

**That no longer applies to better-sqlite3.** As of v13 it is a **Node-API (N-API)** addon
(`NAPI_VERSION=10`), and N-API is an ABI-*stable* C interface: one prebuilt binary per
platform/arch works across every Node and Electron version. Verified on this machine:

```
Electron 43.2.0  →  NODE_MODULE_VERSION 148, napi 10  →  loads, queries fine
Node     25.2.1  →  NODE_MODULE_VERSION 141, napi 10  →  loads, queries fine
```

Same single `prebuilds/win32-x64.node`, two different V8 ABIs, both working — which is only
possible because it isn't V8-ABI-bound at all. Note the prebuild filenames carry no ABI
number, unlike the old `node-v108-win32-x64` convention. That's the tell.

So this project deliberately has **no `postinstall` rebuild**, and sets `npmRebuild: false`
in `electron-builder.yml`. On Windows that also removes the Visual Studio Build Tools
requirement — attempting the rebuild here fails with *"Could not find any Visual Studio
installation to use"* and buys nothing.

**What still matters:**

1. **`better-sqlite3` belongs in `dependencies`, never `devDependencies`.** electron-builder
   only ships production deps. In devDependencies it works in dev and vanishes when packaged.
2. **Keep it external in the main bundle.** `externalizeDepsPlugin()` in
   [`electron.vite.config.ts`](electron.vite.config.ts) leaves every `dependency` as a runtime
   `require`. A `.node` file cannot be bundled. (Note the inverse: `zod` is a *devDependency*,
   so it gets bundled into `out/main/index.js` — which is what you want, since devDeps aren't shipped.)
3. **Unpack `.node` from the asar.** Native binaries can't be `dlopen`'d from inside an
   archive; `asarUnpack: ['**/*.{node,dll}']` handles it.
4. **If you add a non-N-API native dep**, flip `npmRebuild: true`, run
   `npm run rebuild:native`, and install a C++ toolchain on Windows.

**Debug checklist** if you ever do hit an ABI error: log
`process.versions.electron`, `process.versions.modules` and `process.versions.napi` in main;
check whether the module ships `prebuilds/<platform>-<arch>.node` (N-API) or an ABI-tagged
binary; delete `node_modules/<dep>`, reinstall, then rebuild only if it's not N-API.

---

## Project structure

```
src/
├── shared/          ⭐ the contract — imported by BOTH processes
│   ├── types.ts        Invoice, LineItem, Settings, DTOs
│   ├── schemas.ts      Zod schemas (renderer UX + main correctness)
│   ├── ipc.ts          channel names + the IpcApi interface
│   └── money.ts        integer-cent math, so totals can't drift
│
├── main/            Node.js. Our "backend".
│   ├── index.ts        lifecycle, BrowserWindow, security posture
│   ├── db/             connection, migrations, repos, row mappers
│   └── ipc/            handlers = routes, with Zod validation
│
├── preload/         the airlock. Tiny, dumb, no logic.
└── renderer/        a normal React SPA. No Node access.
    ├── lib/queries.ts          TanStack Query hooks wrapping window.api
    ├── components/print/       ⭐ InvoiceDocument.tsx + print.css
    └── pages/                  new / list / view / settings
```

`src/shared/` is what keeps the two sides honest: plain TypeScript, no Node and no DOM
imports, so both bundles can import it. One `Invoice` type, one set of schemas, one money
module. Change a field and **both** bundles fail to compile.

## Data model: why past invoices can never change

`invoices` is deliberately **denormalized**. There is no `clients` table and no
`line_items` table to join against. Business name, logo, client details, tax rate and every
computed total are **copies** taken at issue time, and the line items are frozen as a JSON
text snapshot in `line_items_json`.

The web instinct is to normalize. That instinct is wrong here: if an invoice joined to a
`clients` row, renaming a client in 2027 would silently rewrite an invoice someone paid in
2026. An invoice isn't a *view* of current data — it's a **financial record of what was true
on a specific day**.

Consequences, all intentional:

- Money is `INTEGER` cents, never `REAL`. `0.1 + 0.2 !== 0.3`.
- `amountCents` is stored per line even though it's derivable, so a future rounding change
  can't alter history.
- Invoice numbers are allocated inside `db.transaction()` (read counter → reserve → insert),
  with `UNIQUE` on both `seq` and `invoice_number` as a backstop.
- **Gaps are permanent and correct.** Burning a number beats ever reusing one.
- You can't `SUM()` across line items in SQL. The MVP never needs to; if you later want
  per-item reporting, add a separate index table and keep the JSON as source of truth.

Migrations use SQLite's built-in `user_version`, applied in one transaction at startup —
see [`src/main/db/migrations.ts`](src/main/db/migrations.ts).

## Printing and PDF export

[`InvoiceDocument.tsx`](src/renderer/src/components/print/InvoiceDocument.tsx) is a **pure
presentational component** — no hooks, no queries. It takes a plain data object, so the same
component serves three jobs: the live preview while typing, the saved-invoice view, and the
source for print + PDF. The preview is not an approximation; it *is* the final document.

All styling is in [`print.css`](src/renderer/src/components/print/print.css) as **plain CSS**
— no Tailwind, no `@apply` — so you can restyle the document without touching the app. Tweak
the `--doc-*` variables at the top for quick changes.

Isolation works in three layers under `@media print`:

1. `.no-print { display: none }` removes the app chrome so it contributes no layout — this is
   what prevents stray blank pages.
2. `.app-scroll` is unpinned so a long invoice paginates instead of being clipped.
3. Belt-and-braces: everything is `visibility: hidden` except `.print-root` and its
   descendants, so unmarked elements can't leak in.

`@page { size: A4; margin: 0 }` with the visual margin as `.invoice-sheet` padding means
`webContents.print()` and `webContents.printToPDF({ marginType: 'none' })` produce identical
output. Verified: a real export is a **1-page PDF, MediaBox 210.2 × 297.3 mm**, containing the
invoice and none of the UI.

## Notes

- **Renderer console is forwarded to the terminal in dev.** Renderer errors normally land in
  DevTools, which makes a React crash look like a mysteriously blank window. `npm run dev`
  prints `[renderer:error] …` with a source location instead. This caught a real bug during
  development (a `useFormContext()` with no `FormProvider` above it).
- **`HashRouter`, not `BrowserRouter`.** Production loads from `file://`, where history routing
  has no server to resolve paths.
- **Validation happens twice, deliberately.** React Hook Form for UX, Zod again in main for
  correctness — anything arriving over IPC is untrusted input, exactly like an HTTP body.
- **Logos are stored as data URLs** so a saved invoice still renders after the original file is
  moved or deleted. Capped at 1.5 MB.

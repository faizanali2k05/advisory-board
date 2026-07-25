import { NavLink, type NavLinkRenderProps } from 'react-router-dom'
import { FilePlus2, Files, Settings, ReceiptText } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { ReactNode } from 'react'

const navItemClass = ({ isActive }: NavLinkRenderProps): string =>
  cn(
    'flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium transition-colors',
    isActive ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
  )

/**
 * The app chrome. Everything here is marked `no-print` — see print.css. The only
 * thing that survives Ctrl+P is the invoice document itself.
 */
export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex h-full">
      <aside className="no-print flex w-56 shrink-0 flex-col border-r bg-muted/30 p-3">
        <div className="mb-6 flex items-center gap-2 px-2 pt-2">
          <ReceiptText className="size-5" />
          <span className="font-semibold tracking-tight">BillSmith</span>
        </div>

        <nav className="flex flex-col gap-1">
          <NavLink to="/new" className={navItemClass}>
            <FilePlus2 className="size-4" />
            New invoice
          </NavLink>
          <NavLink to="/" end className={navItemClass}>
            <Files className="size-4" />
            All invoices
          </NavLink>
          <NavLink to="/settings" className={navItemClass}>
            <Settings className="size-4" />
            Settings
          </NavLink>
        </nav>

        <div className="text-muted-foreground mt-auto px-3 pb-1 text-xs">v0.1.0</div>
      </aside>

      {/* The scroll container. print.css unpins this so long invoices paginate. */}
      <main className="app-scroll flex-1 overflow-y-auto">{children}</main>
    </div>
  )
}

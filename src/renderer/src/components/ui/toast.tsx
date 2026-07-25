/**
 * A ~50-line toast, so the app has one fewer dependency. Swap for sonner
 * (`npx shadcn@latest add sonner`) if you want swipe-to-dismiss and stacking.
 */

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import { cn } from '@/lib/utils'

type ToastKind = 'success' | 'error'

interface Toast {
  id: number
  kind: ToastKind
  message: string
}

const ToastContext = createContext<((kind: ToastKind, message: string) => void) | null>(null)

let nextId = 1

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])

  const push = useCallback((kind: ToastKind, message: string) => {
    const id = nextId++
    setToasts((current) => [...current, { id, kind, message }])
    // Errors deserve longer than successes.
    setTimeout(() => setToasts((c) => c.filter((t) => t.id !== id)), kind === 'error' ? 6000 : 3500)
  }, [])

  const value = useMemo(() => push, [push])

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="no-print pointer-events-none fixed right-4 bottom-4 z-50 flex flex-col gap-2">
        {toasts.map((t) => (
          <div
            key={t.id}
            role="status"
            className={cn(
              'animate-in slide-in-from-bottom-2 pointer-events-auto max-w-sm rounded-md border px-4 py-3 text-sm shadow-lg',
              t.kind === 'error'
                ? 'border-destructive/30 bg-destructive text-destructive-foreground'
                : 'bg-card text-card-foreground'
            )}
          >
            {t.message}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast() {
  const push = useContext(ToastContext)
  if (!push) throw new Error('useToast must be used inside <ToastProvider>')
  return push
}

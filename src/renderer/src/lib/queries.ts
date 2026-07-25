/**
 * Every IPC call the renderer makes, wrapped in TanStack Query.
 *
 * This is the payoff of putting the database in main: from here down it looks
 * exactly like a REST backend, so all your existing React data-fetching habits
 * transfer unchanged. Caching, background refetching, invalidation, loading and
 * error states — nothing about it is Electron-specific.
 *
 * Components should import these hooks and never touch `window.api` directly, so
 * cache invalidation stays in one place.
 */

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type {
  CreateInvoiceInput,
  Invoice,
  InvoiceListItem,
  Settings,
  UpdateSettingsInput
} from '@shared/types'

/**
 * `window.api` is injected by the preload script. If the preload failed to build
 * or the path in webPreferences is wrong, it's simply absent — and the symptom is
 * a baffling "cannot read property invoices of undefined". Failing loudly here
 * saves an hour of confusion; it's the single most common Electron setup bug.
 */
function api() {
  if (typeof window === 'undefined' || !window.api) {
    throw new Error(
      'window.api is missing — the preload script did not load. Check webPreferences.preload in src/main/index.ts.'
    )
  }
  return window.api
}

export const invoiceKeys = {
  all: ['invoices'] as const,
  list: (search: string) => ['invoices', 'list', search] as const,
  detail: (id: number) => ['invoices', 'detail', id] as const,
  nextNumber: ['invoices', 'nextNumber'] as const
}

export const settingsKeys = {
  all: ['settings'] as const
}

// ---------------------------------------------------------------------------
// Queries
// ---------------------------------------------------------------------------

export function useInvoices(search: string) {
  return useQuery<InvoiceListItem[]>({
    queryKey: invoiceKeys.list(search),
    queryFn: () => api().invoices.list({ search }),
    // Local SQLite via IPC is sub-millisecond, so keeping previous results while
    // a new search runs makes typing feel instant instead of flickering.
    placeholderData: (previous) => previous
  })
}

export function useInvoice(id: number | null) {
  return useQuery<Invoice | null>({
    queryKey: invoiceKeys.detail(id ?? -1),
    queryFn: () => api().invoices.get(id as number),
    enabled: id !== null,
    // A saved invoice is immutable by design — it can never change, so it never
    // needs refetching.
    staleTime: Infinity
  })
}

export function useNextInvoiceNumber() {
  return useQuery<string>({
    queryKey: invoiceKeys.nextNumber,
    queryFn: () => api().invoices.peekNextNumber()
  })
}

export function useSettings() {
  return useQuery<Settings>({
    queryKey: settingsKeys.all,
    queryFn: () => api().settings.get()
  })
}

// ---------------------------------------------------------------------------
// Mutations
// ---------------------------------------------------------------------------

export function useCreateInvoice() {
  const qc = useQueryClient()
  return useMutation<Invoice, Error, CreateInvoiceInput>({
    mutationFn: (input) => api().invoices.create(input),
    onSuccess: (invoice) => {
      // Seed the detail cache so navigating to the new invoice is instant.
      qc.setQueryData(invoiceKeys.detail(invoice.id), invoice)
      // The list is stale, and so is the next-number preview (main just bumped it).
      qc.invalidateQueries({ queryKey: invoiceKeys.all })
    }
  })
}

export function useUpdateSettings() {
  const qc = useQueryClient()
  return useMutation<Settings, Error, UpdateSettingsInput>({
    mutationFn: (input) => api().settings.update(input),
    onSuccess: (settings) => {
      qc.setQueryData(settingsKeys.all, settings)
      // The invoice-number prefix may have changed.
      qc.invalidateQueries({ queryKey: invoiceKeys.nextNumber })
    }
  })
}

// ---------------------------------------------------------------------------
// Native actions (not cached — these are commands, not data)
// ---------------------------------------------------------------------------

export function usePickLogo() {
  return useMutation<string | null, Error, void>({
    mutationFn: () => api().system.pickLogo()
  })
}

export function useExportPdf() {
  return useMutation<{ saved: boolean; path?: string }, Error, string>({
    mutationFn: (fileName) => api().system.exportPdf(fileName)
  })
}

export function usePrint() {
  return useMutation<{ ok: boolean }, Error, void>({
    mutationFn: () => api().system.print()
  })
}

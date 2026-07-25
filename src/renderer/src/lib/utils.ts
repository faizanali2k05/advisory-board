import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

/** shadcn/ui's class merger: clsx for conditionals, twMerge to de-duplicate. */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs))
}

/** '2026-07-25' -> '25 Jul 2026'. Parsed as UTC so the date never shifts. */
export function formatDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number)
  if (!y || !m || !d) return iso
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString(undefined, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC'
  })
}

/** Today as 'YYYY-MM-DD' in LOCAL time — toISOString() would use UTC and can
 *  be off by a day for users behind/ahead of it. */
export function todayIso(): string {
  const now = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

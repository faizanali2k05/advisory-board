import { useState } from 'react'
import { Link } from 'react-router-dom'
import { FilePlus2, Loader2, Search } from 'lucide-react'
import { useInvoices } from '@/lib/queries'
import { formatMoney } from '@shared/money'
import { cn, formatDate } from '@/lib/utils'
import { buttonVariants } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from '@/components/ui/table'

export function InvoiceListPage() {
  const [search, setSearch] = useState('')

  /**
   * No debounce, deliberately. The query is a synchronous SQLite scan in the main
   * process — a round trip is well under a millisecond, so debouncing would only
   * add latency. `placeholderData: keepPrevious` in the hook stops the table
   * flickering between keystrokes.
   */
  const invoices = useInvoices(search)

  return (
    <div className="mx-auto max-w-5xl p-8">
      <header className="mb-6 flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Invoices</h1>
          <p className="text-muted-foreground mt-1 text-sm">
            {invoices.data
              ? `${invoices.data.length} ${invoices.data.length === 1 ? 'invoice' : 'invoices'}${
                  search ? ' matching' : ''
                }`
              : ' '}
          </p>
        </div>
        <Link
          to="/new"
          className={cn(buttonVariants({ variant: 'default' }))}
        >
          <FilePlus2 className="size-4" />
          New invoice
        </Link>
      </header>

      <div className="relative mb-4">
        <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by client name or invoice number…"
          className="pl-9"
        />
      </div>

      {invoices.error && (
        <p className="text-destructive text-sm">Could not load invoices: {invoices.error.message}</p>
      )}

      {invoices.isPending ? (
        <div className="text-muted-foreground flex items-center gap-2 p-8 text-sm">
          <Loader2 className="size-4 animate-spin" />
          Loading…
        </div>
      ) : invoices.data && invoices.data.length > 0 ? (
        <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Number</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Client</TableHead>
                <TableHead className="text-right">Total</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {invoices.data.map((invoice) => (
                <TableRow key={invoice.id} className="cursor-pointer">
                  <TableCell className="p-0">
                    <Link to={`/invoice/${invoice.id}`} className="block px-3 py-3 font-medium">
                      {invoice.invoiceNumber}
                    </Link>
                  </TableCell>
                  <TableCell className="p-0">
                    <Link
                      to={`/invoice/${invoice.id}`}
                      className="text-muted-foreground block px-3 py-3"
                    >
                      {formatDate(invoice.issueDate)}
                    </Link>
                  </TableCell>
                  <TableCell className="p-0">
                    <Link to={`/invoice/${invoice.id}`} className="block px-3 py-3">
                      {invoice.clientName}
                    </Link>
                  </TableCell>
                  <TableCell className="p-0">
                    <Link
                      to={`/invoice/${invoice.id}`}
                      className="block px-3 py-3 text-right font-medium tabular-nums"
                    >
                      {formatMoney(invoice.totalCents, invoice.currency)}
                    </Link>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ) : (
        <div className="rounded-md border border-dashed p-12 text-center">
          <p className="text-muted-foreground text-sm">
            {search ? `No invoices match “${search}”.` : 'No invoices yet.'}
          </p>
          {!search && (
            <Link to="/new" className={cn(buttonVariants(), 'mt-4')}>
              <FilePlus2 className="size-4" />
              Create your first invoice
            </Link>
          )}
        </div>
      )}
    </div>
  )
}

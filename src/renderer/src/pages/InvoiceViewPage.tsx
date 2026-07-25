import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Download, Loader2, Printer } from 'lucide-react'
import { useExportPdf, useInvoice, usePrint } from '@/lib/queries'
import { Button } from '@/components/ui/button'
import { InvoiceDocument } from '@/components/print/InvoiceDocument'
import { useToast } from '@/components/ui/toast'
import { cn, formatDate } from '@/lib/utils'
import { buttonVariants } from '@/components/ui/button'

export function InvoiceViewPage() {
  const params = useParams<{ id: string }>()
  const toast = useToast()

  const parsedId = Number(params.id)
  const id = Number.isInteger(parsedId) && parsedId > 0 ? parsedId : null

  const invoice = useInvoice(id)
  const exportPdf = useExportPdf()
  const print = usePrint()

  const handlePrint = async () => {
    try {
      await print.mutateAsync()
    } catch (err) {
      toast('error', err instanceof Error ? err.message : 'Could not print')
    }
  }

  const handleExport = async () => {
    if (!invoice.data) return
    try {
      const result = await exportPdf.mutateAsync(
        `${invoice.data.invoiceNumber} ${invoice.data.clientName}.pdf`
      )
      // `saved: false` means the user cancelled the save dialog — not an error.
      if (result.saved) toast('success', `Saved to ${result.path}`)
    } catch (err) {
      toast('error', err instanceof Error ? err.message : 'Could not export PDF')
    }
  }

  if (id === null) {
    return <NotFound />
  }

  if (invoice.isPending) {
    return (
      <div className="text-muted-foreground flex h-full items-center justify-center gap-2 text-sm">
        <Loader2 className="size-4 animate-spin" />
        Loading…
      </div>
    )
  }

  if (invoice.error) {
    return (
      <div className="text-destructive p-8 text-sm">
        Could not load invoice: {invoice.error.message}
      </div>
    )
  }

  if (!invoice.data) {
    return <NotFound />
  }

  const doc = invoice.data
  const busy = print.isPending || exportPdf.isPending

  return (
    <div>
      {/* Toolbar — `no-print` keeps it out of the printed page and the PDF. */}
      <header className="no-print flex items-center justify-between gap-4 border-b px-8 py-4">
        <div className="flex items-center gap-3">
          <Link to="/" className={cn(buttonVariants({ variant: 'ghost', size: 'icon' }))}>
            <ArrowLeft className="size-4" />
          </Link>
          <div>
            <h1 className="font-semibold tracking-tight">{doc.invoiceNumber}</h1>
            <p className="text-muted-foreground text-xs">
              {doc.clientName} · {formatDate(doc.issueDate)}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={handlePrint} disabled={busy}>
            {print.isPending ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Printer className="size-4" />
            )}
            Print
          </Button>
          <Button onClick={handleExport} disabled={busy}>
            {exportPdf.isPending ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Download className="size-4" />
            )}
            Export PDF
          </Button>
        </div>
      </header>

      {/*
        Everything rendered here comes from the invoice's own frozen snapshot —
        business name, logo, tax rate, totals and the line items JSON. Changing
        your business details in Settings afterwards cannot alter this page.
      */}
      <div className="bg-muted/40 px-8 py-10">
        <div className="overflow-x-auto">
          <InvoiceDocument data={doc} printable />
        </div>
      </div>
    </div>
  )
}

function NotFound() {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-4">
      <p className="text-muted-foreground text-sm">That invoice doesn’t exist.</p>
      <Link to="/" className={cn(buttonVariants({ variant: 'outline' }))}>
        <ArrowLeft className="size-4" />
        Back to invoices
      </Link>
    </div>
  )
}

import { useMemo, useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { FormProvider, useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Eye, EyeOff, Loader2, Save } from 'lucide-react'
import { invoiceFormSchema, formToCreateInput, type InvoiceFormValues } from '@shared/schemas'
import { computeTotals, formatMoney } from '@shared/money'
import type { Settings } from '@shared/types'
import { useCreateInvoice, useNextInvoiceNumber, useSettings } from '@/lib/queries'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { LineItemsEditor } from '@/components/LineItemsEditor'
import { InvoiceDocument, type InvoiceDocumentData } from '@/components/print/InvoiceDocument'
import { useToast } from '@/components/ui/toast'
import { todayIso } from '@/lib/utils'

export function NewInvoicePage() {
  const settings = useSettings()
  const nextNumber = useNextInvoiceNumber()

  // Wait for settings before mounting the form, so defaultValues are correct from
  // the first render. This is simpler and less bug-prone than mounting with
  // placeholders and then reset()-ing when the query resolves.
  if (settings.isPending || nextNumber.isPending) {
    return (
      <div className="text-muted-foreground flex h-full items-center justify-center gap-2 text-sm">
        <Loader2 className="size-4 animate-spin" />
        Loading…
      </div>
    )
  }

  if (settings.error || !settings.data) {
    return (
      <div className="text-destructive p-8 text-sm">
        Could not load settings: {settings.error?.message ?? 'unknown error'}
      </div>
    )
  }

  return (
    <NewInvoiceForm settings={settings.data} previewNumber={nextNumber.data ?? 'INV-????'} />
  )
}

function NewInvoiceForm({
  settings,
  previewNumber
}: {
  settings: Settings
  previewNumber: string
}) {
  const navigate = useNavigate()
  const toast = useToast()
  const createInvoice = useCreateInvoice()
  const [showPreview, setShowPreview] = useState(true)

  const form = useForm<InvoiceFormValues>({
    resolver: zodResolver(invoiceFormSchema),
    defaultValues: {
      issueDate: todayIso(),
      dueDate: '',
      clientName: '',
      clientAddress: '',
      clientEmail: '',
      lineItems: [{ description: '', qty: 1, rate: 0 }],
      taxRate: settings.defaultTaxRate,
      notes: ''
    }
  })

  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isSubmitting }
  } = form

  const values = useWatch({ control })

  /**
   * Live totals, computed with the SAME shared function the main process uses at
   * save time. That's the whole reason money.ts lives in src/shared: the number
   * on screen and the number frozen into SQLite cannot disagree.
   */
  const totals = useMemo(
    () =>
      computeTotals(
        (values.lineItems ?? []).map((li) => ({
          description: li?.description ?? '',
          qty: li?.qty ?? 0,
          rate: li?.rate ?? 0
        })),
        values.taxRate ?? 0
      ),
    [values.lineItems, values.taxRate]
  )

  /** The preview is not an approximation — it's the real document component. */
  const previewData: InvoiceDocumentData = {
    invoiceNumber: previewNumber,
    issueDate: values.issueDate || todayIso(),
    dueDate: values.dueDate ? values.dueDate : null,
    businessName: settings.businessName,
    businessAddress: settings.businessAddress,
    businessEmail: settings.businessEmail,
    logoDataUrl: settings.logoDataUrl,
    clientName: values.clientName ?? '',
    clientAddress: values.clientAddress ?? '',
    clientEmail: values.clientEmail ?? '',
    lineItems: totals.lineItems,
    subtotalCents: totals.subtotalCents,
    taxRate: values.taxRate ?? 0,
    taxCents: totals.taxCents,
    totalCents: totals.totalCents,
    currency: settings.currency,
    notes: values.notes ?? ''
  }

  const onSubmit = handleSubmit(async (formValues) => {
    try {
      const invoice = await createInvoice.mutateAsync(formToCreateInput(formValues))
      toast('success', `${invoice.invoiceNumber} saved`)
      navigate(`/invoice/${invoice.id}`)
    } catch (err) {
      toast('error', err instanceof Error ? err.message : 'Could not save invoice')
    }
  })

  return (
    // FormProvider is what lets LineItemsEditor reach the form via
    // useFormContext() instead of having control/register/errors threaded down.
    <FormProvider {...form}>
      <form onSubmit={onSubmit} className="no-print mx-auto max-w-4xl p-8">
        <header className="mb-6 flex items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">New invoice</h1>
            <p className="text-muted-foreground mt-1 text-sm">
              Will be saved as <span className="font-medium">{previewNumber}</span>
              {' · '}billed from <span className="font-medium">{settings.businessName}</span>{' '}
              <Link to="/settings" className="underline underline-offset-2">
                (change)
              </Link>
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowPreview((v) => !v)}
            >
              {showPreview ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              {showPreview ? 'Hide preview' : 'Show preview'}
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Save className="size-4" />
              )}
              Save invoice
            </Button>
          </div>
        </header>

        <div className="space-y-6">
          <section className="grid grid-cols-2 gap-4">
            <Field label="Invoice date" error={errors.issueDate?.message}>
              <Input type="date" {...register('issueDate')} />
            </Field>
            <Field label="Due date" hint="optional" error={errors.dueDate?.message}>
              <Input type="date" {...register('dueDate')} />
            </Field>
          </section>

          <section className="space-y-4">
            <h2 className="text-sm font-semibold">Client</h2>
            <Field label="Client name" error={errors.clientName?.message}>
              <Input {...register('clientName')} placeholder="Acme Corp" />
            </Field>
            <div className="grid grid-cols-2 gap-4">
              <Field label="Email" hint="optional" error={errors.clientEmail?.message}>
                <Input {...register('clientEmail')} placeholder="billing@acme.com" />
              </Field>
              <Field label="Address" hint="optional" error={errors.clientAddress?.message}>
                <Textarea {...register('clientAddress')} rows={2} placeholder="123 Market St…" />
              </Field>
            </div>
          </section>

          <LineItemsEditor currency={settings.currency} />

          <section className="grid grid-cols-2 items-start gap-4">
            <Field label="Notes" hint="optional" error={errors.notes?.message}>
              <Textarea
                {...register('notes')}
                rows={3}
                placeholder="Payment due within 14 days. Bank transfer to…"
              />
            </Field>

            <div className="space-y-3 rounded-md border p-4">
              <Field label="Tax rate (%)" error={errors.taxRate?.message}>
                <Input
                  {...register('taxRate', { valueAsNumber: true })}
                  type="number"
                  step="0.01"
                  min="0"
                  max="100"
                  className="w-28 text-right"
                />
              </Field>

              <dl className="space-y-1.5 border-t pt-3 text-sm">
                <Row label="Subtotal" value={formatMoney(totals.subtotalCents, settings.currency)} />
                <Row
                  label={`Tax (${values.taxRate ?? 0}%)`}
                  value={formatMoney(totals.taxCents, settings.currency)}
                />
                <div className="flex justify-between border-t pt-2 text-base font-semibold">
                  <dt>Total</dt>
                  <dd className="tabular-nums">
                    {formatMoney(totals.totalCents, settings.currency)}
                  </dd>
                </div>
              </dl>
            </div>
          </section>
        </div>
      </form>

      {showPreview && (
        <div className="bg-muted/40 border-t px-8 py-10">
          <p className="no-print text-muted-foreground mb-4 text-center text-xs uppercase tracking-wide">
            Preview
          </p>
          <div className="overflow-x-auto">
            <InvoiceDocument data={previewData} printable />
          </div>
        </div>
      )}
    </FormProvider>
  )
}

function Field({
  label,
  hint,
  error,
  children
}: {
  label: string
  hint?: string
  error?: string
  children: React.ReactNode
}) {
  return (
    <div className="space-y-1.5">
      <Label>
        {label}
        {hint && <span className="text-muted-foreground font-normal">({hint})</span>}
      </Label>
      {children}
      {error && <p className="text-destructive text-xs">{error}</p>}
    </div>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="tabular-nums">{value}</dd>
    </div>
  )
}

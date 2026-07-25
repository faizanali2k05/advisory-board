import { useFieldArray, useFormContext, useWatch } from 'react-hook-form'
import { Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { formatMoney, lineAmountCents, toCents } from '@shared/money'
import type { InvoiceFormValues } from '@shared/schemas'

/**
 * The editable line-items table.
 *
 * Reads the form via useFormContext so it doesn't need a dozen props threaded
 * through. Every numeric input is registered with `valueAsNumber: true` — without
 * it RHF hands you the string '12' and Zod's z.number() rejects it. An empty box
 * becomes NaN, which z.number() also rejects, and that's the validation error the
 * user should see.
 */
export function LineItemsEditor({ currency }: { currency: string }) {
  const {
    control,
    register,
    formState: { errors }
  } = useFormContext<InvoiceFormValues>()

  const { fields, append, remove } = useFieldArray({ control, name: 'lineItems' })

  // Subscribing here (rather than in the parent) keeps re-renders local to the
  // table as the user types.
  const items = useWatch({ control, name: 'lineItems' })

  const rowError = (index: number, key: 'description' | 'qty' | 'rate') =>
    errors.lineItems?.[index]?.[key]?.message

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <Label>Line items</Label>
        {typeof errors.lineItems?.message === 'string' && (
          <span className="text-destructive text-xs">{errors.lineItems.message}</span>
        )}
      </div>

      <div className="overflow-hidden rounded-md border">
        <table className="w-full text-sm">
          <thead className="bg-muted/50">
            <tr className="text-muted-foreground text-xs uppercase">
              <th className="px-3 py-2 text-left font-medium">Description</th>
              <th className="w-24 px-3 py-2 text-right font-medium">Qty</th>
              <th className="w-32 px-3 py-2 text-right font-medium">Rate</th>
              <th className="w-32 px-3 py-2 text-right font-medium">Amount</th>
              <th className="w-12 px-2 py-2" />
            </tr>
          </thead>

          <tbody>
            {fields.map((field, index) => {
              const row = items?.[index]
              const amount = row ? lineAmountCents(row.qty, toCents(row.rate ?? 0)) : 0

              return (
                <tr key={field.id} className="border-t align-top">
                  <td className="px-2 py-2">
                    <Input
                      {...register(`lineItems.${index}.description`)}
                      placeholder="What are you billing for?"
                      aria-invalid={!!rowError(index, 'description')}
                    />
                    {rowError(index, 'description') && (
                      <p className="text-destructive mt-1 text-xs">
                        {rowError(index, 'description')}
                      </p>
                    )}
                  </td>

                  <td className="px-2 py-2">
                    <Input
                      {...register(`lineItems.${index}.qty`, { valueAsNumber: true })}
                      type="number"
                      step="any"
                      min="0"
                      className="text-right"
                      aria-invalid={!!rowError(index, 'qty')}
                    />
                    {rowError(index, 'qty') && (
                      <p className="text-destructive mt-1 text-xs">{rowError(index, 'qty')}</p>
                    )}
                  </td>

                  <td className="px-2 py-2">
                    <Input
                      {...register(`lineItems.${index}.rate`, { valueAsNumber: true })}
                      type="number"
                      step="0.01"
                      min="0"
                      className="text-right"
                      aria-invalid={!!rowError(index, 'rate')}
                    />
                    {rowError(index, 'rate') && (
                      <p className="text-destructive mt-1 text-xs">{rowError(index, 'rate')}</p>
                    )}
                  </td>

                  <td className="px-3 py-2 text-right font-medium tabular-nums">
                    {formatMoney(amount, currency)}
                  </td>

                  <td className="px-2 py-2 text-right">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      // Never let the user delete the last row — an invoice with
                      // zero lines can't be saved anyway.
                      disabled={fields.length === 1}
                      onClick={() => remove(index)}
                      aria-label={`Remove line ${index + 1}`}
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => append({ description: '', qty: 1, rate: 0 })}
      >
        <Plus className="size-4" />
        Add line
      </Button>
    </div>
  )
}

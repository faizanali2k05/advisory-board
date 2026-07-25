import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { ImagePlus, Loader2, Save, X } from 'lucide-react'
import { updateSettingsInputSchema, type SettingsFormValues } from '@shared/schemas'
import { usePickLogo, useSettings, useUpdateSettings } from '@/lib/queries'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { useToast } from '@/components/ui/toast'

export function SettingsPage() {
  const settings = useSettings()
  const updateSettings = useUpdateSettings()
  const pickLogo = usePickLogo()
  const toast = useToast()

  const form = useForm<SettingsFormValues>({
    resolver: zodResolver(updateSettingsInputSchema),
    defaultValues: {
      businessName: '',
      businessAddress: '',
      businessEmail: '',
      logoDataUrl: null,
      defaultTaxRate: 0,
      invoicePrefix: 'INV-',
      currency: 'USD'
    }
  })

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors, isSubmitting, isDirty }
  } = form

  // Settings are a single mutable row, so unlike the invoice form this one has to
  // hydrate from the server. reset() also re-baselines `isDirty`.
  useEffect(() => {
    if (!settings.data) return
    reset({
      businessName: settings.data.businessName,
      businessAddress: settings.data.businessAddress,
      businessEmail: settings.data.businessEmail,
      logoDataUrl: settings.data.logoDataUrl,
      defaultTaxRate: settings.data.defaultTaxRate,
      invoicePrefix: settings.data.invoicePrefix,
      currency: settings.data.currency
    })
  }, [settings.data, reset])

  const logoDataUrl = watch('logoDataUrl')

  const handlePickLogo = async () => {
    try {
      const dataUrl = await pickLogo.mutateAsync()
      // null means the user cancelled the native dialog.
      if (dataUrl) setValue('logoDataUrl', dataUrl, { shouldDirty: true })
    } catch (err) {
      toast('error', err instanceof Error ? err.message : 'Could not load that image')
    }
  }

  const onSubmit = handleSubmit(async (values) => {
    try {
      await updateSettings.mutateAsync(values)
      reset(values)
      toast('success', 'Settings saved')
    } catch (err) {
      toast('error', err instanceof Error ? err.message : 'Could not save settings')
    }
  })

  if (settings.isPending) {
    return (
      <div className="text-muted-foreground flex h-full items-center justify-center gap-2 text-sm">
        <Loader2 className="size-4 animate-spin" />
        Loading…
      </div>
    )
  }

  return (
    <form onSubmit={onSubmit} className="mx-auto max-w-2xl p-8">
      <header className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
        <p className="text-muted-foreground mt-1 text-sm">
          These details are copied onto each new invoice at the moment you save it.
          Changing them here never alters an invoice you’ve already created.
        </p>
      </header>

      <div className="space-y-6">
        <section className="space-y-4">
          <h2 className="text-sm font-semibold">Business</h2>

          <div className="space-y-1.5">
            <Label>Business name</Label>
            <Input {...register('businessName')} placeholder="Acme Studio" />
            {errors.businessName && (
              <p className="text-destructive text-xs">{errors.businessName.message}</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>
                Email <span className="text-muted-foreground font-normal">(optional)</span>
              </Label>
              <Input {...register('businessEmail')} placeholder="hello@acme.studio" />
              {errors.businessEmail && (
                <p className="text-destructive text-xs">{errors.businessEmail.message}</p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label>
                Address <span className="text-muted-foreground font-normal">(optional)</span>
              </Label>
              <Textarea {...register('businessAddress')} rows={2} />
            </div>
          </div>

          <div className="space-y-2">
            <Label>Logo</Label>
            <div className="flex items-center gap-4">
              {logoDataUrl ? (
                <img
                  src={logoDataUrl}
                  alt="Current logo"
                  className="max-h-16 max-w-40 rounded border object-contain p-1"
                />
              ) : (
                <div className="text-muted-foreground flex h-16 w-40 items-center justify-center rounded border border-dashed text-xs">
                  No logo
                </div>
              )}
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handlePickLogo}
                  disabled={pickLogo.isPending}
                >
                  <ImagePlus className="size-4" />
                  Choose…
                </Button>
                {logoDataUrl && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setValue('logoDataUrl', null, { shouldDirty: true })}
                  >
                    <X className="size-4" />
                    Remove
                  </Button>
                )}
              </div>
            </div>
            {errors.logoDataUrl && (
              <p className="text-destructive text-xs">{errors.logoDataUrl.message}</p>
            )}
          </div>
        </section>

        <section className="space-y-4 border-t pt-6">
          <h2 className="text-sm font-semibold">Invoice defaults</h2>

          <div className="grid grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <Label>Number prefix</Label>
              <Input {...register('invoicePrefix')} placeholder="INV-" />
              {errors.invoicePrefix && (
                <p className="text-destructive text-xs">{errors.invoicePrefix.message}</p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label>Default tax %</Label>
              <Input
                {...register('defaultTaxRate', { valueAsNumber: true })}
                type="number"
                step="0.01"
                min="0"
                max="100"
                className="text-right"
              />
              {errors.defaultTaxRate && (
                <p className="text-destructive text-xs">{errors.defaultTaxRate.message}</p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label>Currency</Label>
              <Input
                {...register('currency')}
                placeholder="USD"
                maxLength={3}
                className="uppercase"
              />
              {errors.currency && (
                <p className="text-destructive text-xs">{errors.currency.message}</p>
              )}
            </div>
          </div>

          <p className="text-muted-foreground text-xs">
            Next invoice will be{' '}
            <span className="font-medium">
              {watch('invoicePrefix')}
              {String(settings.data?.nextSeq ?? 1).padStart(4, '0')}
            </span>
          </p>
        </section>

        <div className="flex items-center gap-3 border-t pt-6">
          <Button type="submit" disabled={isSubmitting || !isDirty}>
            {isSubmitting ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
            Save settings
          </Button>
          {isDirty && <span className="text-muted-foreground text-xs">Unsaved changes</span>}
        </div>
      </div>
    </form>
  )
}

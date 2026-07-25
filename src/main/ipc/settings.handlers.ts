import { IPC } from '@shared/ipc'
import { updateSettingsInputSchema } from '@shared/schemas'
import { handle, handleWith } from './handle'
import { getSettings, updateSettings } from '../db/settings.repo'

export function registerSettingsHandlers(): void {
  handle(IPC.settingsGet, () => getSettings())

  handleWith(IPC.settingsUpdate, updateSettingsInputSchema, (input) => updateSettings(input))
}

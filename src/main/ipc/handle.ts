/**
 * Thin wrappers around ipcMain.handle that add the two things every "route"
 * needs: input validation and error normalization.
 *
 * The Express analogy holds tightly here — this is your validation middleware.
 */

import { ipcMain, type IpcMainInvokeEvent } from 'electron'
import type { ZodType, ZodError } from 'zod'
import type { IpcChannel } from '@shared/ipc'

/** 'lineItems.0.qty: Qty must be greater than 0' */
function formatZodError(error: ZodError): string {
  return error.issues
    .map((issue) => {
      const path = issue.path.join('.')
      return path ? `${path}: ${issue.message}` : issue.message
    })
    .join('; ')
}

/**
 * Log the real stack in main (where it's useful) and re-throw a single-line
 * message for the renderer. Electron still prefixes it with "Error invoking
 * remote method '<channel>':" on the way out — the preload's invoke() helper
 * strips that back off, so the renderer sees exactly the message thrown here.
 */
function wrap<TOut>(
  channel: IpcChannel,
  fn: (event: IpcMainInvokeEvent, ...args: unknown[]) => TOut | Promise<TOut>
): void {
  ipcMain.handle(channel, async (event, ...args) => {
    try {
      return await fn(event, ...args)
    } catch (err) {
      console.error(`[ipc] ${channel} failed:`, err)
      throw new Error(err instanceof Error ? err.message : String(err))
    }
  })
}

/** Register a handler that takes no arguments. */
export function handle<TOut>(
  channel: IpcChannel,
  fn: (event: IpcMainInvokeEvent) => TOut | Promise<TOut>
): void {
  wrap(channel, (event) => fn(event))
}

/**
 * Register a handler whose single argument is validated first.
 *
 * This validation is NOT redundant with the renderer's React Hook Form checks.
 * The renderer is a browser context; anything arriving over IPC is untrusted
 * input, exactly like an HTTP request body. Renderer validation is UX, this is
 * correctness.
 */
export function handleWith<TSchema extends ZodType, TOut>(
  channel: IpcChannel,
  schema: TSchema,
  fn: (input: TSchema['_output'], event: IpcMainInvokeEvent) => TOut | Promise<TOut>
): void {
  wrap(channel, (event, raw) => {
    const parsed = schema.safeParse(raw)
    if (!parsed.success) {
      throw new Error(`Invalid input — ${formatZodError(parsed.error)}`)
    }
    return fn(parsed.data, event)
  })
}

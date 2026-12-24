import { createSmartState as create, declareSmartState as declare, type SmartState } from './keyed'
import { createLiteStore } from './lite-engine'
import { registry } from './registry'
import type { LiteOptions, PersistOptions } from './types'

/** Install the lite engine, unless the full one is there: what each adapter's lite entry does. */
export const useLite = (): void => {
  if (!registry.full) registry.create = createLiteStore
}

/** `createSmartState` on the lite engine: see the entry's comment. */
export function createSmartState<T>(initialValue: T | (() => T), options: LiteOptions<T> = {}): SmartState<T> {
  useLite()
  return create(initialValue, options)
}

/** `declareSmartState` on the lite engine. */
export function declareSmartState<T>(
  initialValue: T | (() => T),
  options: Exclude<LiteOptions<T>, { persist?: false }>
): void {
  useLite()
  declare(initialValue, options as PersistOptions<T>)
}

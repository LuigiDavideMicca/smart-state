// What the server-rendered pages of the four bindings have in common.
import type { PersistOptions } from '@smart-state/core'
import { indexedDBStorage } from '@smart-state/core/idb'

export interface Person {
  name: string
  visits: number
}

/** `mismatch`: the browser renders an element the server did not, to prove the tests would see it. */
export interface PageProps {
  storage: 'local' | 'idb'
  mismatch: boolean
}

export const KEY = 'person'
export const INITIAL: Person = { name: 'initial', visits: 0 }
export const optionsOf = (storage: PageProps['storage']): PersistOptions<Person> => ({
  persist: true,
  storageKey: KEY,
  ...(storage === 'idb' && { storage: indexedDBStorage() })
})
/** The storage by-key calls must name when it is not localStorage. */
export const fromOf = (storage: PageProps['storage']): { storage?: ReturnType<typeof indexedDBStorage> } =>
  storage === 'idb' ? { storage: indexedDBStorage() } : {}

export const nameOf = (person: Person | undefined): string => person?.name ?? 'none'
export const visit = (person: Person): Person => ({ name: 'clicked', visits: person.visits + 1 })
export const text = (person: Person): string => `${person.name}:${person.visits}`

declare global {
  interface Window {
    /** Every text a template rendered in the browser, per field, the hydration's first. */
    seen: Record<string, string[]>
    serverElements: Element[]
  }
}

/** Used in the templates: what is rendered, noted down in the browser. */
export const seen = (field: string, value: string): string => {
  if (typeof window !== 'undefined') ((window.seen ??= {})[field] ??= []).push(value)
  return value
}

/** The props of the page being hydrated. */
export const pageProps = (): PageProps => ({
  storage: document.body.dataset.storage as PageProps['storage'],
  mismatch: new URLSearchParams(location.search).has('mismatch')
})

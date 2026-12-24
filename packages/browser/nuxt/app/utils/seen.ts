declare global {
  interface Window {
    /** Every text a template rendered in the browser, per field, the hydration's first. */
    seen: Record<string, string[]>
  }
}

/** Used in the templates: what is rendered, noted down in the browser. */
export const seen = (field: string, value: string): string => {
  if (import.meta.client) ((window.seen ??= {})[field] ??= []).push(value)
  return value
}

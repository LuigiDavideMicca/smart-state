// What the hydration specs share: a page whose complaints are collected.
import { expect, type Page } from '@playwright/test'

/** Every console warning and error, and every uncaught exception, from now on. */
export function complaintsOf(page: Page): string[] {
  const complaints: string[] = []
  page.on('console', (message) => {
    if (message.type() === 'warning' || message.type() === 'error') complaints.push(`${message.type()}: ${message.text()}`)
  })
  page.on('pageerror', (error) => complaints.push(`pageerror: ${error.message}`))
  return complaints
}

export const expectText = async (page: Page, texts: Record<string, string>): Promise<void> => {
  for (const [id, text] of Object.entries(texts)) await expect(page.getByTestId(id)).toHaveText(text)
}

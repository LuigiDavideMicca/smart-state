// The Nuxt module as an app gets it: the built package, in the production
// build of a Nuxt 4 app (nuxt/), rendered by its server and hydrated in real
// browsers. The server starts with NUXT_PUBLIC_SMART_STATE_PREFIX=env- and
// NUXT_PUBLIC_SMART_STATE_DEFAULTS_SYNC_TABS=true (playwright.config.ts) over
// a config that says `built-` and false.
import { expect, test, type APIRequestContext, type BrowserContext, type Page } from '@playwright/test'
import { complaintsOf, expectText } from './page'

const origin = 'http://127.0.0.1:4318'
test.use({ baseURL: origin })

const cookie = (name: string, value: unknown) => ({ name, value: encodeURIComponent(JSON.stringify(value)), url: origin })
const setCookies = (response: { headersArray: () => Array<{ name: string; value: string }> }): string[] =>
  response
    .headersArray()
    .filter(({ name }) => name.toLowerCase() === 'set-cookie')
    .map(({ value }) => value)
/** What the server sends to a visitor with this Cookie header. */
const visit = async (request: APIRequestContext, path: string, cookies = ''): Promise<{ html: string; value?: string; cookies: string[] }> => {
  const response = await request.get(path, { headers: { cookie: cookies } })
  expect(response.status()).toBe(200)
  const html = await response.text()
  return { html, value: /data-testid="value">([^<]*)</.exec(html)?.[1], cookies: setCookies(response) }
}
const hydrated = (page: Page): Promise<unknown> => page.waitForSelector('html[data-hydrated]')
/** Open a page and wait for the end of its hydration; returns what it complained about. */
const open = async (page: Page, path: string): Promise<string[]> => {
  const complaints = complaintsOf(page)
  await page.goto(path)
  await hydrated(page)
  return complaints
}
const rendered = (page: Page, field = 'value'): Promise<string[]> => page.evaluate((name) => window.seen[name] ?? [], field)
const cookieOf = async (context: BrowserContext, name: string): Promise<string | undefined> => {
  const found = (await context.cookies(origin)).find((candidate) => candidate.name === name)
  return found && decodeURIComponent(found.value)
}

test.describe('nuxt: a cookie state', () => {
  test('is rendered by the server and hydrates without a flash', async ({ page, context }) => {
    await context.addCookies([cookie('env-theme', 'dark')])
    expect((await visit(context.request, '/cookie', 'env-theme=%22dark%22')).value).toBe('dark')
    const complaints = await open(page, '/cookie')
    await expectText(page, { value: 'dark' })
    expect(new Set(await rendered(page))).toEqual(new Set(['dark']))
    expect(complaints).toEqual([])
  })

  test('outside the payload (a getter as key, payloadKey: false) it has no flash either', async ({ page, context }) => {
    await context.addCookies([cookie('env-theme', 'dark'), cookie('env-alone', 'dark')])
    const complaints = await open(page, '/cookie-follow')
    await expectText(page, { value: 'dark', alone: 'dark' })
    expect(complaints).toEqual([])
    for (const field of ['value', 'alone']) expect(new Set(await rendered(page, field))).toEqual(new Set(['dark']))
  })

  test('a set after hydration is in the cookie and in the next server render', async ({ page, context }) => {
    const complaints = await open(page, '/cookie')
    await expectText(page, { value: 'light' })
    await page.getByRole('button').click()
    await expectText(page, { value: 'blue' })
    await expect.poll(() => cookieOf(context, 'env-theme')).toBe('"blue"')
    await page.reload()
    await hydrated(page)
    await expectText(page, { value: 'blue' })
    expect((await rendered(page))[0]).toBe('blue')
    expect(complaints).toEqual([])
  })

  test('partialize: a set during server rendering sends no excluded field', async ({ request }) => {
    const { value, cookies } = await visit(request, '/partial')
    expect(value).toBe('ada')
    expect(cookies).toHaveLength(1)
    expect(decodeURIComponent(cookies[0]!.split(';')[0]!)).toBe('env-session={"user":"ada"}')
    expect(cookies[0]).not.toContain('token')
  })
})

for (const storage of ['local', 'idb']) {
  test.describe(`nuxt: a state in ${storage === 'idb' ? 'an async storage (IndexedDB)' : 'localStorage'}`, () => {
    test('hydrates with the initial value, then shows the stored one, set and reloaded', async ({ page, request }) => {
      expect((await visit(request, `/${storage}`)).value).toBe('initial:0')
      const complaints = await open(page, `/${storage}`)
      await expectText(page, { value: 'initial:0', slice: 'initial', status: 'ready' })
      await page.getByRole('button').click()
      await expectText(page, { value: 'clicked:1', slice: 'clicked', status: 'ready' })
      // stored under the prefix given to the server: read back by a fresh page
      const other = await page.context().newPage()
      await expect(async () => {
        await other.goto(`/${storage}`)
        await expect(other.getByTestId('value')).toHaveText('clicked:1', { timeout: 1000 })
      }).toPass()
      await other.close()
      await page.reload()
      await expectText(page, { value: 'clicked:1', slice: 'clicked', status: 'ready' })
      for (const [field, first] of Object.entries({ value: 'initial:0', slice: 'none', status: 'waiting' })) {
        expect((await rendered(page, field))[0]).toBe(first)
      }
      expect(complaints).toEqual([])
    })
  })
}

test.describe('nuxt: an swr route with a cookie state', () => {
  // the query is part of the cache key: each test starts from a cold cache, so
  // the copy everyone gets is rendered for its own first visitor
  const cold = (path: string): string => `${path}?run=${crypto.randomUUID()}`

  test('no visitor gets the value or a Set-Cookie of another', async ({ request }) => {
    const path = cold('/cached')
    const as = (name: string) => visit(request, path, `env-theme=%22${name}%22`)
    // alice and bob at once on the cold cache, then both on the warm one
    const answers = [...(await Promise.all([as('alice'), as('bob')])), await as('bob'), await as('alice')]
    for (const { html, value, cookies } of answers) {
      // one cached render, or this test shows nothing
      expect(html).toBe(answers[0]!.html)
      expect(value).toBe('light')
      expect(html).not.toMatch(/alice|bob/)
      expect(cookies).toEqual([])
    }
  })

  test('two visitors hydrate the same copy and each ends on their own cookie', async ({ browser }) => {
    const path = origin + cold('/cached')
    const copies: string[] = []
    for (const name of ['alice', 'bob']) {
      const context = await browser.newContext()
      await context.addCookies([cookie('env-theme', name)])
      const page = await context.newPage()
      const complaints = await open(page, path)
      await expectText(page, { value: name })
      expect((await rendered(page))[0]).toBe('light')
      expect(await cookieOf(context, 'env-theme')).toBe(`"${name}"`)
      expect(complaints).toEqual([])
      copies.push(await page.getByTestId('rendered').innerText())
      await context.close()
    }
    expect(copies[1]).toBe(copies[0])
  })

  test('a set during the render is counted from no visitor\'s cookie', async ({ request }) => {
    // the render sees no cookies (Nitro takes them out), so it answers with
    // the initial value plus one: never with another visitor's count, but not
    // with one counted from the visitor's own either
    const path = cold('/cached-set')
    for (const visits of [5, 9]) {
      const { value, cookies } = await visit(request, path, `env-visits=${visits}`)
      expect(value).toBe('1')
      expect(cookies.map((line) => line.split(';')[0])).toEqual(['env-visits=1'])
    }
  })
})

test.describe('nuxt: NUXT_PUBLIC_SMART_STATE_* set when the server starts', () => {
  test('PREFIX goes before the keys, on the server and in the browser', async ({ page, request }) => {
    expect((await visit(request, '/cookie', 'env-theme=%22dark%22')).value).toBe('dark')
    expect((await visit(request, '/cookie', 'built-theme=%22dark%22')).value).toBe('light')
    await open(page, '/local')
    await page.getByRole('button').click()
    await expect.poll(() => page.evaluate(() => Object.keys(localStorage))).toEqual(['env-person'])
  })

  test('DEFAULTS_SYNC_TABS turns the sync of tabs on', async ({ page, context }) => {
    await open(page, '/local')
    const other = await context.newPage()
    await open(other, '/local')
    await page.getByRole('button').click()
    await expectText(other, { value: 'clicked:1', slice: 'clicked' })
  })
})

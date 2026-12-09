// The smoke test of Lumberyard, the live knowledge base: two people (ana and bo) in two browsers, on the real
// server and the built app. It checks the live comments on a page, the live text and comments of
// a note, the inbox and the toasts. It does not publish.
//
//   pnpm build:app
//   pnpm dev                             # the fixture index, the dev sign-in, no GitHub token
//   node e2e/smoke.cjs [base URL]        # default http://127.0.0.1:8787
//
// On a deploy, the dev sign-in is off. Seed a test tenant with the people ana and bo, and sign
// their sessions with the KB_SECRET of the deploy (see "The load test" in server/README.md):
//
//   DATABASE_URL=… pnpm --filter lumberyard-server load seed --prefix smoke --tenants 1 --logins ana,bo
//   KB_SECRET=… pnpm --filter lumberyard-server load sessions --prefix smoke --logins ana,bo --out s.json
//   KB_SMOKE_SESSIONS=s.json node e2e/smoke.cjs https://lumberyard.ember-workbench.dev
//
// It needs Playwright and Chromium (`npm i -g playwright && npx playwright install chromium`).
// It stops at the first failed step, and at each error in a browser console.
const { readFileSync } = require('node:fs')
const { chromium } = require('playwright')

const BASE = process.argv[2] ?? 'http://127.0.0.1:8787'
/** The sessions of a deploy: `{ org, sessions: { ana, bo } }`, with a `Cookie` header each. */
const SEEDED = process.env.KB_SMOKE_SESSIONS
  ? JSON.parse(readFileSync(process.env.KB_SMOKE_SESSIONS, 'utf8'))
  : null
/** The team of the dev run (KB_TENANT), or the seeded tenant: each URL of the app starts with it. */
const ORG = SEEDED?.org ?? 'ember-workbench'
const PAGE = 'millwork/prd/2026-11-20-codegen'
const PAGE_TITLE = 'Codegen from one contract'
const WAIT = 15000

const problems = []
const step = (...text) => console.log('ok', ...text)

function check(condition, text) {
  if (!condition) throw new Error(text)
}

async function person(browser, login) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  if (SEEDED) {
    const header = SEEDED.sessions[login]
    check(header, `KB_SMOKE_SESSIONS has no session of ${login}`)
    const at = header.indexOf('=')
    await context.addCookies([
      { name: header.slice(0, at), value: header.slice(at + 1), url: BASE, sameSite: 'Lax' },
    ])
  } else {
    const signIn = await context.request.post(`${BASE}/auth/dev`, {
      data: { login },
      headers: { origin: BASE },
    })
    check(
      signIn.ok(),
      `dev sign-in of ${login}: ${signIn.status()}. Is the server a dev run (pnpm dev)?`,
    )
  }
  const page = await context.newPage()
  page.on(
    'response',
    r =>
      r.status() >= 400 &&
      problems.push(`${login}: HTTP ${r.status()} ${r.request().method()} ${r.url()}`),
  )
  page.on('console', m => {
    // A failed request is in the responses, with its URL.
    if (m.type() === 'error' && !m.text().startsWith('Failed to load resource'))
      problems.push(`${login}: console: ${m.text()}`)
  })
  page.on('pageerror', e => problems.push(`${login}: page error: ${e.message}`))
  return { login, context, page }
}

async function pageFrame(page) {
  for (let i = 0; i < 200; i++) {
    const frame = page.frames().find(f => f.url().includes(`/api/orgs/${ORG}/pages/`))
    if (frame) return frame
    await page.waitForTimeout(100)
  }
  throw new Error('the page frame did not load')
}

const inboxCount = async who =>
  Number(
    (await who.page.locator('[data-test-inbox-button]').first().innerText()).replace(/\D+/g, '') ||
      0,
  )

async function comments(ana, bo) {
  for (const who of [ana, bo]) {
    await who.page.goto(`${BASE}/${ORG}/p/${PAGE}`)
    who.frame = await pageFrame(who.page)
    await who.frame.waitForSelector('main section#summary p', { timeout: WAIT })
  }
  step('ana and bo have the page open')

  // Select the first 30 characters of the first paragraph of the summary, in the page frame.
  const picked = await ana.frame.evaluate(() => {
    const p = document.querySelector('main section#summary p')
    const text = document.createTreeWalker(p, NodeFilter.SHOW_TEXT).nextNode()
    const start = text.textContent.search(/\S/)
    p.scrollIntoView({ block: 'center' })
    const range = document.createRange()
    range.setStart(text, start)
    range.setEnd(text, start + 30)
    getSelection().removeAllRanges()
    getSelection().addRange(range)
    return range.toString()
  })
  await ana.page.locator('[data-test-add-comment]').click({ timeout: 5000 })
  await ana.page.getByLabel('Comment', { exact: true }).fill('Is this the plan for 1.2 or for 2.0?')
  await ana.page.locator('[data-test-margin] [data-test-fw-submit]').first().click()
  await ana.page
    .locator('[data-test-thread] [data-test-comment-body]')
    .first()
    .waitFor({ timeout: WAIT })
  step('ana comments on', JSON.stringify(picked))

  await bo.page
    .locator('[data-test-thread] [data-test-comment-body]', { hasText: '1.2 or for 2.0' })
    .waitFor({ timeout: WAIT })
  const quote = await bo.page
    .locator('[data-test-thread] [data-test-thread-quote]')
    .first()
    .innerText()
  check(
    quote.includes(picked),
    `bo sees the quote ${JSON.stringify(quote)}, not ${JSON.stringify(picked)}`,
  )
  step('bo sees the thread live, with its quote')

  await bo.page.locator('[data-test-thread-reply]').first().click()
  await bo.page.getByLabel('Reply', { exact: true }).fill('For 1.2: the codegen part ships first.')
  await bo.page.locator('[data-test-reply-form] [data-test-fw-submit]').first().click()
  await ana.page
    .locator('[data-test-comment-body]', { hasText: 'codegen part ships first' })
    .waitFor({ timeout: WAIT })
  step('ana sees the reply of bo live')

  await ana.page.getByText(`bo replied on ${PAGE_TITLE}`).first().waitFor({ timeout: WAIT })
  check((await inboxCount(ana)) >= 1, 'the inbox of ana is empty')
  if (SEEDED) {
    // An installed tenant has no people.json yet, so the owner of a page gets no notification.
    step('the toast names bo, and ana has the notification (no page owner in a seeded tenant)')
  } else {
    check((await inboxCount(bo)) >= 1, 'the inbox of bo (the page owner) is empty')
    step('the toast names bo, and both inboxes have the notifications')
  }

  const highlights = await ana.frame.evaluate(() =>
    globalThis.CSS?.highlights ? [...CSS.highlights.keys()] : [],
  )
  check(highlights.length > 0, 'the page has no highlight for the thread')
  const threads = await (
    await ana.context.request.get(
      `${BASE}/api/orgs/${ORG}/threads?page=${encodeURIComponent(PAGE)}`,
    )
  ).json()
  const anchor = threads.data.at(-1)?.attributes.anchor
  check(
    anchor?.exact === picked && anchor.section === 'summary',
    `the anchor is ${JSON.stringify(anchor)}`,
  )
  step('the page shows the highlight, and the server has the anchor')
}

async function notes(ana, bo) {
  await ana.page.goto(`${BASE}/${ORG}/notes/new`)
  const form = ana.page.locator('[data-test-new-note]')
  await form.getByLabel('Title').fill('Release checklist')
  await form.getByLabel('Project').selectOption({ label: 'Millwork' })
  await form.locator('[data-test-fw-submit]').click()
  await ana.page.waitForURL(/\/notes\/[0-9a-f-]{36}$/, { timeout: WAIT })
  await bo.page.goto(ana.page.url())
  const anaText = ana.page.locator('[data-test-note] .ProseMirror')
  const boText = bo.page.locator('[data-test-note] .ProseMirror')
  await anaText.waitFor({ timeout: WAIT })
  await boText.waitFor({ timeout: WAIT })
  step('ana makes a note, and bo opens it')

  await anaText.click()
  await ana.page.keyboard.type('Sign in with GitHub, then turn on kb.editing for the editors.')
  await bo.page
    .locator('[data-test-note] .ProseMirror', { hasText: 'turn on kb.editing' })
    .waitFor({ timeout: WAIT })
  await boText.click()
  await bo.page.keyboard.press('End')
  await bo.page.keyboard.type(' Check the backups first.')
  await ana.page
    .locator('[data-test-note] .ProseMirror', { hasText: 'backups' })
    .waitFor({ timeout: WAIT })
  step('ana and bo see the text of the other live')

  await anaText.click()
  await ana.page.keyboard.press('Home')
  await ana.page.keyboard.down('Shift')
  for (let i = 0; i < 19; i++) await ana.page.keyboard.press('ArrowRight')
  await ana.page.keyboard.up('Shift')
  const box = ana.page.getByLabel('Comment on the selected text')
  await box.fill('Who owns the GitHub app?')
  await ana.page.locator('form', { has: box }).locator('[data-test-fw-submit]').click()
  await bo.page
    .locator('[data-test-note-comment-body]', { hasText: 'GitHub app' })
    .waitFor({ timeout: WAIT })
  step('bo sees the comment of ana on the note')

  await bo.page.locator('[data-test-note-thread-reply]').first().click()
  const reply = bo.page.getByLabel('Reply', { exact: true })
  await reply.fill('Joe does. I will ask.')
  await bo.page.locator('form', { has: reply }).locator('[data-test-fw-submit]').click()
  await ana.page
    .locator('[data-test-note-comment-body]', { hasText: 'I will ask' })
    .waitFor({ timeout: WAIT })
  await ana.page.getByText('bo replied on Release checklist').first().waitFor({ timeout: WAIT })
  step('ana sees the reply of bo, and a toast that names bo')
}

;(async () => {
  // Behind a proxy, the requests of the tool (context.request) go through it too, not only the pages.
  const proxy = process.env.HTTPS_PROXY ?? process.env.https_proxy
  const browser = await chromium.launch(
    proxy ? { proxy: { server: proxy, bypass: process.env.NO_PROXY ?? process.env.no_proxy } } : {},
  )
  try {
    const ana = await person(browser, 'ana')
    const bo = await person(browser, 'bo')
    const flags = await (await ana.context.request.get(`${BASE}/api/orgs/${ORG}/flags`)).json()
    check(
      flags['kb.comments'] && flags['kb.editing'],
      `the flags for ana are ${JSON.stringify(flags)}: turn on kb.comments and kb.editing`,
    )
    await comments(ana, bo)
    await notes(ana, bo)
    check(problems.length === 0, `the browsers had errors:\n  ${problems.join('\n  ')}`)
    console.log('smoke test passed')
  } catch (error) {
    console.error('FAILED:', error.message)
    if (problems.length) console.error(`  ${problems.join('\n  ')}`)
    process.exitCode = 1
  } finally {
    await browser.close()
  }
})()

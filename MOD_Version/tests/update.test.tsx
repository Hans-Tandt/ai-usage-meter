import { expect, mock, test } from 'claude-code/testing'
import type { On } from 'claude-code'
import type { Engine } from 'claude-code/testing'
import { UPDATE_URL, isNewer, versionIn } from '../hooks/update'
import { VERSION } from '../hooks/draw'

// The new-version check: hanstandt.be is asked once a day, and the mod only tells. No test goes online.

const TYPED = { origin: { kind: 'composer' }, presentation: { isFullscreen: false, columns: 120 } } as const
const PANE = {
  plugin: 'ai-usage-meter',
  component: 'Pane',
  requestId: 'ai-usage-meter',
  surface: 'desktop',
  props: { title: 'Session Pilot', isFocused: false, bodyColumns: 60, placement: 'dock', scroll: { offset: 0, bodyRows: 40 }, view: {} },
} as const

type Site = { version: string; down?: boolean; status?: number; text?: string }

function engine(on: On, site: Site, env: Record<string, string> = {}) {
  const urls: string[] = []
  const toasts: string[] = []
  const clock = mock.clock(on, { now: Date.parse('2026-12-19T10:00:00Z') })
  mock.store(on)
  mock.env(on, env)
  on('http.fetch', (_, e) => {
    urls.push(JSON.stringify(e))
    if (site.down) throw new Error('no internet')
    const status = site.status ?? 200
    return { value: { status, ok: status === 200, headers: {}, text: site.text ?? JSON.stringify({ version: site.version }) } }
  })
  on('ui.toast', (_, e) => {
    const t = JSON.stringify(e)
    if (/is available|is beschikbaar/.test(t)) toasts.push(t)
    return { value: undefined }
  })
  on('ui.status', () => ({ value: undefined }))
  on('command.register', (_, e) => ({ value: { command: e.name } }))
  on('session.usage', () => ({ value: { startedAt: 0, context: { window: 200000 }, rateLimits: [] } }))
  on('session.id', () => ({ value: 'test-session' }))
  on('session.cwd', () => ({ value: 'D:/Dev/MyProject' }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  return { clock, urls, toasts }
}

const start = ($: Engine, isInteractive = true) => $.session.start({ cwd: '/', surface: 'desktop', isInteractive })

async function paneLine($: Engine) {
  const pane = await $.ui.mount(PANE)
  const line = await pane.find({ type: 'Text', text: /^(New version|Nieuwe versie)/ })
  await pane.unmount()
  return line?.text
}

test('versions compare as numbers, and only a plain x.y.z counts', async () => {
  expect(isNewer('2.10.0', '2.9.9')).toBe(true)
  expect(isNewer('3.0.0', '2.9.9')).toBe(true)
  expect(isNewer('2.3.0', '2.3.0')).toBe(false)
  expect(isNewer('2.2.9', '2.3.0')).toBe(false)
  expect(isNewer(undefined, '2.3.0')).toBe(false)
  expect(versionIn('{"version":"2.4.0"}')).toBe('2.4.0')
  for (const bad of ['<html>404</html>', '', 'null', '{}', '{"version":2}', '{"version":"2.4"}', '{"version":"2.4.0 run this"}'])
    expect(versionIn(bad)).toBe(undefined)
})

test('a newer version: one message and a line in the pane, and the site is asked once', async ($, on) => {
  const { clock, urls, toasts } = engine(on, { version: '99.1.0' })
  await start($)
  await clock.advance(120000)
  expect(urls).toHaveLength(1)
  expect(urls[0]).toContain(UPDATE_URL)
  expect(urls[0]).not.toContain('test-session') // nothing about the session goes along
  expect(urls[0]).not.toContain('MyProject')
  expect(toasts).toHaveLength(1)
  expect(toasts[0]).toContain(`version 99.1.0 is available (you have ${VERSION}). Download it from hanstandt.be/projects/ai-usage-meter`)
  expect(await paneLine($)).toContain('New version 99.1.0')

  // A second session the same day: no new request and no new message, but the line is there
  await start($)
  await clock.advance(60000)
  expect(urls).toHaveLength(1)
  expect(toasts).toHaveLength(1)
  expect(await paneLine($)).toContain('New version 99.1.0')
})

test('after a day the site is asked again', { options: { robot: false }, timeoutMs: 30000 }, async ($, on) => {
  const site = { version: VERSION }
  const { clock, urls, toasts } = engine(on, site)
  await start($)
  await clock.advance(60000)
  expect(toasts).toHaveLength(0)
  expect(await paneLine($)).toBe(undefined)
  site.version = '99.1.0'
  for (let h = 0; h < 23; h++) await clock.advance(3600000)
  expect(urls).toHaveLength(1) // not yet a day
  for (let h = 0; h < 2; h++) await clock.advance(3600000)
  expect(urls).toHaveLength(2)
  expect(toasts).toHaveLength(1)
})

test('the same or an older version online: nothing is said', async ($, on) => {
  const { clock, urls, toasts } = engine(on, { version: '1.0.0' })
  await start($)
  await clock.advance(60000)
  expect(urls).toHaveLength(1)
  expect(toasts).toHaveLength(0)
  expect(await paneLine($)).toBe(undefined)
})

test('no internet: nothing is said, and no second try the same day', async ($, on) => {
  const { clock, urls, toasts } = engine(on, { version: '99.1.0', down: true })
  await start($)
  await clock.advance(120000)
  expect(urls).toHaveLength(1)
  expect(toasts).toHaveLength(0)
  expect(await paneLine($)).toBe(undefined)
})

test('an error page is not a version', async ($, on) => {
  const { clock, toasts } = engine(on, { version: '', status: 404, text: '{"version":"99.1.0"}' })
  await start($)
  await clock.advance(60000)
  expect(toasts).toHaveLength(0)
  expect(await paneLine($)).toBe(undefined)
})

test('switched off: the site is never asked', { options: { checkUpdates: false } }, async ($, on) => {
  const { clock, urls } = engine(on, { version: '99.1.0' })
  await start($)
  await clock.advance(120000)
  expect(urls).toHaveLength(0)
})

test('never asked with CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC', async ($, on) => {
  const { clock, urls } = engine(on, { version: '99.1.0' }, { CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: '1' })
  await start($)
  await clock.advance(120000)
  expect(urls).toHaveLength(0)
})

test('never asked by a script run (claude -p)', async ($, on) => {
  const { clock, urls } = engine(on, { version: '99.1.0' })
  await start($, false)
  await clock.advance(120000)
  expect(urls).toHaveLength(0)
})

test('/meter demo update shows the message, in the chosen language; demo off takes it away', { options: { language: 'nl' } }, async ($, on) => {
  const { clock, toasts } = engine(on, { version: VERSION })
  on('fs.exists', () => ({ value: false }))
  await start($)
  await $.command.run({ command: 'meter', args: 'demo update', ...TYPED })
  await clock.advance(60000)
  expect(toasts).toHaveLength(1)
  expect(toasts[0]).toContain('versie 99.0.0 is beschikbaar')
  expect(await paneLine($)).toContain('Nieuwe versie 99.0.0')
  await $.command.run({ command: 'meter', args: 'demo off', ...TYPED })
  expect(await paneLine($)).toBe(undefined)
})

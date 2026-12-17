import { expect, mock, test } from 'claude-code/testing'
import type { On } from 'claude-code'
import { displayName, mcpTokensOf, parseConnectorList, serverKey, serverOf, summarize } from '../hooks/connectors'
import type { ConnectorList, ContextInfo } from '../types'

// The Connectors view's data: tokens per server after the first reply, calls per server, the desktop app's
// own list for names and kinds, and the summary over the last sessions. Figures from Hans's /holdtest
// report of 5 Dec 2026 (Claude Docs 680, built-in browser 8,281, claude-artifacts 6,686 tokens).

// Invented connector ids, shaped like the app's (a real one belongs to the user's account).
const DOCS = '0a1b2c3d-0000-4000-8000-000000000001'
const SLIDES = '5e5e5e5e-0000-4000-8000-000000000002'

// What ccd_connectors / session_connectors_status answered in a real desktop session (shortened).
const STATUS = JSON.stringify({
  servers: [
    { name: 'claude-artifacts', kind: 'other', transport: 'http', status: 'connected', tool_count: 42 },
    { name: 'ai-usage-meter', kind: 'other', transport: 'http', status: 'connected', tool_count: 1 },
    { name: 'Claude Docs', id: DOCS, kind: 'connector', status: 'connected', tool_count: 8 },
    { name: 'Google Slides', id: SLIDES, kind: 'connector', status: 'connected', tool_count: 4 },
    { name: 'scheduled-tasks', kind: 'other', status: 'connected', tool_count: 6 },
  ],
})

const tool = (serverName: string, tokens: number, isLoaded: boolean) => ({ serverName, tokens, isLoaded })

test('tokens per server count only the tools loaded at once; names get one spelling', async () => {
  expect(
    mcpTokensOf([tool(DOCS, 400, true), tool(DOCS, 280, true), tool(DOCS, 300, false), tool('scheduled-tasks', 900, false), tool('claude.ai Gmail', 120, true)]),
  ).toEqual({ [DOCS]: 680, 'scheduled-tasks': 0, claude_ai_Gmail: 120 })
  expect(serverOf(`mcp__${DOCS}__batch`)).toBe(DOCS)
  expect(serverOf('mcp__claude_ai_Gmail__create_draft')).toBe('claude_ai_Gmail')
  expect(serverOf('Read')).toBeUndefined()
  expect(serverKey('claude.ai Gmail')).toBe('claude_ai_Gmail')
  expect(displayName('claude_ai_Claude_Docs')).toBe('Claude Docs')
  expect(displayName(DOCS)).toBe('0a1b2c3d…')
})

test("the app's list gives real names, and its connectors apart from added servers", async () => {
  const list = parseConnectorList(STATUS, '2026-12-17T10:00:00.000Z')
  expect(list?.servers).toContainEqual({ key: DOCS, name: 'Claude Docs', kind: 'connector' })
  expect(list?.servers).toContainEqual({ key: 'scheduled-tasks', name: 'scheduled-tasks', kind: 'added' })
  expect(parseConnectorList('Session state unavailable; cannot verify tool permissions.', 'x')).toBeUndefined()
})

const session = (id: string, at: string, mcpTokens: Record<string, number>, mcpCalls: Record<string, number> = {}): ContextInfo => ({
  sessionId: id,
  lastActiveAt: at,
  mcpTokens,
  mcpCalls,
})

test('the summary: newest tokens, sessions and use over the last sessions, connectors first', async () => {
  const list = parseConnectorList(STATUS, 'x') as ConnectorList
  const files = [
    session('s1', '2026-12-10T10:00:00Z', { [DOCS]: 500, Claude_Browser: 8281 }, { Claude_Browser: 4 }),
    session('s2', '2026-12-12T10:00:00Z', { [DOCS]: 680, Claude_Browser: 8281, 'claude-artifacts': 6686 }),
    session('s3', '2026-12-14T10:00:00Z', { claude_ai_Claude_Docs: 680, 'scheduled-tasks': 0 }, { claude_ai_Claude_Docs: 1 }), // a terminal session
    session('old', '2026-11-01T10:00:00Z', { [DOCS]: 9999 }, { [DOCS]: 3 }),
    { sessionId: 'before-2.2', lastActiveAt: '2026-12-15T10:00:00Z' }, // no connector figures: left out
  ]
  const rows = summarize(files, list, 3)
  const row = (name: string) => rows.find(r => r.name === name)
  expect(rows.map(r => r.kind)).toEqual(['connector', 'added', 'added', 'app'])
  expect(row('Claude Docs')).toEqual({ key: DOCS, name: 'Claude Docs', kind: 'connector', tokens: 680, sessions: 3, usedIn: 1 })
  expect(row('claude-artifacts')).toMatchObject({ kind: 'added', tokens: 6686, sessions: 1, usedIn: 0 })
  expect(row('Claude_Browser')).toMatchObject({ kind: 'app', tokens: 8281, sessions: 2, usedIn: 1 })
  expect(row('scheduled-tasks')).toMatchObject({ kind: 'added', tokens: 0 })
  // Without the app's list (terminal only), nothing is called part of the app.
  expect(summarize(files, undefined, 3).find(r => r.key === 'Claude_Browser')?.kind).toBe('added')
})

// ---------- in a session ----------

const HOME = 'C:/Users/Test'
const DIR = `${HOME}/.claude/usage-meter-context`
const TYPED_TURN = (answer: string) =>
  ({ answer, durationMs: 1, isAborted: false, turnId: 't', reason: 'answer', category: null, explanation: null }) as const

// The engine beneath the mod: clock, store, files in memory, /context figures and the app's connector list.
function connEngine(on: On, files: Record<string, string>, loaded: { docs: boolean }, answers: (string | Error)[], asked: string[]) {
  const clock = mock.clock(on, { now: Date.parse('2026-12-17T10:00:00Z') })
  mock.store(on)
  mock.env(on, { USERPROFILE: HOME })
  on('ui.toast', () => ({ value: undefined }))
  on('ui.status', () => ({ value: undefined }))
  on('command.register', (_, e) => ({ value: { command: e.name } }))
  on('session.id', () => ({ value: 'test-session' }))
  on('session.cwd', () => ({ value: 'D:/Dev/MyProject' }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('session.usage', () => ({
    value: {
      startedAt: 0,
      rateLimits: [],
      context: {
        window: 1000000,
        breakdown: {
          categories: [],
          totalTokens: 60000,
          rawMaxTokens: 1000000,
          mcpTools: [tool(DOCS, 680, true), tool(DOCS, 1462, loaded.docs), tool('Claude_Browser', 8281, true), tool('scheduled-tasks', 5203, false)],
        },
      },
    } as never,
  }))
  const at = (p: string) => p.replace(/\\/g, '/')
  on('fs.read', (_, e) => {
    const f = files[at(e.path)]
    if (f === undefined) throw new Error('no file')
    return { value: f }
  })
  on('fs.exists', (_, e) => ({ value: at(e.path) in files || Object.keys(files).some(k => k.startsWith(`${at(e.path)}/`)) }))
  on('fs.write', (_, e) => {
    files[at(e.path)] = e.text
    return { value: undefined }
  })
  on('fs.list', (_, e) => ({
    value: Object.keys(files)
      .filter(k => k.startsWith(`${at(e.path)}/`))
      .map(k => ({ name: k.slice(at(e.path).length + 1), kind: 'file', size: 1, mtimeMs: 0 })) as never,
  }))
  on('mcp.call', (_, e) => {
    asked.push(`${e.server}/${e.tool}`)
    const a = answers.shift() ?? new Error('no answer')
    if (a instanceof Error) throw a
    return { value: { content: [{ type: 'text', text: a }] } as never }
  })
  on('tool.call', () => ({ result: 'ok', text: 'ok' }))
  on('turn.complete', () => ({ text: '' }))
  return clock
}

const ownFile = (files: Record<string, string>) => JSON.parse(files[`${DIR}/test-session.json`] ?? '{}') as ContextInfo

test('a session counts its MCP calls, measures its connectors once, and learns their names after a reply', async ($, on) => {
  const files: Record<string, string> = {
    [`${DIR}/earlier.json`]: JSON.stringify(session('earlier', '2026-12-16T10:00:00Z', { [DOCS]: 680, Claude_Browser: 8281 })),
  }
  const loaded = { docs: false }
  const asked: string[] = []
  const clock = connEngine(on, files, loaded, [new Error('Session state unavailable; cannot verify tool permissions.'), STATUS], asked)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  // Claude uses Claude Docs twice; the call itself is not changed.
  expect(await $.tool.call({ tool: `mcp__${DOCS}__batch` } as never)).toMatchObject({ text: 'ok' })
  await $.tool.call({ tool: `mcp__${DOCS}__read` } as never)
  await $.turn.complete(TYPED_TURN('Done.'))
  expect(ownFile(files).mcpCalls).toEqual({ [DOCS]: 2 })
  expect(ownFile(files).mcpTokens).toEqual({ [DOCS]: 680, Claude_Browser: 8281, 'scheduled-tasks': 0 })

  // Later Claude loads more Claude Docs tools: the start figure stays as measured after the first reply.
  loaded.docs = true
  await $.turn.complete(TYPED_TURN('Done again.'))
  expect(ownFile(files).mcpTokens?.[DOCS]).toBe(680)

  // The first ask failed (too early), the second gave the list; then no more asks this session.
  await $.turn.complete(TYPED_TURN('And again.'))
  expect(asked).toEqual(['ccd_connectors/session_connectors_status', 'ccd_connectors/session_connectors_status'])

  // What the 30-second pass sums: this session's file and the earlier one (the pane test in step 3 reads the rows).
  await clock.advance(30000)
  const rows = summarize(
    Object.values(files).map(f => JSON.parse(f) as ContextInfo),
    parseConnectorList(STATUS, 'x'),
  )
  expect(rows.find(r => r.key === DOCS)).toMatchObject({ name: 'Claude Docs', kind: 'connector', tokens: 680, sessions: 2, usedIn: 1 })
  expect(rows.find(r => r.key === 'Claude_Browser')).toMatchObject({ kind: 'app', sessions: 2, usedIn: 0 })

  // The pane shows what the 30-second pass found in the files, with the app's names
  let pane = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect(await pane.find({ type: 'Text', text: /^2 · unused: 1 · last 2 sessions/ })).toBeTruthy()
  await pane.press({ key: 'connectors' })
  await pane.unmount()
  pane = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect(await pane.find({ type: 'Text', text: /Claude Docs\s+680\s+1 of 2/ })).toBeTruthy()
  expect(await pane.find({ type: 'Text', text: /Claude_Browser\s+8k\s+0 of 2/ })).toBeTruthy()
  await pane.unmount()
})

const PANE = {
  plugin: 'ai-usage-meter',
  component: 'Pane',
  requestId: 'ai-usage-meter',
  props: { title: 'Session Pilot', isFocused: false, bodyColumns: 60, placement: 'dock', scroll: { offset: 0, bodyRows: 40 }, view: {} },
} as const

test("without the app's list (terminal) the mod asks three times a session at most and keeps working", async ($, on) => {
  const files: Record<string, string> = {}
  const asked: string[] = []
  connEngine(on, files, { docs: false }, [], asked) // every ask fails: no such server
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  for (let i = 0; i < 5; i++) await $.turn.complete(TYPED_TURN(`Turn ${i}.`))
  expect(asked).toHaveLength(3)
  expect(ownFile(files).mcpTokens?.[DOCS]).toBe(680)
})

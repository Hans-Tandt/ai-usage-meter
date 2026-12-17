import type { EngineInterface } from 'claude-code'
import type { ConnectorEntry, ConnectorList, ConnectorRow, ContextInfo } from '../types'

// The Connectors view's data: what each MCP server costs at the start of a session (its tool schemas that
// load at once; tools behind ToolSearch cost nothing until Claude searches for them) and whether it was used.
// The mod switches nothing: in the desktop app a mod cannot hold back the user's connectors (test of
// 5 Dec 2026, branch connector-hold-test), so the view only shows and advises.

// The desktop app's own connector list: readable names, and which servers are the user's.
export const LIST_SERVER = 'ccd_connectors'
export const LIST_TOOL = 'session_connectors_status'
export const LIST_KEY = 'connectorList' // $.store: the last good list, one value for all sessions, written whole
export const LIST_TRIES = 3 // asks per session; asked too early it fails ("Session state unavailable")
export const LAST_SESSIONS = 10 // how many recent sessions the view looks at (setting connectorSessions)
export const HINT_TOKENS = 500 // a connector costs at least this much in every message before the band names it

// The setting "Connectors: unused after (sessions)": 5 to 30, default 10.
export function sessionsSetting(v: unknown): number {
  return typeof v === 'number' && Number.isFinite(v) ? Math.max(5, Math.min(30, Math.round(v))) : LAST_SESSIONS
}

// The one the band names: a connector or added server (the app's own servers can't be switched off) present in
// at least `after` recent sessions, never called there, costing HINT_TOKENS or more. The costliest first.
export function unusedConnector(rows: readonly ConnectorRow[], after: number): ConnectorRow | undefined {
  return rows
    .filter(r => r.kind !== 'app' && r.sessions >= after && r.usedIn === 0 && r.tokens >= HINT_TOKENS)
    .sort((a, b) => b.tokens - a.tokens)[0]
}

// /meter demo connectors: figures like Hans's desktop app (probe of 17 Dec 2026), no files needed. The keys
// are invented: a real connector's key is its id in the user's account.
export const DEMO_ROWS: ConnectorRow[] = [
  { key: 'demo-claude-docs', name: 'Claude Docs', kind: 'connector', tokens: 680, sessions: 10, usedIn: 0 },
  { key: 'demo-google-docs', name: 'Google Docs', kind: 'connector', tokens: 0, sessions: 10, usedIn: 2 },
  { key: 'demo-google-slides', name: 'Google Slides', kind: 'connector', tokens: 0, sessions: 10, usedIn: 0 },
  { key: 'claude-artifacts', name: 'claude-artifacts', kind: 'added', tokens: 6686, sessions: 10, usedIn: 3 },
  { key: 'Claude_Browser', name: 'Claude_Browser', kind: 'app', tokens: 8281, sessions: 10, usedIn: 4 },
  { key: 'ccd_turn', name: 'ccd_turn', kind: 'app', tokens: 2860, sessions: 10, usedIn: 10 },
  { key: 'visualize', name: 'visualize', kind: 'app', tokens: 1475, sessions: 10, usedIn: 1 },
  { key: 'scheduled-tasks', name: 'scheduled-tasks', kind: 'app', tokens: 0, sessions: 10, usedIn: 0 },
]

// One spelling for a server everywhere: the tool-name form. /mcp and /context write `claude.ai Gmail`,
// tool names `mcp__claude_ai_Gmail__…`; desktop ids and plain names stay as they are.
export function serverKey(name: string): string {
  return name.replace(/[^A-Za-z0-9_-]/g, '_')
}

// `mcp__<server>__<tool>` -> `<server>`
export function serverOf(tool: string): string | undefined {
  if (!tool.startsWith('mcp__')) return undefined
  const rest = tool.slice(5)
  const i = rest.indexOf('__')
  return i > 0 ? rest.slice(0, i) : rest
}

// Tokens per server of the tool schemas loaded now, from /context's breakdown: every server with tools is
// listed, with 0 when all its tools wait behind ToolSearch.
export function mcpTokensOf(tools: readonly { serverName: string; tokens: number; isLoaded: boolean }[]) {
  const out: Record<string, number> = {}
  for (const t of tools) {
    const key = serverKey(t.serverName)
    out[key] = (out[key] ?? 0) + (t.isLoaded ? Math.max(0, Math.round(t.tokens)) : 0)
  }
  return out
}

// The answer of session_connectors_status: `{ servers: [{ name, id?, kind, … }] }`. A claude.ai connector
// has `kind: "connector"` and an id that is also its tool names' server part; the rest are named by name.
export function parseConnectorList(text: string, at: string): ConnectorList | undefined {
  try {
    const j = JSON.parse(text) as { servers?: unknown }
    if (!Array.isArray(j.servers)) return undefined
    const servers: ConnectorEntry[] = []
    for (const s of j.servers as unknown[]) {
      if (!s || typeof s !== 'object') continue
      const o = s as { name?: unknown; id?: unknown; kind?: unknown }
      if (typeof o.name !== 'string' || o.name === '') continue
      const id = typeof o.id === 'string' && o.id !== '' ? o.id : o.name
      servers.push({ key: serverKey(id), name: o.name, kind: o.kind === 'connector' ? 'connector' : 'added' })
    }
    return { at, servers }
  } catch {
    return undefined
  }
}

// Asks the desktop app for its list. Rejects where there is none (the terminal) or when the call fails.
export async function fetchConnectorList($: EngineInterface): Promise<ConnectorList | undefined> {
  const r = await $.mcp.call(LIST_SERVER, LIST_TOOL, {})
  if (r.isError === true) return undefined
  const text = r.content.map(b => b.text ?? '').join('')
  return parseConnectorList(text, new Date(await $.clock.now()).toISOString())
}

// A name for a server the list doesn't name: `claude_ai_Claude_Docs` -> `Claude Docs`, an id -> its start.
export function displayName(key: string): string {
  if (key.startsWith('claude_ai_')) return key.slice(10).replace(/_/g, ' ')
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(key)) return `${key.slice(0, 8)}…`
  return key
}

// A terminal session names a claude.ai connector `claude_ai_<Name>`, the desktop app by its id: one row.
function canonical(key: string, list: ConnectorList | undefined): string {
  if (!list || !key.startsWith('claude_ai_')) return key
  const rest = key.slice(10)
  const hit = list.servers.find(s => s.kind === 'connector' && serverKey(s.name) === rest)
  return hit ? hit.key : key
}

// The user's own servers are on the app's list; a server it doesn't list is part of the app (the built-in
// browser, the app's own tools). Without a list (terminal only), a `claude_ai_` server is a connector.
function entryOf(key: string, list: ConnectorList | undefined) {
  const e = list?.servers.find(s => s.key === key)
  if (e) return { name: e.name, kind: e.kind }
  if (key.startsWith('claude_ai_')) return { name: displayName(key), kind: 'connector' as const }
  return { name: displayName(key), kind: list ? ('app' as const) : ('added' as const) }
}

const KIND_ORDER: Record<ConnectorRow['kind'], number> = { connector: 0, added: 1, app: 2 }

// Each server over the newest `last` sessions that measured their connectors: its tokens at the start of the
// newest of them, in how many it was there, and in how many Claude called one of its tools.
export function summarize(files: readonly ContextInfo[], list: ConnectorList | undefined, last = LAST_SESSIONS): ConnectorRow[] {
  const stamp = (c: ContextInfo) => Math.max(Date.parse(c.lastActiveAt ?? '') || 0, Date.parse(c.updatedAt ?? '') || 0)
  const recent = files
    .filter(f => f.mcpTokens && Object.keys(f.mcpTokens).length > 0)
    .sort((a, b) => stamp(b) - stamp(a))
    .slice(0, Math.max(1, last))
  const rows = new Map<string, ConnectorRow>()
  for (const f of recent) {
    const here = new Set<string>()
    for (const [raw, tokens] of Object.entries(f.mcpTokens ?? {})) {
      const key = canonical(raw, list)
      if (here.has(key)) continue
      here.add(key)
      const row = rows.get(key)
      if (row) row.sessions += 1
      else rows.set(key, { key, ...entryOf(key, list), tokens, sessions: 1, usedIn: 0 }) // newest first: newest tokens
    }
    const used = new Set<string>()
    for (const [raw, n] of Object.entries(f.mcpCalls ?? {})) if (n > 0) used.add(canonical(raw, list))
    for (const key of used) {
      const row = rows.get(key)
      if (row && here.has(key)) row.usedIn += 1
    }
  }
  return [...rows.values()].sort(
    (a, b) => KIND_ORDER[a.kind] - KIND_ORDER[b.kind] || b.tokens - a.tokens || a.name.localeCompare(b.name),
  )
}

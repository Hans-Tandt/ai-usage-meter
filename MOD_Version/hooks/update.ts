// Is there a newer Session Pilot? Once a day, for all sessions together, the mod reads one small file on
// hanstandt.be: {"version": "2.4.0"}. The request carries nothing about the user or the session. The mod only says
// that there is a new version, and where; it never downloads or installs anything.

export const UPDATE_URL = 'https://hanstandt.be/projects/ai-usage-meter/mod-latest.json'
// Fixed here, not read from the file: what is online can only change the number, never where the user is sent.
export const UPDATE_PAGE = 'hanstandt.be/projects/ai-usage-meter'
export const UPDATE_KEY = 'update'
export const UPDATE_EVERY = 24 * 3600000

// What the store keeps: when a session last asked, and the newest version it was told.
export type UpdateMemo = { askedAt: number; latest?: string }

const PLAIN = /^\d{1,4}\.\d{1,4}\.\d{1,4}$/

// The version in the file's text; undefined for anything else (an error page, a half file).
export function versionIn(text: string): string | undefined {
  try {
    const v = (JSON.parse(text) as { version?: unknown } | null)?.version
    return typeof v === 'string' && PLAIN.test(v) ? v : undefined
  } catch {
    return undefined
  }
}

export function isNewer(latest: string | undefined, own: string) {
  if (!latest || !PLAIN.test(latest)) return false
  const a = latest.split('.').map(Number)
  const b = own.split('.').map(Number)
  for (let i = 0; i < 3; i++) {
    const d = (a[i] ?? 0) - (b[i] ?? 0)
    if (d !== 0) return d > 0
  }
  return false
}

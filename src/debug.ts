/**
 * Debug logging, enabled per browser with `localStorage.vytedebug = 'true'`
 * (same switch as vyte-slot-picker).
 */
export function isDebugEnabled(): boolean {
  try {
    return typeof window !== 'undefined' && window.localStorage?.getItem('vytedebug') === 'true'
  } catch {
    // storage blocked (privacy mode, sandboxed iframe, ...)
    return false
  }
}

export function debugLog(tag: string, ...args: unknown[]): void {
  if (!isDebugEnabled()) return
  console.log(`[${tag}]`, ...args)
}

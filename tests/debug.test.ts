import { debugLog, isDebugEnabled } from '../src'

// In-memory Storage: some Node versions shadow jsdom's localStorage with their own
// (undefined without --localstorage-file), so tests don't rely on the environment's.
function memoryStorage(): Storage {
  const data = new Map<string, string>()
  return {
    get length() {
      return data.size
    },
    clear: () => data.clear(),
    getItem: (k) => data.get(k) ?? null,
    key: (i) => Array.from(data.keys())[i] ?? null,
    removeItem: (k) => void data.delete(k),
    setItem: (k, v) => void data.set(k, String(v)),
  }
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('debugLog', () => {
  it('is silent unless localStorage.vytedebug is "true"', () => {
    const storage = memoryStorage()
    vi.stubGlobal('localStorage', storage)
    const log = vi.spyOn(console, 'log').mockImplementation(() => {})
    debugLog('vyte-x', 'hidden')
    expect(log).not.toHaveBeenCalled()
    storage.setItem('vytedebug', 'true')
    expect(isDebugEnabled()).toBe(true)
    debugLog('vyte-x', 'shown', 1)
    expect(log).toHaveBeenCalledWith('[vyte-x]', 'shown', 1)
  })

  it('survives blocked storage', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('SecurityError')
      },
    })
    expect(isDebugEnabled()).toBe(false)
    expect(() => debugLog('vyte-x', 'x')).not.toThrow()
  })

  it('survives missing storage', () => {
    vi.stubGlobal('localStorage', undefined)
    expect(isDebugEnabled()).toBe(false)
  })
})

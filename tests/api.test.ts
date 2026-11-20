import { ApiError, apiBaseUrl, apiFetch } from '../src'

describe('apiBaseUrl', () => {
  it('maps env to the Vyte API host', () => {
    expect(apiBaseUrl()).toBe('https://api.vyte.in')
    expect(apiBaseUrl('prod')).toBe('https://api.vyte.in')
    expect(apiBaseUrl('')).toBe('https://api.vyte.in')
    expect(apiBaseUrl('dev')).toBe('https://api-dev.vyte.in')
    expect(apiBaseUrl('staging')).toBe('https://api-staging.vyte.in')
    expect(apiBaseUrl('dev', 'v2')).toBe('https://api-dev.vyte.in/v2')
    expect(apiBaseUrl('prod', '/v2')).toBe('https://api.vyte.in/v2')
  })

  it('never builds a URL from an un-interpolated value', () => {
    expect(apiBaseUrl('{{config.env}}')).toBe('https://api.vyte.in')
  })
})

describe('apiFetch', () => {
  const fetchMock = vi.fn()
  beforeEach(() => {
    fetchMock.mockReset()
    vi.stubGlobal('fetch', fetchMock)
  })
  afterEach(() => vi.unstubAllGlobals())

  it('builds the URL, query and headers and parses JSON', async () => {
    fetchMock.mockResolvedValue(new Response('{"ok":true}', { status: 200 }))
    const data = await apiFetch<{ ok: boolean }>('/slots/days', {
      env: 'dev',
      token: 't0k',
      query: { team: 'a', ndays: 3, skip: undefined },
    })
    expect(data).toEqual({ ok: true })
    const [url, init] = fetchMock.mock.calls[0]!
    expect(url).toBe('https://api-dev.vyte.in/slots/days?team=a&ndays=3')
    const headers = init.headers as Headers
    expect(headers.get('Authorization')).toBe('Bearer t0k')
    expect(headers.get('Accept')).toBe('application/json')
    expect(init.body).toBeUndefined()
  })

  it('serializes JSON bodies', async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }))
    const data = await apiFetch('forms', { method: 'POST', body: { a: 1 } })
    expect(data).toBeUndefined()
    const [url, init] = fetchMock.mock.calls[0]!
    expect(url).toBe('https://api.vyte.in/forms')
    expect(init.body).toBe('{"a":1}')
    expect((init.headers as Headers).get('Content-Type')).toBe('application/json')
  })

  it('throws ApiError with status and body on failure', async () => {
    fetchMock.mockResolvedValue(new Response('{"error":"nope"}', { status: 404 }))
    const err = await apiFetch('/x').catch((e: unknown) => e)
    expect(err).toBeInstanceOf(ApiError)
    expect((err as ApiError).status).toBe(404)
    expect((err as ApiError).body).toEqual({ error: 'nope' })
  })
})

import { NextRequest } from 'next/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { forwardToApi, serverClient, visitorHeaders } from './apiProxy'

const SECRET = 's'.repeat(32)
const request = (headers: Record<string, string>) => new NextRequest('https://web.test/api/v1/tables', { headers })

describe('la IP del jugador hacia la API', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
  })

  it('sale de X-Real-IP y va con el secreto', async () => {
    vi.stubEnv('ATOMO_STOREFRONT_SECRET', SECRET)
    const sent: Headers[] = []
    vi.stubGlobal('fetch', async (_url: string, init: RequestInit) => {
      sent.push(new Headers(init.headers))
      return new Response('{}', { status: 200, headers: { 'content-type': 'application/json' } })
    })
    const incoming = request({ 'x-real-ip': '203.0.113.7', 'x-forwarded-for': '1.2.3.4', 'x-atomo-visitor-ip': '1.2.3.4', 'x-atomo-store-key': 'mia' })

    await forwardToApi(incoming, '/api/v1/tables')
    await serverClient(incoming).login('a@b.test', 'clave', 'web').catch(() => undefined)

    expect(sent).toHaveLength(2)
    for (const headers of sent) {
      expect(headers.get('x-atomo-visitor-ip')).toBe('203.0.113.7')
      expect(headers.get('x-atomo-store-key')).toBe(SECRET)
      expect(headers.get('x-forwarded-for')).toBeNull()
    }
  })

  it('sin secreto, con uno corto o con una IP que no lo es, no manda nada', () => {
    vi.stubEnv('ATOMO_STOREFRONT_SECRET', '')
    expect(visitorHeaders(request({ 'x-real-ip': '203.0.113.7' }))).toEqual({})
    vi.stubEnv('ATOMO_STOREFRONT_SECRET', 'corto')
    expect(visitorHeaders(request({ 'x-real-ip': '203.0.113.7' }))).toEqual({})
    vi.stubEnv('ATOMO_STOREFRONT_SECRET', SECRET)
    expect(visitorHeaders(request({ 'x-real-ip': 'no-es-ip' }))).toEqual({})
    expect(visitorHeaders(request({ 'x-forwarded-for': '1.2.3.4' }))).toEqual({})
    expect(visitorHeaders(request({ 'x-real-ip': '2001:db8::1' }))).toMatchObject({ 'x-atomo-visitor-ip': '2001:db8::1' })
  })
})

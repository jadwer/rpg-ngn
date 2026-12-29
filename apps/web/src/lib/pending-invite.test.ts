import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { forgetInvite, pendingInvite, rememberInvite } from './pending-invite'

const store = new Map<string, string>()

beforeEach(() => {
  store.clear()
  vi.stubGlobal('window', { localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) } })
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('invitacion pendiente', () => {
  it('vuelve a la invitacion y se olvida al entrar', () => {
    rememberInvite('/unirse/Abc123')
    expect(pendingInvite()).toBe('/unirse/Abc123')
    forgetInvite()
    expect(pendingInvite()).toBeNull()
  })

  it('no guarda otros destinos ni direcciones ajenas', () => {
    for (const path of ['/mesas', '//otro.sitio', 'https://otro.sitio/unirse/a', '/unirse/a/../../perfil']) rememberInvite(path)
    expect(store.size).toBe(0)
  })

  it('caduca en un dia', () => {
    vi.useFakeTimers()
    rememberInvite('/unirse/Abc123')
    vi.advanceTimersByTime(24 * 60 * 60 * 1000)
    expect(pendingInvite()).toBeNull()
    expect(store.size).toBe(0)
  })

  it('no confia en lo que haya en el almacen', () => {
    for (const raw of ['{', '"texto"', JSON.stringify({ path: 'https://otro.sitio', at: Date.now() })]) {
      store.set('rpg.web.pending-invite', raw)
      expect(pendingInvite()).toBeNull()
    }
  })

  it('sin almacen no rompe', () => {
    vi.stubGlobal('window', { get localStorage() { throw new Error('bloqueado') } })
    rememberInvite('/unirse/Abc123')
    expect(pendingInvite()).toBeNull()
    forgetInvite()
  })
})

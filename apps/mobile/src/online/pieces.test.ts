import { describe, expect, it } from 'vitest'
import { createDrafts } from './drafts'
import { inPieces, MAX_PIECES } from './pieces'

const place = { userId: '1', tableId: '7', turnId: 3 }
const bytes = (text: string) => new TextEncoder().encode(text).length

/** Como el almacen seguro de iOS: rechaza lo de mas de 2 KB y quien escribe no se entera. */
function phone() {
  const keys = new Map<string, string>()
  const read = async (key: string) => keys.get(key) ?? null
  const write = async (key: string, value: string | null) => {
    if (value === null) keys.delete(key)
    else if (bytes(value) <= 2048) keys.set(key, value)
  }
  return { keys, drafts: () => createDrafts(inPieces(read, write, 'd')) }
}

describe('borrador largo en el almacen del telefono', () => {
  it.each([
    ['900 caracteres con 300 emojis', '🎲ab'.repeat(300)],
    ['4000 caracteres con acentos y saltos', 'ñá\n!'.repeat(1000)],
    ['4000 caracteres de tres bytes', '龍'.repeat(4000)],
  ])('vuelve entero al abrir otra vez la app: %s', async (_name, text) => {
    const store = phone()
    await store.drafts().save(place, text)
    expect(store.keys.size).toBeGreaterThan(1)
    expect(store.keys.size).toBeLessThanOrEqual(MAX_PIECES)
    expect(await store.drafts().read(place)).toBe(text)
  })

  it('uno corto despues de uno largo no deja trozos, y al enviar no queda nada', async () => {
    const store = phone()
    await store.drafts().save(place, '龍'.repeat(4000))
    const drafts = store.drafts()
    await drafts.save(place, 'Abro')
    expect(store.keys.size).toBe(1)
    expect(await drafts.read(place)).toBe('Abro')
    await drafts.drop()
    expect(store.keys.size).toBe(0)
  })

  it('si falta un trozo no devuelve medio texto, y otra cuenta borra lo que quede', async () => {
    const store = phone()
    await store.drafts().save(place, '龍'.repeat(2000))
    store.keys.delete('d.1')
    expect(await store.drafts().read(place)).toBe('')
    await store.drafts().dropOthers('2')
    expect(store.keys.size).toBe(0)
  })

  it('lee el que dejo la version anterior', async () => {
    const store = phone()
    store.keys.set('d', JSON.stringify({ ...place, text: 'Abro' }))
    expect(await store.drafts().read(place)).toBe('Abro')
  })
})

import { describe, expect, it } from 'vitest'
import { createDrafts } from './drafts'

const place = { userId: '1', tableId: '7', turnId: 3 }

function memory(delay = 0) {
  const state = { value: null as string | null, writes: 0 }
  return {
    state,
    read: async () => state.value,
    write: async (value: string | null) => {
      state.writes += 1
      // La primera tarda mas que las siguientes.
      await new Promise((done) => setTimeout(done, state.writes === 1 ? delay : 0))
      state.value = value
    },
  }
}

describe('borrador de la respuesta', () => {
  it('vuelve en la misma cuenta, mesa y turno', async () => {
    const drafts = createDrafts(memory())
    await drafts.save(place, 'Abro la puerta')
    expect(await drafts.read(place)).toBe('Abro la puerta')
  })

  it('no pasa a otra cuenta, otra mesa ni otro turno', async () => {
    const drafts = createDrafts(memory())
    await drafts.save(place, 'Abro la puerta')
    for (const other of [{ userId: '2' }, { tableId: '8' }, { turnId: 4 }]) expect(await drafts.read({ ...place, ...other })).toBe('')
  })

  it('al teclear rapido queda lo ultimo aunque la primera escritura tarde', async () => {
    const store = memory(20)
    const drafts = createDrafts(store)
    void drafts.save(place, 'A')
    void drafts.save(place, 'Ab')
    void drafts.save(place, 'Abro')
    expect(await drafts.read(place)).toBe('Abro')
    expect(store.state.writes).toBe(2)
  })

  it('enviar justo despues de escribir no deja borrador', async () => {
    const store = memory(20)
    const drafts = createDrafts(store)
    void drafts.save(place, 'Abro')
    await drafts.drop()
    expect(store.state.value).toBeNull()
  })

  it('si el turno cambia a media frase, lo escrito queda guardado con el turno nuevo', async () => {
    const drafts = createDrafts(memory())
    await drafts.save(place, 'Abro la pue')
    const next = { ...place, turnId: 4 }
    expect(await drafts.open(next, () => 'Abro la pue')).toBe('Abro la pue')
    expect(await drafts.read(next)).toBe('Abro la pue')
  })

  it('al abrir la mesa con el cuadro vacio vuelve el borrador de ese turno, y uno viejo no', async () => {
    const drafts = createDrafts(memory())
    await drafts.save(place, 'Abro la puerta')
    expect(await drafts.open(place, () => '')).toBe('Abro la puerta')
    expect(await drafts.open({ ...place, turnId: 4 }, () => '')).toBe('')
  })

  it('al volver a entrar se conserva lo propio y se borra lo de otra cuenta', async () => {
    const store = memory()
    const drafts = createDrafts(store)
    await drafts.save(place, 'Abro la puerta')
    await drafts.dropOthers('1')
    expect(await drafts.read(place)).toBe('Abro la puerta')
    await drafts.dropOthers('2')
    expect(store.state.value).toBeNull()
  })

  it('vaciar el cuadro lo borra, y un almacen roto no rompe', async () => {
    const store = memory()
    const drafts = createDrafts(store)
    await drafts.save(place, 'Abro')
    await drafts.save(place, '  ')
    expect(store.state.value).toBeNull()
    store.state.value = '{'
    expect(await drafts.read(place)).toBe('')
    const broken = createDrafts({ read: () => Promise.reject(new Error('x')), write: () => Promise.reject(new Error('x')) })
    await broken.save(place, 'Abro')
    expect(await broken.read(place)).toBe('')
  })
})

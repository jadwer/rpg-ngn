import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { dropDraft, dropDraftsOf, readDraft, saveDraft } from './drafts'

const mesa = { userId: '4', tableId: '7' }
let data: Map<string, string>

beforeEach(() => {
  data = new Map()
  const localStorage = {
    get length() {
      return data.size
    },
    key: (i: number) => [...data.keys()][i] ?? null,
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
  }
  vi.stubGlobal('window', { localStorage })
})
afterEach(() => vi.unstubAllGlobals())

describe('borrador de la respuesta', () => {
  it('vuelve en el mismo turno', () => {
    saveDraft(mesa, 1, 'Abro la puerta.')
    expect(readDraft(mesa, 1)).toBe('Abro la puerta.')
  })

  it('no reaparece en un turno posterior, ni al volver al primero', () => {
    saveDraft(mesa, 1, 'Abro la puerta.')
    expect(readDraft(mesa, 2)).toBe('')
    expect(readDraft(mesa, 1)).toBe('')
    expect(data.size).toBe(0)
  })

  it('es de una cuenta y de una mesa', () => {
    saveDraft(mesa, 1, 'Lo mio.')
    expect(readDraft({ ...mesa, userId: '5' }, 1)).toBe('')
    expect(readDraft({ ...mesa, tableId: '8' }, 1)).toBe('')
    expect(readDraft(mesa, 1)).toBe('Lo mio.')
  })

  it('se borra al enviar y al vaciar el cuadro', () => {
    saveDraft(mesa, 1, 'Abro.')
    dropDraft(mesa)
    expect(readDraft(mesa, 1)).toBe('')
    saveDraft(mesa, 1, 'Abro.')
    saveDraft(mesa, 1, '  ')
    expect(data.size).toBe(0)
  })

  it('cerrar sesion borra los de esa cuenta en todas sus mesas y ningun otro dato', () => {
    saveDraft(mesa, 1, 'Uno.')
    saveDraft({ ...mesa, tableId: '8' }, 9, 'Dos.')
    saveDraft({ userId: '44', tableId: '7' }, 1, 'De otra cuenta.')
    data.set('rpg.web.rate', '1.2')
    dropDraftsOf('4')
    expect([...data.keys()]).toEqual(['rpg.web.draft.44.7', 'rpg.web.rate'])
  })

  it('si guardar o leer falla, no lanza', () => {
    const broken = () => {
      throw new Error('QuotaExceededError')
    }
    vi.stubGlobal('window', { localStorage: { get length() { return broken() }, key: broken, getItem: broken, setItem: broken, removeItem: broken } })
    expect(() => saveDraft(mesa, 1, 'Abro.')).not.toThrow()
    expect(readDraft(mesa, 1)).toBe('')
    expect(() => dropDraft(mesa)).not.toThrow()
    expect(() => dropDraftsOf('4')).not.toThrow()
  })

  it('un dato estropeado se lee como vacio', () => {
    data.set('rpg.web.draft.4.7', '{roto')
    expect(readDraft(mesa, 1)).toBe('')
    expect(data.size).toBe(0)
  })
})

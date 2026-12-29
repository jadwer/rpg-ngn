import { setLanguage } from '@rpg-ngn/i18n'
import type { PackOption } from '@rpg-ngn/api-client'
import { describe, expect, it } from 'vitest'
import { characterNameFrom, newTableName, noCharacterText, packOptionLabel, packOriginText, packStatusText, packSummaryText, premisePlaceholder, retirementText, tableCardMeta, tableNamePlaceholder, tableRetirement } from './table-copy.js'

const pack = (over: Partial<PackOption> = {}): PackOption => ({
  id: 'pilot',
  version: '0.4.0',
  type: 'campaign',
  name: 'Los Nueve Viajeros',
  tagline: 'Diferentes caminos, un mismo destino',
  system: 'fantasy-d20-lite',
  characters: 9,
  sessions: 3,
  ...over,
})

describe('table-copy', () => {
  it('los ejemplos hablan del pack elegido, no siempre del piloto', () => {
    const botica = pack({ name: 'El té que nadie probó', tagline: 'Alguien sabía que ella no estaría' })

    expect(tableNamePlaceholder(botica)).toBe('El té que nadie probó, sábado')
    expect(premisePlaceholder(botica)).toContain('El té que nadie probó')
    expect(premisePlaceholder(botica)).toContain('Alguien sabía que ella no estaría')
    // Lo que no puede pasar: que el ejemplo hable de otro mundo.
    expect(premisePlaceholder(botica)).not.toContain('Valdoria')
  })

  it('con la interfaz en otro idioma que el mundo, el ejemplo no mezcla su lema (tester del 20-10)', () => {
    const barrio = { ...pack({ name: 'Vuelta al barrio', tagline: 'Volviste por el velorio de tu madre' }), languages: ['es'] }
    setLanguage('en')
    try {
      expect(premisePlaceholder(barrio)).toContain('Vuelta al barrio')
      expect(premisePlaceholder(barrio)).not.toContain('Volviste')
      expect(premisePlaceholder(barrio)).not.toContain('American')
    } finally {
      setLanguage('es')
    }
    expect(premisePlaceholder(barrio)).toContain('Volviste por el velorio de tu madre')
  })

  it('sin nombre escrito, la mesa nace con el sugerido y nunca queda sin nombre', () => {
    const botica = pack({ name: 'El té que nadie probó' })
    expect(newTableName('', botica)).toBe('El té que nadie probó, sábado')
    expect(newTableName('   ', null)).toBe('La mesa del sábado')
    expect(newTableName('  Los   del jueves ', botica)).toBe('Los del jueves')
    expect(newTableName('', pack({ name: 'x'.repeat(200) }))).toHaveLength(120)
  })

  it('sin pack todavia, el ejemplo es neutro y no menciona ninguno', () => {
    expect(tableNamePlaceholder(null)).toBe('La mesa del sábado')
    expect(premisePlaceholder(null)).not.toContain('Valdoria')
    expect(premisePlaceholder(null)).not.toContain('Nueve Viajeros')
  })

  it('un pack sin lema no deja un hueco raro en el ejemplo', () => {
    const sinLema = pack({ name: 'Algo', tagline: null })
    expect(premisePlaceholder(sinLema)).toContain('Jugamos Algo.')
    expect(premisePlaceholder(sinLema)).not.toContain('..')
  })

  it('el lema no se pega a la frase siguiente ni anida comillas', () => {
    // Se leia: "Jugamos Los Nueve Viajeros. Diferentes caminos Tono de misterio".
    expect(premisePlaceholder(pack())).toContain('Diferentes caminos, un mismo destino. Tono de misterio')
    // El ejemplo entero ya va entre comillas; el lema no lleva las suyas.
    expect(premisePlaceholder(pack())).not.toContain('"Diferentes')
    // Un lema que ya trae punto no acaba con dos.
    expect(premisePlaceholder(pack({ tagline: 'Alguien sabía que ella no estaría.' }))).not.toContain('..')
  })

  it('la opcion del selector no lleva la version ni el nombre del sistema', () => {
    expect(packOptionLabel(pack())).toBe('Los Nueve Viajeros (campaña)')
    expect(packOptionLabel(pack({ type: 'setting', name: 'Valdoria' }))).toBe('Valdoria (mundo)')
    expect(packOptionLabel(pack())).not.toContain('0.4.0')
    expect(packOptionLabel(pack())).not.toContain('fantasy-d20-lite')
  })

  it('resume el pack en lo que le importa a quien elige', () => {
    expect(packSummaryText(pack())).toBe('Diferentes caminos, un mismo destino (9 personajes, 3 sesiones escritas)')
    // Singulares bien puestos.
    expect(packSummaryText(pack({ characters: 1, sessions: 1 }))).toContain('1 personaje, 1 sesión escrita')
    // Sin lema, al menos se dice con qué sistema se juega.
    expect(packSummaryText(pack({ tagline: null }))).toContain('Sistema fantasy-d20-lite')
    expect(packSummaryText(null)).toBeNull()
  })

  it('el nombre remoto gana cuando el cliente no lleva ese pack dentro', () => {
    const piloto = { characters: new Map([['narivyl', { name: 'Narivyl' }]]) }
    const remoto = { shiho: 'Shiho' }

    // Lo que se veia en produccion: "juegas a shiho", con el id en minuscula.
    expect(characterNameFrom(piloto, remoto, 'shiho')).toBe('Shiho')
    // El pack empaquetado sigue mandando sobre el catalogo remoto.
    expect(characterNameFrom(piloto, { narivyl: 'Otro' }, 'narivyl')).toBe('Narivyl')
    // Sin nadie que lo conozca, el id es lo unico que queda.
    expect(characterNameFrom(piloto, {}, 'nadie')).toBe('nadie')
    expect(characterNameFrom(null, remoto, 'shiho')).toBe('Shiho')
  })

  it('la tarjeta de mesa dice el nombre del pack, no su id y version', () => {
    const packs = [pack(), pack({ id: 'private-botica', name: 'El té que nadie probó' })]

    expect(tableCardMeta({ packId: 'private-botica', packVersion: '0.1.0', premise: 'Algo' }, packs)).toBe('El té que nadie probó · con premisa')
    expect(tableCardMeta({ packId: 'pilot', packVersion: '0.4.0' }, packs)).toBe('Los Nueve Viajeros')
    // Sin catalogo cargado, el id es mejor que nada y no rompe la tarjeta.
    expect(tableCardMeta({ packId: 'pilot', packVersion: '0.4.0' })).toBe('pilot')
  })
})

describe('noCharacterText', () => {
  it('al invitar dice que elegira al entrar; al crear mesa, que solo diriges', () => {
    expect(noCharacterText('invite').title).toBe('Que elija al entrar')
    expect(noCharacterText('invite').hint).toContain('al abrir la mesa')
    expect(noCharacterText('create').title).toBe('Sin personaje')
    expect(noCharacterText('create').hint).toContain('diriges la mesa')
  })
})

describe('retirar una mesa', () => {
  it('el anfitrion de una mesa jugada solo puede archivar, y se le dice por que', () => {
    const r = tableRetirement({ status: 'active' }, { host: true, played: true })

    expect(r).toMatchObject({ canArchive: true, canDelete: false, canLeave: false, archived: false })
    expect(r.deleteWarning).toBeNull()
    expect(retirementText(r).hint).toContain('también es de los demás')
  })

  it('una mesa que nunca se jugo si se puede borrar, con aviso', () => {
    const r = tableRetirement({ status: 'active' }, { host: true, played: false })

    expect(r.canDelete).toBe(true)
    expect(r.deleteWarning).toContain('no se puede deshacer')
    expect(retirementText(r).hint).toContain('no se ha jugado')
  })

  it('archivada, la accion es recuperarla', () => {
    const r = tableRetirement({ status: 'archived' }, { host: true, played: true })

    expect(r.archived).toBe(true)
    expect(retirementText(r).archive).toBe('Recuperar mesa')
  })

  it('el invitado se va; el anfitrion no puede irse de lo suyo', () => {
    expect(tableRetirement({ status: 'active' }, { host: false, played: true })).toMatchObject({ canLeave: true, canArchive: false, canDelete: false })
    expect(tableRetirement({ status: 'active' }, { host: true, played: true }).canLeave).toBe(false)
  })
})

describe('packs de la gente (entrega 8)', () => {
  it('dice de donde sale un pack y en que estado esta', () => {
    expect(packOriginText({ origin: 'official' })).toBeNull()
    expect(packOriginText({})).toBeNull()
    expect(packOriginText({ origin: 'mine' })).toBe('tuyo')
    expect(packOriginText({ origin: 'catalog', author: 'Ana' })).toBe('de Ana')
    expect(packOriginText({ origin: 'catalog', author: null })).toBe('del catálogo')
    expect(packStatusText('pending')).toBe('En revisión')
    expect(packStatusText(undefined)).toBe('Privado')
  })
})

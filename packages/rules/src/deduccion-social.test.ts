import type { CampaignEvent } from '@rpg-ngn/content'
import type { WorldState } from '@rpg-ngn/core'
import { describe, expect, it } from 'vitest'
import { assignRoles, deduccionSocial, isAlive, meetingNext, meetingStage, roleOf, RULES, tasksOf, tasksProgress, verdict } from './deduccion-social.js'
import { resolveRuleset } from './index.js'

const event = { id: 'evt-00010' } as CampaignEvent
const apply = (world: WorldState, effect: Record<string, unknown>) => deduccionSocial.applyEffect(world, effect, event)
const at = (world: WorldState, id: string, room: string): WorldState => ({ ...world, characters: { ...world.characters, [id]: { ...world.characters[id]!, location: room } } })

/** Cinco tripulantes: el Huesped es `seguridad`; todos empiezan en el pasillo. */
function table(): WorldState {
  const ids = ['reactor', 'medica', 'seguridad', 'cocina', 'novato']
  let world: WorldState = { worldTime: null, characters: {}, npcs: {} }
  for (const id of ids) world.characters[id] = { ...deduccionSocial.initialCharacterState({ id } as never), location: 'pasillo' }
  for (const id of ids) {
    world = apply(world, { op: 'role', who: `character:${id}`, role: id === 'seguridad' ? 'huesped' : 'tripulante', tasks: [{ id: `${id}-1`, room: 'electrico' }] })
  }
  return world
}

describe('deduccion-social', () => {
  it('se registra y reparte un Huesped y las tareas por cabeza (cinco con 5 o 6 jugadores, tres con 4); con menos de cuatro no hay partida', () => {
    expect(resolveRuleset('deduccion-social@1.0.0').id).toBe('deduccion-social')
    const pool = Array.from({ length: 16 }, (_, i) => ({ id: `t${i}`, room: `sala-${i % 5}` }))
    let seed = 0.42
    const random = () => (seed = (seed * 9301 + 49297) % 233280 / 233280)
    const roles = assignRoles(['a', 'b', 'c', 'd', 'e'], pool, random)
    expect(roles.filter((r) => r.role === 'huesped')).toHaveLength(1)
    for (const r of roles) expect(new Set(r.tasks.map((t) => t.id)).size).toBe(5)
    expect(assignRoles(['a', 'b', 'c', 'd', 'e', 'f'], pool, random).every((r) => r.tasks.length === 5)).toBe(true)
    expect(assignRoles(['a', 'b', 'c', 'd'], pool, random).every((r) => r.tasks.length === 3)).toBe(true)
    expect(() => assignRoles(['a', 'b', 'c'], pool, random)).toThrow(/al menos 4/)
  })

  it('una tarea cuenta si es tuya y estas en su sala; la del Huesped no cuenta ni falla', () => {
    let world = table()
    expect(() => apply(world, { op: 'task_done', who: 'character:medica', task: 'medica-1' })).toThrow(/no esta en electrico/)
    world = at(world, 'medica', 'electrico')
    world = apply(world, { op: 'task_done', who: 'character:medica', task: 'medica-1' })
    expect(tasksProgress(world)).toEqual({ done: 1, total: 4 })
    world = at(world, 'seguridad', 'electrico')
    expect(apply(world, { op: 'task_done', who: 'character:seguridad', task: 'seguridad-1' })).toBe(world)
    expect(() => apply(world, { op: 'task_done', who: 'character:medica', task: 'cocina-1' })).toThrow(/no tiene la tarea/)
  })

  it('el Huesped mata en su sala, deja un cuerpo y tiene recarga; nadie mas mata', () => {
    let world = table()
    expect(() => apply(world, { op: 'kill', who: 'character:medica', target: 'character:cocina' })).toThrow(/solo el Huesped/)
    world = apply(world, { op: 'kill', who: 'character:seguridad', target: 'character:cocina' })
    expect(isAlive(world, 'cocina')).toBe(false)
    expect(world.deduction?.bodies).toEqual([{ who: 'cocina', room: 'pasillo', found: false }])
    // Recarga: en el mismo turno y en el siguiente no puede.
    expect(() => apply(world, { op: 'kill', who: 'character:seguridad', target: 'character:medica' })).toThrow(/aun no puede/)
    world = apply(world, { op: 'tick' })
    expect(() => apply(world, { op: 'kill', who: 'character:seguridad', target: 'character:medica' })).toThrow(/aun no puede/)
    world = apply(world, { op: 'tick' })
    world = apply(world, { op: 'kill', who: 'character:seguridad', target: 'character:medica' })
    expect(isAlive(world, 'medica')).toBe(false)
    // Otra sala: no.
    world = apply(apply(world, { op: 'tick' }), { op: 'tick' })
    world = at(world, 'reactor', 'reactor')
    expect(() => apply(world, { op: 'kill', who: 'character:seguridad', target: 'character:reactor' })).toThrow(/misma sala/)
  })

  it('reportar un cuerpo de tu sala o pulsar el boton abren reunion; cada dos turnos de accion toca sola', () => {
    let world = table()
    world = apply(world, { op: 'kill', who: 'character:seguridad', target: 'character:cocina' })
    expect(() => apply(at(world, 'medica', 'medica'), { op: 'report', who: 'character:medica' })).toThrow(/no hay cuerpo/)
    world = apply(world, { op: 'report', who: 'character:medica' })
    expect(meetingNext(world)).toBe(true)
    world = apply(world, { op: 'tally' })
    expect(meetingNext(world)).toBe(false)
    world = apply(world, { op: 'button', who: 'character:reactor' })
    expect(meetingNext(world)).toBe(true)
    expect(() => apply(world, { op: 'button', who: 'character:reactor' })).toThrow(/ya uso su botón/)
    world = apply(world, { op: 'tally' })
    world = apply(apply(world, { op: 'tick' }), { op: 'tick' })
    expect(meetingNext(world)).toBe(true)
  })

  it('la mayoria sella y se confirma el rol; empate o saltos no sellan; el Novato se salva una vez', () => {
    let world = table()
    for (const voter of ['reactor', 'medica', 'cocina']) world = apply(world, { op: 'vote', who: `character:${voter}`, target: 'character:seguridad' })
    world = apply(world, { op: 'vote', who: 'character:seguridad', target: 'character:reactor' })
    world = apply(world, { op: 'tally' })
    expect(isAlive(world, 'seguridad')).toBe(false)
    expect(world.deduction?.lastEjected).toEqual({ who: 'seguridad', role: 'huesped' })
    expect(verdict(world)).toBe('tripulante')

    let tie = table()
    tie = apply(tie, { op: 'vote', who: 'character:reactor', target: 'character:medica' })
    tie = apply(tie, { op: 'vote', who: 'character:cocina', target: 'character:seguridad' })
    tie = apply(tie, { op: 'tally', confirm: false })
    expect(tie.deduction?.lastEjected).toEqual({ who: null })

    let skips = table()
    skips = apply(skips, { op: 'vote', who: 'character:reactor', target: null })
    skips = apply(skips, { op: 'vote', who: 'character:cocina', target: null })
    skips = apply(skips, { op: 'vote', who: 'character:medica', target: 'character:seguridad' })
    expect(apply(skips, { op: 'tally' }).deduction?.lastEjected).toEqual({ who: null })

    let lucky = table()
    for (const voter of ['reactor', 'medica', 'cocina']) lucky = apply(lucky, { op: 'vote', who: `character:${voter}`, target: 'character:novato' })
    lucky = apply(lucky, { op: 'tally' })
    expect(isAlive(lucky, 'novato')).toBe(true)
    for (const voter of ['reactor', 'medica', 'cocina']) lucky = apply(lucky, { op: 'vote', who: `character:${voter}`, target: 'character:novato' })
    lucky = apply(lucky, { op: 'tally' })
    expect(isAlive(lucky, 'novato')).toBe(false)
    // Un muerto no vota.
    expect(() => apply(lucky, { op: 'vote', who: 'character:novato', target: null })).toThrow(/muerto/)
  })

  it('el Huesped gana en paridad, con el reactor perdido o al acabarse el aire', () => {
    let parity = table()
    parity = apply(parity, { op: 'kill', who: 'character:seguridad', target: 'character:cocina' })
    parity = apply(apply(parity, { op: 'tick' }), { op: 'tick' })
    parity = apply(parity, { op: 'kill', who: 'character:seguridad', target: 'character:medica' })
    expect(verdict(parity)).toBeNull()
    parity = apply(apply(parity, { op: 'tick' }), { op: 'tick' })
    parity = apply(parity, { op: 'kill', who: 'character:seguridad', target: 'character:reactor' })
    expect(verdict(parity)).toBe('huesped')

    let reactor = table()
    reactor = apply(reactor, { op: 'sabotage', who: 'character:seguridad', kind: 'reactor' })
    expect(() => apply(reactor, { op: 'sabotage', who: 'character:seguridad', kind: 'luces' })).toThrow(/ya hay un sabotaje/)
    reactor = apply(reactor, { op: 'tick' })
    // Uno solo en Reactor no basta.
    const fixing = apply(at(reactor, 'medica', 'reactor'), { op: 'fix', who: 'character:medica' })
    expect(fixing.deduction?.sabotage?.fixers).toEqual(['medica'])
    const fixed = apply(at(fixing, 'cocina', 'reactor'), { op: 'fix', who: 'character:cocina' })
    expect(fixed.deduction?.sabotage).toBeNull()
    reactor = apply(reactor, { op: 'tick' })
    expect(verdict(reactor)).toBe('huesped')

    expect(verdict(table(), true)).toBe('huesped')
    expect(verdict(table())).toBeNull()
    expect(roleOf(table(), 'seguridad')).toBe('huesped')
  })

  it('las tareas completas dan la victoria a la tripulacion aunque el Huesped siga vivo', () => {
    let world = table()
    for (const id of ['reactor', 'medica', 'cocina', 'novato']) {
      world = at(world, id, 'electrico')
      world = apply(world, { op: 'task_done', who: `character:${id}`, task: `${id}-1` })
    }
    expect(verdict(world)).toBe('tripulante')
  })
})

/** Reglas de las partidas nuevas (Gabino, 2026-12-30). Las pruebas de arriba van sin `rules`: son las de una partida ya empezada. */
describe('deduccion-social, reglas 2', () => {
  const fresh = () => apply(table(), { op: 'rules', version: RULES })
  const meet = (world: WorldState) => apply(apply(world, { op: 'talk' }), { op: 'tally' })

  it('la reunion habla en un turno y vota en el siguiente', () => {
    let world = apply(fresh(), { op: 'button', who: 'character:reactor' })
    expect(meetingStage(world)).toBe('hablar')
    expect(() => apply(world, { op: 'vote', who: 'character:reactor', target: 'character:seguridad' })).toThrow(/primero se habla/)
    world = apply(world, { op: 'talk' })
    expect(meetingStage(world)).toBe('votar')
    expect(() => apply(world, { op: 'talk' })).toThrow(/no toca hablar/)
    for (const voter of ['reactor', 'medica', 'cocina']) world = apply(world, { op: 'vote', who: `character:${voter}`, target: 'character:novato' })
    world = apply(world, { op: 'tally' })
    expect(meetingStage(world)).toBeNull()
    // La siguiente reunion vuelve a empezar por hablar.
    expect(meetingStage(apply(world, { op: 'button', who: 'character:medica' }))).toBe('hablar')
  })

  it('el reactor no se sabotea hasta que termina la primera reunion; las luces si', () => {
    const world = fresh()
    const reactor = { op: 'sabotage', who: 'character:seguridad', kind: 'reactor' }
    expect(() => apply(world, reactor)).toThrow(/antes de la primera reunion/)
    expect(apply(world, { ...reactor, kind: 'luces' }).deduction?.sabotage?.kind).toBe('luces')
    const later = meet(apply(world, { op: 'button', who: 'character:reactor' }))
    expect(apply(later, reactor).deduction?.sabotage?.kind).toBe('reactor')
  })

  it('lo que un muerto dejo sin hacer deja de contar, lo mate el Huesped o lo selle la mesa', () => {
    let world = fresh()
    world = apply(at(world, 'cocina', 'electrico'), { op: 'task_done', who: 'character:cocina', task: 'cocina-1' })
    expect(tasksProgress(world)).toEqual({ done: 1, total: 4 })
    world = apply(world, { op: 'kill', who: 'character:seguridad', target: 'character:medica' })
    expect(tasksProgress(world)).toEqual({ done: 1, total: 3 })
    // Lo hecho por un muerto si queda.
    world = apply(at(apply(apply(world, { op: 'tick' }), { op: 'tick' }), 'seguridad', 'electrico'), { op: 'kill', who: 'character:seguridad', target: 'character:cocina' })
    expect(tasksOf(world, 'cocina')).toHaveLength(1)
    expect(tasksProgress(world)).toEqual({ done: 1, total: 3 })
    world = apply(world, { op: 'talk' })
    for (const voter of ['novato', 'seguridad']) world = apply(world, { op: 'vote', who: `character:${voter}`, target: 'character:reactor' })
    world = apply(world, { op: 'tally' })
    expect(tasksProgress(world)).toEqual({ done: 1, total: 2 })
  })

  it('por tareas solo se gana cuando un vivo termina la ultima, no cuando muere quien la tenia', () => {
    const done = (w: WorldState, who: string) => apply(at(w, who, 'electrico'), { op: 'task_done', who: `character:${who}`, task: `${who}-1` })
    const crew = ['cocina', 'medica', 'novato', 'reactor']
    const almost = crew.slice(1).reduce(done, fresh())
    expect(verdict(almost)).toBeNull()

    // La termina un vivo, y nadie se la quita aunque despues muera.
    const won = done(almost, 'cocina')
    expect(verdict(won)).toBe('tripulante')
    expect(verdict(apply(at(won, 'seguridad', 'electrico'), { op: 'kill', who: 'character:seguridad', target: 'character:cocina' }))).toBe('tripulante')

    // Muere quien la tenia: no queda ninguna pendiente y la partida sigue.
    const dead = apply(at(at(almost, 'cocina', 'electrico'), 'seguridad', 'electrico'), { op: 'kill', who: 'character:seguridad', target: 'character:cocina' })
    expect(tasksProgress(dead)).toEqual({ done: 3, total: 3 })
    expect(verdict(dead)).toBeNull()
    expect(verdict(done(dead, 'medica'))).toBeNull()

    // Sellar a quien la tenia tampoco gana.
    let sealed = apply(apply(almost, { op: 'button', who: 'character:reactor' }), { op: 'talk' })
    for (const voter of ['medica', 'novato', 'reactor']) sealed = apply(sealed, { op: 'vote', who: `character:${voter}`, target: 'character:cocina' })
    expect(verdict(apply(sealed, { op: 'tally' }))).toBeNull()

    // Muere otro con tareas pendientes y un vivo termina la ultima que queda.
    let rest = done(done(fresh(), 'medica'), 'novato')
    rest = apply(at(at(rest, 'cocina', 'electrico'), 'seguridad', 'electrico'), { op: 'kill', who: 'character:seguridad', target: 'character:cocina' })
    expect(verdict(rest)).toBeNull()
    expect(verdict(done(rest, 'reactor'))).toBe('tripulante')
  })

  it('una partida repartida antes sigue con sus reglas', () => {
    let world = apply(table(), { op: 'sabotage', who: 'character:seguridad', kind: 'reactor' })
    world = apply(world, { op: 'kill', who: 'character:seguridad', target: 'character:cocina' })
    expect(tasksProgress(world).total).toBe(4)
    expect(meetingStage(apply(world, { op: 'report', who: 'character:medica' }))).toBe('votar')
    expect(() => apply(table(), { op: 'rules', version: 3 })).toThrow(/reglas desconocidas/)
  })
})

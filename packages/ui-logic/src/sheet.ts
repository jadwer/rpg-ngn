import { t, type MessageKey } from '@rpg-ngn/i18n'
import { fortuneTierKey } from '@rpg-ngn/rules'
import type { Ability, Attack, Character, StatKey } from '@rpg-ngn/content'
import { usesSpent, type CharacterState } from '@rpg-ngn/core'
import type { CharacterVisibility } from './veil.js'

/**
 * Modelo de vista de una ficha: la ficha del pack (estatica) mas el estado
 * vivo del mundo (HP, Fortuna, inventario, condiciones) ya velados segun la
 * sesion. Los componentes pintan esto sin volver a decidir que se muestra.
 */

// Getters: se leen en el idioma vigente (i18n): STR, DEX... en ingles.
export const STAT_LABELS: Record<StatKey, string> = {
  get fue() { return t('table.sheet.fue') },
  get des() { return t('table.sheet.des') },
  get con() { return t('table.sheet.con') },
  get int() { return t('table.sheet.int') },
  get sab() { return t('table.sheet.sab') },
  get car() { return t('table.sheet.car') },
}
export const STAT_ORDER: readonly StatKey[] = ['fue', 'des', 'con', 'int', 'sab', 'car']

export interface StatView {
  key: StatKey
  label: string
  value: number
  modifier: string
}

export interface SheetView {
  id: string
  name: string
  race: string
  class: string
  age: string
  portrait: string | null
  /** null cuando la sesion lo vela. */
  quote: string | null
  bio: string | null
  goal: string | null
  abilities: Ability[] | null
  attacks: Attack[]
  skills: string[]
  roles: string[]
  stats: StatView[]
  hp: { current: number; max: number }
  /** Clase de armadura; null en rulesets sin combate (intriga de corte). */
  ac: number | null
  fortune: { result: number; tier: string } | null
  inventory: Array<{ id: string; note: string | null }>
  /**
   * El inventario de otro jugador no llega (la API solo manda lo publico de
   * las fichas ajenas, VAM del 19-09 E1): no es que no lleve nada.
   */
  inventoryHidden: boolean
  conditions: string[]
  memoriesRecovered: number
  veiled: boolean
  /** Usos que quedan de las habilidades ya gastadas en esta sesion, por id. */
  usesLeft: Record<string, number>
}

export interface SheetOptions {
  visibility: CharacterVisibility
  /** Estado vivo del personaje tras reducir el log; sin el se usa la ficha tal cual. */
  state?: CharacterState | undefined
  /** Sesion en curso: los usos gastados son de una sola sesion. */
  session?: string | null | undefined
  /** Modificador de caracteristica segun el ruleset (docs/02: core no sabe de D20). */
  modifier: (score: number) => number
}

export function formatModifier(value: number): string {
  return value >= 0 ? `+${value}` : String(value)
}

/** `llave-de-hierro-sin-cerradura` se lee como `Llave de hierro sin cerradura`. */
export function humanizeId(id: string): string {
  const words = id.replace(/-/g, ' ')
  return words.charAt(0).toUpperCase() + words.slice(1)
}

export function characterSheet(character: Character, options: SheetOptions): SheetView {
  const { visibility, state, modifier } = options
  const fields = visibility.fields
  return {
    id: character.id,
    name: character.name,
    race: character.race,
    class: character.class,
    age: character.age,
    portrait: character.portrait,
    quote: fields.quote ? character.quote : null,
    bio: fields.bio ? character.bio : null,
    goal: fields.goal ? character.goal : null,
    abilities: fields.abilities ? character.abilities : null,
    usesLeft: usesLeft(character.abilities, state, options.session),
    attacks: character.attacks,
    skills: character.skills,
    roles: character.roles,
    stats: STAT_ORDER.map((key) => ({ key, label: STAT_LABELS[key], value: character.stats[key], modifier: formatModifier(modifier(character.stats[key])) })),
    hp: state ? { current: state.hp.current, max: state.hp.max } : { current: character.hp, max: character.hp },
    // De las fichas ajenas la API no manda `custom` ni inventario: nada de leerlos a ciegas.
    ac: typeof state?.custom?.['ac'] === 'number' ? (state.custom['ac'] as number) : (character.ac ?? null),
    fortune: state?.fortune ? { ...state.fortune, tier: fortuneTierText(state.fortune.tier) } : null,
    inventory: (state?.inventory ?? []).map((item) => ({ id: item.id, note: item.note ?? null })),
    inventoryHidden: state !== undefined && state !== null && !Array.isArray(state.inventory),
    conditions: state?.conditions ?? [],
    memoriesRecovered: state?.memoriesRecovered ?? 0,
    veiled: visibility.veiled,
  }
}

/** Solo los mundos que cuentan usos los apuntan; en los demas queda vacio y la ficha dice lo de siempre. */
function usesLeft(abilities: readonly Ability[] | undefined, state: CharacterState | undefined, session: string | null | undefined): Record<string, number> {
  if (!session || !state?.custom) return {}
  const left: Record<string, number> = {}
  for (const ability of abilities ?? []) {
    const spent = typeof ability.uses === 'number' ? usesSpent(state.custom, session, ability.id) : 0
    if (spent > 0) left[ability.id] = Math.max(0, ability.uses! - spent)
  }
  return left
}

/** Texto de uso de una capacidad, como lo pinta apps/sheets. */
export function abilityUsage(ability: Ability, left?: number | undefined): string | null {
  if (typeof ability.uses === 'number' && left !== undefined) return t('table.sheet.usesLeft', { left, uses: ability.uses })
  if (ability.uses === null) return t('table.sheet.atWill')
  if (ability.uses === undefined) return null
  return t('table.sheet.usesPer', { uses: ability.uses, per: ability.per ?? t('table.sheet.rest') })
}

/**
 * El tramo de Fortuna en el idioma de la interfaz. El estado guarda el texto
 * en español del ruleset; con su clave se traduce, y uno que no es de ningun
 * ruleset (la tabla propia de un pack) se deja como vino.
 */
export function fortuneTierText(tier: string): string {
  const key = fortuneTierKey(tier)
  return key ? t(`fortune.${key}` as MessageKey) : tier
}

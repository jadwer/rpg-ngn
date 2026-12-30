import { t } from '@rpg-ngn/i18n'
import type { TurnProgress, TurnSummary } from './turn.js'

/**
 * La mesa vista como personas, no como una linea de texto (docs/14, punto 7;
 * docs/16, estados 3 a 6): quien ya respondio, quien esta tecleando, quien
 * piensa, quien tuvo que irse y quien narra en voz alta. Y la cuenta atras
 * cancelable del cierre (docs/18, D-UX-3), que corre en todos los
 * dispositivos desde el mismo instante porque lo pone la API.
 */

export interface SeatMember {
  id: string | number
  /** La cuenta detras del asiento: para bloquear desde el panel de Jugadores. */
  userId?: string | number | null | undefined
  role: 'host' | 'player'
  characterId: string | null
  userName: string | null
  present?: boolean | undefined
}

/** Un aviso de la API: alguien narra, escribe o puso el turno en espera. */
export interface SeatPresence {
  memberId: number
  characterId: string | null
}

export type SeatState = 'ready' | 'writing' | 'thinking' | 'away' | 'narrating' | 'watching'

export interface Seat {
  memberId: string
  userId: string | null
  characterId: string | null
  /** Nombre del personaje si tiene, si no el de la persona. */
  name: string
  role: 'host' | 'player'
  state: SeatState
  mine: boolean
}

// Getters: se leen en el idioma vigente cada vez (i18n).
export const SEAT_LABELS: Record<SeatState, string> = {
  get ready() { return t('table.seat.ready') },
  get writing() { return t('table.seat.writing') },
  get thinking() { return t('table.seat.thinking') },
  get away() { return t('table.seat.away') },
  get narrating() { return t('table.seat.narrating') },
  get watching() { return t('table.seat.watching') },
}

interface SeatsInput {
  members: readonly SeatMember[]
  turn: TurnSummary | null
  typing: readonly SeatPresence[]
  narrators: readonly SeatPresence[]
  /** Quien tuvo que irse segun el estado en vivo; `members[].present` solo se refresca con las propias acciones. */
  away?: readonly SeatPresence[] | undefined
  viewerMemberId: string | number
  nameOf: (characterId: string) => string
}

/**
 * Un asiento por miembro, con su estado. El orden es el de la mesa. Sin
 * turno abierto nadie "piensa": los que tienen personaje quedan en `ready`
 * (estan sentados) y los que no, en `watching`.
 */
export function seats({ members, turn, typing, narrators, away = [], viewerMemberId, nameOf }: SeatsInput): Seat[] {
  const responded = new Set(turn?.responded ?? [])
  const required = new Set(turn?.required ?? [])
  const typingIds = new Set(typing.map((t) => String(t.memberId)))
  const narratingIds = new Set(narrators.map((n) => String(n.memberId)))
  const awayIds = new Set(away.map((a) => String(a.memberId)))
  const open = turn?.status === 'open'

  return members.map((m) => {
    const memberId = String(m.id)
    let state: SeatState
    if (m.present === false || awayIds.has(memberId)) state = 'away'
    else if (narratingIds.has(memberId)) state = 'narrating'
    else if (!m.characterId) state = 'watching'
    else if (open && responded.has(m.characterId)) state = 'ready'
    else if (open && typingIds.has(memberId)) state = 'writing'
    else if (open && required.has(m.characterId)) state = 'thinking'
    else state = 'ready'
    return {
      memberId,
      userId: m.userId != null ? String(m.userId) : null,
      characterId: m.characterId,
      name: m.characterId ? nameOf(m.characterId) : (m.userName ?? 'Alguien'),
      role: m.role,
      state,
      mine: memberId === String(viewerMemberId),
    }
  })
}

/** Resumen corto para la barra: "2 de 4 listos", "todos listos", o quien escribe. */
export function seatsSummary(list: readonly Seat[]): string {
  const playing = list.filter((s) => s.characterId && s.state !== 'away')
  if (playing.length === 0) return t('table.seat.nobody')
  const ready = playing.filter((s) => s.state === 'ready').length
  const writing = playing.filter((s) => s.state === 'writing')
  if (writing.length === 1) return t('table.seat.oneWriting', { name: writing[0]!.name })
  if (writing.length > 1) return t('table.seat.manyWriting', { count: writing.length })
  if (ready === playing.length) return t('table.seat.allReady')
  return t('table.seat.someReady', { ready, total: playing.length })
}

/** Segundos que se cuentan antes de cerrar solo, si la mesa no eligio otros (docs/18, D-UX-3). */
export const COUNTDOWN_SECONDS = 3

/** Lo que el anfitrion puede elegir (Gabino, 27-09: diez segundos se hacian largos). 0 es cerrar al completarse. */
export const COUNTDOWN_OPTIONS: readonly number[] = [0, 3, 5, 10, 15]

/** Por que no se puede elegir la cuenta atras: la fija el plan gratuito del anfitrion. */
export function countdownFixedHint(seconds: number): string {
  return t('table.countdown.freeFixed', { seconds })
}

/** La cuenta atras de la mesa (`settings.countdown`); la de por omision si no eligio o si el valor no vale. */
export function countdownSecondsOf(settings: Record<string, unknown> | null | undefined): number {
  const value = settings?.['countdown']
  return typeof value === 'number' && COUNTDOWN_OPTIONS.includes(value) ? value : COUNTDOWN_SECONDS
}

export function withCountdown(settings: Record<string, unknown> | null | undefined, seconds: number): Record<string, unknown> {
  return { ...(settings ?? {}), countdown: seconds }
}

/** "Sin espera" o "5 s", para el selector. */
export function countdownLabel(seconds: number): string {
  return seconds === 0 ? t('table.countdown.none') : t('table.countdown.seconds', { seconds })
}

export function countdownHint(seconds: number): string {
  return seconds === 0
    ? t('table.countdown.hintNone')
    : t('table.countdown.hint', { seconds })
}

export interface Countdown {
  /** Hay cuenta atras en marcha (turno abierto, completo y sin espera). */
  active: boolean
  /** Segundos que faltan, redondeados hacia arriba; 0 cuando toca cerrar. */
  remaining: number
  /** Alguien la cancelo: se cierra a mano. */
  held: boolean
  heldByName: string | null
  /** Quien esta corrigiendo su respuesta: la mesa lo espera y sigue sola. */
  correcting: string[]
  /** Uno de los que corrigen es quien mira. */
  mine: boolean
  /** Alguien pidio un momento a mano: se puede reanudar. Una correccion no se reanuda desde otro asiento. */
  resumable: boolean
}

export interface CountdownTurn extends TurnSummary {
  completedAt?: string | null | undefined
  held?: boolean | undefined
  heldBy?: { characterId: string | null; name: string | null } | null | undefined
  correcting?: ReadonlyArray<{ characterId: string | null; name: string | null }> | undefined
}

export interface CountdownInput {
  turn: CountdownTurn | null
  progress: TurnProgress
  /**
   * Cuando este cliente vio el turno completo (ms de su propio reloj), o
   * null. Se cuenta desde ahi y no desde `completedAt` para que un reloj
   * desviado no cierre antes de tiempo; `completedAt` sirve para saber que
   * el turno se completo (y se vuelve a completar si alguien reescribe).
   */
  startedAt: number | null
  now: number
  seconds?: number
  nameOf?: (characterId: string) => string
  /** El personaje de quien mira, para hablarle de tu cuando es quien corrige. */
  own?: string | null | undefined
}

/**
 * Estado de la cuenta atras. Corre solo cuando el turno esta abierto, no
 * falta nadie y nadie la puso en espera. Varios clientes llegan a cero casi
 * a la vez: el primero cierra y los demas reciben conflicto y refrescan.
 */
export function countdown({ turn, progress, startedAt, now, seconds = COUNTDOWN_SECONDS, nameOf, own }: CountdownInput): Countdown {
  const none: Countdown = { active: false, remaining: seconds, held: false, heldByName: null, correcting: [], mine: false, resumable: false }
  if (!turn || turn.status !== 'open') return none
  const who = (p: { characterId: string | null; name: string | null }) => (p.characterId && nameOf ? nameOf(p.characterId) : p.name)
  const correcting = (turn.correcting ?? []).map(who).filter((name): name is string => Boolean(name))
  const heldByName = turn.held && turn.heldBy ? who(turn.heldBy) : null
  // `held` llega tambien por una correccion: a mano solo si no hay ninguna o se sabe quien pidio el momento.
  const resumable = turn.held === true && (turn.heldBy != null || !turn.correcting?.length)
  const waiting = { ...none, held: resumable, heldByName, correcting, mine: own != null && (turn.correcting ?? []).some((p) => p.characterId === own), resumable }
  if (!progress.complete || !turn.completedAt || startedAt === null) return waiting
  if (turn.held) return { ...waiting, held: true }
  // El GM fallo y el turno se reabrio completo: se vuelve a cerrar a mano. Contar otra vez dejaba la pantalla en 0 para siempre.
  if (turn.error) return waiting
  const elapsed = Math.max(0, (now - startedAt) / 1000)
  return { active: true, remaining: Math.max(0, Math.ceil(seconds - elapsed)), held: false, heldByName: null, correcting: [], mine: false, resumable: false }
}

/** "Ana está corrigiendo su respuesta": quien, nunca que. Vacio si nadie corrige. */
export function correctingLine(state: Countdown): string {
  if (state.correcting.length === 0) return ''
  if (state.mine) return t('table.countdown.correctingMine')
  return state.correcting.length === 1 ? t('table.countdown.correcting', { name: state.correcting[0]! }) : t('table.countdown.correctingMany', { names: state.correcting.join(', ') })
}

/** La frase de la cuenta atras, con el boton al lado: "El director narra en 7 s". */
export function countdownLine(state: Countdown): string {
  if (state.correcting.length) return correctingLine(state)
  if (state.held) return state.heldByName ? t('table.countdown.heldBy', { name: state.heldByName }) : t('table.countdown.held')
  if (!state.active) return ''
  return state.remaining <= 0 ? t('table.countdown.narratingNow') : t('table.countdown.narratingIn', { seconds: state.remaining })
}

/**
 * La espera como ficcion (docs/16, "el destino se prepara"): entre 5 y 25
 * segundos por turno que hoy son un indicador tecnico. Una frase por turno,
 * estable mientras dura la espera, y otra cada tanto para que no parezca
 * congelada.
 */
const WAITING_KEYS = ['table.waiting.p0', 'table.waiting.p1', 'table.waiting.p2', 'table.waiting.p3', 'table.waiting.p4', 'table.waiting.p5'] as const

/** Las frases de espera en el idioma vigente (i18n). */
export function waitingPhrases(): string[] {
  return WAITING_KEYS.map((k) => t(k))
}

/** Frase de espera para este turno y este momento; cambia cada `everyMs`. */
export function waitingPhrase(turnNumber: number, now: number, everyMs = 6000): string {
  const step = Math.floor(now / everyMs)
  return t(WAITING_KEYS[(turnNumber * 7 + step) % WAITING_KEYS.length]!)
}

/**
 * El borrador de la respuesta, para que recargar o cambiar de app no borre lo
 * escrito. Uno por cuenta y mesa, atado a su turno: en un turno posterior ya
 * no sirve y se tira al leerlo. Se borra al enviar y al cerrar sesion.
 *
 * Todo va en try/catch: sin almacen (Safari en privado, disco lleno) se
 * escribe y se envia igual, solo que recargar pierde el texto.
 */
export interface DraftPlace {
  userId: string
  tableId: string
}

const PREFIX = 'rpg.web.draft.'
const keyOf = ({ userId, tableId }: DraftPlace) => `${PREFIX}${userId}.${tableId}`

export function saveDraft(place: DraftPlace, turnId: number, text: string): void {
  try {
    if (text.trim() === '') window.localStorage.removeItem(keyOf(place))
    else window.localStorage.setItem(keyOf(place), JSON.stringify({ turnId, text }))
  } catch {
    // Sin almacen el borrador dura lo que la pagina.
  }
}

/** Lo escrito para ese turno; vacio si no hay. Lo de otro turno se borra. */
export function readDraft(place: DraftPlace, turnId: number): string {
  try {
    const raw = window.localStorage.getItem(keyOf(place))
    if (raw === null) return ''
    const draft = parse(raw)
    if (draft && draft.turnId === turnId) return draft.text
    window.localStorage.removeItem(keyOf(place))
  } catch {
    // Igual que arriba.
  }
  return ''
}

export function dropDraft(place: DraftPlace): void {
  try {
    window.localStorage.removeItem(keyOf(place))
  } catch {
    // Igual que arriba.
  }
}

/** Al cerrar sesion: los de esa cuenta, en todas sus mesas. */
export function dropDraftsOf(userId: string): void {
  try {
    const own = Array.from({ length: window.localStorage.length }, (_, i) => window.localStorage.key(i)).filter((k): k is string => k !== null && k.startsWith(`${PREFIX}${userId}.`))
    for (const key of own) window.localStorage.removeItem(key)
  } catch {
    // Igual que arriba.
  }
}

function parse(raw: string): { turnId: number; text: string } | null {
  try {
    const value = JSON.parse(raw) as { turnId?: unknown; text?: unknown } | null
    return typeof value?.turnId === 'number' && typeof value.text === 'string' ? { turnId: value.turnId, text: value.text } : null
  } catch {
    return null
  }
}

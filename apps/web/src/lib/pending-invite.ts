/**
 * La invitacion de quien crea su cuenta y todavia debe confirmar el correo.
 * El enlace del correo abre otra pestaña que no sabe de donde venia la
 * persona; con esto le ofrece volver a la mesa. Dura un dia y se borra al
 * entrar a la mesa. En otro navegador no existe: ahi se le pide abrir de
 * nuevo la invitacion.
 */
const KEY = 'rpg.web.pending-invite'
const DAY = 24 * 60 * 60 * 1000
const INVITE = /^\/unirse\/[A-Za-z0-9]+$/

/** Guarda el destino solo si es una invitacion. */
export function rememberInvite(path: string): void {
  if (!INVITE.test(path)) return
  try {
    window.localStorage.setItem(KEY, JSON.stringify({ path, at: Date.now() }))
  } catch {
    // Sin almacen queda la otra pestaña, que conserva el destino.
  }
}

export function pendingInvite(): string | null {
  try {
    const saved = JSON.parse(window.localStorage.getItem(KEY) ?? 'null') as { path?: unknown; at?: unknown } | null
    if (typeof saved?.path === 'string' && INVITE.test(saved.path) && typeof saved.at === 'number' && Date.now() - saved.at < DAY) return saved.path
    window.localStorage.removeItem(KEY)
  } catch {
    // Igual que arriba.
  }
  return null
}

export function forgetInvite(): void {
  try {
    window.localStorage.removeItem(KEY)
  } catch {
    // Igual que arriba.
  }
}

import { ApiError } from './errors.js'
import { tFor, type MessageKey } from '@rpg-ngn/i18n'
import type { HttpOptions, HttpResult, RequestOptions } from './http.js'
import { messagesIn, query } from './http.js'
import type { AuthUser, LoginResult } from './types.js'

/**
 * Cuenta del jugador (entrega 5b): registro en modo token (atomo/auth),
 * perfil (atomo/user), cambio de contraseña, recuperacion por correo y el
 * lookup por correo exacto para invitar desde cualquier cuenta.
 */

export interface RegisterInput {
  name: string
  email: string
  password: string
  passwordConfirmation: string
  /** La casilla "tengo 18 años o más"; la API la exige (`atomo-auth.legal.min_age`). */
  ageConfirmed: boolean
}

/**
 * Con verificacion de correo apagada (`ATOMO_REQUIRE_EMAIL_VERIFICATION=false`)
 * el registro devuelve el token y se entra directo; con ella encendida no hay
 * token hasta verificar y el login responde 401 mientras tanto, igual que con
 * la contraseña mal escrita (`needsConfirmedEmail` dice si hay que avisarlo).
 */
export type RegisterResult = ({ kind: 'token' } & LoginResult) | { kind: 'verify'; message: string }

/** Estado de un reporte de soporte; `waiting_user` es que el equipo espera respuesta. */
export type SupportStatus = 'open' | 'in_progress' | 'waiting_user' | 'resolved'

/** Un reporte en la lista "Mis reportes", sin la conversacion. */
export interface SupportTicketSummary {
  id: number
  subject: string
  status: SupportStatus
  priority: string
  /** Lo que el reporte señala (mesa, turno o pago); null si es general. */
  about: { type: 'table' | 'turn' | 'payment'; id: string; label: string | null; url: null } | null
  lastMessageAt: string | null
  resolvedAt: string | null
  createdAt: string | null
}

export interface SupportMessage {
  id: number
  body: string
  internal: boolean
  /** true si lo escribio el equipo; el autor no se expone. */
  fromTeam: boolean
  author: null
  createdAt: string | null
}

export interface SupportTicket extends SupportTicketSummary {
  messages: SupportMessage[]
}

export interface NewSupportTicket {
  subject?: string
  message: string
  about?: { type: 'table' | 'turn' | 'payment'; id: string }
  context?: Record<string, string>
}

export interface AccountApi {
  register(input: RegisterInput, deviceName: string): Promise<RegisterResult>
  /** Cambia el nombre visible (`PATCH /api/v1/profile`). */
  /** Cambiar el correo lo deja sin verificar; `emailVerified` dice como quedo. */
  updateProfile(input: { name?: string; email?: string; locale?: string | null }): Promise<AuthUser & { emailVerified: boolean }>
  /** `PATCH /api/v1/profile/password`; 422 si la actual no coincide. */
  changePassword(currentPassword: string, password: string, passwordConfirmation: string): Promise<void>
  /** Pide el correo de recuperacion; la API responde igual exista o no la cuenta. Devuelve el mensaje. */
  forgotPassword(email: string): Promise<string>
  /**
   * Cambia la contraseña con el token que llego por correo
   * (`POST /api/auth/reset-password`). El token y el correo vienen en el
   * enlace; 422 si el token caduco (60 minutos) o la contraseña no coincide.
   */
  resetPassword(input: { token: string; email: string; password: string; passwordConfirmation: string }): Promise<string>
  /** Si la API pide confirmar el correo para entrar (`GET /api/v1/sign-in`); una API vieja sin la ruta es que no. */
  needsConfirmedEmail(): Promise<boolean>
  /** Vuelve a mandar el enlace para confirmar el correo (`POST /api/auth/email/verification-notification`). */
  resendVerification(): Promise<string>
  /**
   * Confirma el correo con la consulta del enlace (`id`, `hash`, `expires`,
   * `signature`). 403 si el enlace esta alterado o caduco.
   */
  verifyEmail(link: { id: string; hash: string; expires: string; signature: string }): Promise<string>
  /** La llave publica VAPID para suscribir el navegador a push; null si el servidor no tiene push. */
  pushConfig(): Promise<{ vapidPublicKey: string | null }>
  /** Registra este dispositivo para recibir avisos (navegador o telefono). */
  registerPush(input: { kind: 'webpush' | 'expo'; token: string; p256dh?: string; auth?: string; device?: string }): Promise<void>
  /** Deja de avisar a este dispositivo. */
  unregisterPush(token: string): Promise<void>
  /** Cuenta con ese correo exacto (`GET /api/v1/users/lookup`); null si no existe. Cualquier cuenta puede usarlo. */
  lookupUser(email: string): Promise<AuthUser | null>
  /** Que pasaria al borrar la cuenta: si se puede y que mesas propias lo impiden. */
  deletionPreview(): Promise<{ canDelete: boolean; ownedTables: Array<{ id: string; name: string; played: boolean }> }>
  /**
   * Borra la propia cuenta, de verdad y sin vuelta atras. Pide la contraseña
   * (422 si no coincide) y falla con 409 mientras la persona sea anfitriona de
   * alguna mesa. Lo que escribio en las partidas se conserva sin su nombre.
   */
  deleteAccount(password: string): Promise<string>
  /** Los reportes de soporte propios, el mas reciente primero. */
  supportTickets(): Promise<SupportTicketSummary[]>
  /** Un reporte con su conversacion. */
  supportTicket(id: number | string): Promise<SupportTicket>
  /** Abre un reporte; 422 si `about` no es del usuario, 429 si abrio demasiados en la ultima hora. */
  createSupportTicket(input: NewSupportTicket): Promise<SupportTicket>
  /** Responde en el reporte; si estaba resuelto, lo reabre. */
  replySupportTicket(id: number | string, body: string): Promise<SupportTicket>
}

type Request = <T = unknown>(path: string, init?: RequestOptions) => Promise<HttpResult<T>>

interface RawUser {
  id: number | string
  name: string
  email: string
}

export function accountApi(request: Request, locale?: HttpOptions['locale']): AccountApi {
  const t = (key: MessageKey) => tFor(messagesIn(locale))(key)
  return {
    async register(input, deviceName) {
      const { data } = await request<{ message?: string; token?: string; expires_at?: string | null; email_verified?: boolean; user?: RawUser }>('/api/auth/register', {
        method: 'POST',
        anonymous: true,
        body: { name: input.name.trim(), email: input.email.trim(), password: input.password, password_confirmation: input.passwordConfirmation, age_confirmed: input.ageConfirmed, device_name: deviceName },
      })
      if (data.token && data.user) {
        return { kind: 'token', token: data.token, expiresAt: data.expires_at ?? null, user: userFrom(data.user) }
      }
      return { kind: 'verify', message: data.message ?? t('apiMessages.cuentaCreada') }
    },

    async updateProfile(input) {
      const body: Record<string, string | null> = {}
      if (input.name !== undefined) body['name'] = input.name.trim()
      if (input.email !== undefined) body['email'] = input.email.trim()
      if (input.locale !== undefined) body['locale'] = input.locale
      const { data } = await request<{ data: { id: string; attributes: { name: string; email: string; emailVerified?: boolean } } }>('/api/v1/profile', { method: 'PATCH', body })
      const attributes = data.data.attributes
      return { id: String(data.data.id), name: attributes.name, email: attributes.email, emailVerified: attributes.emailVerified ?? true }
    },

    async changePassword(currentPassword, password, passwordConfirmation) {
      await request('/api/v1/profile/password', { method: 'PATCH', body: { current_password: currentPassword, password, password_confirmation: passwordConfirmation } })
    },

    async forgotPassword(email) {
      const { data } = await request<{ message?: string }>('/api/auth/forgot-password', { method: 'POST', anonymous: true, body: { email: email.trim() } })
      return data?.message ?? t('apiMessages.enlaceSiHayCuenta')
    },

    async resetPassword(input) {
      const { data } = await request<{ message?: string }>('/api/auth/reset-password', {
        method: 'POST',
        anonymous: true,
        body: { token: input.token, email: input.email.trim(), password: input.password, password_confirmation: input.passwordConfirmation },
      })
      return data?.message ?? t('apiMessages.claveCambiada')
    },

    async needsConfirmedEmail() {
      try {
        const { data } = await request<{ data?: { emailVerification?: boolean } }>('/api/v1/sign-in', { anonymous: true })
        return data?.data?.emailVerification === true
      } catch {
        return false
      }
    },

    async resendVerification() {
      const { data } = await request<{ message?: string }>('/api/auth/email/verification-notification', { method: 'POST' })
      return data?.message ?? t('apiMessages.enlaceReenviado')
    },

    async verifyEmail(link) {
      const path = `/api/auth/email/verify/${encodeURIComponent(link.id)}/${encodeURIComponent(link.hash)}?expires=${encodeURIComponent(link.expires)}&signature=${encodeURIComponent(link.signature)}`
      const { data } = await request<{ message?: string }>(path, { anonymous: true })
      return data?.message ?? t('apiMessages.correoConfirmado')
    },

    async pushConfig() {
      const { data } = await request<{ data: { vapidPublicKey: string | null } }>('/api/v1/push/config')
      return data.data
    },

    async registerPush(input) {
      await request('/api/v1/push/subscriptions', { method: 'POST', body: input })
    },

    async unregisterPush(token) {
      await request('/api/v1/push/subscriptions', { method: 'DELETE', body: { token } })
    },

    async deletionPreview() {
      const { data } = await request<{ data: { canDelete: boolean; ownedTables: Array<{ id: string; name: string; played: boolean }> } }>('/api/v1/profile/deletion')
      return data.data
    },

    async deleteAccount(password) {
      const { data } = await request<{ meta?: { message?: string } }>('/api/v1/profile', { method: 'DELETE', body: { password } })
      return data?.meta?.message ?? t('apiMessages.cuentaBorrada')
    },

    async supportTickets() {
      const { data } = await request<{ data: SupportTicketSummary[] }>('/api/v1/support/tickets')
      return data.data
    },

    async supportTicket(id) {
      const { data } = await request<{ data: SupportTicket }>(`/api/v1/support/tickets/${encodeURIComponent(String(id))}`)
      return data.data
    },

    async createSupportTicket(input) {
      const body: NewSupportTicket = { message: input.message.trim() }
      const subject = input.subject?.trim()
      if (subject) body.subject = subject
      if (input.about) body.about = input.about
      if (input.context) body.context = input.context
      const { data } = await request<{ data: SupportTicket }>('/api/v1/support/tickets', { method: 'POST', body })
      return data.data
    },

    async replySupportTicket(id, body) {
      const { data } = await request<{ data: SupportTicket }>(`/api/v1/support/tickets/${encodeURIComponent(String(id))}/messages`, { method: 'POST', body: { body: body.trim() } })
      return data.data
    },

    async lookupUser(email) {
      try {
        const { data } = await request<{ data: RawUser }>(`/api/v1/users/lookup${query({ email: email.trim() })}`)
        return userFrom(data.data)
      } catch (caught) {
        if (caught instanceof ApiError && caught.status === 404) return null
        throw caught
      }
    },
  }
}

function userFrom(raw: RawUser): AuthUser {
  return { id: String(raw.id), name: raw.name, email: raw.email }
}

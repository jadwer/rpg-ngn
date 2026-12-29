import { pickLanguage, tFor, type Language } from '@rpg-ngn/i18n'
import { ApiError, createApiClient, NetworkError, type ApiClient } from '@rpg-ngn/api-client'
import type { NextRequest } from 'next/server'
import { NextResponse } from 'next/server'
import { isIP } from 'node:net'

/**
 * Lado servidor de la web (entrega 5b): el token de Sanctum vive en una
 * cookie httpOnly que el navegador no puede leer, y los route handlers de
 * `/api/*` la convierten en `Authorization: Bearer` al reenviar a la API
 * (`API_PROXY_TARGET`). El navegador nunca ve el token.
 *
 * CSRF: la cookie es SameSite=Lax, asi que un sitio ajeno no la manda en
 * POST; ademas toda peticion que cambie estado debe traer la cabecera
 * `X-Requested-With: rpg-ngn-web`, que un formulario HTML no puede poner y
 * que en un fetch de otro origen dispara un preflight que Next no autoriza.
 */

export const SESSION_COOKIE = 'rpg_session'
export const CSRF_HEADER = 'x-requested-with'
export const CSRF_VALUE = 'rpg-ngn-web'
export const DEVICE_NAME = 'web-rpg-ngn'

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS'])

/** A donde reenvia Next. Sin barra final; por defecto la API local en 8010. */
export function apiTarget(): string {
  return (process.env['API_PROXY_TARGET'] ?? 'http://127.0.0.1:8010').replace(/\/+$/, '')
}

export function isSecure(request: NextRequest): boolean {
  const forwarded = request.headers.get('x-forwarded-proto')
  return (forwarded ?? request.nextUrl.protocol.replace(':', '')) === 'https'
}

export function readSessionToken(request: NextRequest): string | null {
  const value = request.cookies.get(SESSION_COOKIE)?.value
  return value && value.length > 0 ? value : null
}

export function setSessionCookie(response: NextResponse, request: NextRequest, token: string, expiresAt: string | null): void {
  const expiry = expiresAt ? new Date(expiresAt) : null
  const maxAge = expiry && !Number.isNaN(expiry.getTime()) ? Math.max(60, Math.floor((expiry.getTime() - Date.now()) / 1000)) : 60 * 60 * 24 * 30
  response.cookies.set({ name: SESSION_COOKIE, value: token, httpOnly: true, sameSite: 'lax', secure: isSecure(request), path: '/', maxAge })
}

export function clearSessionCookie(response: NextResponse, request: NextRequest): void {
  response.cookies.set({ name: SESSION_COOKIE, value: '', httpOnly: true, sameSite: 'lax', secure: isSecure(request), path: '/', maxAge: 0 })
}

export function csrfOk(request: NextRequest): boolean {
  return SAFE_METHODS.has(request.method) || request.headers.get(CSRF_HEADER) === CSRF_VALUE
}

/**
 * Las cabeceras con la IP del jugador para la API, firmadas con el secreto
 * compartido (`IdentifyVisitor` de Atomo, 0.15.0). La IP sale de `X-Real-IP`,
 * que escribe nginx. Sin secreto o sin IP valida no se manda ninguna.
 */
export function visitorHeaders(request: NextRequest): Record<string, string> {
  const secret = process.env['ATOMO_STOREFRONT_SECRET'] ?? ''
  const ip = request.headers.get('x-real-ip')?.trim() ?? ''
  return secret.length >= 32 && isIP(ip) !== 0 ? { 'x-atomo-store-key': secret, 'x-atomo-visitor-ip': ip } : {}
}

/** Los avisos propios de la web, en el idioma de quien pide (nunca el global: aqui se atiende a muchos a la vez). */
export function messagesFor(request: NextRequest) {
  return tFor(languageOf(request))
}

function languageOf(request: NextRequest): Language {
  return pickLanguage([request.headers.get('x-locale'), request.headers.get('accept-language')])
}

/** La direccion interna y la causa van al registro del servidor, no a la pantalla. */
function unreachable(request: NextRequest, cause: unknown): NextResponse {
  console.error(`sin conexion con la API (${apiTarget()}): ${cause instanceof Error ? cause.message : String(cause)}`)
  return NextResponse.json({ error: messagesFor(request)('apiMessages.servidorSinRespuesta') }, { status: 502 })
}

/** El cliente de la API para `/auth/*`, con el idioma y la IP de quien pide. */
export function serverClient(request: NextRequest, token: string | null = null): ApiClient {
  const visitor = visitorHeaders(request)
  return createApiClient({
    baseUrl: apiTarget(),
    tokenProvider: () => token,
    locale: () => languageOf(request),
    fetch: (url, init) => fetch(url, { ...init, headers: { ...init?.headers, ...visitor } } as RequestInit),
  })
}

/** Cabeceras que viajan tal cual del navegador a la API. */
// x-locale: el idioma que eligio la persona (i18n); sin el, la API solo veria el del navegador.
const FORWARDED = ['accept', 'content-type', 'idempotency-key', 'accept-language', 'x-locale']

/**
 * Reenvia una peticion a la API con el token de la cookie (si hay) como
 * Bearer. Si el navegador ya trae su propio `Authorization` (modo API
 * directa no pasa por aqui, pero un cliente externo si podria), se respeta.
 */
export async function forwardToApi(request: NextRequest, path: string): Promise<NextResponse> {
  const headers = new Headers()
  for (const name of FORWARDED) {
    const value = request.headers.get(name)
    if (value) headers.set(name, value)
  }
  if (!headers.has('accept')) headers.set('accept', 'application/json')

  const own = request.headers.get('authorization')
  const token = readSessionToken(request)
  if (own) headers.set('authorization', own)
  else if (token) headers.set('authorization', `Bearer ${token}`)

  for (const [name, value] of Object.entries(visitorHeaders(request))) headers.set(name, value)

  // Bytes, no texto: `text()` reinterpretaba el cuerpo como UTF-8 y rompia
  // cualquier subida binaria (E2 del VAM del 19-09; la entrega 8 sube zips).
  const body = SAFE_METHODS.has(request.method) ? null : await request.arrayBuffer()
  const url = `${apiTarget()}${path}${request.nextUrl.search}`

  let upstream: Response
  try {
    upstream = await fetch(url, { method: request.method, headers, body: body && body.byteLength > 0 ? body : null, redirect: 'manual', cache: 'no-store' })
  } catch (error) {
    return unreachable(request, error)
  }

  const type = upstream.headers.get('content-type')

  // El cuerpo se reenvia como bytes, no como texto: `text()` reinterpreta el
  // binario como UTF-8 y corrompe lo que no lo sea (un retrato de pack
  // llegaba al doble de tamaño y el navegador no lo pintaba).
  const bytes = await upstream.arrayBuffer()
  const response = new NextResponse(bytes, { status: upstream.status })
  if (type) response.headers.set('content-type', type)

  // Las imagenes del pack cambian cuando cambia el pack, no entre
  // peticiones; el resto son datos de la mesa y no se cachean.
  const cacheable = type?.startsWith('image/') ?? false
  response.headers.set('cache-control', cacheable ? (upstream.headers.get('cache-control') ?? 'public, max-age=86400') : 'no-store')
  return response
}

/** Un fallo de la API, contestado igual desde la web. Aqui y no en una ruta: Next solo admite metodos HTTP en `route.ts`. */
export function failure(request: NextRequest, caught: unknown): NextResponse {
  if (caught instanceof NetworkError) return unreachable(request, caught.cause)
  if (caught instanceof ApiError) {
    const status = caught.status > 0 ? caught.status : 502
    const body = caught.body && typeof caught.body === 'object' ? (caught.body as Record<string, unknown>) : {}
    return NextResponse.json({ ...body, error: caught.message }, { status })
  }
  console.error('fallo inesperado en /auth', caught)
  return NextResponse.json({ error: messagesFor(request)('apiMessages.desconocido') }, { status: 500 })
}

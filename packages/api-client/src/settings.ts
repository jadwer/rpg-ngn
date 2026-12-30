import type { PackSheets } from '@rpg-ngn/engine-contract'

export type { PackSheets }
import { query, type HttpResult, type RequestOptions } from './http.js'

/**
 * Ajustes de la mesa (entrega 5b): el GM se elige entre los presets del
 * servidor (`settings.provider = {preset, model?}`); las credenciales nunca
 * salen del .env de la API. El probe llama al engine con el preset elegido
 * antes de guardarlo. BYOK con clave propia por mesa queda para la entrega 7.
 */

export interface GmPreset {
  /** scripted, anthropic, openai, deepseek u ollama. */
  name: string
  /** Kind del contrato del engine: scripted, anthropic u openai (compatible). */
  kind: string
  /** Modelo por defecto del preset; null para scripted. */
  model: string | null
  /** true si el servidor tiene la clave o la URL que el preset necesita. */
  configured: boolean
  /** El que usa una mesa sin proveedor propio (GM_PROVIDER). */
  default: boolean
}

export interface GmProviderChoice {
  preset: string
  /** Modelo distinto al del preset; null para el del servidor. */
  model: string | null
}

export interface GmProbeResult {
  ok: boolean
  preset: string
  provider: string
  model: string | null
  message: string
}

/**
 * Clave propia del usuario (BYOK). La credencial nunca vuelve del servidor:
 * de ella solo llega `hint`, las ultimas cuatro letras, para reconocerla.
 */
export interface OwnKey {
  /** anthropic, openai o deepseek. */
  preset: string
  configured: boolean
  /** Ultimas cuatro letras de la clave guardada; null si no hay. */
  hint: string | null
  /** Modelo propio, si eligio uno distinto al del preset. */
  model: string | null
  verifiedAt: string | null
  /** El proveedor la rechazo jugando: `auth` o `credit` (sin saldo). Las mesas siguen con los turnos. Las API de antes no lo mandan. */
  failure?: string | null | undefined
}

/** Un pack que el servidor puede jugar; se elige al crear la mesa. */
/** La ficha de un mundo en el catalogo (bloque `catalog` de su pack.json). */
export interface WorldCatalog {
  genre: string
  tags: string[]
  players: { min: number; max: number }
  duration: 'corta' | 'media' | 'larga'
  hours: string | null
  format: 'campaña' | 'aventura' | 'one-shot'
  /** Vocabulario del catalogo (docs/26, H8); ausente en mundos que aun no lo declaran. */
  sessionLength?: 'corta' | 'media' | 'larga'
  genres?: string[]
  style?: 'historia' | 'mision' | 'libre'
  contentWarnings?: string[]
  synopsis: string
  /** Archivo de `art/`; se pinta con `packArtUrl`. */
  cover: string
  gallery: string[]
  author: string
  provenance: 'original' | 'licensed' | 'user-provided'
}

/** Estado de una tarjeta del catalogo para quien mira (docs/24 seccion 3). */
export type WorldState = 'gratis' | 'tuyo' | 'camino' | 'pase' | 'venta' | 'comunidad'

/** Un mundo en Explorar mundos. */
export interface CatalogWorldCard {
  id: string
  version: string
  name: string
  tagline: string | null
  system: string | null
  characters: number
  sessions: number
  origin: 'oficial' | 'comunidad'
  catalog: WorldCatalog
  /** Idiomas en que se juega (i18n), el suyo primero. */
  languages?: string[]
  state: WorldState
  /** De donde salio si es tuyo: gratis, desbloqueo, pase, compra, creador o comunidad. */
  source: string | null
  /** En venta (3d): precio en USD y lo que se cobra hoy en pesos; null sin tipo de cambio. */
  price: { amount: number; currency: string; charge?: { amount: number; currency: string } | null } | null
  featured: boolean
  /** Estrellas (docs/26, H6): promedio bayesiano y cuantas valoraciones; null si nadie lo ha valorado. */
  rating?: { average: number; count: number } | null
  /** Solo en los de la comunidad: el id numerico para añadirlo a mis mundos. */
  packId?: number
  /** Camino de temporada (3b): capitulos que faltan y el umbral. */
  path?: { threshold: number; have: number } | null
}

export interface CatalogWorldDetail extends CatalogWorldCard {
  playable: Array<{ id: string; name: string; role: string; portrait: string | null }>
  maps: Array<{ id: string; name: string; image: string }>
}

/** El camino de la temporada en curso (E9 3b); con cuenta, con tus capitulos. */
export interface SeasonPath {
  code: string
  name: string
  endsAt: string
  chapters: number
  worlds: Array<{ packId: string; threshold: number; unlocked: boolean }>
}

/** Un puesto del camino del pase de descubridor. */
export interface PassReward {
  position: number
  threshold: number
  /** `item`: premio menor de la coleccion; `world`: una historia; `soon`: historia por anunciar. */
  kind: 'item' | 'world' | 'soon'
  label: string
  description: string | null
  gallery?: string
  packId?: string
  earned: boolean
}

export interface PassAchievement {
  code: string
  label: string
  description: string
  points: number
  progress: number
  goal: number
  done: boolean
}

/** El pase de descubridor de la temporada en curso (sin cuenta, sin progreso). */
export interface DiscovererPass {
  season: { code: string; name: string; endsAt: string }
  chapters: number
  streak: number
  playedToday: boolean
  next: { threshold: number; label: string; missing: number } | null
  blocks: Array<{ index: number; rewards: PassReward[] }>
  achievements: PassAchievement[]
}

/** La coleccion por galeria (marcos, titulos, dados, tarjetas, beneficios). */
export type Collection = Record<string, Array<{ code: string; label: string; season: string | null; expiresAt: string | null; active: boolean }>>

/** El pase de temporada (E9 3c): precio, lo que se cobra hoy y si ya es tuyo. */
export interface SeasonPassOffer {
  season: string
  amount: number
  currency: string
  charge: { amount: number; currency: string } | null
  owned: boolean
}

/** Lo que hace falta para confirmar en el navegador el pago del pase o de un mundo. */
export interface CatalogPurchase {
  transactionId: number
  clientSecret: string
  amount: number
  currency: string
  charge: { amount: number; currency: string }
}

/**
 * La Bendicion del bardo (30-09): 30 dias, 10 turnos al comprar y 4 cada dia
 * que se recogen con un boton desde las 3 am (centro de Mexico).
 */
export interface BlessingState {
  active: boolean
  endsAt: string | null
  /** Hoy hay turnos por recoger: el aviso a pantalla completa aparece. */
  claimable: boolean
  claimedToday: boolean
  /** Dias que le quedan por recoger, hoy incluido si no lo ha recogido. */
  daysLeft: number
  turnsPerDay: number
  /** Precio en dolares y lo que se cobra hoy en pesos (`charge`), como los paquetes. */
  price: { amount: number; currency: string; charge: { amount: number; currency: string } | null }
  /** El tema de la temporada vigente, que el aviso muestra. */
  theme: { code: string; name: string } | null
  /** Cabe otra compra sin pasar el tope de 180 dias. */
  canBuy: boolean
}

export interface CatalogFilters {
  q?: string | undefined
  genre?: string | undefined
  tone?: string | undefined
  players?: number | undefined
  duration?: 'corta' | 'media' | 'larga' | undefined
  origin?: 'oficial' | 'comunidad' | undefined
  /** Solo los mundos que se juegan en ese idioma (i18n). */
  language?: string | undefined
  /** Formatos (docs/26, H8). `genres` va separado por comas: basta con uno. */
  format?: 'one-shot' | 'aventura' | 'campaña' | undefined
  mode?: 'solo' | 'grupo' | undefined
  style?: 'historia' | 'mision' | 'libre' | undefined
  genres?: string | undefined
  session?: 'corta' | 'media' | 'larga' | undefined
}

export interface PackOption {
  id: string
  version: string
  type: 'setting' | 'campaign'
  /** Nombre de cara al jugador ("Los Nueve Viajeros"), no el id. */
  name: string
  tagline: string | null
  /** Ruleset que el pack asume; la mesa se crea con el. */
  system: string
  characters: number
  sessions: number
  /** El pack pide que cada jugador escriba la personalidad de su personaje (La Mascarada). */
  playerPersona?: boolean
  /** Idiomas en que se juega (i18n), el suyo primero; sin el, español. */
  languages?: string[]
  /** De donde sale (entrega 8): oficial del servidor, subido por esta cuenta, o del catalogo y activado. */
  origin?: 'official' | 'mine' | 'catalog'
  /** Solo en los subidos: private, pending, published, rejected, retired. */
  status?: string
  /** El id que escribio el autor; `id` es el del servidor. */
  slug?: string
  author?: string | null
  provenance?: Record<string, unknown>
  /** Motivo del ultimo rechazo, para el autor. */
  reviewNote?: string | null
  /** Id numerico del pack subido, para publicar, activar o borrar. */
  packId?: number
  /** La ficha del catalogo, si el pack la declara. */
  catalog?: WorldCatalog | null
  createdAt?: string | null
  /** Mesas que lo juegan (solo en "mis mundos"). */
  tables?: number
  /** En el catalogo: si esta cuenta ya lo tiene activado o si es suyo. */
  activated?: boolean
  mine?: boolean
}

/** Un aviso del motor al validar un pack subido: archivo y campo. */
export interface PackIssue {
  level: 'error' | 'warning'
  path: string
  message: string
}

/** Un paquete de creditos de prepago. `amount` va en la unidad menor (centavos). */
/** Un personaje jugable de un pack del servidor, para elegirlo al crear mesa. */
/** Un NPC de un pack remoto: nombre y retrato para el dialogo. */
export interface PackNpc {
  id: string
  name: string
  /** Ruta dentro del pack; se pinta con `packPortraitUrl`. */
  portrait: string | null
}

export interface PackCharacter {
  id: string
  name: string
  race: string
  characterClass: string
  quote: string
  roles: string[]
  /** Ruta dentro del pack; se pinta con `packPortraitUrl`. */
  portrait: string | null
}

export interface CreditPack {
  id: string
  name: string
  description: string
  amount: number
  currency: string
  /** Lo que se cobra si es en otra moneda (precio en USD, cobro en MXN al tipo del dia); null si no hay tipo de cambio. */
  charge?: { amount: number; currency: string } | null
  /** Turnos que suma al cupo; 0 en los planes que todavia no se venden. */
  turns: number
  /** false: se enseña pero no se puede comprar todavia. */
  available: boolean
}

export interface CreditBalance {
  /** Los de regalo o comprados, que quedan de reserva. */
  remainingTurns: number
  usedTurns: number
  /** La cubeta gratuita: se gasta primero y se recarga sola. */
  bucketTurns?: number
  bucketCapacity?: number
  nextTurnAt?: string | null
}

/** Lo que hace falta para confirmar el pago en el navegador. */
export interface CreditPurchase {
  transactionId: number
  clientSecret: string
  amount: number
  currency: string
  turns: number
}

/** Una compra propia cobrada que todavia no se entrega. `item` es el paquete, el mundo o la temporada. */
export interface AwaitingPurchase {
  id: number
  kind: 'turnos' | 'pase' | 'mundo' | 'bendicion'
  item: string | null
  paidAt: string | null
}

/** Un intento de pago que el banco no dejo pasar. `reason` y `fix` llegan ya en el idioma de la cuenta; null si no se guardo el motivo. */
export interface PurchaseAttempt {
  at: string | null
  reason: string | null
  fix: string | null
  card: string | null
}

/** Una compra propia, como sale en Mi cuenta. Los importes van en centavos; null si los cobra Google. */
export interface Purchase {
  id: number
  code: string
  name: string
  status: 'delivered' | 'on-its-way' | 'attended' | 'refunded' | 'part-refunded' | 'disputed' | 'reversed' | 'failed'
  amount: number | null
  currency: string
  at: string | null
  card: string | null
  until: string | null
  refunded: number | null
  attempts: PurchaseAttempt[]
}

export interface SettingsApi {
  listGmPresets(): Promise<{ presets: GmPreset[]; defaultPreset: string }>
  /** Los packs instalados en el servidor. Sustituye a la lista escrita a mano en cada cliente. */
  listPacks(): Promise<PackOption[]>
  /** Explorar mundos (E9): publico; con sesion, cada mundo trae su estado para quien mira. */
  /** El pase de descubridor; null entre temporadas. */
  discovererPass(): Promise<DiscovererPass | null>
  /** La coleccion de la cuenta. */
  collection(): Promise<Collection>
  catalogWorlds(filters?: CatalogFilters): Promise<{ worlds: CatalogWorldCard[]; genres: string[]; season: SeasonPath | null; pass: SeasonPassOffer | null }>
  catalogWorld(id: string): Promise<CatalogWorldDetail>
  /** Arrancan el pago del pase o de un mundo; lo comprado llega con el webhook. */
  buySeasonPass(): Promise<CatalogPurchase>
  /** La Bendicion del bardo: estado, recoger los turnos del dia y comprarla. */
  blessing(): Promise<BlessingState>
  claimBlessing(): Promise<BlessingState>
  buyBlessing(): Promise<CatalogPurchase>
  buyWorld(id: string): Promise<CatalogPurchase>
  /** Personajes de un pack del servidor; la web solo lleva empaquetado el piloto. */
  listPackCharacters(packId: string, version: string, lang?: string): Promise<PackCharacter[]>
  /** Los NPC de un pack, para ponerles cara en el dialogo cuando el cliente no lleva el pack. */
  listPackNpcs(packId: string, version: string, lang?: string): Promise<PackNpc[]>
  /** Fichas completas y sesiones de un pack del servidor, para el panel de fichas sin llevar el pack (E3). */
  listPackSheets(packId: string, version: string, lang?: string): Promise<PackSheets>
  /** Mis mundos (entrega 8): los subidos por esta cuenta, con el cupo gratuito. */
  listMyPacks(): Promise<{ packs: PackOption[]; freeLimit: number; used: number }>
  /** Sube un .rpgpack. Si el motor lo rechaza, el ApiError trae `issues` en `body`. */
  uploadPack(file: Blob, fileName: string): Promise<PackOption>
  publishPack(packId: number): Promise<PackOption>
  unpublishPack(packId: number): Promise<PackOption>
  /** Borra el mundo, o lo retira si alguna mesa lo juega. */
  deletePack(packId: number): Promise<{ retired: boolean; message: string }>
  /** El catalogo publico: lo que otros publicaron y paso revision. */
  listCatalog(): Promise<PackOption[]>
  /** Con que narra la mesa y quien lo paga (clave propia, cupo o gratis). */
  tableGm(tableId: string | number): Promise<{ source: 'own' | 'quota' | 'free' | 'none'; kind: string | null; model: string | null; firstTurnsLeft: number | null; tier?: 'paid' | 'first' | 'blessing' | 'free' | null }>
  /** La cola de revision del catalogo; 403 si la cuenta no es de administracion. */
  reviewQueue(): Promise<Array<PackOption & { requestedAt?: string | null; bytes?: number }>>
  /** Aprobar un mundo pendiente, o rechazarlo con el motivo que leera su autor. */
  reviewPack(packId: number, decision: 'approve' | 'reject', note?: string): Promise<PackOption>
  activatePack(packId: number): Promise<PackOption>
  deactivatePack(packId: number): Promise<PackOption>
  /** Los mapas de un pack, con los lugares ya posados sobre la imagen. */
  listPackMaps(packId: string, version: string, lang?: string): Promise<PackMapView[]>
  /** Paquetes, saldo y la clave publicable de Stripe (publica por diseño). */
  listCredits(): Promise<{ packs: CreditPack[]; balance: CreditBalance; publishableKey: string }>
  /** Arranca la compra: devuelve el clientSecret para confirmar contra Stripe. Los turnos los suma el webhook. */
  buyCredits(packId: string): Promise<CreditPurchase>
  /** Las compras propias cobradas y sin entregar; 404 si la API es anterior a esto. */
  awaitingPurchases(): Promise<AwaitingPurchase[]>
  /** Las compras propias, de la mas reciente a la mas vieja; `next` va en `before` para las siguientes. 404 si la API es anterior a esto. */
  listPurchases(before?: number): Promise<{ purchases: Purchase[]; next: number | null }>
  /** Si un pago propio ya se entrego; 404 si la API es anterior a esto. */
  purchaseDelivered(transactionId: number): Promise<boolean>
  /** Las claves propias del usuario: cuales hay, sin la credencial. */
  listOwnKeys(): Promise<OwnKey[]>
  /** Guarda la clave del usuario; el servidor la comprueba antes (422 si el proveedor la rechaza). */
  saveOwnKey(preset: string, credential: string, model?: string | null): Promise<{ keys: OwnKey[]; message: string }>
  /** Prueba otra vez la clave guardada que habia fallado (422 si sigue sin servir). */
  retryOwnKey(preset: string): Promise<{ keys: OwnKey[]; message: string }>
  /** Quita la clave: las mesas vuelven al GM del servidor. */
  deleteOwnKey(preset: string): Promise<{ keys: OwnKey[]; message: string }>
  /** Solo el anfitrion; 422 si el preset no esta configurado, 502 si el engine no responde. */
  probeGm(tableId: string | number, choice: GmProviderChoice): Promise<GmProbeResult>
  /** Sustituye `settings` entero (JSON:API PATCH); usa `withProvider` para conservar la premisa. Solo el dueño. */
  updateTableSettings(tableId: string | number, settings: Record<string, unknown>): Promise<Record<string, unknown>>
}

type Request = <T = unknown>(path: string, init?: RequestOptions) => Promise<HttpResult<T>>

export function settingsApi(request: Request): SettingsApi {
  return {
    async listGmPresets() {
      const { data } = await request<{ data: GmPreset[]; meta: { default: string } }>('/api/v1/gm/presets')
      return { presets: data.data, defaultPreset: data.meta.default }
    },

    async discovererPass() {
      const { data } = await request<{ data: DiscovererPass | null }>('/api/v1/pass')
      return data.data
    },

    async collection() {
      const { data } = await request<{ data: Collection | unknown[] }>('/api/v1/collection')
      // Sin nada, PHP manda [] en vez de {}.
      return Array.isArray(data.data) ? {} : data.data
    },

    async catalogWorlds(filters = {}) {
      const params: Record<string, string | number | undefined> = { ...filters }
      const { data } = await request<{ data: CatalogWorldCard[]; meta: { genres: string[]; season?: SeasonPath | null; pass?: SeasonPassOffer | null } }>(`/api/v1/catalog/worlds${query(params)}`)
      return { worlds: data.data, genres: data.meta.genres, season: data.meta.season ?? null, pass: data.meta.pass ?? null }
    },

    async catalogWorld(id) {
      const { data } = await request<{ data: CatalogWorldDetail }>(`/api/v1/catalog/worlds/${encodeURIComponent(id)}`)
      return data.data
    },

    async buySeasonPass() {
      const { data } = await request<{ data: CatalogPurchase }>('/api/v1/season/pass/purchase', { method: 'POST', body: {} })
      return data.data
    },

    async blessing() {
      const { data } = await request<{ data: BlessingState }>('/api/v1/blessing')
      return data.data
    },

    async claimBlessing() {
      const { data } = await request<{ data: BlessingState }>('/api/v1/blessing/claim', { method: 'POST', body: {} })
      return data.data
    },

    async buyBlessing() {
      const { data } = await request<{ data: CatalogPurchase }>('/api/v1/blessing/purchase', { method: 'POST', body: {} })
      return data.data
    },

    async buyWorld(id) {
      const { data } = await request<{ data: CatalogPurchase }>(`/api/v1/catalog/worlds/${encodeURIComponent(id)}/purchase`, { method: 'POST', body: {} })
      return data.data
    },

    async listPacks() {
      const { data } = await request<{ data: PackOption[] }>('/api/v1/packs')
      return data.data
    },

    async listPackSheets(packId, version, lang) {
      const { data } = await request<{ data: PackSheets }>(`/api/v1/packs/${encodeURIComponent(packId)}/${encodeURIComponent(version)}/sheets${langQuery(lang)}`)
      return data.data
    },

    async listMyPacks() {
      const { data } = await request<{ data: PackOption[]; meta: { freeLimit: number; used: number } }>('/api/v1/packs/mine')
      return { packs: data.data, freeLimit: data.meta.freeLimit, used: data.meta.used }
    },

    async uploadPack(file, fileName) {
      const form = new FormData()
      form.append('pack', file, fileName)
      form.append('acceptTerms', '1')
      const { data } = await request<{ data: PackOption }>('/api/v1/packs/mine', { method: 'POST', form })
      return data.data
    },

    async publishPack(packId) {
      const { data } = await request<{ data: PackOption }>(`/api/v1/packs/mine/${packId}/publish`, { method: 'POST', body: {} })
      return data.data
    },

    async unpublishPack(packId) {
      const { data } = await request<{ data: PackOption }>(`/api/v1/packs/mine/${packId}/unpublish`, { method: 'POST', body: {} })
      return data.data
    },

    async deletePack(packId) {
      const { data } = await request<{ data: { retired: boolean; message: string } }>(`/api/v1/packs/mine/${packId}`, { method: 'DELETE' })
      return data.data
    },

    async listCatalog() {
      const { data } = await request<{ data: PackOption[] }>('/api/v1/packs/catalog')
      return data.data
    },

    async tableGm(tableId) {
      const { data } = await request<{ data: { source: 'own' | 'quota' | 'free' | 'none'; kind: string | null; model: string | null; firstTurnsLeft: number | null; tier?: 'paid' | 'first' | 'blessing' | 'free' | null } }>(`/api/v1/tables/${tableId}/gm`)
      return data.data
    },

    async reviewQueue() {
      const { data } = await request<{ data: Array<PackOption & { requestedAt?: string | null; bytes?: number }> }>('/api/v1/packs/review')
      return data.data
    },

    async reviewPack(packId, decision, note) {
      const body = note !== undefined ? { decision, note } : { decision }
      const { data } = await request<{ data: PackOption }>(`/api/v1/packs/review/${packId}`, { method: 'POST', body })
      return data.data
    },

    async activatePack(packId) {
      const { data } = await request<{ data: PackOption }>(`/api/v1/packs/catalog/${packId}/activate`, { method: 'POST', body: {} })
      return data.data
    },

    async deactivatePack(packId) {
      const { data } = await request<{ data: PackOption }>(`/api/v1/packs/catalog/${packId}/activate`, { method: 'DELETE' })
      return data.data
    },

    async listPackNpcs(packId, version, lang) {
      const { data } = await request<{ data: PackNpc[] }>(`/api/v1/packs/${encodeURIComponent(packId)}/${encodeURIComponent(version)}/npcs${langQuery(lang)}`)
      return data.data
    },

    async listPackCharacters(packId, version, lang) {
      const { data } = await request<{ data: PackCharacter[] }>(`/api/v1/packs/${encodeURIComponent(packId)}/${encodeURIComponent(version)}/characters${langQuery(lang)}`)
      return data.data
    },

    async listPackMaps(packId, version, lang) {
      const { data } = await request<{ data: PackMapView[] }>(`/api/v1/packs/${encodeURIComponent(packId)}/${encodeURIComponent(version)}/maps${langQuery(lang)}`)
      return data.data
    },

    async listCredits() {
      const { data } = await request<{ data: { packs: CreditPack[]; balance: CreditBalance; publishableKey: string } }>('/api/v1/credits')
      return data.data
    },

    async buyCredits(packId) {
      const { data } = await request<{ data: CreditPurchase }>('/api/v1/credits/purchases', { method: 'POST', body: { pack: packId } })
      return data.data
    },

    async awaitingPurchases() {
      const { data } = await request<{ data: AwaitingPurchase[] }>('/api/v1/purchases/awaiting')
      return data.data
    },

    async listPurchases(before) {
      const { data } = await request<{ data: Purchase[]; meta: { next: number | null } }>(`/api/v1/purchases${before === undefined ? '' : `?before=${before}`}`)
      return { purchases: data.data, next: data.meta.next }
    },

    async purchaseDelivered(transactionId) {
      const { data } = await request<{ data: { delivered: boolean } }>(`/api/v1/purchases/${transactionId}`)
      return data.data.delivered
    },

    async listOwnKeys() {
      const { data } = await request<{ data: OwnKey[] }>('/api/v1/profile/keys')
      return data.data
    },

    async saveOwnKey(preset, credential, model) {
      const { data } = await request<{ data: OwnKey[]; meta: { message: string } }>('/api/v1/profile/keys', {
        method: 'PUT',
        body: model ? { preset, credential, model } : { preset, credential },
      })
      return { keys: data.data, message: data.meta.message }
    },

    async retryOwnKey(preset) {
      const { data } = await request<{ data: OwnKey[]; meta: { message: string } }>(`/api/v1/profile/keys/${encodeURIComponent(preset)}/retry`, { method: 'POST' })
      return { keys: data.data, message: data.meta.message }
    },

    async deleteOwnKey(preset) {
      const { data } = await request<{ data: OwnKey[]; meta: { message: string } }>(`/api/v1/profile/keys/${encodeURIComponent(preset)}`, { method: 'DELETE' })
      return { keys: data.data, message: data.meta.message }
    },

    async probeGm(tableId, choice) {
      const { data } = await request<{ data: GmProbeResult }>(`/api/v1/tables/${tableId}/gm/probe`, {
        method: 'POST',
        body: choice.model ? { preset: choice.preset, model: choice.model } : { preset: choice.preset },
      })
      return data.data
    },

    async updateTableSettings(tableId, settings) {
      const { data } = await request<{ data: { attributes?: { settings?: Record<string, unknown> | null } } }>(`/api/v1/tables/${tableId}`, {
        method: 'PATCH',
        media: 'jsonapi',
        body: { data: { type: 'tables', id: String(tableId), attributes: { settings } } },
      })
      return data.data.attributes?.settings ?? {}
    },
  }
}

/** El proveedor que la mesa eligio, o null si usa el del servidor. Entiende la forma vieja `{kind: 'scripted'}`. */
export function providerChoice(settings: Record<string, unknown> | null | undefined): GmProviderChoice | null {
  const provider = settings?.['provider']
  if (!provider || typeof provider !== 'object') return null
  const raw = provider as { preset?: unknown; model?: unknown; kind?: unknown }
  if (raw.kind === 'scripted') return { preset: 'scripted', model: null }
  if (typeof raw.preset !== 'string') return null
  return { preset: raw.preset, model: typeof raw.model === 'string' && raw.model.trim() ? raw.model.trim() : null }
}

/** Los ajustes con el proveedor cambiado (o quitado con null), conservando premisa y lo demas. */
export function withProvider(settings: Record<string, unknown> | null | undefined, choice: GmProviderChoice | null): Record<string, unknown> {
  const { provider: _previous, ...rest } = settings ?? {}
  if (!choice) return rest
  return { ...rest, provider: choice.model ? { preset: choice.preset, model: choice.model } : { preset: choice.preset } }
}

/** URL del retrato de un pack servido por la API (los del piloto van empaquetados). */
/** Un mapa del pack con sus lugares posados, para pintarlo. */
export interface PackMapView {
  id: string
  name: string
  /** Ruta dentro del pack; se pinta con `packMapUrl`. */
  image: string
  description: string | null
  places: Array<{ id: string; name: string; x: number; y: number; connections: string[] }>
}

/** La imagen de un mapa del pack, servida por la API como los retratos. */
export function packMapUrl(packId: string, image: string | null | undefined): string | null {
  if (!image) return null
  const file = image.split('/').pop()
  return file ? `/api/v1/packs/${encodeURIComponent(packId)}/maps/${encodeURIComponent(file)}` : null
}

/** Portada o imagen de galeria de un mundo (`art/` del pack), relativa a la API. */
export function packArtUrl(packId: string, file: string | null | undefined): string | null {
  if (!file) return null
  const name = file.split('/').pop()
  if (!name) return null
  return `/api/v1/packs/${encodeURIComponent(packId)}/art/${encodeURIComponent(name)}`
}

export function packPortraitUrl(packId: string, portrait: string | null | undefined): string | null {
  if (!portrait) return null
  // El pack guarda `portraits/shiho.jpg`; la ruta sirve solo el nombre.
  const file = portrait.split('/').pop()
  if (!file) return null
  return `/api/v1/packs/${encodeURIComponent(packId)}/portraits/${encodeURIComponent(file)}`
}

/** `?lang=en` para pedir los textos de un pack en el idioma de la mesa (i18n); nada si no hay idioma. */
function langQuery(lang: string | undefined): string {
  return lang ? `?lang=${encodeURIComponent(lang)}` : ''
}

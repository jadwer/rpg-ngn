import { accountApi, type AccountApi } from './account.js'
import { createHttp, query, type FetchLike, type TokenProvider } from './http.js'
import { settingsApi, type SettingsApi } from './settings.js'
import { attr, Included, relationMany, relationOne, type Document, type Resource } from './jsonapi.js'
import type {
  AuthUser,
  BlockEnvelope,
  Friendship,
  FriendshipRecord,
  LoginResult,
  MemberRole,
  Narrator,
  NewTable,
  PlayerProjection,
  Presence,
  Profile,
  Projection,
  ResponseReceipt,
  RollReceipt,
  SessionClosed,
  SessionSummary,
  Chronicle,
  ChronicleShare,
  CommunityCreator,
  CommunityStory,
  InvitePreview,
  TableInvite,
  TableMember,
  TableMemberRecord,
  TableState,
  TableSummary,
  TurnView,
  WorldProjection,
  BlockedUser,
} from './types.js'

export interface ApiClientOptions {
  /** `http://192.168.100.11:8010`, sin `/api`. */
  baseUrl: string
  /** Devuelve el token vigente o null; se consulta en cada peticion. */
  tokenProvider: TokenProvider
  fetch?: FetchLike | undefined
  /** Generador de `Idempotency-Key`; por defecto `crypto.randomUUID` con respaldo. */
  idempotencyKey?: (() => string) | undefined
  /** El idioma de la interfaz, para que la API conteste en el (`X-Locale`). */
  locale?: (() => string | null) | undefined
}

export interface ApiClient extends AccountApi, SettingsApi {
  readonly baseUrl: string
  login(email: string, password: string, deviceName: string): Promise<LoginResult>
  logout(): Promise<void>
  profile(): Promise<Profile>
  listTables(): Promise<TableSummary[]>
  table(tableId: string | number): Promise<TableSummary>
  /** Crea la mesa (JSON:API); el que la crea queda como dueño con el asiento `gm` y sin personaje. */
  createTable(input: NewTable): Promise<TableSummary>
  /** El dueño fija o cambia su propio personaje (`POST tables/{t}/members` sobre si mismo). */
  setOwnerCharacter(tableId: string | number, ownerUserId: string | number, characterId: string | null): Promise<TableMemberRecord>
  /** Invita a un amigo (amistad aceptada) con un personaje; 422 sin amistad, 409 si ya es miembro. */
  invite(tableId: string | number, userId: string | number, characterId: string | null): Promise<TableMemberRecord>
  /** "Me tengo que ir" / "he vuelto" (el propio miembro) o marcar ausente a otro (solo el anfitrion). */
  setPresence(tableId: string | number, memberId: string | number, present: boolean): Promise<void>
  /** La personalidad del propio personaje (solo el miembro dueño); null o vacio la borra. */
  setPersona(tableId: string | number, memberId: string | number, persona: string | null): Promise<void>
  /**
   * Archiva la mesa o la recupera (solo el anfitrion). Archivar la saca de la
   * lista sin tocar la cronica: una partida jugada tambien es de los demas.
   */
  archiveTable(tableId: string | number, archived: boolean): Promise<void>
  /**
   * Borra la mesa de verdad, y **solo si nunca se jugo** (409 con el motivo si
   * ya tiene eventos). Para lo jugado, `archiveTable`.
   */
  deleteTable(tableId: string | number): Promise<void>
  /** El invitado se va de la mesa; la mesa sigue para los demas. El anfitrion no puede (409). */
  leaveTable(tableId: string | number): Promise<void>
  /** El anfitrion saca a alguien de su mesa: sale del turno abierto y el enlace vigente se revoca. */
  removeMember(tableId: string | number, memberId: string | number): Promise<void>
  /**
   * Crea el enlace de la mesa (solo el anfitrion) y **devuelve el token, que
   * no se vuelve a enseñar**: se guarda hasheado. Crear uno corta el anterior.
   */
  createInvite(tableId: string | number, options?: { maxUses?: number; days?: number }): Promise<TableInvite>
  /** El enlace vivo de la mesa, sin el token; null si no hay. */
  currentInvite(tableId: string | number): Promise<TableInvite | null>
  /** Corta el enlace: deja de funcionar para quien ya lo tenga. */
  revokeInvite(tableId: string | number): Promise<void>
  /** A que mesa invita un enlace. **No necesita sesion**: quien lo abre aun no tiene cuenta. */
  invitePreview(token: string): Promise<InvitePreview>
  /** Entra a la mesa con el enlace. Devuelve el id de la mesa. */
  acceptInvite(token: string): Promise<string>
  /** El enlace a la cronica de la mesa, o null si nadie lo pidio (o se retiro). */
  chronicleShare(tableId: string | number): Promise<ChronicleShare | null>
  /** Pedir el enlace; quien lo pide ya acepta. Devuelve el vigente si ya habia uno. */
  shareChronicle(tableId: string | number, options?: { anonymize?: boolean; listed?: boolean }): Promise<ChronicleShare>
  /** Comunidad (publico): las historias que su mesa acepto publicar, de la mas nueva a la mas vieja. */
  communityStories(page?: number): Promise<{ stories: CommunityStory[]; total: number; perPage: number }>
  /** Google Play (02-10): los productos que la app vende y el id anonimo con el que se marca la compra. */
  playConfig(): Promise<{ accountId: string; products: string[] }>
  /** Confirma con Google una compra hecha en la app y entrega lo comprado; `credited` false si ya se habia entregado. */
  redeemPlayPurchase(productId: string, purchaseToken: string): Promise<{ product: string; credited: boolean }>
  /** Comunidad (publico): quienes tienen mundos publicados. */
  communityCreators(): Promise<CommunityCreator[]>
  /** Aceptar que la cronica se vea con el enlace. */
  consentChronicle(tableId: string | number): Promise<ChronicleShare>
  /** Retirar el enlace; cualquiera de la mesa puede, y es definitivo. */
  withdrawChronicle(tableId: string | number): Promise<void>
  /** La cronica publica; sin cuenta. Falla con 404 si no todos aceptaron. */
  chronicle(token: string): Promise<Chronicle>
  /** Amistades donde participa el usuario, pedidas o recibidas, en cualquier estado. */
  listFriendships(): Promise<Friendship[]>
  requestFriendship(friendId: string | number): Promise<FriendshipRecord>
  acceptFriendship(friendshipId: string | number): Promise<FriendshipRecord>
  /** A quien bloqueaste. */
  listBlocks(): Promise<BlockedUser[]>
  /** Bloquear: sin amistad, invitaciones ni mesas en comun. */
  blockUser(userId: string | number): Promise<void>
  unblockUser(userId: string | number): Promise<void>
  /** Busca un usuario por correo exacto (`users?filter[email]=`); null si no existe. Solo cuentas admin (403 al resto); `lookupUser` sirve a cualquiera. */
  findUserByEmail(email: string): Promise<AuthUser | null>
  tableState(tableId: string | number, after?: number): Promise<TableState>
  /** Anuncia (o retira) que este dispositivo lee en voz alta; devuelve quien narra ahora. */
  setNarrating(tableId: string | number, narrating: boolean): Promise<Narrator[]>
  /** Anuncia (o retira) que este jugador esta tecleando; caduca solo si no se renueva. */
  setTyping(tableId: string | number, typing: boolean): Promise<Presence[]>
  /** Tira la Fortuna de la sesion del propio personaje; el numero lo saca el servidor. 409 si ya se tiro o no toca. */
  rollFortune(tableId: string | number): Promise<{ result: number; label: string }>
  /** Suelta el dado de la tirada que el GM pidio en este turno; el numero lo saca el servidor y queda como la respuesta del personaje. 409 si no toca. */
  /** `text`: lo que intenta con esa tirada ("si paso, salto el muro"); va en la misma respuesta. */
  rollRequested(turnId: number, text?: string): Promise<RollReceipt>
  /** "Otras" ideas para el propio personaje; sustituyen a las anteriores. 409 si no toca o hay que pagar. */
  moreIdeas(turnId: number): Promise<{ options: string[]; ideas: TableState['ideas'] }>
  /** `correction`: cambia lo ya enviado; si el turno se cerro antes, 409 y cuenta lo anterior. */
  respond(turnId: number, text: string, idempotencyKey?: string, correction?: boolean): Promise<ResponseReceipt>
  /** El jugador corrige su respuesta (se renueva mientras dure) o termina. `waiting`: si la mesa lo espera. */
  setCorrecting(turnId: number, correcting: boolean): Promise<{ waiting: boolean }>
  /** Vota en una reunion de roles ocultos (`target` null = saltar). Se puede cambiar hasta que el turno cierra. 409 si no toca. */
  vote(turnId: number, target: string | null): Promise<{ characterId: string; target: string | null }>
  /** `auto`: lo pide la cuenta atras; con la mesa en espera es un 409 `held`. Sin el, la API sabe que lo pidio una persona. */
  closeTurn(turnId: number, force?: boolean, auto?: boolean): Promise<TurnView>
  /** Cancela (true) o reanuda (false) la cuenta atras del cierre; cualquiera de la mesa puede. */
  holdTurn(turnId: number, held: boolean): Promise<TurnView>
  openSession(campaignId: string | number, code: string, worldTime?: string): Promise<TurnView>
  closeSession(sessionId: string | number, cliffhanger?: string): Promise<SessionClosed>
  /** Mi valoracion del mundo de la mesa (docs/26, H6), o null si no lo he valorado. */
  tableRating(tableId: string | number): Promise<{ stars: number; review: string | null } | null>
  /** Valora el mundo de la mesa: estrellas de 1 a 5 y reseña opcional. */
  rateTable(tableId: string | number, stars: number, review?: string | null): Promise<{ stars: number; review: string | null }>
  /** "Un turno mas": el anfitrion alarga la sesion dos turnos (docs/26, H1). */
  extendSession(sessionId: string | number): Promise<{ session: string; extraTurns: number }>
  /** "Pedir el final": el proximo turno cierra la sesion (docs/26, H1). */
  wrapSession(sessionId: string | number): Promise<{ session: string; wrap: boolean }>
  listSessions(campaignId: string | number): Promise<SessionSummary[]>
  playerProjection(campaignId: string | number, characterId: string): Promise<Projection<PlayerProjection>>
  worldProjection(campaignId: string | number): Promise<Projection<WorldProjection>>
}

export function createApiClient(options: ApiClientOptions): ApiClient {
  const request = createHttp(options)
  const newKey = options.idempotencyKey ?? randomKey

  const addMember = async (tableId: string | number, userId: string | number, characterId: string | null): Promise<TableMemberRecord> => {
    const { data } = await request<{ data: RawMember }>(`/api/v1/tables/${tableId}/members`, {
      method: 'POST',
      body: { user_id: Number(userId), character_id: characterId },
    })
    return { id: data.data.id, tableId: data.data.table_id, userId: data.data.user_id, role: data.data.role, characterId: data.data.character_id ?? null }
  }

  return {
    ...accountApi(request, options.locale),
    ...settingsApi(request),
    baseUrl: options.baseUrl,

    async login(email, password, deviceName) {
      const { data } = await request<{ token: string; expires_at?: string | null; user: { id: number | string; name: string; email: string } }>('/api/auth/login', {
        method: 'POST',
        body: { email, password, device_name: deviceName },
        anonymous: true,
      })
      return { token: data.token, expiresAt: data.expires_at ?? null, user: { id: String(data.user.id), name: data.user.name, email: data.user.email } }
    },

    async logout() {
      await request('/api/auth/logout', { method: 'POST' })
    },

    async profile() {
      const { data } = await request<Document<Resource>>('/api/v1/profile')
      const resource = data.data
      return { id: String(resource.id), name: attr(resource, 'name', ''), email: attr(resource, 'email', ''), role: attr<string | null>(resource, 'role', null), emailVerified: attr<boolean>(resource, 'emailVerified', true) }
    },

    async listTables() {
      const { data } = await request<Document<Resource[]>>(`/api/v1/tables${query({ include: 'campaign,members.user', 'page[size]': 50 })}`, { media: 'jsonapi' })
      const included = new Included(data.included)
      return data.data.map((resource) => tableFrom(resource, included))
    },

    async table(tableId) {
      const { data } = await request<Document<Resource>>(`/api/v1/tables/${tableId}${query({ include: 'campaign,members.user' })}`, { media: 'jsonapi' })
      return tableFrom(data.data, new Included(data.included))
    },

    async createTable(input) {
      const premise = input.premise?.trim() ?? ''
      const settings: Record<string, unknown> = { ...(input.settings ?? {}), ...(premise ? { premise } : {}) }
      const attributes: Record<string, unknown> = { name: input.name, packId: input.packId, packVersion: input.packVersion, ruleset: input.ruleset }
      if (Object.keys(settings).length > 0) attributes['settings'] = settings
      const { data } = await request<Document<Resource>>(`/api/v1/tables${query({ include: 'campaign,members.user' })}`, {
        method: 'POST',
        media: 'jsonapi',
        body: { data: { type: 'tables', attributes } },
      })
      return tableFrom(data.data, new Included(data.included))
    },

    async setOwnerCharacter(tableId, ownerUserId, characterId) {
      return addMember(tableId, ownerUserId, characterId)
    },

    async invite(tableId, userId, characterId) {
      return addMember(tableId, userId, characterId)
    },

    async setPresence(tableId, memberId, present) {
      await request(`/api/v1/tables/${tableId}/members/${memberId}/presence`, { method: 'POST', body: { present } })
    },

    async setPersona(tableId, memberId, persona) {
      await request(`/api/v1/tables/${tableId}/members/${memberId}/persona`, { method: 'POST', body: { persona } })
    },

    async archiveTable(tableId, archived) {
      await request(`/api/v1/tables/${tableId}/archive`, { method: 'POST', body: { archived } })
    },

    async deleteTable(tableId) {
      await request(`/api/v1/tables/${tableId}`, { method: 'DELETE' })
    },

    async leaveTable(tableId) {
      await request(`/api/v1/tables/${tableId}/me`, { method: 'DELETE' })
    },

    async removeMember(tableId, memberId) {
      await request(`/api/v1/tables/${tableId}/members/${memberId}`, { method: 'DELETE' })
    },

    async createInvite(tableId, options) {
      const body: Record<string, number> = {}
      if (options?.maxUses !== undefined) body['max_uses'] = options.maxUses
      if (options?.days !== undefined) body['days'] = options.days
      const { data } = await request<{ data: TableInvite }>(`/api/v1/tables/${tableId}/invites`, { method: 'POST', body })
      return data.data
    },

    async currentInvite(tableId) {
      const { data } = await request<{ data: TableInvite | null }>(`/api/v1/tables/${tableId}/invites`)
      return data.data
    },

    async revokeInvite(tableId) {
      await request(`/api/v1/tables/${tableId}/invites`, { method: 'DELETE' })
    },

    async invitePreview(token) {
      const { data } = await request<{ data: InvitePreview }>(`/api/v1/invites/${token}`, { anonymous: true })
      return data.data
    },

    async acceptInvite(token) {
      const { data } = await request<{ data: { tableId: string } }>(`/api/v1/invites/${token}/accept`, { method: 'POST' })
      return data.data.tableId
    },

    async chronicleShare(tableId) {
      const { data } = await request<{ data: ChronicleShare | null }>(`/api/v1/tables/${tableId}/chronicle`)
      return data.data
    },

    async shareChronicle(tableId, options) {
      const body = {
        ...(options?.anonymize !== undefined ? { anonymize: options.anonymize } : {}),
        ...(options?.listed !== undefined ? { listed: options.listed } : {}),
      }
      const { data } = await request<{ data: ChronicleShare }>(`/api/v1/tables/${tableId}/chronicle`, { method: 'POST', body })
      return data.data
    },

    async consentChronicle(tableId) {
      const { data } = await request<{ data: ChronicleShare }>(`/api/v1/tables/${tableId}/chronicle/consent`, { method: 'POST' })
      return data.data
    },

    async withdrawChronicle(tableId) {
      await request(`/api/v1/tables/${tableId}/chronicle`, { method: 'DELETE' })
    },

    async communityStories(page = 1) {
      const { data } = await request<{ data: CommunityStory[]; meta: { total: number; perPage: number } }>(`/api/v1/community/stories?page=${page}`, { anonymous: true })
      return { stories: data.data, total: data.meta.total, perPage: data.meta.perPage }
    },

    async playConfig() {
      const { data } = await request<{ data: { accountId: string; products: string[] } }>('/api/v1/play/config')
      return data.data
    },

    async redeemPlayPurchase(productId, purchaseToken) {
      const { data } = await request<{ data: { product: string; credited: boolean } }>('/api/v1/play/purchases', { method: 'POST', body: { productId, purchaseToken } })
      return data.data
    },

    async communityCreators() {
      const { data } = await request<{ data: CommunityCreator[] }>('/api/v1/community/creators', { anonymous: true })
      return data.data
    },

    async chronicle(token) {
      const { data } = await request<{ data: Chronicle }>(`/api/v1/chronicles/${encodeURIComponent(token)}`, { anonymous: true })
      return data.data
    },

    async listFriendships() {
      const { data } = await request<Document<Resource[]>>(`/api/v1/friendships${query({ include: 'user,friend', 'page[size]': 100 })}`, { media: 'jsonapi' })
      const included = new Included(data.included)
      return data.data.map((resource) => ({
        id: String(resource.id),
        status: attr(resource, 'status', 'pending'),
        user: userFrom(included.get(relationOne(resource, 'user')), relationOne(resource, 'user')?.id ?? ''),
        friend: userFrom(included.get(relationOne(resource, 'friend')), relationOne(resource, 'friend')?.id ?? ''),
        acceptedAt: attr<string | null>(resource, 'acceptedAt', null),
      }))
    },

    async requestFriendship(friendId) {
      const { status, data } = await request<{ data: RawFriendship }>('/api/v1/friendships', { method: 'POST', body: { friend_id: Number(friendId) } })
      return friendshipRecord(data.data, status === 201)
    },

    async listBlocks() {
      const { data } = await request<{ data: BlockedUser[] }>('/api/v1/blocks')
      return data.data
    },

    async blockUser(userId) {
      await request('/api/v1/blocks', { method: 'POST', body: { user_id: Number(userId) } })
    },

    async unblockUser(userId) {
      await request(`/api/v1/blocks/${userId}`, { method: 'DELETE' })
    },

    async acceptFriendship(friendshipId) {
      const { data } = await request<{ data: RawFriendship }>(`/api/v1/friendships/${friendshipId}/accept`, { method: 'POST' })
      return friendshipRecord(data.data, false)
    },

    async findUserByEmail(email) {
      const { data } = await request<Document<Resource[]>>(`/api/v1/users${query({ 'filter[email]': email.trim(), 'page[size]': 1 })}`, { media: 'jsonapi' })
      const resource = data.data[0]
      return resource ? userFrom(resource, resource.id) : null
    },

    async tableState(tableId, after = 0) {
      const { data } = await request<{ data: Omit<TableState, 'lastBlockId' | 'more'>; meta: { lastBlockId: number; more?: boolean } }>(`/api/v1/tables/${tableId}/state${query({ after: after > 0 ? after : undefined })}`)
      // `narrators` y `typing` no existian antes de los avisos compartidos: una API vieja no rompe al cliente.
      return {
        ...data.data,
        blocks: data.data.blocks as BlockEnvelope[],
        narrators: data.data.narrators ?? [],
        typing: data.data.typing ?? [],
        away: data.data.away ?? [],
        fortune: data.data.fortune ?? { pending: false },
        rolls: data.data.rolls ?? { pending: null },
        suggestions: data.data.suggestions ?? [],
        ideas: data.data.ideas ?? { more: 'none', used: 0 },
        lastBlockId: data.meta.lastBlockId,
        more: data.meta.more ?? data.data.blocks.length >= 200,
      }
    },

    async setNarrating(tableId, narrating) {
      const { data } = await request<{ data: Narrator[] }>(`/api/v1/tables/${tableId}/narrator`, { method: 'POST', body: { narrating } })
      return data.data
    },

    async rollFortune(tableId) {
      const { data } = await request<{ data: { result: number; label: string } }>(`/api/v1/tables/${tableId}/fortune`, { method: 'POST' })
      return data.data
    },

    async moreIdeas(turnId) {
      const { data } = await request<{ data: { options: string[]; ideas: TableState['ideas'] } }>(`/api/v1/turns/${turnId}/ideas`, { method: 'POST' })
      return data.data
    },

    async rollRequested(turnId, text) {
      const body = text && text.trim() !== '' ? { text: text.trim() } : undefined
      const { data } = await request<{ data: RollReceipt }>(`/api/v1/turns/${turnId}/rolls`, { method: 'POST', ...(body ? { body } : {}) })
      return data.data
    },

    async setTyping(tableId, typing) {
      const { data } = await request<{ data: Presence[] }>(`/api/v1/tables/${tableId}/typing`, { method: 'POST', body: { typing } })
      return data.data
    },

    async holdTurn(turnId, held) {
      const { data } = await request<{ data: TurnView }>(`/api/v1/turns/${turnId}/hold`, { method: 'POST', body: { held } })
      return data.data
    },

    async vote(turnId, target) {
      const { data } = await request<{ data: { characterId: string; target: string | null } }>(`/api/v1/turns/${turnId}/vote`, { method: 'POST', body: { target } })
      return data.data
    },

    async setCorrecting(turnId, correcting) {
      const { data } = await request<{ data: { waiting: boolean } }>(`/api/v1/turns/${turnId}/correcting`, { method: 'POST', body: { correcting } })
      return data.data
    },

    async respond(turnId, text, idempotencyKey, correction = false) {
      const { status, data } = await request<{ data: Omit<ResponseReceipt, 'created'> }>(`/api/v1/turns/${turnId}/responses`, {
        method: 'POST',
        body: correction ? { text, correction: true } : { text },
        headers: { 'Idempotency-Key': idempotencyKey ?? newKey() },
      })
      return { ...data.data, created: status === 201 }
    },

    async closeTurn(turnId, force = false, auto = false) {
      const { data } = await request<{ data: TurnView }>(`/api/v1/turns/${turnId}/close`, { method: 'POST', body: { ...(force ? { force: true } : {}), ...(auto ? { auto: true } : { manual: true }) } })
      return data.data
    },

    async openSession(campaignId, code, worldTime) {
      const { data } = await request<{ data: TurnView }>(`/api/v1/campaigns/${campaignId}/sessions`, { method: 'POST', body: worldTime ? { code, worldTime } : { code } })
      return data.data
    },

    async closeSession(sessionId, cliffhanger) {
      const { data } = await request<{ data: SessionClosed }>(`/api/v1/sessions/${sessionId}/close`, { method: 'POST', body: cliffhanger ? { cliffhanger } : {} })
      return data.data
    },

    async tableRating(tableId) {
      const { data } = await request<{ data: { stars: number; review: string | null } | null }>(`/api/v1/tables/${tableId}/rating`)
      return data.data
    },

    async rateTable(tableId, stars, review) {
      const { data } = await request<{ data: { stars: number; review: string | null } }>(`/api/v1/tables/${tableId}/rating`, { method: 'POST', body: { stars, review: review ?? null } })
      return data.data
    },

    async extendSession(sessionId) {
      const { data } = await request<{ data: { session: string; extraTurns: number } }>(`/api/v1/sessions/${sessionId}/extend`, { method: 'POST', body: {} })
      return data.data
    },

    async wrapSession(sessionId) {
      const { data } = await request<{ data: { session: string; wrap: boolean } }>(`/api/v1/sessions/${sessionId}/wrap`, { method: 'POST', body: {} })
      return data.data
    },

    async listSessions(campaignId) {
      const { data } = await request<Document<Resource[]>>(`/api/v1/game-sessions${query({ 'filter[campaign]': String(campaignId) })}`, { media: 'jsonapi' })
      return data.data.map((resource) => ({
        id: String(resource.id),
        code: attr(resource, 'code', ''),
        status: attr(resource, 'status', ''),
        openedSeq: attr<number | null>(resource, 'openedSeq', null),
        closedSeq: attr<number | null>(resource, 'closedSeq', null),
      }))
    },

    async playerProjection(campaignId, characterId) {
      const { data } = await request<{ data: Projection<PlayerProjection> }>(`/api/v1/campaigns/${campaignId}/projections/player:${characterId}`)
      return data.data
    },

    async worldProjection(campaignId) {
      const { data } = await request<{ data: Projection<WorldProjection> }>(`/api/v1/campaigns/${campaignId}/projections/world`)
      return data.data
    },
  }
}

function tableFrom(resource: Resource, included: Included): TableSummary {
  const members: TableMember[] = relationMany(resource, 'members').map((identifier) => {
    const member = included.get(identifier)
    const userRef = member ? relationOne(member, 'user') : null
    const user = included.get(userRef)
    return {
      id: String(identifier.id),
      role: attr<MemberRole>(member, 'role', 'player'),
      characterId: attr<string | null>(member, 'characterId', null),
      userId: userRef ? String(userRef.id) : null,
      userName: attr<string | null>(user, 'name', null),
      present: attr<boolean>(member, 'present', true),
    }
  })
  const campaign = relationOne(resource, 'campaign')
  // Cuantos eventos lleva la campaña: con cero, la mesa nunca se jugo y se
  // puede borrar de verdad (`tableRetirement` en ui-logic).
  const headSeq = attr<number>(included.get(campaign), 'headSeq', 0)
  const sessionOpen = attr<boolean>(included.get(campaign), 'sessionOpen', false)
  // La campaña se toca en cada turno resuelto; la mesa, al cambiar ajustes.
  const stamps = [attr<string | null>(included.get(campaign), 'updatedAt', null), attr<string | null>(resource, 'updatedAt', null)].filter((v): v is string => typeof v === 'string')
  const lastActivityAt = stamps.length ? stamps.reduce((a, b) => (Date.parse(a) >= Date.parse(b) ? a : b)) : null
  const settings = attr<Record<string, unknown> | null>(resource, 'settings', null)
  const premise = settings && typeof settings['premise'] === 'string' && settings['premise'].trim() ? settings['premise'].trim() : null
  return {
    id: String(resource.id),
    name: attr(resource, 'name', ''),
    packId: attr(resource, 'packId', ''),
    packVersion: attr(resource, 'packVersion', ''),
    ruleset: attr(resource, 'ruleset', ''),
    status: attr(resource, 'status', ''),
    oneShot: attr(resource, 'oneShot', false),
    premise,
    settings: settings ?? {},
    campaignId: campaign ? String(campaign.id) : null,
    headSeq,
    sessionOpen,
    lastActivityAt,
    imagesPerSession: attr<number | null>(resource, 'imagesPerSession', null),
    finishedAt: attr<string | null>(resource, 'finishedAt', null),
    countdownFixed: attr<number | null>(resource, 'countdownFixed', null),
    members,
  }
}

interface RawMember {
  id: number
  table_id: number
  user_id: number
  role: MemberRole
  character_id: string | null
}

interface RawFriendship {
  id: number
  user_id: number
  friend_id: number
  status: string
  accepted_at: string | null
}

function friendshipRecord(raw: RawFriendship, created: boolean): FriendshipRecord {
  return { id: raw.id, userId: raw.user_id, friendId: raw.friend_id, status: raw.status, created }
}

function userFrom(resource: Resource | null, id: string): AuthUser {
  return { id: String(resource?.id ?? id), name: attr(resource, 'name', ''), email: attr(resource, 'email', '') }
}

/** El miembro que corresponde a un usuario, o null si no esta en la mesa. */
export function memberOf(table: Pick<TableSummary, 'members'>, userId: string | number): TableMember | null {
  const id = String(userId)
  return table.members.find((m) => m.userId === id) ?? null
}

/**
 * `crypto.randomUUID` existe en web y en Node; en Hermes depende de que la
 * app lo haya polyfilleado. Si no esta, un id de tiempo mas azar basta:
 * la clave solo tiene que ser unica por intento, no impredecible.
 */
export function randomKey(): string {
  const webCrypto = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto
  if (webCrypto && typeof webCrypto.randomUUID === 'function') return webCrypto.randomUUID()
  const time = Date.now().toString(36)
  const rand = Math.random().toString(36).slice(2, 12) + Math.random().toString(36).slice(2, 12)
  return `${time}-${rand}`
}

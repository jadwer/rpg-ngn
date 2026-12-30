import { language, t } from '@rpg-ngn/i18n'
import { ApiError, createApiClient, memberOf, normalizeBaseUrl, type ApiClient, type PackCharacter, type PackOption, type RegisterInput, type TableSummary } from '@rpg-ngn/api-client'
import type { LoadedPack } from '@rpg-ngn/content'
import { useCallback, useEffect, useRef, useState } from 'react'
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native'
import { ConnectScreen } from '../screens/online/ConnectScreen'
import { ExploreScreen } from '../screens/online/ExploreScreen'
import { ForgotPasswordScreen } from '../screens/online/ForgotPasswordScreen'
import { NewTableScreen } from '../screens/online/NewTableScreen'
import { ProfileScreen } from '../screens/online/ProfileScreen'
import { CommunityScreen } from '../screens/online/CommunityScreen'
import { RegisterScreen } from '../screens/online/RegisterScreen'
import { SeasonScreen } from '../screens/online/SeasonScreen'
import { ShopScreen } from '../screens/online/ShopScreen'
import type { BottomTab } from '../components/BottomNav'
import { TableScreen } from '../screens/online/TableScreen'
import { WorldsScreen } from '../screens/online/WorldsScreen'
import { TablesScreen } from '../screens/online/TablesScreen'
import { theme } from '../theme'
import { PlayStoreProvider } from './play'
import { disablePush, refreshPush } from './push'
import { drafts, storage, type StoredUser } from './storage'

interface Props {
  /** El pack empaquetado en la app; se usa si coincide con el packId de la mesa. */
  pack: LoadedPack
  onExit: () => void
  /** La pestaña con la que se entra desde la barra inferior del Inicio; sin ella, las mesas. */
  initialTab?: 'mundos' | 'mesas' | 'tienda' | 'comunidad'
}

type Stage =
  | { name: 'booting' }
  | { name: 'connect'; notice: string | null }
  | { name: 'register'; notice: string | null }
  | { name: 'forgot' }
  | { name: 'tables' }
  | { name: 'profile' }
  | { name: 'worlds' }
  | { name: 'explore' }
  | { name: 'pronto' }
  | { name: 'shop' }
  | { name: 'season'; from: 'explore' | 'profile' }
  | { name: 'new-table'; packId?: string }
  | { name: 'table'; table: TableSummary }

interface Session {
  client: ApiClient
  user: StoredUser
}

const DEVICE_NAME = 'expo-rpg-ngn'

/**
 * Flujo online: conexion y login (o crear cuenta, o recuperar contraseña),
 * mesas, perfil, mesa nueva, mesa. El token vive en el almacen seguro y se
 * consulta por referencia en cada peticion; un 401 en cualquier pantalla
 * borra la sesion y vuelve al login con aviso.
 */
export function OnlineRoot({ pack, onExit, initialTab = 'mesas' }: Props) {
  const tokenRef = useRef<string | null>(null)
  const [stage, setStage] = useState<Stage>({ name: 'booting' })
  // Donde cae la sesion al entrar: la pestaña que se toco en el Inicio.
  const landing: Stage = initialTab === 'mundos' ? { name: 'explore' } : initialTab === 'comunidad' ? { name: 'pronto' } : initialTab === 'tienda' ? { name: 'shop' } : { name: 'tables' }
  const [session, setSession] = useState<Session | null>(null)
  const [serverUrl, setServerUrl] = useState<string>('')
  const [busy, setBusy] = useState(false)
  const [tables, setTables] = useState<TableSummary[] | null>(null)
  const [tablesError, setTablesError] = useState<string | null>(null)
  // El catalogo del servidor y los nombres de personaje de los packs que la
  // app no lleva dentro: sin esto las mesas enseñan ids y jerga del motor.
  const [packs, setPacks] = useState<PackOption[]>([])
  const [remoteNames, setRemoteNames] = useState<Record<string, string>>({})
  const [remoteCharacters, setRemoteCharacters] = useState<Record<string, PackCharacter[]>>({})

  const makeClient = useCallback((baseUrl: string) => createApiClient({ baseUrl: normalizeBaseUrl(baseUrl), tokenProvider: () => tokenRef.current, locale: () => language() }), [])

  const unauthorized = useCallback((notice = t('auth.sessionExpired')) => {
    tokenRef.current = null
    void storage.clearSession()
    setSession(null)
    setTables(null)
    setStage({ name: 'connect', notice })
  }, [])

  /**
   * Nombre de pack y de personaje para las mesas que juegan algo que esta app
   * no trae empaquetado. Es informativo: si falla, las mesas siguen abriendose
   * y solo se lee el id, que es lo que pasaba antes.
   */
  const completarNombres = useCallback(
    async (client: ApiClient, lista: readonly TableSummary[]) => {
      const catalogo = await client.listPacks().catch(() => null)
      if (!catalogo) return
      setPacks(catalogo)
      const usados = new Set(lista.map((t) => t.packId))
      const nombres: Record<string, string> = {}
      const personajes: Record<string, PackCharacter[]> = {}
      for (const p of catalogo.filter((p) => p.id !== pack.manifest.id && usados.has(p.id))) {
        personajes[p.id] = await client.listPackCharacters(p.id, p.version).catch(() => [])
        for (const c of personajes[p.id]!) nombres[c.id] = c.name
      }
      if (Object.keys(nombres).length > 0) setRemoteNames((actual) => ({ ...actual, ...nombres }))
      if (Object.keys(personajes).length > 0) setRemoteCharacters((actual) => ({ ...actual, ...personajes }))
    },
    [pack],
  )

  const loadTables = useCallback(
    async (client: ApiClient, quiet = false) => {
      if (!quiet) setBusy(true)
      setTablesError(null)
      try {
        const lista = await client.listTables()
        setTables(lista)
        void completarNombres(client, lista)
      } catch (caught) {
        if (caught instanceof ApiError && caught.isUnauthorized) {
          unauthorized()
          return
        }
        if (!quiet) setTablesError(caught instanceof Error ? caught.message : String(caught))
      } finally {
        if (!quiet) setBusy(false)
      }
    },
    [unauthorized, completarNombres],
  )

  // En la lista de mesas, una invitacion nueva aparece sola: antes habia que
  // tirar para refrescar y nadie sabia que tenia que hacerlo.
  useEffect(() => {
    if (stage.name !== 'tables' || !session) return
    const timer = setInterval(() => void loadTables(session.client, true), 10_000)
    return () => clearInterval(timer)
  }, [stage.name, session, loadTables])

  /** Entrar con un token recien emitido (login o registro): se recuerda y se pasa a las mesas. */
  const enter = async (client: ApiClient, url: string, token: string, user: StoredUser) => {
    tokenRef.current = token
    // Si la sesion caduco, el borrador propio se conserva para quien vuelve a entrar; el de otra cuenta, no.
    await Promise.all([storage.setServerUrl(normalizeBaseUrl(url)), storage.setToken(token), storage.setUser(user), drafts.dropOthers(user.id)])
    setServerUrl(normalizeBaseUrl(url))
    setSession({ client, user })
    setStage(landing)
    void loadTables(client)
    void refreshPush(client)
  }

  useEffect(() => {
    let alive = true
    void (async () => {
      const [url, token, user] = await Promise.all([storage.serverUrl(), storage.token(), storage.user()])
      if (!alive) return
      setServerUrl(url)
      if (token && user) {
        tokenRef.current = token
        const client = makeClient(url)
        try {
          const me = await client.profile()
          if (!alive) return
          const stored = { id: me.id, name: me.name, email: me.email }
          setSession({ client, user: stored })
          setStage(landing)
          void loadTables(client)
          void refreshPush(client)
          return
        } catch (caught) {
          if (!alive) return
          if (caught instanceof ApiError && caught.status > 0) {
            unauthorized(caught.isUnauthorized ? t('auth.sessionExpired') : caught.message)
            return
          }
          setStage({ name: 'connect', notice: t('mobile.onlineRoot.noSePudoConectarCon', { url }) })
          return
        }
      }
      setStage({ name: 'connect', notice: null })
    })()
    return () => {
      alive = false
    }
  }, [makeClient, loadTables, unauthorized])

  const login = async (url: string, email: string, password: string) => {
    setBusy(true)
    const client = makeClient(url)
    try {
      const result = await client.login(email.trim(), password, DEVICE_NAME)
      await enter(client, url, result.token, result.user)
    } catch (caught) {
      const reason = caught instanceof ApiError ? caught.message : String(caught)
      // La misma linea ante cualquier fallo, como la web: no dice si la cuenta existe.
      const message = (await client.needsConfirmedEmail()) ? `${reason} ${t('auth.confirmFirst')}` : reason
      setStage({ name: 'connect', notice: message })
    } finally {
      setBusy(false)
    }
  }

  const register = async (url: string, input: RegisterInput) => {
    setBusy(true)
    const client = makeClient(url)
    try {
      const result = await client.register(input, DEVICE_NAME)
      if (result.kind === 'verify') {
        // Verificacion de correo encendida en la API: sin token hasta pulsar el enlace.
        setServerUrl(normalizeBaseUrl(url))
        setStage({ name: 'connect', notice: `${result.message} ${t('auth.afterVerify')}` })
        return
      }
      await enter(client, url, result.token, result.user)
    } catch (caught) {
      const message = caught instanceof ApiError ? caught.message : String(caught)
      setStage({ name: 'register', notice: message })
    } finally {
      setBusy(false)
    }
  }

  const logout = async () => {
    const client = session?.client
    // Los avisos de este telefono dejan de ir a esa cuenta (con su token, antes de soltarlo).
    if (client) await disablePush(client).catch(() => undefined)
    tokenRef.current = null
    await Promise.all([storage.clearSession(), drafts.drop()])
    setSession(null)
    setTables(null)
    setStage({ name: 'connect', notice: null })
    void client?.logout().catch(() => undefined)
  }

  const setUser = (user: StoredUser) => {
    void storage.setUser(user)
    setSession((current) => (current ? { ...current, user } : current))
  }

  /** La mesa abierta cambio (invitacion): se vuelve a pedir y se sustituye en la etapa. */
  const reloadTable = (client: ApiClient, tableId: string) => {
    void client.table(tableId).then(
      (table) => setStage((current) => (current.name === 'table' && current.table.id === tableId ? { name: 'table', table } : current)),
      () => undefined,
    )
  }

  /** La barra inferior (26-09): Inicio sale a la portada, Mundos y Mesas cambian de pantalla, Comunidad es "Pronto". */
  const goTab = (tab: BottomTab) => {
    if (tab === 'inicio') onExit()
    else if (tab === 'tienda') setStage({ name: 'shop' })
    else if (tab === 'mundos') setStage({ name: 'explore' })
    else if (tab === 'comunidad') setStage({ name: 'pronto' })
    else {
      setStage({ name: 'tables' })
      if (session) void loadTables(session.client)
    }
  }

  if (stage.name === 'booting') {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={theme.colors.accentBright} />
        <Text style={styles.loading}>{t('requireSession.buscandoLaMesa')}</Text>
      </View>
    )
  }

  if (stage.name === 'register') {
    return <RegisterScreen key={serverUrl} initialUrl={serverUrl} busy={busy} notice={stage.notice} onRegister={(url, input) => void register(url, input)} onBack={() => setStage({ name: 'connect', notice: null })} />
  }

  if (stage.name === 'forgot') {
    return <ForgotPasswordScreen key={serverUrl} initialUrl={serverUrl} onBack={() => setStage({ name: 'connect', notice: null })} />
  }

  if (stage.name === 'connect' || !session) {
    return (
      <ConnectScreen
        key={serverUrl}
        initialUrl={serverUrl}
        busy={busy}
        notice={stage.name === 'connect' ? stage.notice : null}
        onLogin={(url, email, password) => void login(url, email, password)}
        onRegister={(url) => {
          setServerUrl(url)
          setStage({ name: 'register', notice: null })
        }}
        onForgot={(url) => {
          setServerUrl(url)
          setStage({ name: 'forgot' })
        }}
        onBack={onExit}
      />
    )
  }

  const screen = () => {
    if (stage.name === 'tables') {
      return (
        <TablesScreen
          client={session.client}
          user={session.user}
          tables={tables}
          loading={busy}
          error={tablesError}
          pack={pack}
          packs={packs}
          remoteNames={remoteNames}
          remoteCharacters={remoteCharacters}
          onOpen={(table) => setStage({ name: 'table', table })}
          onCreate={() => setStage({ name: 'new-table' })}
          onRefresh={() => void loadTables(session.client)}
          onProfile={() => setStage({ name: 'profile' })}
          onTab={goTab}
        />
      )
    }

    if (stage.name === 'explore') {
      return <ExploreScreen client={session.client} onSeason={() => setStage({ name: 'season', from: 'explore' })} onPlay={(packId) => setStage({ name: 'new-table', packId })} onMine={() => setStage({ name: 'worlds' })} onTab={goTab} onUnauthorized={() => unauthorized()} />
    }

    if (stage.name === 'shop') {
      return <ShopScreen client={session.client} user={session.user} onProfile={() => setStage({ name: 'profile' })} onTab={goTab} onUnauthorized={() => unauthorized()} />
    }

    if (stage.name === 'season') {
      const from = stage.from
      return <SeasonScreen client={session.client} back={from === 'profile' ? t('mobile.onlineRoot.perfil') : t('home.mundos')} onBack={() => setStage(from === 'profile' ? { name: 'profile' } : { name: 'explore' })} onUnauthorized={() => unauthorized()} />
    }

    if (stage.name === 'pronto') {
      return <CommunityScreen client={session.client} user={session.user} onTab={goTab} onProfile={() => setStage({ name: 'profile' })} onUnauthorized={() => unauthorized()} />
    }

    if (stage.name === 'worlds') {
      return (
        <WorldsScreen
          client={session.client}
          onBack={() => setStage({ name: 'explore' })}
          onUnauthorized={() => unauthorized()}
        />
      )
    }

    if (stage.name === 'profile') {
      return (
        <ProfileScreen
          client={session.client}
          user={session.user}
          onUserChanged={setUser}
          onSeason={() => setStage({ name: 'season', from: 'profile' })}
          onBack={() => setStage({ name: 'tables' })}
          onUnauthorized={() => unauthorized()}
          // La cuenta ya no existe: limpiar la sesion local sin llamar a la API,
          // que respondera 401 a partir de ahora.
          onDeleted={() => {
            void drafts.drop()
            unauthorized(t('mobile.onlineRoot.tuCuentaSeBorro'))
          }}
          onLogout={() => void logout()}
        />
      )
    }

    if (stage.name === 'new-table') {
      return (
        <NewTableScreen
          client={session.client}
          user={session.user}
          pack={pack}
          initialPackId={stage.packId}
          onBack={() => {
            setStage({ name: 'tables' })
            void loadTables(session.client)
          }}
          onOpen={(table) => setStage({ name: 'table', table })}
          onUnauthorized={() => unauthorized()}
        />
      )
    }

    const me = memberOf(stage.table, session.user.id)
    if (!me) {
      return (
        <View style={styles.center}>
          <Text style={styles.error}>{t('tablePage.noEresMiembroDe')}</Text>
        </View>
      )
    }

    return (
      <TableScreen
        key={stage.table.id}
        client={session.client}
        table={stage.table}
        me={me}
        user={session.user}
        pack={stage.table.packId === pack.manifest.id ? pack : null}
        remoteNames={remoteNames}
        onBack={() => {
          setStage({ name: 'tables' })
          void loadTables(session.client)
        }}
        onTableChanged={() => reloadTable(session.client, stage.table.id)}
        onOpenShop={() => setStage({ name: 'shop' })}
        onUnauthorized={() => unauthorized()}
      />
    )
  }

  // Google Play (02-10): una conexion por sesion, para toda la app.
  return <PlayStoreProvider client={session.client}>{screen()}</PlayStoreProvider>
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12, backgroundColor: theme.colors.bg },
  loading: { fontFamily: theme.fonts.ui, fontSize: 15, color: theme.colors.inkDim },
  error: { fontFamily: theme.fonts.ui, fontSize: 15, color: theme.colors.danger, textAlign: 'center' },
})

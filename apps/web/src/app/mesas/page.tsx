'use client'

import { language, t } from '@rpg-ngn/i18n'
import { ApiError, memberOf, packArtUrl, packPortraitUrl, type ApiClient, type PackCharacter, type PackOption, type TableSummary } from '@rpg-ngn/api-client'
import { characterNameFrom, filterCounts, filterLabel, filterTables, inviteTokenFrom, pendingReceived, relativeTime, neverPlayed, seatLabel, TABLE_FILTERS, tableState, tableStateLabel, worldOf, worldTags, type TableFilter } from '@rpg-ngn/ui-logic'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Portrait } from '../../components/Portrait'
import { RequireSession } from '../../components/RequireSession'
import { ChronicleShortcuts } from '../../components/ChronicleShortcuts'
import { RetireTable } from '../../components/RetireTable'
import { AppShell } from '../../components/shell/AppShell'
import { VerifyEmailNotice } from '../../components/VerifyEmailNotice'
import { ShellIcon } from '../../components/shell/icons'
import { PACK_ID } from '../../lib/pack'
import { usePack } from '../../lib/usePack'
import type { StoredUser } from '../../lib/storage'

export default function TablesPage() {
  return (
    <RequireSession>
      {({ client, user, unauthorized, logout }) => (
        <AppShell user={user} onLogout={logout}>
          <Tables client={client} user={user} unauthorized={unauthorized} />
        </AppShell>
      )}
    </RequireSession>
  )
}

/**
 * Las mesas donde el usuario es miembro, con el tablero de Gabino
 * (`img/design_ui_ux/mesas_ux.png`, 26-09): cabecera sobre la escena,
 * filtros con conteo, orden por ultima actividad y una tarjeta con la
 * portada del mundo, sus etiquetas y quien juega.
 */
function Tables({ client, user, unauthorized }: { client: ApiClient; user: StoredUser; unauthorized: (notice?: string) => void }) {
  const router = useRouter()
  const { pack } = usePack()
  const [tables, setTables] = useState<TableSummary[] | null>(null)
  const [packs, setPacks] = useState<PackOption[]>([])
  // Que menus "Opciones" estan abiertos: la historia de la mesa se pide al abrirlo.
  const [openOptions, setOpenOptions] = useState<Record<string, boolean>>({})
  // Personajes de los packs que la web no lleva dentro: nombre y retrato.
  const [remote, setRemote] = useState<Record<string, PackCharacter[]>>({})
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [filter, setFilter] = useState<TableFilter>('todas')
  const [joining, setJoining] = useState(false)
  const [link, setLink] = useState('')
  const [linkError, setLinkError] = useState<string | null>(null)
  const [pendingFriends, setPendingFriends] = useState(0)

  const load = useCallback(
    async (quiet = false) => {
      if (!quiet) setLoading(true)
      setError(null)
      try {
        const [list, friendships] = await Promise.all([client.listTables(), client.listFriendships().catch(() => [])])
        setTables(list)
        setPendingFriends(pendingReceived(friendships, user.id).length)
      } catch (caught) {
        if (caught instanceof ApiError && caught.isUnauthorized) unauthorized()
        else if (!quiet) setError(caught instanceof Error ? caught.message : String(caught))
      } finally {
        if (!quiet) setLoading(false)
      }
    },
    [client, unauthorized, user.id],
  )

  // Una invitacion o una solicitud nuevas aparecen solas.
  useEffect(() => {
    void load()
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') void load(true)
    }, 10_000)
    return () => clearInterval(timer)
  }, [load])

  // Clave estable de los packs en juego: `tables` cambia de referencia en cada sondeo.
  const packIds = [...new Set((tables ?? []).map((t) => t.packId))].sort().join(',')

  useEffect(() => {
    if (packIds === '') return
    let alive = true
    void client.listPacks().then(
      async (catalogo) => {
        if (!alive) return
        setPacks(catalogo)
        const usados = new Set(packIds.split(','))
        const personajes: Record<string, PackCharacter[]> = {}
        for (const p of catalogo.filter((p) => p.id !== PACK_ID && usados.has(p.id))) {
          personajes[p.id] = await client.listPackCharacters(p.id, p.version, language()).catch(() => [])
        }
        if (alive) setRemote((actual) => ({ ...actual, ...personajes }))
      },
      () => undefined,
    )
    return () => {
      alive = false
    }
  }, [client, packIds])

  const remoteNames = useMemo(() => Object.fromEntries(Object.values(remote).flat().map((c) => [c.id, c.name])), [remote])
  const nameOf = (id: string) => characterNameFrom(pack, remoteNames, id)
  const portraitOf = (packId: string, characterId: string | null): { path: string | null; uri: string | null } => {
    if (!characterId) return { path: null, uri: null }
    if (packId === PACK_ID) return { path: pack?.characters.get(characterId)?.portrait ?? null, uri: null }
    const c = (remote[packId] ?? []).find((x) => x.id === characterId)
    return { path: null, uri: packPortraitUrl(packId, c?.portrait) }
  }

  const counts = useMemo(() => filterCounts(tables ?? []), [tables])
  const shown = useMemo(() => filterTables(tables ?? [], filter), [tables, filter])

  const join = () => {
    const token = inviteTokenFrom(link)
    if (!token) {
      setLinkError(t('play.notInviteLink'))
      return
    }
    router.push(`/unirse/${token}`)
  }

  return (
    <div className="mesas">
      <section className="mesas-hero">
        <h1>{t('tablesPage.tusMesas')}</h1>
        <p className="sub">{t('tablesPage.historiasEnLasQue')}</p>
        <div className="acciones">
          <Link href="/mesas/nueva" className="btn primary grande">
            <ShellIcon name="mas" />
            {t('tablesPage.crearMesa')}
          </Link>
          <button type="button" className="btn grande" aria-expanded={joining} onClick={() => setJoining((v) => !v)}>
            <ShellIcon name="enlace" />
            {t('tablesPage.unirmeConEnlace')}
          </button>
        </div>
        {joining ? (
          <form
            className="unirme"
            onSubmit={(e) => {
              e.preventDefault()
              join()
            }}
          >
            <input className="input" value={link} onChange={(e) => (setLink(e.target.value), setLinkError(null))} placeholder={t('tablesPage.httpsAdastramentisComUnirse')} aria-label={t('tablesPage.enlaceDeInvitacion')} autoFocus />
            <button type="submit" className="btn primary">
              {t('tablesPage.entrar')}
            </button>
            {linkError ? <span className="error">{linkError}</span> : null}
          </form>
        ) : null}
      </section>

      {error ? <div className="error">{error}</div> : null}
      {pendingFriends > 0 ? (
        <Link href="/comunidad" className="notice" style={{ display: 'block', marginBottom: 14 }}>
          {pendingFriends === 1 ? t('play.friendRequestOne') : t('play.friendRequestMany', { count: pendingFriends })}
        </Link>
      ) : null}

      <VerifyEmailNotice client={client} />

      <div className="mesas-filtros" role="tablist" aria-label={t('tablesPage.filtrarMesas')}>
        {TABLE_FILTERS.map((f) => (
          <button key={f} type="button" role="tab" aria-selected={filter === f} className={filter === f ? 'active' : undefined} onClick={() => setFilter(f)}>
            {filterLabel(f, counts[f])}
          </button>
        ))}
        <span className="orden">
          <ShellIcon name="orden" />
          {t('tablesPage.ultimaActividad')}
        </span>
      </div>

      {tables === null && loading ? <p className="hint">{t('tablesPage.buscandoTusMesas')}</p> : null}
      {tables !== null && shown.length === 0 ? (
        <p className="hint">{filter === 'todas' ? t('play.noTablesYet') : t('play.noTablesHere')}</p>
      ) : null}

      <div className="mesa-lista">
        {shown.map((table) => {
          const me = memberOf(table, user.id)
          const world = worldOf(table, packs)
          const cover = packArtUrl(table.packId, world?.catalog?.cover)
          const state = tableState(table)
          const others = table.members.filter((m) => m.id !== me?.id)
          const shownMembers = table.members.slice(0, 3)
          const extra = table.members.length - shownMembers.length
          const text = table.premise ?? world?.catalog?.synopsis ?? world?.tagline ?? null
          return (
            <article key={table.id} className={`mesa-card ${state}`}>
              <Link href={`/mesas/${table.id}`} className="portada" tabIndex={-1} aria-hidden>
                {cover ? <img src={cover} alt="" loading="lazy" /> : <span className="sin-portada">{(world?.name ?? table.name).charAt(0)}</span>}
              </Link>
              <div className="cuerpo">
                <div className="linea">
                  <Link href={`/mesas/${table.id}`} className="nombre">
                    {table.name}
                  </Link>
                  <span className={`estado ${state}`}>{tableStateLabel(table)}</span>
                </div>
                <div className="asiento">{seatLabel(me, nameOf)}</div>
                {world?.catalog ? (
                  <ul className="etiquetas">
                    {worldTags(world.catalog).map((t) => (
                      <li key={t}>{t}</li>
                    ))}
                  </ul>
                ) : (
                  <div className="etiquetas">{world?.name ?? table.packId}</div>
                )}
                {text ? <p className="sinopsis">{text}</p> : null}
                {!table.campaignId ? <div className="error">{t('tablesPage.estaMesaNoTiene')}</div> : null}
              </div>
              {/* Quien juega arriba y la fecha debajo, a la derecha (Gabino, 26-09). */}
              <div className="lado">
                <div className="avatares" title={others.map((m) => m.userName).filter(Boolean).join(', ')}>
                  {shownMembers.map((m) => {
                    const p = portraitOf(table.packId, m.characterId)
                    return <Portrait key={m.id} path={p.path} uri={p.uri} name={m.characterId ? nameOf(m.characterId) : (m.userName ?? '?')} size={40} />
                  })}
                  {extra > 0 ? <span className="mas">+{extra}</span> : null}
                </div>
                <div className="actividad">
                  <span>{t('tablesPage.ultimaActividad')}</span>
                  <span>{relativeTime(table.lastActivityAt) || '—'}</span>
                </div>
                <div className="botones">
                  <Link href={`/mesas/${table.id}`} className="btn primary">
                    <ShellIcon name="jugar" />
                    {neverPlayed(table) ? t('tablesPage.abrirMesa') : t('tablesPage.continuar')}
                  </Link>
                  <details className="opciones" onToggle={(e) => {
                      // Se lee antes: dentro del setState el evento ya no tiene currentTarget (y la pagina se caia, 02-10).
                      const open = e.currentTarget.open
                      setOpenOptions((ids) => ({ ...ids, [table.id]: open }))
                    }}>
                    <summary className="btn">
                      <ShellIcon name="opciones" />
                      {t('tablesPage.opciones')}
                    </summary>
                    <div className="menu">
                      {/* Solo al abrir: si no, cada tarjeta pediria su historia al cargar la pagina. */}
                      {openOptions[table.id] ? <ChronicleShortcuts client={client} tableId={table.id} /> : null}
                      <RetireTable client={client} table={table} host={me?.role === 'host'} onChanged={() => void load(true)} />
                    </div>
                  </details>
                </div>
              </div>
            </article>
          )
        })}
      </div>

    </div>
  )
}

'use client'

import { t } from '@rpg-ngn/i18n'
import { ApiError, type ApiClient, type AuthUser, type Friendship, type PackCharacter, type TableSummary } from '@rpg-ngn/api-client'
import type { LoadedPack } from '@rpg-ngn/content'
import { acceptedFriends, tableLanguageOf, characterNameFrom, freeCharacters, freeRemoteCharacters, friendshipWith, knownByEmail, pendingReceived, remoteCharacterNames, takenCharacters } from '@rpg-ngn/ui-logic'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { CharacterPicker } from './CharacterPicker'
import { RemoteCharacterPicker } from './RemoteCharacterPicker'

interface Props {
  client: ApiClient
  table: TableSummary
  meId: string
  pack: LoadedPack | null
  /** La mesa cambio (invitacion nueva): que el padre la recargue. */
  onChanged: () => void
  onUnauthorized: () => void
}

/**
 * Invitar amigos por correo. La API exige amistad aceptada antes de invitar
 * (docs/09, "Auth: la mesa es un contrato"), asi que aqui se ve en que punto
 * esta cada amistad, se aceptan las pendientes propias y se invita con
 * personaje cuando ya son amigos. Quien ya esta en la mesa y su presencia se
 * ven en Jugadores, no aqui (docs/18, D-UX-7).
 */
export function InvitePanel({ client, table, meId, pack, onChanged, onUnauthorized }: Props) {
  const [friendships, setFriendships] = useState<Friendship[]>([])
  const [email, setEmail] = useState('')
  const [found, setFound] = useState<AuthUser | null>(null)
  const [characterId, setCharacterId] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [searchDenied, setSearchDenied] = useState(false)

  // De un pack que la web no lleva dentro, los personajes los da la API. Sin
  // esto, invitar a la boticaria ofrecia cero personajes (VAM del 19-09).
  const [remote, setRemote] = useState<PackCharacter[]>([])
  useEffect(() => {
    if (pack) return
    let alive = true
    void client.listPackCharacters(table.packId, table.packVersion, tableLanguageOf(table.settings)).then(
      (result) => {
        if (alive) setRemote(result)
      },
      () => undefined,
    )
    return () => {
      alive = false
    }
  }, [client, pack, table.packId, table.packVersion])
  const remoteNames = useMemo(() => remoteCharacterNames(remote), [remote])
  const nameOf = useCallback((id: string) => characterNameFrom(pack, remoteNames, id), [pack, remoteNames])
  const freeRemote = useMemo(() => freeRemoteCharacters(remote, table.members), [remote, table.members])

  const loadFriendships = useCallback(async () => {
    try {
      setFriendships(await client.listFriendships())
    } catch (caught) {
      if (caught instanceof ApiError && caught.isUnauthorized) onUnauthorized()
      else setNotice(caught instanceof Error ? caught.message : String(caught))
    }
  }, [client, onUnauthorized])

  useEffect(() => {
    void loadFriendships()
  }, [loadFriendships])

  const act = async (action: () => Promise<void>) => {
    setBusy(true)
    setNotice(null)
    try {
      await action()
    } catch (caught) {
      if (caught instanceof ApiError && caught.isUnauthorized) {
        onUnauthorized()
        return
      }
      setNotice(caught instanceof Error ? caught.message : String(caught))
    } finally {
      setBusy(false)
    }
  }

  const search = () =>
    act(async () => {
      setFound(null)
      const value = email.trim().toLowerCase()
      if (!value) return
      // Primero entre los amigos ya conocidos (no necesita permiso de busqueda).
      const known = knownByEmail(friendships, meId, value)
      if (known) {
        setFound(known)
        return
      }
      try {
        // Lookup por correo exacto, abierto a cualquier cuenta (entrega 5b).
        const user = await client.lookupUser(value)
        if (!user) setNotice(t('play.noAccount', { email: value }))
        else if (user.id === meId) setNotice(t('play.ownEmail'))
        else setFound(user)
      } catch (caught) {
        if (caught instanceof ApiError && caught.isForbidden) {
          setSearchDenied(true)
          setNotice(t('play.cannotSearch'))
          return
        }
        throw caught
      }
    })

  const state = found ? friendshipWith(friendships, meId, found.id) : null
  const alreadyMember = found ? table.members.some((m) => m.userId === found.id) : false
  const free = useMemo(() => (pack ? freeCharacters(pack, table.members) : []), [pack, table.members])
  const taken = useMemo(() => takenCharacters(table.members), [table.members])
  const pending = pendingReceived(friendships, meId)
  const friends = acceptedFriends(friendships, meId).filter((u) => !table.members.some((m) => m.userId === u.id))

  const request = (userId: string) => act(async () => (await client.requestFriendship(userId), loadFriendships()))
  const accept = (friendshipId: string) => act(async () => (await client.acceptFriendship(friendshipId), loadFriendships()))
  const invite = () =>
    act(async () => {
      if (!found) return
      await client.invite(table.id, found.id, characterId)
      setFound(null)
      setEmail('')
      setCharacterId(null)
      onChanged()
    })

  return (
    <div className="invite stack">
      {pending.length > 0 ? (
        <div>
          <div className="label">{t('invitePanel.solicitudesDeAmistadPendientes')}</div>
          <div className="stack">
            {pending.map((f) => (
              <div key={f.id} className="row">
                <span>
                  {f.user.name} {f.user.email ? <span className="muted">({f.user.email})</span> : null}
                </span>
                <button type="button" className="btn small" onClick={() => void accept(f.id)} disabled={busy}>
                  {t('invitePanel.aceptar')}
                </button>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      <div>
        <div className="label" style={{ marginTop: pending.length > 0 ? undefined : 0 }}>
          {t('invitePanel.invitarPorCorreo')}
        </div>
        <form
          className="row"
          onSubmit={(e) => {
            e.preventDefault()
            void search()
          }}
        >
          <input className="input" type="email" name="correo" value={email} onChange={(e) => setEmail(e.target.value)} placeholder={t('invitePanel.correoEjemploCom')} style={{ flex: 1, minWidth: 200 }} disabled={busy} />
          <button type="submit" className="btn" disabled={busy || !email.trim()}>
            {t('invitePanel.buscar')}
          </button>
        </form>
        {friends.length > 0 ? (
          <div className="row" style={{ marginTop: 8 }}>
            <span className="hint">{t('invitePanel.amigos')}</span>
            {friends.map((u) => (
              <button
                key={u.id}
                type="button"
                className="btn ghost small"
                onClick={() => {
                  setEmail(u.email)
                  setFound(u)
                  setNotice(null)
                }}
              >
                {u.name}
              </button>
            ))}
          </div>
        ) : null}
        {searchDenied && friends.length === 0 && pending.length === 0 ? <p className="hint">{t('invitePanel.cuandoAlguienTeMande')}</p> : null}
      </div>

      {notice ? <div className="error">{notice}</div> : null}

      {found && state ? (
        <div className="found">
          <div className="who">
            {found.name}
            {found.email ? <small>{found.email}</small> : null}
          </div>
          {alreadyMember ? <span className="chip done">{t('invitePanel.yaEstaEnLa')}</span> : null}
          {!alreadyMember && state.kind === 'none' ? (
            <button type="button" className="btn primary" onClick={() => void request(found.id)} disabled={busy}>
              {t('invitePanel.enviarSolicitudDeAmistad')}
            </button>
          ) : null}
          {!alreadyMember && state.kind === 'requested' ? <span className="chip">{t('invitePanel.solicitudEnviadaFaltaQue')}</span> : null}
          {!alreadyMember && state.kind === 'received' ? (
            <button type="button" className="btn primary" onClick={() => void accept(state.friendship.id)} disabled={busy}>
              {t('invitePanel.aceptarSuSolicitud')}
            </button>
          ) : null}
          {!alreadyMember && state.kind === 'accepted' ? <span className="chip done">{t('invitePanel.amigos2')}</span> : null}
        </div>
      ) : null}

      {found && state?.kind === 'accepted' && !alreadyMember ? (
        <div className="stack">
          <div className="label">{t('invitePanel.personajePara', { name: found.name })}</div>
          {pack ? (
            <CharacterPicker characters={free} taken={taken} value={characterId} onChange={setCharacterId} allowNone noneContext="invite" />
          ) : remote.length > 0 ? (
            <RemoteCharacterPicker packId={table.packId} characters={freeRemote} taken={taken} value={characterId} onChange={setCharacterId} allowNone noneContext="invite" />
          ) : (
            <p className="hint">{t('invitePanel.cargandoLosPersonajesDel')}</p>
          )}
          <div className="row">
            <button type="button" className="btn primary" onClick={() => void invite()} disabled={busy}>
              {busy ? <span className="spinner" aria-hidden /> : null}
              {t('invitePanel.invitarALaMesa')}
            </button>
            <span className="hint">{characterId ? t('play.willPlay', { name: nameOf(characterId) }) : t('play.picksOnJoin')}</span>
          </div>
        </div>
      ) : null}
    </div>
  )
}

import { ApiError, packPortraitUrl, type ApiClient, type AuthUser, type Friendship, type PackCharacter, type TableSummary } from '@rpg-ngn/api-client'
import type { LoadedPack } from '@rpg-ngn/content'
import { t } from '@rpg-ngn/i18n'
import { acceptedFriends, characterNameFrom, freeCharacters, freeRemoteCharacters, friendshipWith, knownByEmail, memberLine, pendingReceived, remoteCharacterNames, remotePortraitOf, takenCharacters } from '@rpg-ngn/ui-logic'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native'
import { theme } from '../theme'
import { Button } from './Button'
import { CharacterPicker } from './CharacterPicker'
import { SectionTitle } from './Panel'
import { Portrait } from './Portrait'

interface Props {
  client: ApiClient
  table: TableSummary
  meId: string
  pack: LoadedPack | null
  /** La mesa cambio (invitacion nueva): que el padre la recargue. */
  onChanged: () => void
  onUnauthorized: () => void
  /** En Jugadores la lista de la mesa ya esta arriba: no repetirla (docs/18, D-UX-7). */
  hideMembers?: boolean | undefined
}

/**
 * Invitar amigos por correo, como en la web. La API exige amistad aceptada
 * antes de invitar (docs/09, "Auth: la mesa es un contrato"), asi que aqui
 * se ve en que punto esta cada amistad, se aceptan las pendientes propias y
 * se invita con personaje cuando ya son amigos. La cuenta se busca por
 * correo exacto con `users/lookup`, abierto a cualquier cuenta.
 */
export function InvitePanel({ client, table, meId, pack, onChanged, onUnauthorized, hideMembers = false }: Props) {
  const [friendships, setFriendships] = useState<Friendship[]>([])
  const [email, setEmail] = useState('')
  const [found, setFound] = useState<AuthUser | null>(null)
  const [characterId, setCharacterId] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)

  // De un pack que la app no lleva dentro, los personajes y retratos los da la
  // API. Sin esto, invitar a la boticaria ofrecia cero personajes.
  const [remote, setRemote] = useState<PackCharacter[]>([])
  useEffect(() => {
    if (pack) return
    let alive = true
    void client.listPackCharacters(table.packId, table.packVersion).then(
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
  const uriOf = useCallback(
    (characterId: string | null | undefined) => {
      const path = packPortraitUrl(table.packId, remotePortraitOf(remote, characterId))
      return path ? `${client.baseUrl}${path}` : null
    },
    [client.baseUrl, table.packId, remote],
  )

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
      // Primero entre los ya conocidos (no hace falta preguntar al servidor).
      const known = knownByEmail(friendships, meId, value)
      if (known) {
        setFound(known)
        return
      }
      const user = await client.lookupUser(value)
      if (!user) setNotice(t('mobile.friendsPanel.noAccountWithEmail', { email: value }))
      else if (user.id === meId) setNotice(t('play.ownEmail'))
      else setFound(user)
    })

  const state = found ? friendshipWith(friendships, meId, found.id) : null
  const alreadyMember = found ? table.members.some((m) => m.userId === found.id) : false
  const free = useMemo(
    () => (pack ? freeCharacters(pack, table.members) : freeRemoteCharacters(remote, table.members).map((c) => ({ id: c.id, name: c.name, race: c.race, class: c.characterClass, roles: c.roles, portraitUri: uriOf(c.id) }))),
    [pack, remote, table.members, uriOf],
  )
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
    <View style={styles.wrap}>
      {hideMembers ? null : <SectionTitle>{t('playersPanel.enLaMesa')}</SectionTitle>}
      {(hideMembers ? [] : table.members).map((member) => (
        <View key={member.id} style={styles.member}>
          <Portrait
            path={member.characterId ? (pack?.characters.get(member.characterId)?.portrait ?? null) : null}
            uri={pack ? null : uriOf(member.characterId)}
            name={member.characterId ? nameOf(member.characterId) : (member.userName ?? '?')}
            size={32}
          />
          <Text style={styles.memberText}>{memberLine(member, nameOf)}</Text>
          {member.characterId ? (
            <Button label={member.present === false ? t('mobile.invitePanel.presente') : t('mobile.invitePanel.ausente')} small busy={busy} onPress={() => void act(async () => (await client.setPresence(table.id, member.id, member.present === false), onChanged()))} />
          ) : null}
        </View>
      ))}

      {pending.length > 0 ? (
        <>
          <SectionTitle>{t('invitePanel.solicitudesDeAmistadPendientes')}</SectionTitle>
          {pending.map((f) => (
            <View key={f.id} style={styles.row}>
              <Text style={styles.rowText}>{f.user.email ? `${f.user.name} (${f.user.email})` : f.user.name}</Text>
              <Button label={t('invitePanel.aceptar')} small busy={busy} onPress={() => void accept(f.id)} />
            </View>
          ))}
        </>
      ) : null}

      <SectionTitle>{t('invitePanel.invitarPorCorreo')}</SectionTitle>
      <View style={styles.row}>
        <TextInput
          value={email}
          onChangeText={setEmail}
          placeholder={t('invitePanel.correoEjemploCom')}
          placeholderTextColor={theme.colors.inkFaint}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="email-address"
          editable={!busy}
          onSubmitEditing={() => void search()}
          returnKeyType="search"
          style={styles.input}
        />
        <Button label={t('invitePanel.buscar')} small busy={busy} disabled={!email.trim()} onPress={() => void search()} />
      </View>
      {friends.length > 0 ? (
        <View style={styles.chips}>
          <Text style={styles.hint}>{t('invitePanel.amigos')}</Text>
          {friends.map((u) => (
            <Pressable
              key={u.id}
              onPress={() => {
                setEmail(u.email)
                setFound(u)
                setNotice(null)
              }}
              style={styles.chip}
            >
              <Text style={styles.chipText}>{u.name}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
      {notice ? <Text style={styles.notice}>{notice}</Text> : null}

      {found && state ? (
        <View style={styles.found}>
          <Text style={styles.foundName}>{found.name}</Text>
          {found.email ? <Text style={styles.foundEmail}>{found.email}</Text> : null}
          {alreadyMember ? <Text style={styles.state}>{t('mobile.invitePanel.yaEstaEnLaMesa')}</Text> : null}
          {!alreadyMember && state.kind === 'none' ? <Button label={t('invitePanel.enviarSolicitudDeAmistad')} primary busy={busy} onPress={() => void request(found.id)} /> : null}
          {!alreadyMember && state.kind === 'requested' ? <Text style={styles.state}>{t('mobile.friendsPanel.requestSentWaiting')}</Text> : null}
          {!alreadyMember && state.kind === 'received' ? <Button label={t('invitePanel.aceptarSuSolicitud')} primary busy={busy} onPress={() => void accept(state.friendship.id)} /> : null}
          {!alreadyMember && state.kind === 'accepted' ? <Text style={styles.state}>{t('mobile.invitePanel.sonAmigosElige')}</Text> : null}
        </View>
      ) : null}

      {found && state?.kind === 'accepted' && !alreadyMember ? (
        <>
          <Text style={styles.label}>{t('mobile.invitePanel.personajeParaNombre', { name: found.name })}</Text>
          {pack || remote.length > 0 ? <CharacterPicker characters={free} taken={taken} value={characterId} onChange={setCharacterId} allowNone noneContext="invite" /> : <Text style={styles.hint}>{t('invitePanel.cargandoLosPersonajesDel')}</Text>}
          <Text style={styles.hint}>{characterId ? t('play.willPlay', { name: nameOf(characterId) }) : t('play.picksOnJoin')}</Text>
          <Button label={t('mobile.invitePanel.invitarALaMesa')} primary busy={busy} onPress={() => void invite()} />
        </>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: { gap: 8 },
  label: { fontFamily: theme.fonts.uiMedium, fontSize: 12, letterSpacing: 0.2, color: theme.colors.inkDim, marginTop: 10 },
  member: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  memberText: { flex: 1, fontFamily: theme.fonts.ui, fontSize: 15, color: theme.colors.ink },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  rowText: { flex: 1, fontFamily: theme.fonts.ui, fontSize: 14, color: theme.colors.ink },
  input: { flex: 1, fontFamily: theme.fonts.ui, fontSize: 15, color: theme.colors.ink, backgroundColor: theme.colors.panel, borderWidth: 1, borderColor: theme.colors.borderSoft, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  chip: { borderWidth: 1, borderColor: theme.colors.border, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 },
  chipText: { fontFamily: theme.fonts.ui, fontSize: 13, color: theme.colors.ink },
  hint: { fontFamily: theme.fonts.ui, fontSize: 13, color: theme.colors.inkDim },
  notice: { fontFamily: theme.fonts.ui, fontSize: 13, color: theme.colors.danger },
  found: { backgroundColor: theme.colors.panel, borderWidth: 1, borderColor: theme.colors.borderSoft, borderRadius: theme.radius, padding: 12, gap: 6 },
  foundName: { fontFamily: theme.fonts.serifSemiBold, fontSize: 16, color: theme.colors.ink },
  foundEmail: { fontFamily: theme.fonts.ui, fontSize: 13, color: theme.colors.inkDim },
  state: { fontFamily: theme.fonts.ui, fontSize: 14, color: theme.colors.ink },
})

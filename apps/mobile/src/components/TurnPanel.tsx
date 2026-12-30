import type { TableState, TurnView } from '@rpg-ngn/api-client'
import { t } from '@rpg-ngn/i18n'
import { appendRoll, correctingLine, countdownLine, moreIdeasButton, QUICK_DICE, rollLabel, turnLine, type Countdown, type DiceMode, type TurnProgress } from '@rpg-ngn/ui-logic'
import { useEffect, useRef, useState } from 'react'
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native'
import { drafts } from '../online/storage'
import { theme } from '../theme'
import { Button } from './Button'
import { DiceRoller, type RollOutcome } from './dice'
import { HoldDie } from './HoldDie'
import { Icon, ICON } from './Icon'

interface Props {
  /** De quien y de que mesa es el borrador que se guarda en el telefono. */
  userId: string
  tableId: string
  turn: TurnView | null
  progress: TurnProgress
  nameOf: (characterId: string) => string
  busy: boolean
  /** Ultimo aviso de una accion (409, 422, 403). */
  notice: string | null
  /** La mesa se quedo sin turnos: el aviso ya armado, o null. */
  outOfTurns?: string | null
  hasCharacter: boolean
  /** Quien tira en esta mesa; con `engine` los dados de aqui no pintan nada. */
  diceMode: DiceMode
  /** Cuenta atras antes de narrar, o en espera si alguien pidio un momento. */
  countdown: Countdown
  /** Quien esta, escribe, respondio o se fue (seatsSummary). */
  seatsLine?: string | null | undefined
  /** `correction`: cambia lo ya enviado en este turno. */
  onRespond: (text: string, correction?: boolean) => Promise<boolean>
  onClose: (force: boolean) => void
  onHold: (held: boolean) => void
  /** Este jugador empieza (y renueva) o termina de corregir: la mesa lo espera. */
  onCorrecting: (turnId: number, correcting: boolean) => void
  isHost: boolean
  /** El cuadro tiene texto: la mesa ve "escribiendo". */
  onTyping: (typing: boolean) => void
  /** El cuadro tomo el foco: la pantalla baja la narracion al final para que se vea lo ultimo sobre el teclado. */
  onFocusInput?: (() => void) | undefined
  /** Si a este jugador le falta tirar la Fortuna de la sesion. */
  fortunePending: boolean
  /** Pide la tirada a la API; devuelve el numero que saco el servidor. */
  onFortune: () => Promise<number>
  /** Suelta el dado de la tirada que el GM pidio (`progress.mustRoll`); el numero lo pone el servidor. */
  /** Suelta el dado pedido; `text` es lo que intenta con la tirada (va en el mismo turno). */
  onRoll: (text?: string) => Promise<RollOutcome>
  /** El dado ya aterrizo: la mesa se refresca sin esperar al sondeo. */
  onRolled: () => void
  /** Ideas de accion del GM para este personaje (E10b); el cuadro sigue libre. */
  suggestions: string[]
  /** Si puede pedir "Otras" ideas y en que condiciones. */
  ideas: TableState['ideas']
  /** Pide dos ideas nuevas al director; devuelve las que sustituyen a las de arriba. */
  onMoreIdeas: () => Promise<string[]>
  /** Se abre solo cuando quien lee bajo hasta el final y el director ya no narra (como la web). */
  autoOpen: boolean
  /** Avisa si el cuadro esta abierto: la escena de fondo cede alto mientras se escribe. */
  onComposingChange?: (open: boolean) => void
}

/**
 * Cuadro de respuesta siempre visible (docs/09): quien respondio y quien
 * falta (nombres, nunca textos), el cuadro para escribir si toca, y el
 * cierre cuando no falta nadie. Mientras el GM narra, solo el aviso. Con el
 * teclado abierto los chips se esconden para que el cuadro y Enviar quepan.
 */
export function TurnPanel({ userId, tableId, turn, progress, nameOf, busy, notice, outOfTurns, hasCharacter, diceMode, countdown, seatsLine, onRespond, onClose, onHold, onCorrecting, isHost, onTyping, onFocusInput, fortunePending, onFortune, onRoll, onRolled, suggestions, ideas, onMoreIdeas, autoOpen, onComposingChange }: Props) {
  const [showIdeas, setShowIdeas] = useState(true)
  // "Otras" ideas: las nuevas se enseñan al momento, sin esperar al sondeo.
  const [freshIdeas, setFreshIdeas] = useState<string[] | null>(null)
  const [askingIdeas, setAskingIdeas] = useState(false)
  const [ideasError, setIdeasError] = useState<string | null>(null)
  useEffect(() => {
    setFreshIdeas(null)
    setIdeasError(null)
  }, [turn?.id])
  const shownIdeas = freshIdeas ?? suggestions
  const moreButton = moreIdeasButton(ideas.more)
  const askMore = async () => {
    if (askingIdeas) return
    setAskingIdeas(true)
    setIdeasError(null)
    try {
      setFreshIdeas(await onMoreIdeas())
      setShowIdeas(true)
    } catch (error) {
      setIdeasError(error instanceof Error ? error.message : t('play.ideasFailed'))
    } finally {
      setAskingIdeas(false)
    }
  }
  const [opened, setOpened] = useState(false)
  // Plegado a mano: manda sobre la apertura sola hasta el turno siguiente.
  const [folded, setFolded] = useState(false)
  useEffect(() => {
    setOpened(false)
    setFolded(false)
  }, [turn?.id])
  const [text, setText] = useState('')
  // Corregir lo enviado mientras el turno siga abierto (03-10), como la web.
  const [editing, setEditing] = useState(false)
  const [lastSent, setLastSent] = useState<string | null>(null)
  // La correccion que no llego antes del cierre: se ofrece en el turno nuevo, nunca pasa sola.
  const [missed, setMissed] = useState<string | null>(null)
  const openTurn = turn?.status === 'open' ? turn.id : null
  // Solo se guarda lo que la persona cambia, y en el turno en que lo cambia.
  // Corregir una respuesta ya enviada no deja borrador.
  const textNow = useRef(text)
  textNow.current = text
  const write = (value: string) => {
    setText(value)
    textNow.current = value
    if (openTurn !== null && !editing) void drafts.save({ userId, tableId, turnId: openTurn }, value)
  }
  // Al entrar, lo que se quedo a medias en este mismo turno. Si ya escribe, no se pisa: pasa a ser el borrador de este turno.
  const restoredFor = useRef<number | null>(null)
  useEffect(() => {
    if (openTurn === null || !progress.canRespond || restoredFor.current === openTurn) return
    let alive = true
    void drafts.open({ userId, tableId, turnId: openTurn }, () => (alive ? textNow.current : '')).then((draft) => {
      if (!alive) return
      restoredFor.current = openTurn
      if (draft) setText((current) => current || draft)
    })
    return () => {
      alive = false
    }
  }, [openTurn, progress.canRespond, userId, tableId])
  // Ya respondio (aqui o en otro dispositivo): lo escrito no debe pasar al turno siguiente.
  useEffect(() => {
    if (!progress.hasResponded || editing) return
    void drafts.drop()
    setText('')
  }, [progress.hasResponded, editing])
  useEffect(() => {
    // Lo que se corregia era del turno que cerro: no pasa al nuevo ni queda como su borrador.
    const written = textNow.current.trim()
    setMissed(editing && written !== '' && written !== lastSent ? written : null)
    if (editing) {
      textNow.current = ''
      setText('')
    }
    setEditing(false)
    setLastSent(null)
  }, [turn?.id])
  // Mientras se corrige, la mesa espera: lo decide el servidor, que lo sabe por
  // este aviso. Se renueva porque caduca solo (pestaña cerrada, sin red).
  const correctingRef = useRef(onCorrecting)
  const editingTurn = useRef<number | null>(null)
  correctingRef.current = onCorrecting
  useEffect(() => {
    if (!editing || openTurn === null || editingTurn.current !== openTurn) return
    correctingRef.current(openTurn, true)
    const timer = setInterval(() => correctingRef.current(openTurn, true), 10_000)
    return () => {
      clearInterval(timer)
      correctingRef.current(openTurn, false)
    }
  }, [editing, openTurn])
  const canWrite = progress.canRespond || (editing && turn?.status === 'open' && progress.hasResponded)
  const composing = editing || (!folded && (opened || autoOpen || text.length > 0))
  useEffect(() => onComposingChange?.(composing && canWrite), [composing, canWrite, onComposingChange])
  // La tirada pedida: el numero se queda en pantalla hasta que el sondeo
  // trae el bloque y la peticion deja de estar pendiente.
  const [rollError, setRollError] = useState<string | null>(null)
  const [landed, setLanded] = useState<{ die: string; outcome: RollOutcome } | null>(null)
  // La peticion se recuerda hasta que cambia el turno: el sondeo la quita en
  // cuanto el servidor registra la tirada, y eso pasa a media animacion; si
  // la tarjeta se fuera con ella, el dado se desmontaria antes de aterrizar.
  const [activeRoll, setActiveRoll] = useState<TurnProgress['mustRoll']>(null)
  // Este dado ya se solto: aunque el sondeo diga "respondio" antes de que
  // aterrice, la tarjeta se queda para enseñar el numero.
  const [started, setStarted] = useState(false)
  // Lo que intenta con la tirada ("si paso, salto el muro"): sale con el dado.
  const [rollText, setRollText] = useState('')
  useEffect(() => {
    setLanded(null)
    setRollError(null)
    setActiveRoll(null)
    setStarted(false)
    setRollText('')
  }, [turn?.id])
  useEffect(() => {
    if (progress.mustRoll) setActiveRoll(progress.mustRoll)
  }, [progress.mustRoll])
  // Respondio por otro lado (otro dispositivo) sin soltar este dado: no hay nada que enseñar.
  useEffect(() => {
    if (progress.hasResponded && !started && !progress.mustRoll) setActiveRoll(null)
  }, [progress.hasResponded, progress.mustRoll, started])
  const [focused, setFocused] = useState(false)
  const line = turnLine(turn, progress, nameOf)
  const [fortuneError, setFortuneError] = useState<string | null>(null)
  // Tras caer el dado el cuadro se va sin esperar al siguiente sondeo.
  const [fortuneLanded, setFortuneLanded] = useState(false)
  useEffect(() => {
    if (!fortunePending) setFortuneLanded(false)
  }, [fortunePending])

  const send = async () => {
    const value = text.trim()
    if (!value || busy) return
    onTyping(false)
    if (await onRespond(value, editing)) {
      void drafts.drop()
      setText('')
      setLastSent(value)
      setEditing(false)
    }
  }

  const startEdit = () => {
    editingTurn.current = openTurn
    setText(lastSent ?? '')
    setEditing(true)
  }

  const stopEdit = () => {
    setEditing(false)
    setText('')
  }

  // Con alguien corrigiendo solo cierra el anfitrion, y no sobre su propia correccion a medias.
  const mayClose = !editing && (isHost || countdown.correcting.length === 0)
  const canCloseHere = progress.canClose && !countdown.active && !countdown.held && mayClose

  return (
    <View style={styles.panel}>
      {/* Con el cuadro de respuesta delante, el turno ya lo dice la cabecera y
          quien falta, Jugadores: aqui solo cuando no toca responder. */}
      {!progress.canRespond ? (
        <View style={styles.statusRow}>
          {progress.narrating ? <ActivityIndicator size="small" color={theme.colors.accentBright} /> : null}
          <Text style={[styles.status, progress.narrating && styles.statusNarrating]} numberOfLines={focused ? 1 : 3}>
            {line}
          </Text>
        </View>
      ) : null}

      {countdown.active ? (
        <View style={styles.countdown}>
          <Text style={styles.countdownNumber}>{countdown.remaining}</Text>
          <Text style={styles.countdownText}>{countdownLine(countdown)}</Text>
          <Button label={t('mobile.turnPanel.unMomento')} small busy={busy} onPress={() => onHold(true)} />
        </View>
      ) : countdown.held ? (
        <View style={styles.countdown}>
          <Text style={styles.countdownText}>{countdownLine(countdown)}</Text>
          {countdown.correcting.length > 0 && mayClose ? <Button label={t('turnPanel.cerrarYNarrar')} small busy={busy} onPress={() => onClose(false)} /> : null}
          {countdown.resumable ? <Button label={t('ttsBar.seguir')} small busy={busy} onPress={() => onHold(false)} /> : null}
        </View>
      ) : countdown.correcting.length > 0 ? (
        <Text style={styles.countdownText}>{correctingLine(countdown)}</Text>
      ) : null}
      {seatsLine && !focused ? <Text style={styles.seats}>{seatsLine}</Text> : null}


      {outOfTurns ? <Text style={styles.error}>{outOfTurns}</Text> : null}
      {turn?.error ? <Text style={styles.error}>{t('turnPanel.elGmTuvoUnProblema', { error: turn.error })}</Text> : null}
      {notice && notice !== turn?.error ? <Text style={styles.notice}>{notice}</Text> : null}

      {/* El GM pidio una tirada: el turno de este personaje es soltar el dado
          (Gabino, 25-09) y, si quiere, decir que intenta con ella, en el mismo
          turno (29-09). Sin ideas ni dados rapidos. */}
      {turn?.status === 'open' && hasCharacter && activeRoll ? (
        <View style={styles.rollBox}>
        <View style={styles.rollCard}>
          <DiceRoller
            die={activeRoll.die}
            label={rollLabel(activeRoll)}
            large
            disabled={busy || landed !== null}
            resolve={() => {
              setStarted(true)
              return onRoll(rollText)
            }}
            onLanded={(outcome) => {
              setRollError(null)
              setLanded({ die: activeRoll.die, outcome })
              onRolled()
            }}
            onFailed={(error) => setRollError(error instanceof Error ? error.message : t('play.rollFailed'))}
          />
          <View style={styles.fortuneText}>
            {landed ? (
              <>
                <Text style={styles.fortuneTitle}>{t('mobile.turnPanel.sacaste', { result: landed.outcome.result })}</Text>
                <Text style={styles.fortuneHint}>{t('turnPanel.elDirectorNarraLo')}</Text>
              </>
            ) : (
              <>
                <Text style={styles.fortuneTitle}>{activeRoll.reason ? `${activeRoll.reason.charAt(0).toUpperCase()}${activeRoll.reason.slice(1)}.` : t('play.askedRoll')}</Text>
                <Text style={styles.fortuneHint}>{t('play.rollHow', { roll: rollLabel(activeRoll) })}</Text>
              </>
            )}
            {rollError ? <Text style={styles.error}>{rollError}</Text> : null}
          </View>
        </View>
        {landed ? null : (
          <View style={styles.rollAction}>
            <Text style={styles.fortuneHint}>{t('turnPanel.rollAction')}</Text>
            <TextInput
              value={rollText}
              onChangeText={setRollText}
              multiline
              maxLength={1000}
              placeholder={t('turnPanel.rollActionPlaceholder')}
              placeholderTextColor={theme.colors.inkFaint}
              style={styles.input}
              editable={!busy && !started}
              onFocus={() => onFocusInput?.()}
            />
            {/* Ideas tambien con el dado, como la web (03-10). */}
            {!started && (shownIdeas.length > 0 || moreButton) ? (
              <View style={styles.ideas}>
                {shownIdeas.map((idea) => (
                  <Pressable key={idea} style={({ pressed }) => [styles.idea, pressed && styles.ideaPressed]} disabled={busy} onPress={() => setRollText(idea)} accessibilityRole="button">
                    <Text style={styles.ideaText}>{idea}</Text>
                  </Pressable>
                ))}
                {moreButton ? (
                  <Pressable style={({ pressed }) => [styles.idea, styles.more, pressed && styles.ideaPressed, (!moreButton.enabled || askingIdeas) && styles.sendOff]} disabled={busy || askingIdeas || !moreButton.enabled} onPress={() => void askMore()} accessibilityRole="button">
                    {askingIdeas ? <ActivityIndicator size="small" color={theme.colors.ink} /> : null}
                    <Text style={styles.ideaText}>{moreButton.label}</Text>
                  </Pressable>
                ) : null}
              </View>
            ) : null}
          </View>
        )}
        </View>
      ) : null}

      {/* La Fortuna la tira cada jugador con su dado; el numero lo saca el servidor. */}
      {turn?.status === 'open' && hasCharacter && fortunePending && !fortuneLanded && composing ? (
        <View style={styles.fortune}>
          <DiceRoller
            die="1d20"
            label={t('play.fortune')}
            large
            disabled={busy}
            resolve={() => onFortune().then((result) => ({ result }))}
            onLanded={() => {
              setFortuneError(null)
              setTimeout(() => setFortuneLanded(true), 1500)
            }}
            onFailed={(error) => setFortuneError(error instanceof Error ? error.message : t('play.rollFailed'))}
          />
          <View style={styles.fortuneText}>
            <Text style={styles.fortuneTitle}>{t('turnPanel.tiraTuFortuna')}</Text>
            <Text style={styles.fortuneHint}>{t('turnPanel.mantenPresionadoElDado')}</Text>
            {fortuneError ? <Text style={styles.error}>{fortuneError}</Text> : null}
          </View>
        </View>
      ) : null}

      {turn?.status === 'open' && missed ? (
        <View style={styles.missed}>
          <Text style={styles.notice}>{t('turnPanel.missed', { text: missed })}</Text>
          <View style={styles.missedActions}>
            {progress.canRespond ? (
              <Button
                label={t('turnPanel.missedUse')}
                small
                busy={busy}
                onPress={() => {
                  write(missed)
                  setMissed(null)
                }}
              />
            ) : null}
            <Button label={t('turnPanel.missedDrop')} small onPress={() => setMissed(null)} />
          </View>
        </View>
      ) : null}

      {progress.canRespond && !composing ? (
        <Pressable
          style={({ pressed }) => [styles.composeBar, pressed && styles.ideaPressed]}
          onPress={() => {
            setFolded(false)
            setOpened(true)
          }}
          accessibilityRole="button"
        >
          <Text style={styles.composeBarText}>{t('turnPanel.queHaceTuPersonaje')}</Text>
          {fortunePending && !fortuneLanded ? <Text style={styles.ideasToggle}>{t('turnPanel.tiraTuFortuna2')}</Text> : shownIdeas.length > 0 ? <Text style={styles.ideasToggle}>{t('mobile.turnPanel.nIdeas', { count: shownIdeas.length })}</Text> : null}
        </Pressable>
      ) : null}
      {canWrite && composing ? (
        <View style={styles.compose}>
          <Pressable
            style={styles.hide}
            hitSlop={8}
            onPress={() => {
              if (editing) {
                stopEdit()
                return
              }
              setOpened(false)
              setFolded(true)
            }}
          >
            <Text style={styles.hideText}>{editing ? t('turnPanel.cancelar') : t('turnPanel.ocultar')}</Text>
          </Pressable>
          {!focused ? <Text style={styles.ask}>{t('turnPanel.queHaceTuPersonaje')}</Text> : null}
          {/* Ideas del GM: tocar una la copia al cuadro, donde se edita; escribir otra cosa siempre vale. */}
          {(shownIdeas.length > 0 || moreButton) && !focused ? (
            showIdeas ? (
              <View style={styles.ideas}>
                {shownIdeas.map((idea) => (
                  <Pressable key={idea} style={({ pressed }) => [styles.idea, pressed && styles.ideaPressed]} disabled={busy} onPress={() => write(idea)} accessibilityRole="button">
                    <Text style={styles.ideaText}>{idea}</Text>
                  </Pressable>
                ))}
                {/* "Otras": una llamada aparte al director. La primera ronda del turno es gratis. */}
                {moreButton ? (
                  <Pressable style={({ pressed }) => [styles.idea, styles.more, pressed && styles.ideaPressed, (!moreButton.enabled || askingIdeas) && styles.sendOff]} disabled={busy || askingIdeas || !moreButton.enabled} onPress={() => void askMore()} accessibilityRole="button">
                    {askingIdeas ? <ActivityIndicator size="small" color={theme.colors.ink} /> : null}
                    <Text style={styles.ideaText}>{moreButton.label}</Text>
                  </Pressable>
                ) : null}
                {moreButton && !moreButton.enabled ? <Text style={styles.diceNotice}>{moreButton.hint}</Text> : null}
                {ideasError ? <Text style={styles.notice}>{ideasError}</Text> : null}
                <Pressable onPress={() => setShowIdeas(false)} hitSlop={8}>
                  <Text style={styles.ideasToggle}>{t('turnPanel.ocultarIdeas')}</Text>
                </Pressable>
              </View>
            ) : (
              <Pressable onPress={() => setShowIdeas(true)} hitSlop={8}>
                <Text style={styles.ideasToggle}>{t('turnPanel.verIdeas')}</Text>
              </Pressable>
            )
          ) : null}
          <TextInput
            value={text}
            onChangeText={(value) => {
              write(value)
              onTyping(value.trim().length > 0)
            }}
            multiline
            maxLength={1000}
            placeholder={t('mobile.turnPanel.describeTuAccionO')}
            placeholderTextColor={theme.colors.inkFaint}
            style={[styles.input, focused && styles.inputFocused]}
            editable={!busy}
            onFocus={() => {
              setFocused(true)
              onFocusInput?.()
            }}
            onBlur={() => setFocused(false)}
          />
          <Text style={styles.counter}>{`${text.length}/1000`}</Text>
          {/* Dados rapidos solo en la mesa presencial: el numero va en el
              texto y cuenta. Con el servidor tirando (engine, dice) se
              ignoraria. */}
          {diceMode !== 'table' ? (
            diceMode === 'engine' ? <Text style={styles.diceNotice}>{t('mobile.turnPanel.enEstaMesaLos')}</Text> : null
          ) : (
            <View style={styles.dice}>
              {QUICK_DICE.map((die) => (
                <HoldDie key={die} die={die} disabled={busy} onRolled={(roll) => write(appendRoll(textNow.current, roll))} />
              ))}
            </View>
          )}
          <Pressable onPress={() => void send()} disabled={busy || text.trim().length === 0} style={({ pressed }) => [styles.sendButton, (busy || text.trim().length === 0) && styles.sendOff, pressed && styles.sendPressed]} accessibilityRole="button">
            <Icon d={ICON.send} size={18} color="#ffffff" />
            <Text style={styles.sendText}>{t('mobile.turnPanel.enviarAccion')}</Text>
          </Pressable>
        </View>
      ) : null}
      {turn && turn.status === 'open' && !hasCharacter ? <Text style={styles.sent}>{t('turnPanel.mirasLaMesaSin')}</Text> : null}
      {turn && progress.hasResponded && turn.status === 'open' && !editing ? (
        <View style={styles.sentRow}>
          <Text style={styles.sent}>{t('turnPanel.tuRespuestaEstaEnviada')}</Text>
          {started ? null : <Button label={t('turnPanel.corregir')} small busy={busy} onPress={startEdit} />}
        </View>
      ) : null}

      {canCloseHere || progress.canForceClose ? (
        <View style={styles.actions}>
          {canCloseHere ? <Button label={t('turnPanel.cerrarTurnoYNarrar')} onPress={() => onClose(false)} busy={busy} /> : null}
          {progress.canForceClose ? <Button label={t('mobile.turnPanel.forzarCierreAnfitrion')} small onPress={() => onClose(true)} busy={busy} /> : null}
        </View>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  ideas: { gap: 8 },
  composeBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14, paddingVertical: 13, borderWidth: 1, borderColor: theme.colors.accentBright, borderRadius: 12, backgroundColor: 'rgba(124, 58, 237, 0.14)' },
  composeBarText: { fontFamily: theme.fonts.serif, fontSize: 17, color: theme.colors.ink },
  hide: { alignSelf: 'flex-end' },
  idea: { borderWidth: 1, borderColor: theme.colors.accentBright, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 9, backgroundColor: 'rgba(124, 58, 237, 0.12)' },
  ideaPressed: { backgroundColor: 'rgba(124, 58, 237, 0.26)' },
  more: { flexDirection: 'row', alignItems: 'center', gap: 8, borderStyle: 'dashed', backgroundColor: 'transparent' },
  ideaText: { fontFamily: theme.fonts.ui, fontSize: 15, color: theme.colors.ink },
  ideasToggle: { fontFamily: theme.fonts.ui, fontSize: 13, color: theme.colors.nebula },
  hideText: { fontFamily: theme.fonts.uiSemiBold, fontSize: 16, color: theme.colors.gold },
  fortune: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderWidth: 1, borderColor: theme.colors.accentBright, borderRadius: 12, backgroundColor: 'rgba(124, 58, 237, 0.12)' },
  rollBox: { gap: 10 },
  rollAction: { gap: 6 },
  rollCard: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14, borderWidth: 1, borderColor: theme.colors.gold, borderRadius: 12, backgroundColor: 'rgba(0, 0, 0, 0.35)' },
  fortuneText: { flex: 1, gap: 2 },
  fortuneTitle: { fontFamily: theme.fonts.uiBold, fontSize: 15, color: theme.colors.ink },
  fortuneHint: { fontFamily: theme.fonts.ui, fontSize: 13, color: theme.colors.inkDim },
  ask: { fontFamily: theme.fonts.serifSemiBold, fontSize: 18, color: theme.colors.ink },
  inputFocused: { borderColor: theme.colors.accentBright },
  counter: { alignSelf: 'flex-end', fontFamily: theme.fonts.ui, fontSize: 12, color: theme.colors.inkFaint, marginTop: -4 },
  sendButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 50, borderRadius: 12, backgroundColor: theme.colors.accent },
  sendOff: { opacity: 0.45 },
  sendPressed: { opacity: 0.8 },
  sendText: { fontFamily: theme.fonts.uiSemiBold, fontSize: 16, color: '#ffffff' },
  countdown: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 },
  countdownNumber: { fontFamily: theme.fonts.uiSemiBold, fontSize: 22, color: theme.colors.accentBright, minWidth: 28, textAlign: 'center' },
  countdownText: { flex: 1, fontFamily: theme.fonts.ui, fontSize: 14, color: theme.colors.inkDim },
  seats: { fontFamily: theme.fonts.ui, fontSize: 13, color: theme.colors.inkDim },
  panel: { borderTopWidth: 1, borderTopColor: theme.colors.borderSoft, backgroundColor: theme.colors.bg, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 10, gap: 8 },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  status: { flex: 1, fontFamily: theme.fonts.ui, fontSize: 14, color: theme.colors.ink },
  statusNarrating: { fontFamily: theme.fonts.ui, color: theme.colors.goldBright },
  error: { fontFamily: theme.fonts.ui, fontSize: 13, color: theme.colors.danger, backgroundColor: theme.colors.warning, borderWidth: 1, borderColor: theme.colors.accentBright, borderRadius: 8, padding: 8 },
  missed: { gap: 8 },
  missedActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  notice: { fontFamily: theme.fonts.ui, fontSize: 13, color: theme.colors.danger },
  compose: { gap: 8 },
  dice: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 },
  diceNotice: { fontFamily: theme.fonts.ui, fontSize: 12, lineHeight: 16, color: theme.colors.inkDim },
  diceLabel: { fontFamily: theme.fonts.uiMedium, fontSize: 12, letterSpacing: 0.2, color: theme.colors.inkDim, marginRight: 2 },
  dieButton: { flexDirection: 'row', alignItems: 'center', gap: 5, borderWidth: 1, borderColor: theme.colors.border, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 7, backgroundColor: theme.colors.panel },
  dieText: { fontFamily: theme.fonts.uiSemiBold, fontSize: 13, color: theme.colors.ink },
  dieDisabled: { opacity: 0.45 },
  diePressed: { opacity: 0.7 },
  input: { fontFamily: theme.fonts.ui, fontSize: 16, lineHeight: 22, color: theme.colors.ink, backgroundColor: theme.colors.panel, borderWidth: 1, borderColor: theme.colors.border, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8, minHeight: 56, maxHeight: 120, textAlignVertical: 'top' },
  sentRow: { flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
  sent: { fontFamily: theme.fonts.ui, fontSize: 13, color: theme.colors.success },
  actions: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
})

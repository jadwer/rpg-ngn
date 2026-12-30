'use client'

import { t } from '@rpg-ngn/i18n'
import type { TableState, TurnView } from '@rpg-ngn/api-client'
import { appendRoll, correctingLine, countdownLine, moreIdeasButton, QUICK_DICE, rollLabel, turnLine, type Countdown, type DiceMode, type TurnProgress } from '@rpg-ngn/ui-logic'
import Link from 'next/link'
import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { dropDraft, readDraft, saveDraft } from '../lib/drafts'
import { DiceRoller, type RollOutcome } from './dice'
import { HoldDie } from './HoldDie'

interface Props {
  /** De quien y de que mesa es el borrador que se guarda en el navegador. */
  userId: string
  tableId: string
  turn: TurnView | null
  progress: TurnProgress
  nameOf: (characterId: string) => string
  busy: boolean
  /** Ultimo aviso de una accion (409, 422, 403). */
  notice: string | null
  hasCharacter: boolean
  /** Quien tira en esta mesa; con `engine` los dados de aqui no pintan nada. */
  diceMode: DiceMode
  /** La cuenta atras del cierre (docs/18, D-UX-3). */
  countdown: Countdown
  /** La espera como ficcion mientras el GM narra; null si no narra. */
  waiting: string | null
  /** `correction`: cambia lo ya enviado en este turno. */
  onRespond: (text: string, correction?: boolean) => Promise<boolean>
  onClose: (force: boolean) => void
  onHold: (held: boolean) => void
  /** Este jugador empieza (y renueva) o termina de corregir: la mesa lo espera. */
  onCorrecting: (turnId: number, correcting: boolean) => void
  isHost: boolean
  /** Se teclea (true) o se dejo de teclear (false); el aviso lo ven los demas. */
  onTyping: (typing: boolean) => void
  /** Si a este jugador le falta tirar la Fortuna de la sesion. */
  fortunePending: boolean
  /** Pide la tirada a la API; devuelve el numero que saco el servidor. */
  onFortune: () => Promise<number>
  /** Suelta el dado de la tirada que el GM pidio (`progress.mustRoll`); el numero lo pone el servidor. */
  /** Suelta el dado pedido; `text` es lo que intenta con la tirada (va en el mismo turno). */
  onRoll: (text?: string) => Promise<RollOutcome>
  /** El dado ya aterrizo: la mesa se refresca sin esperar al sondeo. */
  onRolled: () => void
  /** El anfitrion se quedo sin turnos: el aviso lleva a recargar antes de chocar con el cierre. */
  /**
   * La mesa se quedo sin turnos: null si no. `host` decide si se le ofrece
   * recargar; `next` dice cuando llega el siguiente turno gratuito.
   */
  outOfTurns: { host: boolean; next: string | null } | null
  /** Ideas de accion del GM para este personaje (E10b); el cuadro sigue libre. */
  suggestions: string[]
  /** Si puede pedir "Otras" ideas y en que condiciones. */
  ideas: TableState['ideas']
  /** Pide dos ideas nuevas al director; devuelve las que sustituyen a las de arriba. */
  onMoreIdeas: () => Promise<string[]>
  /**
   * El cuadro se abre solo cuando quien lee llego al final y el director ya
   * no narra ni habla; mientras tanto queda una barra que lo abre al tocarla
   * (Gabino, 24-09: las respuestas se comian el espacio de la escena).
   */
  autoOpen: boolean
}

/**
 * Cuadro de respuesta (docs/09): que pasa ahora en una linea, el cuadro para
 * escribir si toca (Ctrl+Enter envia), y el cierre. Quien respondio y quien
 * falta ya no se lista aqui: esta en "Jugadores", con estado por persona.
 * Cuando no falta nadie, cuenta atras cancelable por cualquiera; en espera,
 * se cierra a mano.
 */
export function TurnPanel({ userId, tableId, turn, progress, nameOf, busy, notice, hasCharacter, diceMode, countdown, waiting, onRespond, onClose, onHold, onCorrecting, isHost, onTyping, fortunePending, onFortune, onRoll, onRolled, outOfTurns, suggestions, ideas, onMoreIdeas, autoOpen }: Props) {
  const [opened, setOpened] = useState(false)
  // Plegado a mano: manda sobre la apertura sola hasta el turno siguiente.
  const [folded, setFolded] = useState(false)
  // Cada turno nuevo empieza plegado: primero se lee lo que paso.
  useEffect(() => {
    setOpened(false)
    setFolded(false)
  }, [turn?.id])
  const [showIdeas, setShowIdeas] = useState(() => readShowIdeas())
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
  const [fortuneError, setFortuneError] = useState<string | null>(null)
  // Tras caer el dado el cuadro se va sin esperar al siguiente sondeo, que
  // es el que confirma que ya no toca; si vuelve a tocar (sesion nueva), vuelve.
  const [fortuneLanded, setFortuneLanded] = useState(false)
  useEffect(() => {
    if (!fortunePending) setFortuneLanded(false)
  }, [fortunePending])
  const [text, setText] = useState('')
  // Corregir lo enviado mientras el turno siga abierto (03-10): el servidor
  // sustituye la respuesta y la mesa no narra mientras tanto.
  const [editing, setEditing] = useState(false)
  const [lastSent, setLastSent] = useState<string | null>(null)
  // La correccion que no llego antes del cierre: se ofrece en el turno nuevo, nunca pasa sola.
  const [missed, setMissed] = useState<string | null>(null)
  const openTurn = turn?.status === 'open' ? turn.id : null
  // Solo se guarda lo que la persona cambia, y en el turno en que lo cambia.
  // Corregir una respuesta ya enviada no deja borrador.
  const textNow = useRef(text)
  textNow.current = text
  const write = (next: string) => {
    setText(next)
    if (openTurn && !editing) saveDraft({ userId, tableId }, openTurn, next)
  }
  // Al entrar o recargar, lo que se quedo a medias en este mismo turno.
  const restoredFor = useRef<number | null>(null)
  useEffect(() => {
    if (!openTurn || !hasCharacter || restoredFor.current === openTurn) return
    restoredFor.current = openTurn
    const draft = readDraft({ userId, tableId }, openTurn)
    if (draft) setText((current) => current || draft)
  }, [openTurn, hasCharacter, userId, tableId])
  // Ya respondio (aqui o en otro dispositivo): lo escrito no debe pasar al turno siguiente.
  useEffect(() => {
    if (!progress.hasResponded || editing) return
    dropDraft({ userId, tableId })
    setText('')
  }, [progress.hasResponded, editing, userId, tableId])
  useEffect(() => {
    // Lo que se corregia era del turno que cerro: no pasa al nuevo.
    const written = textNow.current.trim()
    setMissed(editing && written !== '' && written !== lastSent ? written : null)
    if (editing) setText('')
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
  // Al tocar Corregir, el cuadro queda a la vista: en telefono lo tapaba la barra de abajo.
  const answerBox = useRef<HTMLTextAreaElement>(null)
  useEffect(() => {
    const box = answerBox.current
    if (!editing || !box) return
    box.focus()
    box.setSelectionRange(box.value.length, box.value.length)
    box.scrollIntoView({ block: 'center' })
  }, [editing])
  const composing = editing || (!folded && (opened || autoOpen || text.length > 0))
  // La tirada pedida: el numero se queda en pantalla hasta que el sondeo
  // trae el bloque y la peticion deja de estar pendiente.
  const [rollError, setRollError] = useState<string | null>(null)
  const [landed, setLanded] = useState<{ die: string; outcome: RollOutcome } | null>(null)
  // Lo que intenta con la tirada ("si paso, salto el muro"): sale con el dado.
  const [rollText, setRollText] = useState('')
  // La peticion se recuerda hasta que cambia el turno: el sondeo la quita en
  // cuanto el servidor registra la tirada, y eso pasa a media animacion; si
  // la tarjeta se fuera con ella, el dado se desmontaria antes de aterrizar.
  const [activeRoll, setActiveRoll] = useState<TurnProgress['mustRoll']>(null)
  // Este dado ya se solto: aunque el sondeo diga "respondio" antes de que
  // aterrice, la tarjeta se queda para enseñar el numero.
  const [started, setStarted] = useState(false)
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

  const toggleIdeas = (on: boolean) => {
    setShowIdeas(on)
    try {
      localStorage.setItem(IDEAS_KEY, on ? '1' : '0')
    } catch {
      // Sin almacenamiento el ajuste dura lo que la pagina.
    }
  }

  const send = async () => {
    const value = text.trim()
    if (!value || busy) return
    onTyping(false)
    if (await onRespond(value, editing)) {
      dropDraft({ userId, tableId })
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

  const onKey = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
      event.preventDefault()
      void send()
    }
  }

  const open = turn?.status === 'open'
  const canWrite = progress.canRespond || (editing && open && progress.hasResponded)

  // Con alguien corrigiendo solo cierra el anfitrion, y no sobre su propia correccion a medias.
  const mayClose = !editing && (isHost || countdown.correcting.length === 0)
  const canCloseHere = progress.canClose && !countdown.active && !countdown.held && mayClose

  return (
    <div className="turn">
      {progress.narrating ? (
        <div className="waiting" role="status">
          <span className="spinner" aria-hidden />
          <span className="phrase">{waiting ?? t('play.narrating')}</span>
        </div>
      ) : countdown.active ? (
        <div className="countdown" role="status">
          <span className="ring" aria-hidden>
            {countdown.remaining}
          </span>
          <span className="text">{countdownLine(countdown)}</span>
          <button type="button" className="btn small" disabled={busy} onClick={() => onHold(true)} title={t('turnPanel.unMomentoLaMesa')}>
            {t('turnPanel.cancelar')}
          </button>
        </div>
      ) : countdown.held ? (
        <div className="countdown held" role="status">
          <span className="text">{countdownLine(countdown)}</span>
          {mayClose ? (
            <button type="button" className="btn small primary" disabled={busy} onClick={() => onClose(false)}>
              {t('turnPanel.cerrarYNarrar')}
            </button>
          ) : null}
          {countdown.resumable ? (
            <button type="button" className="btn ghost small" disabled={busy} onClick={() => onHold(false)}>
              {t('turnPanel.reanudar')}
            </button>
          ) : null}
        </div>
      ) : (
        <div className="status">{[turnLine(turn, progress, nameOf), correctingLine(countdown)].filter(Boolean).join(' ')}</div>
      )}

      {outOfTurns ? (
        <div className="error">
          {t('table.bucket.outOfTurns')}{outOfTurns.next ? ` ${outOfTurns.next}` : ''}{' '}
          {outOfTurns.host ? (
            <>
              {t('turnPanel.paraNoEsperar')} <Link href="/perfil">{t('turnPanel.recargaEnMiCuenta')}</Link> {t('turnPanel.oUsaTuPropia')}
            </>
          ) : (
            t('table.bucket.playerRecharge')
          )}
        </div>
      ) : null}
      {turn?.error ? <div className="error">{t('turnPanel.elGmTuvoUnProblema', { error: turn.error })}</div> : null}
      {notice && notice !== turn?.error ? <div className="error">{notice}</div> : null}

      {/* El GM pidio una tirada: el turno de este personaje es soltar el dado
          (Gabino, 25-09) y, si quiere, decir que intenta con ella, en el mismo
          turno (29-09). Sin ideas ni dados rapidos. */}
      {open && hasCharacter && activeRoll ? (
        <div className="roll-card" role="group" aria-label={t('turnPanel.teTocaTirar')}>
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
          <span className="text">
            {landed ? (
              <>
                <b>{t('turnPanel.sacaste', { n: landed.outcome.result })}</b> {t('turnPanel.elDirectorNarraLo')}
              </>
            ) : (
              <>
                <b>{activeRoll.reason ? `${activeRoll.reason.charAt(0).toUpperCase()}${activeRoll.reason.slice(1)}.` : t('play.askedRoll')}</b> {t('play.rollHow', { roll: rollLabel(activeRoll) })}
              </>
            )}
          </span>
          {landed ? null : (
            <label className="roll-action">
              <span>{t('turnPanel.rollAction')}</span>
              <textarea className="textarea" rows={2} value={rollText} onChange={(e) => setRollText(e.target.value)} placeholder={t('turnPanel.rollActionPlaceholder')} maxLength={4000} disabled={busy || started} />
            </label>
          )}
          {/* Ideas tambien con el dado: casi todos solo tiraban (03-10). Tocar una la copia a lo que intenta. */}
          {!landed && !started && (shownIdeas.length > 0 || moreButton) ? (
            <div className="ideas" role="group" aria-label={t('turnPanel.ideasParaTuPersonaje')}>
              <span className="label">{t('turnPanel.ideas')}</span>
              {shownIdeas.map((idea) => (
                <button key={idea} type="button" className="idea" disabled={busy} onClick={() => setRollText(idea)}>
                  {idea}
                </button>
              ))}
              {moreButton ? (
                <button type="button" className="idea more" disabled={busy || askingIdeas || !moreButton.enabled} onClick={() => void askMore()} title={moreButton.hint ?? undefined}>
                  {askingIdeas ? <span className="spinner" aria-hidden /> : null}
                  {moreButton.label}
                </button>
              ) : null}
              {ideasError ? <span className="ideas-hint error">{ideasError}</span> : null}
            </div>
          ) : null}
          {rollError ? <span className="error">{rollError}</span> : null}
        </div>
      ) : null}

      {/* La Fortuna la tira cada jugador con su dado; el numero lo saca el
          servidor, asi que no hay texto que editar ni dado fisico que creer. */}
      {open && hasCharacter && fortunePending && !fortuneLanded && composing ? (
        <div className="fortune" role="group" aria-label={t('turnPanel.tuFortunaDeEsta')}>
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
          <span className="text">
            <b>{t('turnPanel.tiraTuFortuna')}</b> {t('turnPanel.mantenPresionadoElDado')}
          </span>
          {fortuneError ? <span className="error">{fortuneError}</span> : null}
        </div>
      ) : null}

      {open && missed ? (
        <div className="missed" role="status">
          <span>{t('turnPanel.missed', { text: missed })}</span>
          <span className="actions">
            {progress.canRespond ? (
              <button
                type="button"
                className="btn small"
                disabled={busy}
                onClick={() => {
                  write(missed)
                  setMissed(null)
                }}
              >
                {t('turnPanel.missedUse')}
              </button>
            ) : null}
            <button type="button" className="btn ghost small" onClick={() => setMissed(null)}>
              {t('turnPanel.missedDrop')}
            </button>
          </span>
        </div>
      ) : null}

      {progress.canRespond && !composing ? (
        <button
          type="button"
          className="compose-bar"
          onClick={() => {
            setFolded(false)
            setOpened(true)
          }}
        >
          <span>{t('turnPanel.queHaceTuPersonaje')}</span>
          {fortunePending && !fortuneLanded ? <span className="count">{t('turnPanel.tiraTuFortuna2')}</span> : shownIdeas.length > 0 ? <span className="count">{t('turnPanel.cuantasIdeas', { count: shownIdeas.length })}</span> : null}
        </button>
      ) : null}
      {canWrite && composing ? (
        <>
          <button
            type="button"
            className="compose-hide"
            onClick={() => {
              if (editing) {
                setEditing(false)
                setText('')
                return
              }
              setOpened(false)
              setFolded(true)
            }}
          >
            {editing ? t('turnPanel.cancelar') : t('turnPanel.ocultar')}
          </button>
          {/* Ideas del GM para quien no sabe que espera el narrador. Tocar una la
              copia al cuadro, donde se edita; escribir otra cosa siempre vale. */}
          {shownIdeas.length > 0 || moreButton ? (
            showIdeas ? (
              <div className="ideas" role="group" aria-label={t('turnPanel.ideasParaTuPersonaje')}>
                <span className="label">{t('turnPanel.ideas')}</span>
                {shownIdeas.map((idea) => (
                  <button key={idea} type="button" className="idea" disabled={busy} onClick={() => write(idea)}>
                    {idea}
                  </button>
                ))}
                {/* "Otras": una llamada aparte al director. La primera ronda del turno es gratis. */}
                {moreButton ? (
                  <button type="button" className="idea more" disabled={busy || askingIdeas || !moreButton.enabled} onClick={() => void askMore()} title={moreButton.hint ?? undefined}>
                    {askingIdeas ? <span className="spinner" aria-hidden /> : null}
                    {moreButton.label}
                  </button>
                ) : null}
                {moreButton && !moreButton.enabled ? <span className="ideas-hint">{moreButton.hint}</span> : null}
                {ideasError ? <span className="ideas-hint error">{ideasError}</span> : null}
                <button type="button" className="ideas-toggle" onClick={() => toggleIdeas(false)}>
                  {t('turnPanel.ocultarIdeas')}
                </button>
              </div>
            ) : (
              <button type="button" className="ideas-toggle" onClick={() => toggleIdeas(true)}>
                {t('turnPanel.verIdeas')}
              </button>
            )
          ) : null}
          <textarea
            ref={answerBox}
            className="textarea"
            name="respuesta"
            value={text}
            onChange={(e) => {
              write(e.target.value)
              onTyping(e.target.value.trim().length > 0)
            }}
            onBlur={() => {
              if (text.trim().length === 0) onTyping(false)
            }}
            onKeyDown={onKey}
            placeholder={t('turnPanel.queHacesEscribeTu')}
            disabled={busy}
            rows={3}
          />
          <div className="actions">
            <button type="button" className="btn primary" onClick={() => void send()} disabled={busy || text.trim().length === 0}>
              {busy ? <span className="spinner" aria-hidden /> : null}
              {t('turnPanel.enviar')}
            </button>
            {/* Dados rapidos solo en la mesa presencial: el numero va en el
                texto y cuenta. Con el servidor tirando (engine, dice) se
                ignoraria. */}
            {diceMode !== 'table' ? null : (
              <span className="dice-row" aria-label={t('turnPanel.dadosMantenPresionadoY')}>
                {QUICK_DICE.map((d) => (
                  <HoldDie key={d} die={d} disabled={busy} onRolled={(roll) => write(appendRoll(textNow.current, roll))} />
                ))}
              </span>
            )}
            <span className="hint">{t('turnPanel.ctrlEnterTambienEnvia')}</span>
          </div>
        </>
      ) : null}
      {open && !hasCharacter ? <div className="hint">{t('turnPanel.mirasLaMesaSin')}</div> : null}
      {open && progress.hasResponded && !editing ? (
        <div className="sent">
          {t('turnPanel.tuRespuestaEstaEnviada')}{' '}
          {started ? null : (
            <button type="button" className="btn ghost small" disabled={busy} onClick={startEdit}>
              {t('turnPanel.corregir')}
            </button>
          )}
        </div>
      ) : null}

      {/* Sin cuenta atras (falta gente, o la API no manda completedAt): el cierre a mano de siempre. */}
      {canCloseHere || progress.canForceClose ? (
        <div className="actions">
          {canCloseHere ? (
            <button type="button" className="btn" onClick={() => onClose(false)} disabled={busy}>
              {t('turnPanel.cerrarTurnoYNarrar')}
            </button>
          ) : null}
          {progress.canForceClose ? (
            <button type="button" className="btn ghost small force-close" onClick={() => onClose(true)} disabled={busy} title={t('turnPanel.soloElAnfitrionCierra')}>
              {t('turnPanel.forzarCierre')}
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}

const IDEAS_KEY = 'rpg:ideas'

/** Las ideas se ven salvo que este jugador las haya ocultado en este navegador. */
function readShowIdeas(): boolean {
  try {
    return typeof localStorage === 'undefined' || localStorage.getItem(IDEAS_KEY) !== '0'
  } catch {
    return true
  }
}

'use client'

import { t } from '@rpg-ngn/i18n'
import { characterSheet } from '@rpg-ngn/ui-logic'
import { useState, type ReactNode } from 'react'
import { abilityModifier } from '../lib/pack'
import type { SheetEntry } from '../lib/sheets'
import { Portrait } from './Portrait'
import { Sheet } from './Sheet'

interface Props {
  entries: SheetEntry[]
  /** Pie: de donde sale el estado (seq de la API) o que aun no hay. */
  footer: string
  /** La personalidad escrita por el jugador, debajo de su propia ficha (packs que la piden). */
  persona?: ReactNode
  /** Retratos de un pack que la web no lleva dentro: URL de la API en vez de la carpeta estatica. */
  portraitUriOf?: ((path: string | null | undefined) => string | null) | undefined
  onClose: () => void
  /** Sesion en curso, para decir cuantos usos quedan. */
  session?: string | null | undefined
}

/**
 * Fichas de toda la party en un panel lateral (o a pantalla completa en el
 * telefono) sobre la narracion (docs/09, "Fichas"). Recibe las entradas ya
 * decididas (`lib/sheets.ts`): que se ve de cada personaje, quien lo juega
 * y su estado vivo. Quien es tu personaje (la personalidad que escribes) va
 * dentro de tu ficha, que es donde uno la busca (docs/18, D-UX-7).
 */
export function SheetsPanel({ entries, footer, persona, portraitUriOf, onClose, session }: Props) {
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const selected = selectedId ? entries.find((e) => e.character.id === selectedId) : undefined
  const sheet = selected ? characterSheet(selected.character, { visibility: selected.visibility, state: selected.state, session, modifier: abilityModifier }) : null

  return (
    <aside className="aside" aria-label={t('sheetsPanel.fichasDeLaParty')}>
      <div className="head">
        {selected ? (
          <button type="button" className="btn ghost small" onClick={() => setSelectedId(null)}>
            {t('sheetsPanel.fichas')}
          </button>
        ) : (
          <span style={{ width: 64 }} />
        )}
        <h2>{selected ? selected.character.name : t('play.theParty')}</h2>
        <button type="button" className="btn ghost small" onClick={onClose}>
          {t('sheetsPanel.cerrar')}
        </button>
      </div>
      <div className="content">
        {sheet ? (
          <>
            <Sheet sheet={sheet} portraitUri={portraitUriOf?.(sheet.portrait)} />
            {selected?.mine && persona ? <div className="persona-en-ficha">{persona}</div> : null}
          </>
        ) : entries.length === 0 ? (
          <>
            {/* Un pack que la web no lleva dentro: las fichas completas por API son la E3 del VAM del 19-09. */}
            <p className="hint">{t('sheetsPanel.cargandoLasFichasDel')}</p>
            {persona ? <div className="persona-en-ficha">{persona}</div> : null}
          </>
        ) : (
          <>
            <div className="party-grid">
              {entries.map(({ character, slot, visibility, state, muted, mine }) => (
                <button type="button" key={character.id} className={`pc${slot.kind === 'free' ? ' free' : ''}${mine ? ' mine' : ''}`} onClick={() => setSelectedId(character.id)}>
                  <Portrait path={character.portrait} uri={portraitUriOf?.(character.portrait)} name={character.name} muted={muted} />
                  <div className="n">{character.name}</div>
                  <div className="r">
                    {character.race}
                    <br />
                    {character.class}
                  </div>
                  {state ? (
                    <div className="hp">
                      {t('sheetsPanel.vida', { current: state.hp.current, max: state.hp.max })}
                    </div>
                  ) : null}
                  {slot.kind === 'taken' ? <span className={`tag${mine ? ' mine' : ''}`}>{mine ? t('sheetsPanel.tuPersonaje') : slot.player}</span> : null}
                  {slot.kind === 'free' ? <span className="tag free">{visibility.veiled ? t('sheetsPanel.disponibleSinMemoria') : t('sheetsPanel.disponible')}</span> : null}
                </button>
              ))}
            </div>
            <div className="foot">{footer}</div>
          </>
        )}
      </div>
    </aside>
  )
}

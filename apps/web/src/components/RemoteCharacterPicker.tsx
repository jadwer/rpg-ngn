'use client'

import { t } from '@rpg-ngn/i18n'
import { noCharacterText } from '@rpg-ngn/ui-logic'
import { packPortraitUrl, type PackCharacter } from '@rpg-ngn/api-client'

interface Props {
  packId: string
  characters: readonly PackCharacter[]
  /** Personajes que ya juega alguien (no se pueden elegir), con el nombre de quien. */
  taken?: ReadonlyMap<string, string> | undefined
  /** `null` es "sin personaje"; `undefined`, que todavia no se elige. */
  value: string | null | undefined
  onChange: (characterId: string | null) => void
  /** Permite dejarlo sin personaje (anfitrion que solo mira). */
  allowNone?: boolean | undefined
  noneContext?: 'create' | 'invite'
}

/**
 * Selector de personaje para un pack que vive en el servidor.
 *
 * El hermano `CharacterPicker` pinta fichas completas del pack empaquetado
 * en la web (el piloto). De un pack instalado en el servidor solo llega lo
 * justo para elegir, y el retrato lo sirve la API.
 */
export function RemoteCharacterPicker({ packId, characters, taken, value, onChange, allowNone = false, noneContext = 'create' }: Props) {
  const none = noCharacterText(noneContext)
  return (
    <div className="picker" role="radiogroup">
      {allowNone ? (
        <button type="button" role="radio" aria-checked={value === null} className={`option${value === null ? ' selected' : ''}`} onClick={() => onChange(null)}>
          <span className="portrait placeholder" style={{ width: '100%', height: 'auto', aspectRatio: '1', display: 'flex', fontSize: '2rem', marginBottom: 8 }}>
            ?
          </span>
          <div className="name">{none.title}</div>
          <div className="hint">{none.hint}</div>
        </button>
      ) : null}

      {characters.map((character) => {
        const src = packPortraitUrl(packId, character.portrait)
        const owner = taken?.get(character.id) ?? null
        return (
          <button
            key={character.id}
            type="button"
            role="radio"
            aria-checked={value === character.id}
            aria-disabled={!!owner}
            disabled={!!owner}
            className={`option${value === character.id ? ' selected' : ''}${owner ? ' taken' : ''}`}
            onClick={() => onChange(character.id)}
            title={owner ? t('play.playedBy', { name: owner }) : undefined}
          >
            {src ? (
              <img src={src} alt={t('play.portrait', { name: character.name })} className="portrait" style={{ width: '100%', height: 'auto', aspectRatio: '1', objectFit: 'cover', marginBottom: 8 }} />
            ) : (
              <span className="portrait placeholder" style={{ width: '100%', height: 'auto', aspectRatio: '1', display: 'flex', fontSize: '2rem', marginBottom: 8 }}>
                {character.name.slice(0, 1)}
              </span>
            )}
            <div className="name">{character.name}</div>
            <div className="hint">{character.characterClass}</div>
            {owner ? <div className="hint">{t('sheetUi.loJuega', { name: owner })}</div> : character.roles.length > 0 ? <div className="hint">{character.roles.join(' / ')}</div> : null}
          </button>
        )
      })}
    </div>
  )
}

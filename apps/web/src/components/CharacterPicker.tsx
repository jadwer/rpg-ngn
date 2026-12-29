'use client'

import type { Character } from '@rpg-ngn/content'
import { characterOwnerText, noCharacterText } from '@rpg-ngn/ui-logic'
import { Portrait } from './Portrait'

interface Props {
  characters: readonly Character[]
  /** Personajes que ya juega alguien (no se pueden elegir), con el nombre de quien. */
  taken?: ReadonlyMap<string, string> | undefined
  /** `null` es "sin personaje"; `undefined`, que todavia no se elige. */
  value: string | null | undefined
  onChange: (characterId: string | null) => void
  /** Permite dejarlo sin personaje (anfitrion que solo mira). */
  allowNone?: boolean | undefined
  /** Que significa no elegir: al crear mesa diriges sin jugar; al invitar, el invitado elige al entrar. */
  noneContext?: 'create' | 'invite'
}

/** Selector de personaje con retrato, como la cuadricula de apps/sheets. */
export function CharacterPicker({ characters, taken, value, onChange, allowNone = false, noneContext = 'create' }: Props) {
  const none = noCharacterText(noneContext)
  return (
    <div className="picker" role="radiogroup">
      {allowNone ? (
        <button type="button" role="radio" aria-checked={value === null} className={`option${value === null ? ' selected' : ''}`} onClick={() => onChange(null)}>
          <span className="portrait placeholder" style={{ width: '100%', height: 'auto', aspectRatio: '1', display: 'flex', fontSize: '2rem', marginBottom: 8 }}>
            ?
          </span>
          <div className="n">{none.title}</div>
          <div className="r">{none.hint}</div>
        </button>
      ) : null}
      {characters.map((character) => {
        const owner = taken?.get(character.id) ?? null
        const selected = value === character.id
        return (
          <button type="button" key={character.id} role="radio" aria-checked={selected} disabled={!!owner} className={`option${selected ? ' selected' : ''}${owner ? ' taken' : ''}`} onClick={() => onChange(character.id)}>
            <Portrait path={character.portrait} name={character.name} muted={!!owner} />
            <div className="n">{character.name}</div>
            <div className="r">
              {character.race}, {character.class}
            </div>
            {owner ? <span className="tag">{characterOwnerText(owner)}</span> : <span className="tag">{character.roles.join(' / ')}</span>}
          </button>
        )
      })}
    </div>
  )
}

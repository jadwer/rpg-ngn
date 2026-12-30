import { Pressable, StyleSheet, Text, View } from 'react-native'
import { characterOwnerText, noCharacterText } from '@rpg-ngn/ui-logic'
import { theme } from '../theme'
import { Portrait } from './Portrait'

/**
 * Lo minimo para elegir: vale tanto para un `Character` del pack empaquetado
 * como para un `PackCharacter` que llega del servidor (con `portraitUri`).
 */
export interface Pickable {
  id: string
  name: string
  race: string
  class: string
  roles: readonly string[]
  portrait?: string | null | undefined
  portraitUri?: string | null | undefined
}

interface Props {
  characters: readonly Pickable[]
  /** Personajes que ya juega alguien (no se pueden elegir), con el nombre de quien. */
  taken?: ReadonlyMap<string, string> | undefined
  /** `null` es "sin personaje"; `undefined`, que todavia no se elige. */
  value: string | null | undefined
  onChange: (characterId: string | null) => void
  /** Permite dejarlo sin personaje (anfitrion que solo mira). */
  allowNone?: boolean | undefined
  noneContext?: 'create' | 'invite'
}

/** Selector de personaje con retrato, la misma cuadricula que las fichas en modal. */
export function CharacterPicker({ characters, taken, value, onChange, allowNone = false, noneContext = 'create' }: Props) {
  const none = noCharacterText(noneContext)
  return (
    <View style={styles.grid} accessibilityRole="radiogroup">
      {allowNone ? (
        <Pressable onPress={() => onChange(null)} style={({ pressed }) => [styles.card, value === null && styles.selected, pressed && styles.pressed]} accessibilityRole="radio" accessibilityState={{ selected: value === null }}>
          <View style={styles.none}>
            <Text style={styles.noneMark}>?</Text>
          </View>
          <Text style={styles.name}>{none.title}</Text>
          <Text style={styles.sub}>{none.hint}</Text>
        </Pressable>
      ) : null}
      {characters.map((character) => {
        const owner = taken?.get(character.id) ?? null
        const selected = value === character.id
        return (
          <Pressable key={character.id} onPress={() => onChange(character.id)} disabled={!!owner} style={({ pressed }) => [styles.card, selected && styles.selected, owner && styles.taken, pressed && !owner && styles.pressed]} accessibilityRole="radio" accessibilityState={{ selected, disabled: !!owner }}>
            <Portrait path={character.portrait} uri={character.portraitUri} name={character.name} size={72} muted={!!owner} />
            <Text style={[styles.name, selected && styles.nameSelected]}>{character.name}</Text>
            <Text style={styles.sub}>{`${character.race}, ${character.class}`}</Text>
            <Text style={[styles.tag, owner && styles.tagTaken]}>{owner ? characterOwnerText(owner) : character.roles.join(' / ')}</Text>
          </Pressable>
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  card: { width: '31%', flexGrow: 1, backgroundColor: 'rgba(11, 15, 20, 0.55)', borderWidth: 1, borderColor: theme.colors.borderSoft, borderRadius: theme.radius, padding: 8, alignItems: 'center', gap: 2 },
  selected: { borderColor: theme.colors.accentBright, backgroundColor: theme.colors.panel2 },
  taken: { opacity: 0.6 },
  pressed: { opacity: 0.8 },
  none: { width: 72, height: 72, borderRadius: 14, backgroundColor: theme.colors.panel2, borderWidth: 1, borderColor: theme.colors.borderSoft, alignItems: 'center', justifyContent: 'center' },
  noneMark: { fontFamily: theme.fonts.uiSemiBold, fontSize: 30, color: theme.colors.inkDim },
  name: { fontFamily: theme.fonts.display, fontSize: 13, color: theme.colors.ink, marginTop: 4, textAlign: 'center' },
  nameSelected: { color: '#ffffff' },
  sub: { fontFamily: theme.fonts.ui, fontSize: 12, color: theme.colors.inkDim, textAlign: 'center' },
  tag: { fontFamily: theme.fonts.uiMedium, fontSize: 10, color: theme.colors.inkFaint, textAlign: 'center', letterSpacing: 0.2 },
  tagTaken: { color: theme.colors.inkDim, textTransform: 'none' },
})

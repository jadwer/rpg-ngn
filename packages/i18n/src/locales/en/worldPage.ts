import type { Messages } from '../../types.js'
import type { worldPage as es } from '../es/worldPage.js'

export const worldPage: Messages<typeof es> = {
  explorarMundos: 'Explore worlds',
  abriendoElMundo: 'Opening the world…',
  personajesJugables: 'Playable characters',
  sobreEsteMundo: 'About this world',
  genero: 'Genre',
  idiomas: 'Languages',
  tono: 'Tone',
  jugadores: 'Players',
  duracionEstimada: 'Estimated length',
  autor: 'Author',
  procedencia: 'Provenance',
  queIncluye: 'What it includes',
  escenarioCompleto: 'Complete setting',
  directorDeJuegoPor: 'AI game master',
  imagenesDelMundo: 'Images of the world',
  unPersonaje: '{{count}} playable character with a backstory',
  variosPersonajes: '{{count}} playable characters with backstories',
}

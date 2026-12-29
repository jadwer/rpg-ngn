import type { Messages } from '../../types.js'
import type { newTable as es } from '../es/newTable.js'

export const newTable: Messages<typeof es> = {
  irALaMesa: 'Go to the table',
  nuevaMesa: 'New table',
  nombre: 'Name',
  sinNombre: 'If you leave it empty, it will be named like the example.',
  cargando: 'Loading…',
  cargandoLosPersonajesDel: 'Loading the pack’s characters...',
  cargandoElPack: 'Loading the pack...',
  sePuedeCambiarY: 'It can be changed and tested later from the host controls.',
  opcionalElDirectorDe: 'Optional: the game master uses it as a starting point.',
  despuesPodrasInvitarA: 'Later you can invite your friends.',
  laMesa: 'The table',
  queVanAJugar: 'What you will play',
  tuPersonaje: 'Your character',
  directorDeJuego: 'Game master',
  premisa: 'Premise',
  premisaDeLaMesa: 'Table premise',
  laMesaYaExiste: 'The table already exists. Invite your friends now or later, from Players; whenever you want, come in and start the game.',
  eligePersonaje: 'Choose your character, or "No character" if you will only watch and host.',
  invitar: 'Invite',
  mundosNoCargaron: 'The worlds could not be loaded.',
  reintentar: 'Try again',
}

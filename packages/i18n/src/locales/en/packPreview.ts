import type { Messages } from '../../types.js'
import type { packPreview as es } from '../es/packPreview.js'

export const packPreview: Messages<typeof es> = {
  noSePudoLeer: 'This world could not be read.',
  cargando: 'Loading...',
  sesiones: 'Sessions: {{names}}',
}

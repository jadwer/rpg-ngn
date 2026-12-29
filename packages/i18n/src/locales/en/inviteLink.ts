import type { Messages } from '../../types.js'
import type { inviteLink as es } from '../es/inviteLink.js'

export const inviteLink: Messages<typeof es> = {
  mandaseloPorDondeQuieras: 'Send it however you like. Whoever opens it joins the table and picks a character.',
  guardaloPorSeguridadNo: 'Save it: for security it will not be shown again.',
  crearUnoNuevo: 'Create a new one',
  desactivar: 'Turn off',
  creaUnEnlaceY: 'Create a link and pass it to whoever you want. They do not need to be your friends here or give you their email.',
  valeParaLasPlazas: 'It works for the seats the story allows and expires in a week.',
  invitarConUnEnlace: 'Invite with a link',
  enlaceDeLaMesa: 'Table link',
  crearEnlace: 'Create link',
  activoUno: 'There is an active link: 1 of {{max}} seats left. For security it cannot be shown again.',
  activoVarios: 'There is an active link: {{count}} of {{max}} seats left. For security it cannot be shown again.',
}

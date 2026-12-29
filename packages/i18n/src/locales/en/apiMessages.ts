import type { Messages } from '../../types.js'
import type { apiMessages as es } from '../es/apiMessages.js'

export const apiMessages: Messages<typeof es> = {
  sinConexion: 'No connection. Check your internet and try again.',
  sinConexionCon: 'No connection to {{url}}.',
  servidorSinRespuesta: 'The server is not responding. Try again in a moment.',
  revisaElCampo: 'Check the {{field}} field.',
  sesionCaduco: 'Your session expired. Sign in again.',
  sinPermiso: 'You do not have permission to do this.',
  noExiste: 'It does not exist.',
  cambioPorDebajo: 'Something changed in the meantime. Try again.',
  datosInvalidos: 'Invalid data.',
  demasiadas: 'Too many requests. Wait a moment.',
  errorDelServidor: 'Server error ({{status}}).',
  errorConCodigo: 'Error {{status}}.',
  desconocido: 'Unknown error.',
  peticionRechazada: 'Request rejected.',
  faltanCorreoYClave: 'Email and password are required.',
  cuentaCreada: 'Account created. Confirm your email to continue.',
  enlaceSiHayCuenta: 'If that email has an account, it will receive a link to change the password.',
  claveCambiada: 'Password changed. You can sign in now.',
  enlaceReenviado: 'We sent you the link again.',
  correoConfirmado: 'Email confirmed.',
  cuentaBorrada: 'Account deleted.',
}

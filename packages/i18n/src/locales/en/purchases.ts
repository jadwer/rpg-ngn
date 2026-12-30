import type { Messages } from '../../types.js'
import type { purchases as es } from '../es/purchases.js'

export const purchases: Messages<typeof es> = {
  titulo: 'Your purchases',
  cargando: 'Loading your purchases…',
  vacio: 'You have not bought anything yet. When you do, your purchase code and its status will show here.',
  noCargo: 'Your purchases could not be loaded.',
  reintentar: 'Load again',
  verMas: 'See earlier purchases',
  codigo: 'Code {{code}}',
  valeHasta: 'Valid until {{date}}',
  devuelto: 'Refunded: {{refunded}} of {{paid}}',
  intentos: 'Attempts that did not go through',
  sinMotivo: 'The charge did not go through',
  pedirAyuda: 'Get help',
  pedirAyudaCon: 'Get help with purchase {{code}}',
  estado: {
    delivered: 'In your account',
    onItsWay: 'Paid, not delivered yet',
    attended: 'Resolved by support',
    refunded: 'Refunded',
    partRefunded: 'Partly refunded',
    disputed: 'Disputed with your bank',
    reversed: 'Reversed by your bank',
    failed: 'The payment did not go through',
  },
}

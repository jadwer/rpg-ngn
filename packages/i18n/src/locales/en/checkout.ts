import type { Messages } from '../../types.js'
import type { checkout as es } from '../es/checkout.js'

export const checkout: Messages<typeof es> = {
  continuarLaAventura: 'Continue the adventure',
  cancelar: 'Cancel',
  preparandoElPago: 'Preparing the payment…',
  cerrar: 'Close',
  pagoQuedoPendiente: 'The payment is pending. If it completes, you will see it in your account automatically.',
  recibimosTuPago: 'We received your payment',
  estamosEntregando: 'We are delivering your purchase. It usually takes a few seconds.',
  tardaMas: 'We are delivering your purchase and it is taking longer than usual. Your payment is on record: there is no need to pay again.',
  numeroDePago: 'Payment number: {{id}}',
  siQuieresQueLa: 'If you want us to look at it now, ask for help and your message will include this number.',
  pedirAyuda: 'Get help with this payment',
  asuntoPago: 'Payment {{id}}',
  pagoAdjunto: 'Your message includes payment {{id}}.',
}

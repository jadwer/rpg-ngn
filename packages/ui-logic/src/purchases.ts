import type { Purchase, PurchaseAttempt } from '@rpg-ngn/api-client'
import { language, t } from '@rpg-ngn/i18n'
import { money } from './credits.js'
import { supportDate } from './support.js'

/** Mis compras (Mi cuenta), igual en web y app. */

/** Como va, y si pide atencion (`warn`), salio bien (`ok`) o ya se cerro (`off`). */
export function purchaseStatus(purchase: Pick<Purchase, 'status'>): { text: string; tone: 'ok' | 'warn' | 'off' } {
  switch (purchase.status) {
    case 'delivered':
      return { text: t('purchases.estado.delivered'), tone: 'ok' }
    case 'on-its-way':
      return { text: t('purchases.estado.onItsWay'), tone: 'warn' }
    case 'attended':
      return { text: t('purchases.estado.attended'), tone: 'ok' }
    case 'refunded':
      return { text: t('purchases.estado.refunded'), tone: 'off' }
    case 'part-refunded':
      return { text: t('purchases.estado.partRefunded'), tone: 'off' }
    case 'disputed':
      return { text: t('purchases.estado.disputed'), tone: 'warn' }
    case 'reversed':
      return { text: t('purchases.estado.reversed'), tone: 'off' }
    default:
      return { text: t('purchases.estado.failed'), tone: 'warn' }
  }
}

/** Importe, fecha y tarjeta en una linea; lo que no se sabe no sale. */
export function purchaseLine(purchase: Pick<Purchase, 'amount' | 'currency' | 'at' | 'card'>): string {
  return [purchase.amount === null ? '' : money(purchase.amount, purchase.currency), supportDate(purchase.at), purchase.card ?? ''].filter(Boolean).join(' · ')
}

/** Lo que hay que saber ademas del estado: hasta cuando vale o cuanto se devolvio. */
export function purchaseDetail(purchase: Pick<Purchase, 'status' | 'amount' | 'currency' | 'refunded' | 'until'>): string | null {
  if (purchase.status === 'part-refunded' && purchase.refunded !== null && purchase.amount !== null) {
    return t('purchases.devuelto', { refunded: money(purchase.refunded, purchase.currency), paid: money(purchase.amount, purchase.currency) })
  }
  if (!purchase.until) return null
  return t('purchases.valeHasta', { date: new Date(purchase.until).toLocaleDateString(language() === 'en' ? 'en-US' : 'es-MX', { day: 'numeric', month: 'long', year: 'numeric' }) })
}

/** Un intento que no paso: cuando, por que y con que tarjeta. */
export function attemptLine(attempt: PurchaseAttempt): string {
  return [supportDate(attempt.at), attempt.reason ?? t('purchases.sinMotivo'), attempt.card ?? ''].filter(Boolean).join(' · ')
}

/** Que hacer, solo si sigue sin pasar: de una compra que ya salio bien sobra el consejo. */
export function attemptAdvice(purchase: Pick<Purchase, 'status' | 'attempts'>): string | null {
  return purchase.status === 'failed' ? (purchase.attempts[purchase.attempts.length - 1]?.fix ?? null) : null
}

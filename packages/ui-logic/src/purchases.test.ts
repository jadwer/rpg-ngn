import type { Purchase } from '@rpg-ngn/api-client'
import { setLanguage } from '@rpg-ngn/i18n'
import { afterEach, describe, expect, it } from 'vitest'
import { attemptAdvice, attemptLine, purchaseDetail, purchaseLine, purchaseStatus } from './purchases.js'

afterEach(() => setLanguage('es'))

const purchase: Purchase = {
  id: 12, code: 'AAM-00012', name: 'Un puñado, 12 turnos', status: 'delivered', amount: 2000, currency: 'mxn', at: '2026-12-30T15:05:00Z', card: 'Visa **** 4242', until: null, refunded: null,
  attempts: [{ at: '2026-12-30T15:03:00Z', reason: 'Fondos insuficientes', fix: 'Usa otra.', card: null }],
}

describe('mis compras', () => {
  it('dice como va y con que se pago', () => {
    expect(purchaseStatus(purchase)).toEqual({ text: 'En tu cuenta', tone: 'ok' })
    expect(purchaseLine(purchase)).toMatch(/^\$20 MXN · .*2026.* · Visa \*\*\*\* 4242$/)
    expect(purchaseLine({ ...purchase, amount: null, at: null, card: null })).toBe('')
    setLanguage('en')
    expect(purchaseStatus({ status: 'on-its-way' }).text).toBe('Paid, not delivered yet')
  })

  it('un estado que esta version no conoce no se da por bueno', () => {
    expect(purchaseStatus({ status: 'nuevo' as Purchase['status'] }).tone).toBe('warn')
  })

  it('cuanto se devolvio o hasta cuando vale', () => {
    expect(purchaseDetail(purchase)).toBeNull()
    expect(purchaseDetail({ ...purchase, status: 'part-refunded', refunded: 500 })).toBe('Devuelto: $5 MXN de $20 MXN')
    expect(purchaseDetail({ ...purchase, until: '2027-01-30T18:00:00Z' })).toBe('Vale hasta el 30 de enero de 2027')
  })

  it('el consejo solo sale si el pago sigue sin pasar', () => {
    expect(attemptAdvice(purchase)).toBeNull()
    expect(attemptAdvice({ ...purchase, status: 'failed' })).toBe('Usa otra.')
    expect(attemptLine({ at: null, reason: null, fix: null, card: null })).toBe('El cobro no pasó')
  })
})

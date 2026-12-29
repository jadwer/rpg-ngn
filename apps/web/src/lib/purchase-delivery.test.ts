import { ApiError } from '@rpg-ngn/api-client'
import { describe, expect, it, vi } from 'vitest'
import { waitForDelivery } from './purchase-delivery'

const now = [0, 0, 0]

describe('esperar la entrega de una compra', () => {
  it('para en cuanto llega', async () => {
    const purchaseDelivered = vi.fn().mockResolvedValueOnce(false).mockResolvedValueOnce(true)
    expect(await waitForDelivery({ purchaseDelivered }, 7, now)).toBe(true)
    expect(purchaseDelivered).toHaveBeenCalledTimes(2)
    expect(purchaseDelivered).toHaveBeenCalledWith(7)
  })

  it('si no llega a tiempo no la da por entregada, aunque falle la red', async () => {
    const purchaseDelivered = vi.fn().mockResolvedValueOnce(false).mockRejectedValueOnce(new Error('sin red')).mockResolvedValueOnce(false)
    expect(await waitForDelivery({ purchaseDelivered }, 7, now)).toBe(false)
    expect(purchaseDelivered).toHaveBeenCalledTimes(3)
  })

  it('con una API que no sabe responder hace lo de antes', async () => {
    const purchaseDelivered = vi.fn().mockRejectedValue(new ApiError(404, 'no existe'))
    expect(await waitForDelivery({ purchaseDelivered }, 7, now)).toBe(true)
  })
})

import { ApiError } from '@rpg-ngn/api-client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { keepAsking, waitForDelivery } from './purchase-delivery'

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

describe('seguir preguntando por una compra que tarda', () => {
  beforeEach(() => void vi.useFakeTimers())
  afterEach(() => void vi.useRealTimers())

  const fakeTab = () => {
    let listener: (() => void) | null = null
    const tab = {
      visibilityState: 'visible' as DocumentVisibilityState,
      addEventListener: (_: string, fn: () => void) => void (listener = fn),
      removeEventListener: () => void (listener = null),
    }
    return { tab: tab as unknown as Document, show: (state: DocumentVisibilityState) => ((tab.visibilityState = state), listener?.()) }
  }

  it('avisa una vez cuando llega y deja de preguntar', async () => {
    const purchaseDelivered = vi.fn().mockRejectedValueOnce(new Error('sin red')).mockResolvedValue(true)
    const onDelivered = vi.fn()
    keepAsking({ purchaseDelivered }, 7, onDelivered, fakeTab().tab)
    await vi.advanceTimersByTimeAsync(11 * 60_000)
    expect(purchaseDelivered).toHaveBeenCalledTimes(2)
    expect(onDelivered).toHaveBeenCalledTimes(1)
  })

  it('se detiene a los 10 minutos, aunque se vuelva a la pestaña', async () => {
    const purchaseDelivered = vi.fn().mockResolvedValue(false)
    const { tab, show } = fakeTab()
    keepAsking({ purchaseDelivered }, 7, vi.fn(), tab)
    await vi.advanceTimersByTimeAsync(11 * 60_000)
    expect(purchaseDelivered).toHaveBeenCalledTimes(13)
    show('visible')
    await vi.advanceTimersByTimeAsync(60_000)
    expect(purchaseDelivered).toHaveBeenCalledTimes(13)
  })

  it('la respuesta de la ultima pregunta tambien cuenta', async () => {
    const purchaseDelivered = vi.fn().mockResolvedValueOnce(false).mockResolvedValueOnce(true)
    const onDelivered = vi.fn()
    keepAsking({ purchaseDelivered }, 7, onDelivered, fakeTab().tab, [1000, 1000])
    await vi.advanceTimersByTimeAsync(5000)
    expect(onDelivered).toHaveBeenCalledTimes(1)
  })

  it('oculta no pregunta, y al volver pregunta sin repetirse', async () => {
    const purchaseDelivered = vi.fn().mockResolvedValue(false)
    const { tab, show } = fakeTab()
    const stop = keepAsking({ purchaseDelivered }, 7, vi.fn(), tab)
    show('hidden')
    await vi.advanceTimersByTimeAsync(15_000)
    expect(purchaseDelivered).toHaveBeenCalledTimes(0)
    show('visible')
    show('visible')
    await vi.advanceTimersByTimeAsync(0)
    expect(purchaseDelivered).toHaveBeenCalledTimes(1)
    stop()
    await vi.advanceTimersByTimeAsync(60_000)
    expect(purchaseDelivered).toHaveBeenCalledTimes(1)
  })
})

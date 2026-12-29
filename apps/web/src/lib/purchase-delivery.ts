import { ApiError, type ApiClient } from '@rpg-ngn/api-client'

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/**
 * Espera a que la compra se entregue, unos 16 segundos. Devuelve false si no
 * llego a tiempo o no se pudo preguntar. Una API anterior no sabe responder
 * (404): se le da tiempo al webhook y se da por buena, como se hacia antes.
 */
export async function waitForDelivery(client: Pick<ApiClient, 'purchaseDelivered'>, transactionId: number, waits: readonly number[] = [500, 2000, 5000, 8000]): Promise<boolean> {
  for (const wait of waits) {
    await pause(wait)
    try {
      if (await client.purchaseDelivered(transactionId)) return true
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) {
        await pause(waits[waits.length - 1] ?? 0)
        return true
      }
    }
  }
  return false
}

const SECOND = 1000
/** Cada vez mas espaciado; suman unos 10 minutos y son 13 preguntas. */
const GAPS = [10, 20, 30, 40, 50, 50, 50, 60, 60, 60, 60, 60, 60].map((s) => s * SECOND)
/** Ir y volver de pestaña no pregunta mas seguido que esto. */
const MIN_GAP = 5 * SECOND

type Tab = Pick<Document, 'visibilityState' | 'addEventListener' | 'removeEventListener'>

/**
 * Sigue preguntando por una compra que tarda y avisa una sola vez si llega.
 * Con la pestaña oculta no pregunta; al volver, enseguida. Despues de unos 10
 * minutos lo deja, y se ve al recargar. Devuelve como detenerlo.
 */
export function keepAsking(client: Pick<ApiClient, 'purchaseDelivered'>, transactionId: number, onDelivered: () => void, tab: Tab = document, gaps: readonly number[] = GAPS): () => void {
  const until = Date.now() + gaps.reduce((sum, gap) => sum + gap, 0) + SECOND
  let live = true
  let asking = false
  let last = Date.now()
  let step = 0
  let timer: ReturnType<typeof setTimeout> | undefined

  const stop = () => {
    live = false
    clearTimeout(timer)
    tab.removeEventListener('visibilitychange', onVisible)
  }
  const ask = async () => {
    if (!live || asking || tab.visibilityState === 'hidden') return
    asking = true
    last = Date.now()
    const delivered = await client.purchaseDelivered(transactionId).catch(() => false)
    asking = false
    if (!live || !delivered) return
    stop()
    onDelivered()
  }
  const schedule = () => {
    if (!live) return
    const gap = gaps[step++]
    if (gap === undefined) return stop()
    // La siguiente se programa al terminar esta: la respuesta de la ultima tambien cuenta.
    timer = setTimeout(() => void ask().then(schedule), gap)
  }
  const onVisible = () => {
    if (Date.now() > until) return stop()
    if (Date.now() - last >= MIN_GAP) void ask()
  }

  tab.addEventListener('visibilitychange', onVisible)
  schedule()
  return stop
}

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

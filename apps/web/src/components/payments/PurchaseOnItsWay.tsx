'use client'

import { t } from '@rpg-ngn/i18n'
import type { ApiClient } from '@rpg-ngn/api-client'
import { useEffect, useRef } from 'react'
import { keepAsking } from '../../lib/purchase-delivery'

/**
 * El pago llego y lo comprado todavia no. Dice el numero de pago y, si tarda,
 * como pedir ayuda; a proposito no ofrece pagar otra vez. Si llega
 * mientras se ve el aviso, lo dice con `onDelivered`, sin que haya que recargar.
 */
export function PurchaseOnItsWay({ client, id, late, focus = false, onDelivered, onHelp, onClose }: { client: Pick<ApiClient, 'purchaseDelivered'>; id: number; late: boolean; focus?: boolean; onDelivered: () => void; onHelp: () => void; onClose?: () => void }) {
  const title = useRef<HTMLHeadingElement>(null)
  // El boton de pagar desaparece al cambiar la ventana: el foco pasa al aviso.
  useEffect(() => {
    if (focus) title.current?.focus()
  }, [focus])

  const delivered = useRef(onDelivered)
  useEffect(() => {
    delivered.current = onDelivered
  })
  useEffect(() => {
    if (!late) return
    return keepAsking(client, id, () => delivered.current())
  }, [client, id, late])

  return (
    <div className="compra-en-camino" role="status">
      <h2 ref={title} tabIndex={-1}>
        {t('checkout.recibimosTuPago')}
      </h2>
      <p>{late ? t('checkout.tardaMas') : t('checkout.estamosEntregando')}</p>
      <p>
        <b>{t('checkout.numeroDePago', { id })}</b>
      </p>
      {late ? (
        <>
          <p className="hint">{t('checkout.siQuieresQueLa')}</p>
          <button type="button" className="btn" onClick={onHelp}>
            {t('checkout.pedirAyuda')}
          </button>
        </>
      ) : null}
      {onClose ? (
        <button type="button" className="btn ghost" onClick={onClose}>
          {t('checkout.cerrar')}
        </button>
      ) : null}
    </div>
  )
}

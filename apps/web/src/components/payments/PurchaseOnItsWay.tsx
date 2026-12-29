'use client'

import { t } from '@rpg-ngn/i18n'
import { useEffect, useRef } from 'react'

/**
 * El pago llego y lo comprado todavia no. Dice el numero de pago y, si tarda,
 * como pedir ayuda; a proposito no ofrece pagar otra vez.
 */
export function PurchaseOnItsWay({ id, late, focus = false, onHelp, onClose }: { id: number; late: boolean; focus?: boolean; onHelp: () => void; onClose?: () => void }) {
  const title = useRef<HTMLHeadingElement>(null)
  // El boton de pagar desaparece al cambiar la ventana: el foco pasa al aviso.
  useEffect(() => {
    if (focus) title.current?.focus()
  }, [focus])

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

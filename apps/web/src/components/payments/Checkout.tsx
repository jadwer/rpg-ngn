'use client'

import { language, t } from '@rpg-ngn/i18n'
import { ApiError, type ApiClient, type CatalogPurchase } from '@rpg-ngn/api-client'
import { catalogBlessing, packCharge } from '@rpg-ngn/ui-logic'
import { Elements, PaymentElement, useElements, useStripe } from '@stripe/react-stripe-js'
import { loadStripe, type Stripe } from '@stripe/stripe-js'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Isotipo } from '../Brand'
import { ReportProblem } from '../ReportProblem'
import { waitForDelivery } from '../../lib/purchase-delivery'
import { PurchaseOnItsWay } from './PurchaseOnItsWay'

// Stripe.js se carga una vez por clave, aunque se abran varios pagos.
const stripes = new Map<string, Promise<Stripe | null>>()
export function stripeFor(key: string): Promise<Stripe | null> {
  let promise = stripes.get(key)
  if (!promise) {
    promise = loadStripe(key)
    stripes.set(key, promise)
  }
  return promise
}

/** La compra salio bien: una tarjeta con tono de cronica, no una linea gris. */
export function Blessing({ title, text, farewell, onClose }: { title: string; text: string; farewell: string; onClose: () => void }) {
  return (
    <div className="blessing" role="status">
      <Isotipo className="sello" height={56} />
      <p className="titulo">{title}</p>
      <p className="texto">{text}</p>
      <p className="despedida">{farewell}</p>
      <button type="button" className="btn primary" onClick={onClose}>
        {t('checkout.continuarLaAventura')}
      </button>
    </div>
  )
}

/**
 * El formulario de tarjeta. Vive dentro de <Elements> porque usa su contexto.
 * Solo confirma el pago: lo comprado lo entrega el webhook de Stripe.
 */
export function PayForm({
  summary,
  payLabel,
  pendingNote,
  onPaid,
  onCancel,
  onError,
}: {
  summary: string
  payLabel: string
  pendingNote: string
  onPaid: () => Promise<void> | void
  onCancel: () => void
  onError: (message: string) => void
}) {
  const stripe = useStripe()
  const elements = useElements()
  const [busy, setBusy] = useState(false)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (!stripe || !elements || busy) return

    setBusy(true)
    const { error, paymentIntent } = await stripe.confirmPayment({ elements, redirect: 'if_required' })
    setBusy(false)

    if (error) {
      onError(error.message ?? t('play.paymentIncomplete'))
      return
    }
    if (paymentIntent?.status === 'succeeded') {
      await onPaid()
      return
    }
    onError(pendingNote)
  }

  return (
    <form className="stack" onSubmit={(e) => void submit(e)}>
      <p className="hint" style={{ margin: 0 }}>
        {summary}
      </p>
      <PaymentElement />
      <div className="row">
        <button type="submit" className="btn primary" disabled={!stripe || busy}>
          {busy ? t('play.paying') : t('play.pay', { amount: payLabel })}
        </button>
        <button type="button" className="btn" onClick={onCancel} disabled={busy}>
          {t('checkout.cancelar')}
        </button>
      </div>
    </form>
  )
}

export type CatalogProduct = { kind: 'pase'; name: string } | { kind: 'mundo'; id: string; name: string } | { kind: 'bendicion'; name: string }

/**
 * Comprar el pase de temporada o un mundo (E9 3c y 3d) en una ventana sobre
 * la pagina: arranca el pago, pide la tarjeta y, cuando el webhook entrega lo
 * comprado (uno o varios segundos despues), la tarjeta dorada; si tarda, dice
 * que el pago llego y como pedir ayuda. Con una compra igual todavia por
 * entregar no se arranca otro pago. `onDone` vuelve a cargar el catalogo.
 */
export function CatalogCheckout({ client, product, onClose, onDone }: { client: ApiClient; product: CatalogProduct; onClose: () => void; onDone: () => Promise<void> }) {
  const [purchase, setPurchase] = useState<CatalogPurchase | null>(null)
  const [stripe, setStripe] = useState<Promise<Stripe | null> | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [paid, setPaid] = useState(false)
  // El pago recibido que todavia no se entrega.
  const [onItsWay, setOnItsWay] = useState<{ id: number; late: boolean } | null>(null)
  const [helping, setHelping] = useState(false)
  const started = useRef(false)

  useEffect(() => {
    if (started.current) return
    started.current = true
    void (async () => {
      try {
        const awaiting = await client.awaitingPurchases().catch(() => [])
        const same = awaiting.find((p) => p.kind === product.kind && (product.kind !== 'mundo' || p.item === product.id))
        if (same) {
          setOnItsWay({ id: same.id, late: true })
          return
        }
        const { publishableKey } = await client.listCredits()
        if (!publishableKey) throw new Error('sin clave')
        setStripe(stripeFor(publishableKey))
        setPurchase(product.kind === 'pase' ? await client.buySeasonPass() : product.kind === 'bendicion' ? await client.buyBlessing() : await client.buyWorld(product.id))
      } catch (e) {
        setError(e instanceof ApiError ? e.message : t('play.paymentStartFailed'))
      }
    })()
  }, [client, product])

  const paidNow = async () => {
    if (!purchase) return
    setError(null)
    setOnItsWay({ id: purchase.transactionId, late: false })
    if (await waitForDelivery(client, purchase.transactionId)) {
      setOnItsWay(null)
      setPaid(true)
    } else {
      setOnItsWay({ id: purchase.transactionId, late: true })
    }
    await onDone()
  }

  const deliveredLate = () => {
    setOnItsWay(null)
    setPaid(true)
    void onDone()
  }

  // El reporte toma el lugar de la ventana: dos paneles encimados no se leen en el telefono.
  if (helping && onItsWay) return <ReportProblem client={client} payment={onItsWay.id} onClose={() => setHelping(false)} />

  const blessing = catalogBlessing(product.kind, product.name)
  return (
    <div className="recap-overlay" role="dialog" aria-modal="true" aria-label={product.kind === 'pase' ? t('play.buyPass') : t('play.buyItem', { name: product.name })}>
      <div className="recap-card checkout-card">
        {paid ? (
          <Blessing {...blessing} onClose={onClose} />
        ) : onItsWay ? (
          <PurchaseOnItsWay client={client} {...onItsWay} focus onDelivered={deliveredLate} onHelp={() => setHelping(true)} onClose={onClose} />
        ) : (
          <>
            <h2>{product.kind === 'pase' ? t('play.passOf', { name: product.name }) : product.name}</h2>
            {purchase && stripe ? (
              <Elements stripe={stripe} options={{ clientSecret: purchase.clientSecret, locale: language() }}>
                <PayForm
                  summary={product.kind === 'pase' ? t('play.oneTimeSeason') : product.kind === 'bendicion' ? t('blessing.summary') : t('play.oneTimeWorld')}
                  payLabel={packCharge(purchase)}
                  pendingNote={t('checkout.pagoQuedoPendiente')}
                  onPaid={paidNow}
                  onCancel={onClose}
                  onError={setError}
                />
              </Elements>
            ) : !error ? (
              <p className="hint">{t('checkout.preparandoElPago')}</p>
            ) : null}
            {error ? (
              <>
                <p className="error">{error}</p>
                {!purchase ? (
                  <button type="button" className="btn" onClick={onClose}>
                    {t('checkout.cerrar')}
                  </button>
                ) : null}
              </>
            ) : null}
          </>
        )}
      </div>
    </div>
  )
}

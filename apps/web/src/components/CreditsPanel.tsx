'use client'

import { language, t } from '@rpg-ngn/i18n'
import { ApiError, type ApiClient, type AwaitingPurchase, type CreditBalance, type CreditPack } from '@rpg-ngn/api-client'
import { balanceText, bucketText, buyablePacks, comingSoonPacks, lowBalance, packCharge, packDescription, packName, packPrice, packValue, purchaseBlessing, hasOwnKey } from '@rpg-ngn/ui-logic'
import { Elements } from '@stripe/react-stripe-js'
import { type Stripe } from '@stripe/stripe-js'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Blessing, PayForm, stripeFor } from './payments/Checkout'
import { waitForDelivery } from '../lib/purchase-delivery'
import { PurchaseOnItsWay } from './payments/PurchaseOnItsWay'
import { ReportProblem } from './ReportProblem'

/**
 * Creditos de prepago: saldo, paquetes y pago con Stripe.
 *
 * Los turnos NO se suman aqui: los acredita el webhook cuando Stripe
 * confirma el cobro. Esta pantalla solo arranca el pago y despues vuelve a
 * preguntar el saldo, que puede tardar un instante en reflejarse.
 */
export function CreditsPanel({ client, unauthorized, onPurchase }: { client: ApiClient; unauthorized: (notice?: string) => void; onPurchase?: () => void }) {
  const [packs, setPacks] = useState<CreditPack[]>([])
  const [balance, setBalance] = useState<CreditBalance | null>(null)
  const [ownKey, setOwnKey] = useState(false)
  const [stripePromise, setStripePromise] = useState<Promise<Stripe | null> | null>(null)
  const [buying, setBuying] = useState<{ pack: CreditPack; clientSecret: string; transactionId: number } | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  // La compra que acaba de salir bien: se celebra en una tarjeta propia.
  const [blessed, setBlessed] = useState<number | null>(null)

  // Pagos recibidos sin entregar: el que se acaba de hacer y los que ya estaban.
  const [justPaid, setJustPaid] = useState<{ id: number; late: boolean } | null>(null)
  const [awaiting, setAwaiting] = useState<AwaitingPurchase[]>([])
  const [helpWith, setHelpWith] = useState<number | null>(null)

  const load = useCallback(async () => {
    try {
      const { packs: lista, balance: saldo, publishableKey } = await client.listCredits()
      setPacks(lista)
      setBalance(saldo)
      setAwaiting(await client.awaitingPurchases().catch(() => []))
      // Con clave propia el cupo no se gasta: el saldo se cuenta igual pero no
      // se anuncia como el limite de lo que puede jugar.
      setOwnKey(hasOwnKey(await client.listOwnKeys().catch(() => [])))
      // La clave la manda la API: cambiar de cuenta de Stripe no obliga a
      // reconstruir la web.
      if (publishableKey) setStripePromise((actual) => actual ?? stripeFor(publishableKey))
    } catch (e) {
      if (e instanceof ApiError && e.isUnauthorized) return unauthorized()
      setError(t('play.creditsLoadFailed'))
    }
  }, [client, unauthorized])

  useEffect(() => {
    void load()
  }, [load])

  // Un doble clic no puede iniciar dos pagos: el estado de React llega tarde
  // para el segundo clic, la referencia no.
  const startingRef = useRef(false)
  const start = async (pack: CreditPack) => {
    if (startingRef.current) return
    startingRef.current = true
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      const purchase = await client.buyCredits(pack.id)
      setBuying({ pack, clientSecret: purchase.clientSecret, transactionId: purchase.transactionId })
    } catch (e) {
      if (e instanceof ApiError && e.isUnauthorized) return unauthorized()
      setError(e instanceof ApiError ? e.message : t('play.paymentStartFailed'))
    } finally {
      startingRef.current = false
      setBusy(false)
    }
  }

  // El saldo lo sube el webhook de Stripe, que llega uno o varios segundos
  // despues: se celebra cuando los turnos ya estan, no antes.
  const done = async (turns: number, id: number) => {
    setBuying(null)
    setNotice(null)
    setError(null)
    setJustPaid({ id, late: false })
    if (await waitForDelivery(client, id)) {
      setJustPaid(null)
      setBlessed(turns)
    } else {
      setJustPaid({ id, late: true })
    }
    onPurchase?.()
    await load()
  }

  const deliveredLate = () => {
    setJustPaid(null)
    onPurchase?.()
    void load()
  }

  const venta = useMemo(() => buyablePacks(packs), [packs])
  const waiting = awaiting.filter((p) => p.id !== justPaid?.id)
  const turnsOnTheirWay = justPaid !== null || waiting.some((p) => p.kind === 'turnos')
  const pronto = useMemo(() => comingSoonPacks(packs), [packs])

  return (
    <section className="card stack" style={{ marginTop: 16 }}>
      <div className="label" style={{ marginTop: 0 }}>
        {t('creditsPanel.tusCreditos')}
      </div>

      {balance ? (
        <>
          {!ownKey && bucketText(balance) ? (
            <p className="hint" style={{ margin: 0 }}>
              {bucketText(balance)}
            </p>
          ) : null}
          <p className={lowBalance(balance, ownKey) ? 'error' : 'hint'} style={{ margin: 0 }}>
            {balanceText(balance, ownKey)}
          </p>
        </>
      ) : (
        <p className="hint">{t('creditsPanel.cargando')}</p>
      )}

      {blessed !== null ? <Blessing {...purchaseBlessing(blessed)} onClose={() => setBlessed(null)} /> : null}

      {justPaid ? <PurchaseOnItsWay client={client} {...justPaid} focus onDelivered={deliveredLate} onHelp={() => setHelpWith(justPaid.id)} /> : null}
      {waiting.map((p) => (
        <PurchaseOnItsWay key={p.id} client={client} id={p.id} late onDelivered={() => void load()} onHelp={() => setHelpWith(p.id)} />
      ))}
      {helpWith !== null ? <ReportProblem client={client} payment={helpWith} onClose={() => setHelpWith(null)} onUnauthorized={unauthorized} /> : null}

      {/* Con turnos pagados en camino no se ofrecen paquetes: nadie debe pagar dos veces por impaciencia. */}
      {turnsOnTheirWay ? null : buying && stripePromise ? (
        <Elements stripe={stripePromise} options={{ clientSecret: buying.clientSecret, locale: language() }}>
          <PayForm
            summary={t('creditsPanel.resumenCompra', { name: packName(buying.pack), price: packPrice(buying.pack), turns: buying.pack.turns })}
            payLabel={packCharge(buying.pack)}
            pendingNote={t('creditsPanel.pagoQuedoPendiente')}
            onPaid={() => done(buying.pack.turns, buying.transactionId)}
            onCancel={() => setBuying(null)}
            onError={setError}
          />
        </Elements>
      ) : (
        <>
          {venta.map((pack) => (
            <div key={pack.id} className="row" style={{ justifyContent: 'space-between', alignItems: 'baseline', borderTop: '1px solid var(--line, #3a2f24)', paddingTop: 12 }}>
              <span>
                <strong>{packName(pack)}</strong> <span className="hint">{packValue(pack)}</span>
                <br />
                <span className="hint">{packDescription(pack)}</span>
              </span>
              <button type="button" className="btn primary" onClick={() => void start(pack)} disabled={busy}>
                {packPrice(pack)}
              </button>
            </div>
          ))}

          {pronto.length > 0 ? (
            <>
              <div className="label" style={{ marginTop: 8 }}>
                {t('creditsPanel.masAdelante')}
              </div>
              {pronto.map((pack) => (
                <div key={pack.id} className="row" style={{ justifyContent: 'space-between', alignItems: 'baseline', opacity: 0.6 }}>
                  <span>
                    <strong>{packName(pack)}</strong> <span className="hint">{packDescription(pack)}</span>
                  </span>
                  <button type="button" className="btn" disabled>
                    {packPrice(pack)}
                  </button>
                </div>
              ))}
            </>
          ) : null}
        </>
      )}

      {error ? <p className="error">{error}</p> : null}
      {notice ? <p className="hint">{notice}</p> : null}
    </section>
  )
}

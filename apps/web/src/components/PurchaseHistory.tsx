'use client'

import { t } from '@rpg-ngn/i18n'
import { ApiError, type ApiClient, type Purchase } from '@rpg-ngn/api-client'
import { attemptAdvice, attemptLine, purchaseDetail, purchaseLine, purchaseStatus } from '@rpg-ngn/ui-logic'
import { useCallback, useEffect, useRef, useState } from 'react'
import { ReportProblem } from './ReportProblem'

/**
 * Tus compras: el codigo con el que se habla de cada una, como va y los
 * intentos que no pasaron. `refresh` cambia cuando se acaba de comprar.
 */
export function PurchaseHistory({ client, refresh, unauthorized }: { client: ApiClient; refresh: number; unauthorized: (notice?: string) => void }) {
  const [purchases, setPurchases] = useState<Purchase[] | null>(null)
  const [next, setNext] = useState<number | null>(null)
  const [failed, setFailed] = useState(false)
  const [busy, setBusy] = useState(false)
  // Una API anterior no lo tiene: no se enseña nada, en vez de un error que no se arregla.
  const [missing, setMissing] = useState(false)
  const [helpWith, setHelpWith] = useState<number | null>(null)
  const section = useRef<HTMLElement>(null)

  const load = useCallback(
    async (before?: number) => {
      setBusy(true)
      setFailed(false)
      try {
        const page = await client.listPurchases(before)
        setPurchases((shown) => (before === undefined ? page.purchases : [...(shown ?? []), ...page.purchases]))
        setNext(page.next)
      } catch (e) {
        if (e instanceof ApiError && e.isUnauthorized) return unauthorized()
        if (e instanceof ApiError && e.status === 404) setMissing(true)
        else setFailed(true)
      } finally {
        setBusy(false)
      }
    },
    [client, unauthorized],
  )

  useEffect(() => {
    void load()
  }, [load, refresh])

  // El correo de reembolso enlaza a /perfil#compras, y la lista aun no existia cuando el navegador quiso bajar.
  const landed = useRef(false)
  useEffect(() => {
    if (purchases === null || landed.current) return
    landed.current = true
    if (window.location.hash === '#compras') section.current?.scrollIntoView()
  }, [purchases])

  if (missing) return null

  return (
    <section ref={section} id="compras" className="card stack compras" style={{ marginTop: 16 }} aria-labelledby="compras-titulo">
      <h2 id="compras-titulo" className="label" style={{ marginTop: 0 }}>
        {t('purchases.titulo')}
      </h2>

      {purchases === null && !failed ? <p className="hint">{t('purchases.cargando')}</p> : null}
      {purchases?.length === 0 ? <p className="hint">{t('purchases.vacio')}</p> : null}

      {purchases && purchases.length > 0 ? (
        <ul>
          {purchases.map((p) => (
            <Row key={p.id} purchase={p} onHelp={() => setHelpWith(p.id)} />
          ))}
        </ul>
      ) : null}

      {failed ? (
        <p className="error" role="alert">
          {t('purchases.noCargo')}
        </p>
      ) : null}
      {failed || next !== null ? (
        <div className="row">
          <button type="button" className="btn small" disabled={busy} onClick={() => void load(purchases === null ? undefined : (next ?? undefined))}>
            {busy ? <span className="spinner" aria-hidden /> : null}
            {failed ? t('purchases.reintentar') : t('purchases.verMas')}
          </button>
        </div>
      ) : null}

      {helpWith !== null ? <ReportProblem client={client} payment={helpWith} onClose={() => setHelpWith(null)} onUnauthorized={() => unauthorized()} /> : null}
    </section>
  )
}

function Row({ purchase, onHelp }: { purchase: Purchase; onHelp: () => void }) {
  const status = purchaseStatus(purchase)
  const detail = purchaseDetail(purchase)
  const advice = attemptAdvice(purchase)

  return (
    <li>
      <div className="compra-cabeza">
        <strong>{purchase.name}</strong>
        <span className={`compra-estado ${status.tone}`}>{status.text}</span>
      </div>
      <p>{purchaseLine(purchase)}</p>
      {detail ? <p>{detail}</p> : null}
      {purchase.attempts.length > 0 ? (
        <div className="compra-intentos">
          <p>{t('purchases.intentos')}</p>
          <ul>
            {purchase.attempts.map((a, i) => (
              <li key={i}>{attemptLine(a)}</li>
            ))}
          </ul>
          {advice ? <p>{advice}</p> : null}
        </div>
      ) : null}
      <div className="compra-pie">
        <span>{t('purchases.codigo', { code: purchase.code })}</span>
        <button type="button" className="btn ghost small" onClick={onHelp} aria-label={t('purchases.pedirAyudaCon', { code: purchase.code })}>
          {t('purchases.pedirAyuda')}
        </button>
      </div>
    </li>
  )
}

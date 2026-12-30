import { ApiError, type ApiClient, type Purchase } from '@rpg-ngn/api-client'
import { t } from '@rpg-ngn/i18n'
import { attemptAdvice, attemptLine, purchaseDetail, purchaseLine, purchaseStatus } from '@rpg-ngn/ui-logic'
import { useCallback, useEffect, useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { usePlay } from '../online/play'
import { theme } from '../theme'
import { Button } from './Button'
import { SectionTitle } from './Panel'

/** Tus compras, lo mismo que en la web: codigo, como va cada una y los intentos que no pasaron. */
export function PurchaseHistory({ client, onUnauthorized }: { client: ApiClient; onUnauthorized: () => void }) {
  const [purchases, setPurchases] = useState<Purchase[] | null>(null)
  const [next, setNext] = useState<number | null>(null)
  const [failed, setFailed] = useState(false)
  const [busy, setBusy] = useState(false)
  // Una API anterior no lo tiene: no se enseña nada.
  const [missing, setMissing] = useState(false)

  const load = useCallback(
    async (before?: number) => {
      setBusy(true)
      setFailed(false)
      try {
        const page = await client.listPurchases(before)
        setPurchases((shown) => (before === undefined ? page.purchases : [...(shown ?? []), ...page.purchases]))
        setNext(page.next)
      } catch (caught) {
        if (caught instanceof ApiError && caught.isUnauthorized) onUnauthorized()
        else if (caught instanceof ApiError && caught.status === 404) setMissing(true)
        else setFailed(true)
      } finally {
        setBusy(false)
      }
    },
    [client, onUnauthorized],
  )

  const play = usePlay()
  // Una compra de Google entregada vuelve a pedir la lista.
  useEffect(() => {
    void load()
  }, [load, play.deliveries])

  if (missing) return null

  return (
    <View style={styles.card}>
      <SectionTitle>{t('purchases.titulo')}</SectionTitle>
      {purchases === null && !failed ? <Text style={styles.text}>{t('purchases.cargando')}</Text> : null}
      {purchases?.length === 0 ? <Text style={styles.text}>{t('purchases.vacio')}</Text> : null}
      {(purchases ?? []).map((p) => (
        <Row key={p.id} purchase={p} />
      ))}
      {failed ? <Text style={styles.error}>{t('purchases.noCargo')}</Text> : null}
      {failed || next !== null ? (
        <View style={styles.actions}>
          <Button small busy={busy} label={failed ? t('purchases.reintentar') : t('purchases.verMas')} onPress={() => void load(purchases === null ? undefined : (next ?? undefined))} />
        </View>
      ) : null}
    </View>
  )
}

function Row({ purchase }: { purchase: Purchase }) {
  const status = purchaseStatus(purchase)
  const line = purchaseLine(purchase)
  const detail = purchaseDetail(purchase)
  const advice = attemptAdvice(purchase)

  return (
    <View style={styles.row}>
      <Text style={styles.name}>{purchase.name}</Text>
      <Text style={[styles.text, status.tone === 'ok' && styles.ok, status.tone === 'warn' && styles.warn]}>{status.text}</Text>
      {line ? <Text style={styles.text}>{line}</Text> : null}
      {detail ? <Text style={styles.text}>{detail}</Text> : null}
      {purchase.attempts.length > 0 ? (
        <View style={styles.attempts}>
          <Text style={styles.text}>{t('purchases.intentos')}</Text>
          {purchase.attempts.map((a, i) => (
            <Text key={i} style={styles.text}>
              {attemptLine(a)}
            </Text>
          ))}
          {advice ? <Text style={styles.text}>{advice}</Text> : null}
        </View>
      ) : null}
      <Text style={styles.text} selectable>
        {t('purchases.codigo', { code: purchase.code })}
      </Text>
    </View>
  )
}

const styles = StyleSheet.create({
  card: { backgroundColor: theme.colors.panel, borderWidth: 1, borderColor: theme.colors.borderSoft, borderRadius: theme.radius, padding: 14, gap: 10 },
  row: { borderTopWidth: 1, borderTopColor: theme.colors.borderSoft, paddingTop: 10, gap: 4 },
  name: { fontFamily: theme.fonts.uiMedium, fontSize: 16, color: theme.colors.ink },
  text: { fontFamily: theme.fonts.ui, fontSize: 14, lineHeight: 20, color: theme.colors.inkDim },
  ok: { color: theme.colors.goldBright },
  warn: { color: '#f0b36a' },
  error: { fontFamily: theme.fonts.ui, fontSize: 13, color: theme.colors.danger },
  attempts: { borderLeftWidth: 2, borderLeftColor: theme.colors.borderSoft, paddingLeft: 10, gap: 2 },
  actions: { alignItems: 'flex-start' },
})

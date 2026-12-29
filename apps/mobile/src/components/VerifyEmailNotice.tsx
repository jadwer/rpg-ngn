import { ApiError, type ApiClient } from '@rpg-ngn/api-client'
import { t } from '@rpg-ngn/i18n'
import { useEffect, useState } from 'react'
import { AppState, StyleSheet, Text, View } from 'react-native'
import { theme } from '../theme'
import { Button } from './Button'
import { Panel } from './Panel'

/** Los roles a los que la API deja crear mesas sin confirmar. */
const EXEMPT = ['god', 'admin']

/**
 * Aviso de correo sin confirmar, con el boton para pedir el enlace otra vez.
 * Confirmarlo es lo que hace falta para crear mesas; entrar a la de alguien
 * no lo pide. El enlace abre la web, que confirma y avisa. Con el correo
 * confirmado no se ve.
 */
export function VerifyEmailNotice({ client }: { client: ApiClient }) {
  const [verified, setVerified] = useState<boolean | null>(null)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null)

  useEffect(() => {
    let alive = true
    const check = () =>
      void client
        .profile()
        .then((p) => alive && setVerified(p.emailVerified || (p.role !== null && EXEMPT.includes(p.role))))
        // Sin respuesta no se afirma nada: se queda como estaba.
        .catch(() => undefined)
    check()
    // El enlace se abre en el navegador: al volver a la app, el aviso se quita solo.
    const watcher = AppState.addEventListener('change', (state) => {
      if (state === 'active') check()
    })
    return () => {
      alive = false
      watcher.remove()
    }
  }, [client])

  if (verified !== false) return null

  const resend = async () => {
    setBusy(true)
    setNotice(null)
    try {
      setNotice({ ok: true, text: await client.resendVerification() })
    } catch (caught) {
      const text = caught instanceof ApiError && caught.status === 429 ? t('play.verifyThrottled') : caught instanceof Error ? caught.message : String(caught)
      setNotice({ ok: false, text })
    } finally {
      setBusy(false)
    }
  }

  return (
    <Panel title={t('verifyNotice.confirmaTuCorreo')}>
      <Text style={styles.text}>{t('verifyNotice.paraCrearMesasY')}</Text>
      {notice ? <Text style={[styles.text, notice.ok ? styles.ok : styles.error]}>{notice.text}</Text> : null}
      <View style={styles.actions}>
        <Button label={t('mobile.verifyEmailNotice.enviarmeElEnlaceOtra')} primary busy={busy} onPress={() => void resend()} />
      </View>
    </Panel>
  )
}

const styles = StyleSheet.create({
  text: { fontFamily: theme.fonts.serif, fontSize: 16, color: theme.colors.ink, marginBottom: 8 },
  ok: { color: theme.colors.success },
  error: { color: theme.colors.danger },
  actions: { flexDirection: 'row' },
})

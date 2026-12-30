'use client'

import { t } from '@rpg-ngn/i18n'
import { ApiError, type ApiClient } from '@rpg-ngn/api-client'
import Link from 'next/link'
import { useState, type FormEvent } from 'react'
import { CreditsPanel } from '../../components/CreditsPanel'
import { DeleteAccount } from '../../components/DeleteAccount'
import { OwnKeys } from '../../components/OwnKeys'
import { ReportProblem } from '../../components/ReportProblem'
import { PurchaseHistory } from '../../components/PurchaseHistory'
import { PushToggle } from '../../components/PushToggle'
import { RequireSession } from '../../components/RequireSession'
import { VerifyEmailNotice } from '../../components/VerifyEmailNotice'
import { LanguageSwitch } from '../../components/LanguageSwitch'
import { AppShell } from '../../components/shell/AppShell'
import { useSession } from '../../lib/session'
import type { StoredUser } from '../../lib/storage'
import { PasswordInput } from '../../components/PasswordInput'

export default function ProfilePage() {
  return (
    <RequireSession>
      {({ client, user, unauthorized, logout }) => (
        <AppShell user={user} onLogout={logout}>
          <Profile client={client} user={user} unauthorized={unauthorized} logout={logout} />
        </AppShell>
      )}
    </RequireSession>
  )
}

/**
 * Mi cuenta: quien soy (nombre, correo, contraseña), mi dinero (creditos y
 * compras, clave propia) y borrar la cuenta. La voz de lectura va en /ajustes, que es
 * del navegador y no de la cuenta (docs/18, D-UX-7). Cambiar el correo lo
 * deja sin verificar.
 */
function Profile({ client, user, unauthorized, logout }: { client: ApiClient; user: StoredUser; unauthorized: (notice?: string) => void; logout: () => void }) {
  const session = useSession()
  const [name, setName] = useState(user.name)
  const [email, setEmail] = useState(user.email)
  const [nameBusy, setNameBusy] = useState(false)
  const [nameNotice, setNameNotice] = useState<{ ok: boolean; text: string } | null>(null)

  const [current, setCurrent] = useState('')
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [passBusy, setPassBusy] = useState(false)
  const [passNotice, setPassNotice] = useState<{ ok: boolean; text: string } | null>(null)
  // Cada compra nueva vuelve a pedir el historial.
  const [bought, setBought] = useState(0)
  const [reporting, setReporting] = useState(false)

  const fail = (caught: unknown, set: (n: { ok: boolean; text: string }) => void) => {
    if (caught instanceof ApiError && caught.isUnauthorized) unauthorized()
    else set({ ok: false, text: caught instanceof Error ? caught.message : String(caught) })
  }

  const saveName = async (event: FormEvent) => {
    event.preventDefault()
    setNameBusy(true)
    setNameNotice(null)
    try {
      const emailChanged = email.trim() !== user.email
      const updated = await client.updateProfile({ name, email })
      session.setUser({ id: updated.id, name: updated.name, email: updated.email })
      setNameNotice({
        ok: true,
        text: emailChanged ? t('play.savedEmailUnverified') : t('play.saved'),
      })
    } catch (caught) {
      fail(caught, setNameNotice)
    } finally {
      setNameBusy(false)
    }
  }

  const mismatch = confirmation.length > 0 && password !== confirmation
  const savePassword = async (event: FormEvent) => {
    event.preventDefault()
    if (mismatch) return
    setPassBusy(true)
    setPassNotice(null)
    try {
      await client.changePassword(current, password, confirmation)
      setCurrent('')
      setPassword('')
      setConfirmation('')
      setPassNotice({ ok: true, text: t('play.passwordChanged') })
    } catch (caught) {
      fail(caught, setPassNotice)
    } finally {
      setPassBusy(false)
    }
  }

  return (
    <div className="page en-shell narrow">
      <h1 className="pagina-titulo">{t('profilePage.miCuenta')}</h1>

      <VerifyEmailNotice client={client} />

      <div className="card stack" style={{ marginBottom: 16 }}>
        <div className="label" style={{ marginTop: 0 }}>
          {t('common.language')}
        </div>
        <LanguageSwitch client={client} />
      </div>

      <form className="card stack" onSubmit={(e) => void saveName(e)}>
        <div className="label" style={{ marginTop: 0 }}>
          {t('profilePage.cuenta')}
        </div>
        <label className="field">
          <span>{t('profilePage.nombre')}</span>
          <input className="input" name="nombre" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" maxLength={80} required />
        </label>
        <label className="field">
          <span>{t('profilePage.correo')}</span>
          <input className="input" type="email" name="correo" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" maxLength={255} required />
          <span className="hint" style={{ textTransform: 'none', letterSpacing: 0, fontFamily: 'var(--font-serif)' }}>
            {t('profilePage.conElEntrasA')}
          </span>
        </label>
        {nameNotice ? <div className={nameNotice.ok ? 'ok' : 'error'}>{nameNotice.text}</div> : null}
        <div className="row">
          <button type="submit" className="btn primary" disabled={nameBusy || !name.trim() || !email.trim() || (name.trim() === user.name && email.trim() === user.email)}>
            {nameBusy ? <span className="spinner" aria-hidden /> : null}
            {t('profilePage.guardarCuenta')}
          </button>
        </div>
      </form>

      <form className="card stack" style={{ marginTop: 16 }} onSubmit={(e) => void savePassword(e)}>
        <div className="label" style={{ marginTop: 0 }}>
          {t('profilePage.contrasena')}
        </div>
        <label className="field">
          <span>{t('profilePage.contrasenaActual')}</span>
          <PasswordInput name="actual" value={current} onChange={(e) => setCurrent(e.target.value)} autoComplete="current-password" required />
        </label>
        <label className="field">
          <span>{t('profilePage.nuevaContrasena')}</span>
          <PasswordInput name="nueva" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" minLength={8} required />
        </label>
        <label className="field">
          <span>{t('profilePage.repiteLaNueva')}</span>
          <PasswordInput name="nueva_confirmacion" value={confirmation} onChange={(e) => setConfirmation(e.target.value)} autoComplete="new-password" minLength={8} required />
        </label>
        {mismatch ? <div className="error">{t('profilePage.lasContrasenasNoCoinciden')}</div> : null}
        {passNotice ? <div className={passNotice.ok ? 'ok' : 'error'}>{passNotice.text}</div> : null}
        <div className="row">
          <button type="submit" className="btn primary" disabled={passBusy || !current || password.length < 8 || mismatch || !confirmation}>
            {passBusy ? <span className="spinner" aria-hidden /> : null}
            {t('profilePage.cambiarContrasena')}
          </button>
          <span className="hint">{t('profilePage.alMenos8Caracteres')}</span>
        </div>
      </form>

      <CreditsPanel client={client} unauthorized={unauthorized} onPurchase={() => setBought((n) => n + 1)} />

      <PurchaseHistory client={client} refresh={bought} unauthorized={unauthorized} />

      <PushToggle client={client} onUnauthorized={() => unauthorized()} />

      <OwnKeys client={client} unauthorized={unauthorized} />

      <div className="card stack" style={{ marginTop: 16 }}>
        <div className="label" style={{ marginTop: 0 }}>
          {t('support.soporte')}
        </div>
        <p className="hint">{t('support.soporteTexto')}</p>
        <div className="row">
          <button type="button" className="btn small" onClick={() => setReporting(true)}>
            {t('support.reportarUnProblema')}
          </button>
          <Link href="/soporte" className="btn ghost small">
            {t('support.misReportes')}
          </Link>
        </div>
      </div>
      {reporting ? <ReportProblem client={client} onClose={() => setReporting(false)} onUnauthorized={() => unauthorized()} /> : null}

      <DeleteAccount client={client} onDeleted={logout} />
    </div>
  )
}

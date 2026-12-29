'use client'

import { language, t } from '@rpg-ngn/i18n'
import { createApiClient, normalizeBaseUrl } from '@rpg-ngn/api-client'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { Suspense, useEffect, useState } from 'react'
import { pendingInvite } from '../../../lib/pending-invite'
import { WEB_HEADER, useSession } from '../../../lib/session'

/**
 * Confirmar el correo con el enlace que llego por correo (el de bienvenida o
 * uno pedido de nuevo en Mi cuenta).
 *
 * La ruta la arma `atomo-auth`: `<frontend>/auth/verify-email?id&hash&expires&signature`.
 * La pagina llama a la API con esa misma consulta; sin la firma del servidor,
 * o pasado el plazo, la API responde 403. Confirmar el correo es lo que hace
 * falta para crear mesas (ser anfitrion); entrar a la de otro no lo pide.
 */
export default function VerifyEmailPage() {
  return (
    <Suspense fallback={null}>
      <VerifyEmail />
    </Suspense>
  )
}

type Estado = { kind: 'working' } | { kind: 'done'; invite: string | null } | { kind: 'failed'; message: string } | { kind: 'incomplete' }

function VerifyEmail() {
  const session = useSession()
  const params = useSearchParams()
  const link = { id: params.get('id') ?? '', hash: params.get('hash') ?? '', expires: params.get('expires') ?? '', signature: params.get('signature') ?? '' }
  const complete = link.id !== '' && link.hash !== '' && link.expires !== '' && link.signature !== ''
  const [estado, setEstado] = useState<Estado>(complete ? { kind: 'working' } : { kind: 'incomplete' })

  useEffect(() => {
    if (!complete) return
    let alive = true
    const api = createApiClient({
      baseUrl: normalizeBaseUrl(session.serverUrl),
      tokenProvider: () => null,
      fetch: (url, init) => fetch(url, { ...init, headers: { ...init.headers, ...WEB_HEADER }, credentials: 'same-origin' }),
      locale: () => language(),
    })
    api
      .verifyEmail(link)
      .then(() => alive && setEstado({ kind: 'done', invite: pendingInvite() }))
      .catch(() =>
        alive &&
        setEstado({ kind: 'failed', message: t('auth.verify.failed') }),
      )
    return () => {
      alive = false
    }
    // El enlace no cambia mientras la pagina esta abierta: se confirma una vez.
  }, [])

  return (
    <main className="page narrow">
      <header className="hero">
        <h1>
          <Link href="/" className="plain">
            Ad Astra Mentis
          </Link>
        </h1>
        <p className="tagline">{t('auth.verify.title')}</p>
      </header>
      <hr className="rule" />

      <div className="card stack">
        {estado.kind === 'working' ? <p>{t('auth.verify.working')}</p> : null}
        {estado.kind === 'done' ? (
          <>
            <p>{t('auth.verify.done')}</p>
            {estado.invite ? (
              <Link href={`/entrar?volver=${encodeURIComponent(estado.invite)}`} className="btn primary">
                {t('auth.verify.goInvite')}
              </Link>
            ) : (
              <>
                <p className="hint">{t('auth.verify.openInvite')}</p>
                <Link href="/mesas" className="btn">
                  {t('auth.verify.goTables')}
                </Link>
              </>
            )}
          </>
        ) : null}
        {estado.kind === 'failed' || estado.kind === 'incomplete' ? (
          <>
            <p>{estado.kind === 'failed' ? estado.message : t('auth.verify.incomplete')}</p>
            <Link href="/perfil" className="btn">
              {t('auth.askAnotherLink')}
            </Link>
          </>
        ) : null}
      </div>
    </main>
  )
}

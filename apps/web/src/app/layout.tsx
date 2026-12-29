import type { Metadata, Viewport } from 'next'
import { Cinzel, Crimson_Pro } from 'next/font/google'
import type { ReactNode } from 'react'
import { LanguageProvider } from '../lib/i18n'
import { NarratorProvider } from '../lib/narrator'
import { BlessingGate } from '../components/BlessingGate'
import { SessionProvider } from '../lib/session'
import './globals.css'
import './styles/portada.css'
import './styles/mapa.css'
import './styles/hojas.css'
import './styles/pase.css'
import './styles/idioma.css'
import './styles/soporte.css'
import './styles/bendicion.css'
import './styles/tienda.css'
import './styles/comunidad.css'
import './styles/presentacion.css'
import './styles/contrasena.css'
import './styles/formato.css'

const cinzel = Cinzel({ subsets: ['latin'], weight: ['500', '700'], variable: '--font-cinzel', display: 'swap' })
const crimson = Crimson_Pro({ subsets: ['latin'], weight: ['400', '600'], style: ['normal', 'italic'], variable: '--font-crimson', display: 'swap' })

export const APP_NAME = 'Ad Astra Mentis'

export const metadata: Metadata = {
  title: { default: `${APP_NAME}, worlds born from imagination`, template: `%s | ${APP_NAME}` },
  applicationName: APP_NAME,
  description: 'Tu imaginación también es un mundo. Mesas de rol con amigos y un GM que narra, tira los dados y recuerda, en el navegador.',
  appleWebApp: { title: APP_NAME, statusBarStyle: 'black-translucent', capable: true },
  formatDetection: { telephone: false },
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#0b0f14',
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es" className={`${cinzel.variable} ${crimson.variable}`}>
      <body>
        <SessionProvider>
          <LanguageProvider>
            <NarratorProvider>{children}</NarratorProvider>
            <BlessingGate />
          </LanguageProvider>
        </SessionProvider>
      </body>
    </html>
  )
}

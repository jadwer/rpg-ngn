import type { Metadata } from 'next'
import { Bilingual } from '../../../components/Bilingual'
import { WorldFormatEn } from '../../../components/world-format/WorldFormatEn'
import { WorldFormatEs } from '../../../components/world-format/WorldFormatEs'

/**
 * El formato de un mundo (.rpgpack), para quien quiere escribir el suyo.
 * Publica a proposito: se lee antes de tener cuenta. La fuente de verdad son
 * los schemas de packages/content; si cambian, esta pagina se cambia con
 * ellos. Los ejemplos los carga una prueba (lib/world-format.test.ts).
 */
export const metadata: Metadata = {
  title: 'Cómo se hace un mundo',
  description: 'El formato .rpgpack de Ad Astra Mentis: qué archivos lleva un mundo, cómo se escribe cada uno y un ejemplo completo para empezar.',
}

export default function FormatoPage() {
  return <Bilingual es={<WorldFormatEs />} en={<WorldFormatEn />} />
}

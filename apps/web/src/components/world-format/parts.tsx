import Link from 'next/link'
import { useId, type ReactNode } from 'react'

/** Encabezado de la pagina, como el de las demas de lectura. */
export function FormatHeader({ title }: { title: string }) {
  return (
    <>
      <header className="hero">
        <p className="marca">
          <Link href="/" className="plain">
            Ad Astra Mentis
          </Link>
        </p>
        <h1>{title}</h1>
      </header>
      <hr className="rule" />
    </>
  )
}

/** Un archivo de ejemplo. Se puede recorrer con el teclado cuando no cabe a lo ancho. */
export function Example({ file, children }: { file: string; children: string | Record<string, unknown> }) {
  const id = useId()
  return (
    <figure className="ejemplo">
      <figcaption id={id}>
        <code>{file}</code>
      </figcaption>
      <pre role="region" aria-labelledby={id} tabIndex={0} translate="no">
        <code>{typeof children === 'string' ? children : JSON.stringify(children, null, 2)}</code>
      </pre>
    </figure>
  )
}

/** Campo y para que sirve, uno por linea. */
export function Fields({ rows }: { rows: ReadonlyArray<readonly [string, ReactNode]> }) {
  return (
    <dl className="campos">
      {rows.map(([name, text]) => (
        <div key={name}>
          <dt>
            <code translate="no">{name}</code>
          </dt>
          <dd>{text}</dd>
        </div>
      ))}
    </dl>
  )
}

export function Contents({ label, sections }: { label: string; sections: ReadonlyArray<readonly [string, string]> }) {
  return (
    <nav aria-label={label} className="indice">
      <ul>
        {sections.map(([id, title]) => (
          <li key={id}>
            <a href={`#${id}`}>{title}</a>
          </li>
        ))}
      </ul>
    </nav>
  )
}

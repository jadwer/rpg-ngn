import Link from 'next/link'
import { exampleEs as ejemplo } from '../../lib/world-format'
import { Contents, Example, Fields, FormatHeader } from './parts'

const ZIP = `el-faro.rpgpack
  pack.json
  characters/lucia.json
  npcs/tomas.json
  locations/faro.json
  locations/muelle.json
  sessions/001.json
  secrets/tomas-apago-la-luz.json
  portraits/lucia.webp
  maps/costa.json
  maps/costa.webp
  art/portada.webp`

/** El texto en español de /mundos/formato; el ingles sigue a este. */
export function WorldFormatEs() {
  return (
    <main className="page narrow legal formato">
      <FormatHeader title="Cómo se hace un mundo" />

      <p>
        Un mundo es una carpeta con textos e imágenes: quién lo habita, qué lugares tiene, qué se juega en cada sesión y qué esconde. La comprimes en un zip, le pones la terminación <code>.rpgpack</code> (también
        vale <code>.zip</code>) y la subes en <Link href="/mundos">Mis mundos</Link>. No hace falta programar; basta un editor de texto y seguir los ejemplos.
      </p>

      <Contents
        label="En esta página"
        sections={[
          ['zip', 'Qué lleva el zip'],
          ['pack', 'pack.json'],
          ['personajes', 'Personajes'],
          ['lugares', 'Lugares y mapas'],
          ['npc', 'Quienes no se juegan'],
          ['sesiones', 'Sesiones'],
          ['secretos', 'Secretos'],
          ['catalogo', 'Publicarlo'],
          ['idiomas', 'Traducirlo'],
          ['imagenes', 'Imágenes y tamaños'],
          ['fallos', 'Si no se deja subir'],
        ]}
      />

      <h2 id="zip">Qué lleva el zip</h2>
      <Example file="Un mundo completo">{ZIP}</Example>
      <p>
        Solo <code>pack.json</code> es obligatorio para subirlo. Para jugarlo necesitas al menos un personaje, y conviene que traiga una sesión: sin ella el GM empieza sin saber cuál es la situación. Las imágenes y los mapas son opcionales. Los ejemplos de esta página forman juntos un mundo pequeño: cópialos y cambia lo que
        quieras.
      </p>
      <p>Hay tres reglas que valen para todos los archivos:</p>
      <ul>
        <li>
          Cada cosa tiene un <code>id</code> en minúsculas, sin acentos ni espacios y con guiones (<code>casa-del-farero</code>). El archivo se llama igual que su <code>id</code>.
        </li>
        <li>
          Lo que no esté en las listas de <code>pack.json</code> no existe para el juego, aunque el archivo venga en el zip.
        </li>
        <li>Un campo que el juego no conoce se rechaza. Así una errata no pasa sin que te enteres. Aquí están los campos obligatorios y los opcionales más usados.</li>
      </ul>

      <h2 id="pack">pack.json: la portada del mundo</h2>
      <Example file="pack.json">{ejemplo.pack}</Example>
      <Fields
        rows={[
          ['type', <><code>campaign</code> si trae sesiones para jugar; <code>setting</code> si es solo el escenario.</>],
          ['version', 'Tres números, como 0.1.0. Súbelo cada vez que cambies algo.'],
          [
            'system',
            <>
              Con qué reglas se juega: <code>fantasy-d20-lite</code> (aventura con dados y combate), <code>drama-lite</code> (historias de vida, sin combate), <code>court-intrigue</code> (intriga y reputación),{' '}
              <code>masquerade</code> (enredos sociales) o <code>deduccion-social</code> (roles ocultos y votación; pide cuatro personajes o más, y tareas en los lugares).
            </>,
          ],
          [
            'provenance',
            <>
              De quién es lo que subes. En <code>class</code> va <code>original</code> si es tuyo, <code>licensed</code> si tienes licencia o <code>user-provided</code> en otro caso. En <code>sources</code> apunta de
              dónde salió lo que no hiciste tú, imágenes incluidas.
            </>,
          ],
          ['tone', 'Opcional. Cómo suena tu mundo, en unas frases: el GM lo sigue al narrar.'],
          ['artStyle', 'Opcional. El estilo de las ilustraciones, en una frase.'],
          ['finale', <>Opcional. El <code>title</code> y el <code>text</code> con los que termina la historia entera.</>],
        ]}
      />

      <h2 id="personajes">Personajes: a quiénes se puede jugar</h2>
      <Example file="characters/lucia.json">{ejemplo.character}</Example>
      <Fields
        rows={[
          ['stats', 'Fuerza, destreza, constitución, inteligencia, sabiduría y carisma, de 3 a 20.'],
          ['hp', 'Puntos de vida. Es obligatorio aunque en tu mundo no se pelee.'],
          ['ac, attacks', <>La defensa y los ataques. Quítalos si no hay combate. En <code>use</code> va la característica con la que se ataca y en <code>damage</code> los dados, como <code>1d6+2</code>.</>],
          ['abilities', <>Lo que sabe hacer. <code>type</code> es <code>truco</code>, <code>conjuro</code>, <code>rasgo</code> o <code>pasiva</code>. Si se gasta, añade <code>uses</code> y <code>per</code> (por ejemplo, 2 por <code>descanso largo</code>).</>],
          ['goal', 'Lo que busca. Es lo que mueve al personaje desde el primer turno.'],
          ['private', <>Opcional. Con <code>knows</code>, una lista de lo que solo sabe quien lo juega.</>],
          ['portrait', <>La ruta del retrato, como <code>portraits/lucia.webp</code>, o <code>null</code> si no tiene.</>],
        ]}
      />

      <h2 id="lugares">Lugares y mapas</h2>
      <Example file="locations/faro.json">{ejemplo.location}</Example>
      <p>
        <code>description</code> es para el GM y puede contarlo todo. <code>newcomerView</code> es lo que ve quien acaba de llegar: no pongas ahí nada que haya que descubrir. <code>connections</code> dice a qué lugares se llega desde aquí; en el ejemplo falta escribir el muelle, que se hace igual.
      </p>
      <p>
        Si juegas con <code>deduccion-social</code>, añade a los lugares sus tareas: <code>{'"tasks": [{ "id": "encender-la-lampara", "name": "Encender la lámpara" }]'}</code>.
      </p>
      <p>
        Un mapa es opcional: una imagen y un archivo en <code>maps/</code> con <code>id</code>, <code>name</code> e <code>image</code>, y su <code>id</code> en la lista <code>maps</code> de <code>pack.json</code>. Para
        poner un lugar encima, añade a ese lugar <code>map</code>, <code>x</code> e <code>y</code>, los tres juntos. Las coordenadas van de 0 a 100 y son el porcentaje del ancho y del alto: el centro es{' '}
        <code>50, 50</code>.
      </p>

      <h2 id="npc">Quienes no se juegan</h2>
      <p>La gente del mundo que lleva el GM.</p>
      <Example file="npcs/tomas.json">{ejemplo.npc}</Example>
      <p>
        <code>description</code> es lo que se percibe al conocerle. Lo que esconde va en un secreto. También puede llevar <code>portrait</code>.
      </p>

      <h2 id="sesiones">Sesiones: lo que se juega</h2>
      <Example file="sessions/001.json">{ejemplo.session}</Example>
      <Fields
        rows={[
          ['id', <>Tres cifras: <code>001</code>, <code>002</code>, <code>003</code>.</>],
          ['briefing', 'La situación de partida, tal como la leerán los jugadores.'],
          ['howToPlay', 'Una o más indicaciones para quien juega por primera vez.'],
          ['startLocation', 'Dónde empieza el grupo.'],
          ['availableCharacters', 'Opcional. Qué personajes se pueden elegir en esta sesión.'],
          ['npcs', 'Opcional. Quiénes aparecen y cómo están ahora. Sirve si la historia salta en el tiempo.'],
          ['party', 'Déjalo vacío: la mesa pone a sus jugadores.'],
        ]}
      />
      <p>
        Si quieres que la sesión tenga principio, ritmo y final, añade un <code>arc</code>. Dice en cuántos turnos se cuenta, qué momentos no pueden faltar y cómo puede acabar:
      </p>
      <Example file={'Dentro de la sesión, en "arc"'}>{ejemplo.arc}</Example>
      <p>
        Uno de los finales, y solo uno, lleva <code>default</code>: es el que vale si no se cumple otro. Deja al menos tres turnos más que momentos obligados, para que haya sitio para abrir y cerrar.
      </p>

      <h2 id="secretos">Secretos</h2>
      <p>Lo que es verdad en tu mundo y los jugadores aún no saben. El GM lo tiene en cuenta y evita contarlo hasta que se revela.</p>
      <Example file="secrets/tomas-apago-la-luz.json">{ejemplo.secret}</Example>
      <Fields
        rows={[
          ['about', <>De quién o de qué es: <code>npc:</code>, <code>character:</code> o <code>location:</code> y su <code>id</code>.</>],
          ['keywords', 'Frases que solo aparecerían si alguien lo está contando. Con ellas se detecta que se escapó. Que sean concretas: «Tomás» a secas saltaría siempre.'],
          [
            'revealWhen',
            <>
              Cuándo deja de ser secreto. Con <code>{'{ "manual": true }'}</code> lo decide el GM. Con <code>{'{ "event": "discovery", "match": "lámpara" }'}</code> se revela cuando alguien descubre algo que menciona
              esa palabra.
            </>,
          ],
          ['revealedBy', 'Opcional. Quién puede contarlo dentro de la historia.'],
          ['knownBy', <>Opcional. Los personajes que ya lo saben al empezar, como <code>character:lucia</code>.</>],
        ]}
      />

      <h2 id="catalogo">Publicarlo para los demás</h2>
      <p>
        Al subirlo, tu mundo es privado: solo tú puedes crear mesas con él. Si quieres compartirlo, pide su publicación en <Link href="/mundos">Mis mundos</Link> y el equipo lo revisa. Para que salga en Explorar mundos,{' '}
        <code>pack.json</code> necesita además su ficha:
      </p>
      <Example file={'Dentro de pack.json, en "catalog"'}>{ejemplo.catalog}</Example>
      <Fields
        rows={[
          ['genres', 'De uno a tres: misterio, policiaca, terror, romance, drama, comedia, fantasia, ciencia-ficcion, intriga, aventura, venganza o historico. Escritos así, sin acentos.'],
          ['players', 'Cuántos pueden jugar. Un mundo de la comunidad admite hasta 6.'],
          ['duration', <><code>corta</code>, <code>media</code> o <code>larga</code>.</>],
          ['format', <><code>one-shot</code>, <code>aventura</code> o <code>campaña</code>.</>],
          ['style', <><code>historia</code> (se cuenta desde el protagonista), <code>mision</code> (hay un objetivo) o <code>libre</code>.</>],
          ['synopsis', 'Hasta 700 caracteres y sin destripar nada: la lee quien todavía no juega.'],
          ['cover', <>El nombre de una imagen de la carpeta <code>art/</code>, sin la ruta.</>],
          ['contentWarnings', 'Opcional. Avisos cortos, como «muerte» o «alcohol».'],
        ]}
      />

      <h2 id="idiomas">Traducirlo</h2>
      <p>
        Declara el idioma original en <code>language</code> y los demás en <code>translations</code>, por ejemplo <code>{'["en"]'}</code>. La traducción va en <code>i18n/en/</code> con los mismos nombres de archivo, y
        cada uno lleva solo los textos que cambian. Hace falta al menos <code>i18n/en/pack.json</code>. Lo que no traduzcas sale en el idioma original.
      </p>

      <h2 id="imagenes">Imágenes y tamaños</h2>
      <ul>
        <li>Imágenes en WebP, PNG o JPG. SVG no se admite.</li>
        <li>
          Los retratos de <code>portraits/</code> se recortan a un cuadrado de 512 píxeles. Los mapas se reducen a 2048 de ancho si lo pasan.
        </li>
        <li>El zip puede pesar hasta 20 MB; descomprimido, 40 MB, con 8 MB por archivo y 400 archivos como máximo.</li>
        <li>Además de datos e imágenes solo caben notas en .md o .txt.</li>
      </ul>

      <h2 id="fallos">Si no se deja subir</h2>
      <p>Se revisa al momento y te decimos en qué archivo está cada problema. Los más comunes:</p>
      <ul>
        <li>Falta una coma o unas comillas, o sobra la coma del último elemento.</li>
        <li>
          El <code>id</code> de dentro no coincide con el nombre del archivo.
        </li>
        <li>
          <code>pack.json</code> menciona un personaje, un lugar o una imagen que no viene en el zip.
        </li>
        <li>Es el mismo zip que ya subiste. Cambia la versión y vuelve a comprimirlo.</li>
      </ul>

      <p>
        ¿Listo? <Link href="/mundos">Sube tu mundo</Link>. Y si algo no se entiende, escríbenos a <a href="mailto:soporte@adastramentis.com">soporte@adastramentis.com</a>.
      </p>
    </main>
  )
}

import Link from 'next/link'
import { exampleEn as example } from '../../lib/world-format'
import { Contents, Example, Fields, FormatHeader } from './parts'

const ZIP = `the-lighthouse.rpgpack
  pack.json
  characters/lucia.json
  npcs/tomas.json
  locations/lighthouse.json
  locations/pier.json
  sessions/001.json
  secrets/tomas-broke-the-lamp.json
  portraits/lucia.webp
  maps/coast.json
  maps/coast.webp
  art/cover.webp`

/** El texto en ingles de /mundos/formato; sigue al español (WorldFormatEs). */
export function WorldFormatEn() {
  return (
    <main className="page narrow legal formato" lang="en">
      <FormatHeader title="How to make a world" />

      <p>
        A world is a folder of text and images: who lives there, which places it has, what is played in each session and what it hides. You compress it into a zip, give it the <code>.rpgpack</code> extension (
        <code>.zip</code> works too) and upload it in <Link href="/mundos">My worlds</Link>. No programming needed: a text editor and these examples are enough.
      </p>

      <Contents
        label="On this page"
        sections={[
          ['zip', 'What goes in the zip'],
          ['pack', 'pack.json'],
          ['personajes', 'Characters'],
          ['lugares', 'Places and maps'],
          ['npc', 'Non-player characters'],
          ['sesiones', 'Sessions'],
          ['secretos', 'Secrets'],
          ['catalogo', 'Publishing it'],
          ['idiomas', 'Translating it'],
          ['imagenes', 'Images and sizes'],
          ['fallos', 'If it will not upload'],
        ]}
      />

      <h2 id="zip">What goes in the zip</h2>
      <Example file="A complete world">{ZIP}</Example>
      <p>
        Only <code>pack.json</code> is required to upload it. To play it you need at least one character, and it should have a session too: without one, the GM starts without knowing the situation. Images and maps are optional. Together, the examples on this page make up a small world: copy them and change whatever you like.
      </p>
      <p>Three rules apply to every file:</p>
      <ul>
        <li>
          Everything has an <code>id</code> in lowercase, with no accents or spaces, using hyphens (<code>keepers-house</code>). The file has the same name as its <code>id</code>.
        </li>
        <li>
          Anything missing from the lists in <code>pack.json</code> does not exist for the game, even if the file is in the zip.
        </li>
        <li>A field the game does not know is rejected, so a typo never slips by unnoticed. This page covers the required fields and the most common optional ones.</li>
      </ul>
      <p>Some values are Spanish words, such as the six stats or the genres. Write them exactly as shown here; players see them in their own language.</p>

      <h2 id="pack">pack.json: the cover of your world</h2>
      <Example file="pack.json">{example.pack}</Example>
      <Fields
        rows={[
          ['type', <><code>campaign</code> if it has sessions to play; <code>setting</code> if it is only the backdrop.</>],
          ['version', 'Three numbers, like 0.1.0. Raise it every time you change something.'],
          [
            'system',
            <>
              The rules it is played with: <code>fantasy-d20-lite</code> (adventure with dice and combat), <code>drama-lite</code> (life stories, no combat), <code>court-intrigue</code> (intrigue and reputation),{' '}
              <code>masquerade</code> (social entanglements) or <code>deduccion-social</code> (hidden roles and voting; it needs four or more characters, and tasks in its places).
            </>,
          ],
          [
            'provenance',
            <>
              Who owns what you upload. Set <code>class</code> to <code>original</code> if it is yours, <code>licensed</code> if you have a license, or <code>user-provided</code> otherwise. In <code>sources</code>, note
              where anything you did not make came from, images included.
            </>,
          ],
          ['tone', 'Optional. What your world sounds like, in a few sentences: the GM follows it when narrating.'],
          ['artStyle', 'Optional. The style of the illustrations, in one sentence.'],
          ['finale', <>Optional. The <code>title</code> and <code>text</code> that end the whole story.</>],
        ]}
      />

      <h2 id="personajes">Characters: who can be played</h2>
      <Example file="characters/lucia.json">{example.character}</Example>
      <Fields
        rows={[
          ['stats', 'Strength (fue), dexterity (des), constitution (con), intelligence (int), wisdom (sab) and charisma (car), from 3 to 20.'],
          ['hp', 'Hit points. Required even if nobody fights in your world.'],
          ['ac, attacks', <>Defense and attacks. Leave them out if there is no combat. <code>use</code> is the stat used to attack and <code>damage</code> is the dice, like <code>1d6+2</code>.</>],
          ['abilities', <>What they can do. <code>type</code> is <code>truco</code> (cantrip), <code>conjuro</code> (spell), <code>rasgo</code> (trait) or <code>pasiva</code> (passive). If it runs out, add <code>uses</code> and <code>per</code> (for example, 2 per <code>descanso largo</code>, a long rest).</>],
          ['goal', 'What they are after. It drives the character from the very first turn.'],
          ['private', <>Optional. With <code>knows</code>, a list of things only their player knows.</>],
          ['portrait', <>The path of the portrait, like <code>portraits/lucia.webp</code>, or <code>null</code> if there is none.</>],
        ]}
      />

      <h2 id="lugares">Places and maps</h2>
      <Example file="locations/lighthouse.json">{example.location}</Example>
      <p>
        <code>description</code> is for the GM and can tell everything. <code>newcomerView</code> is what someone sees on arrival: do not put anything there that has to be discovered. <code>connections</code> lists the places you can reach from here; the pier is left for you to write in the same way.
      </p>
      <p>
        If you play with <code>deduccion-social</code>, add tasks to your places: <code>{'"tasks": [{ "id": "light-the-lamp", "name": "Light the lamp" }]'}</code>.
      </p>
      <p>
        A map is optional: an image and a file in <code>maps/</code> with <code>id</code>, <code>name</code> and <code>image</code>, plus its <code>id</code> in the <code>maps</code> list of <code>pack.json</code>. To
        place a location on it, add <code>map</code>, <code>x</code> and <code>y</code> to that location, all three together. Coordinates go from 0 to 100 and are percentages of the width and height: the center is{' '}
        <code>50, 50</code>.
      </p>

      <h2 id="npc">Non-player characters</h2>
      <p>The people of your world, played by the GM.</p>
      <Example file="npcs/tomas.json">{example.npc}</Example>
      <p>
        <code>description</code> is what you notice when you meet them. What they hide goes in a secret. They can have a <code>portrait</code> too.
      </p>

      <h2 id="sesiones">Sessions: what is played</h2>
      <Example file="sessions/001.json">{example.session}</Example>
      <Fields
        rows={[
          ['id', <>Three digits: <code>001</code>, <code>002</code>, <code>003</code>.</>],
          ['briefing', 'The opening situation, exactly as players will read it.'],
          ['howToPlay', 'One or more tips for first-time players.'],
          ['startLocation', 'Where the group starts.'],
          ['availableCharacters', 'Optional. Which characters can be chosen in this session.'],
          ['npcs', 'Optional. Who appears and what they are like now. Useful if the story jumps in time.'],
          ['party', 'Leave it empty: the table brings its own players.'],
        ]}
      />
      <p>
        If you want the session to have a beginning, a rhythm and an ending, add an <code>arc</code>. It says how many turns it takes, which moments must happen and how it can end:
      </p>
      <Example file={'Inside the session, in "arc"'}>{example.arc}</Example>
      <p>
        Exactly one of the endings has <code>default</code>: it is the one used if no other is met. Leave at least three more turns than required moments, so there is room to open and close.
      </p>

      <h2 id="secretos">Secrets</h2>
      <p>What is true in your world and players do not know yet. The GM keeps it in mind and avoids telling it until it is revealed.</p>
      <Example file="secrets/tomas-broke-the-lamp.json">{example.secret}</Example>
      <Fields
        rows={[
          ['about', <>Who or what it belongs to: <code>npc:</code>, <code>character:</code> or <code>location:</code> and its <code>id</code>.</>],
          ['keywords', 'Phrases that would only appear if someone is giving it away. They are used to notice a leak. Be specific: just “Tomás” would match all the time.'],
          [
            'revealWhen',
            <>
              When it stops being secret. With <code>{'{ "manual": true }'}</code> the GM decides. With <code>{'{ "event": "discovery", "match": "lamp" }'}</code> it is revealed when someone discovers something that
              mentions that word.
            </>,
          ],
          ['revealedBy', 'Optional. Who can tell it within the story.'],
          ['knownBy', <>Optional. Characters who already know it at the start, like <code>character:lucia</code>.</>],
        ]}
      />

      <h2 id="catalogo">Publishing it for everyone</h2>
      <p>
        When you upload it, your world is private: only you can create tables with it. If you want to share it, request publication in <Link href="/mundos">My worlds</Link> and the team reviews it. To appear in Explore
        worlds, <code>pack.json</code> also needs its catalog card:
      </p>
      <Example file={'Inside pack.json, in "catalog"'}>{example.catalog}</Example>
      <Fields
        rows={[
          ['genres', 'One to three of: misterio (mystery), policiaca (crime), terror (horror), romance, drama, comedia (comedy), fantasia (fantasy), ciencia-ficcion (science fiction), intriga (intrigue), aventura (adventure), venganza (revenge) or historico (historical).'],
          ['players', 'How many can play. A community world allows up to 6.'],
          ['duration', <><code>corta</code> (short), <code>media</code> (medium) or <code>larga</code> (long).</>],
          ['format', <><code>one-shot</code>, <code>aventura</code> (adventure) or <code>campaña</code> (campaign).</>],
          ['style', <><code>historia</code> (told from the protagonist), <code>mision</code> (there is a goal) or <code>libre</code> (free).</>],
          ['synopsis', 'Up to 700 characters and no spoilers: it is read by people who have not played yet.'],
          ['cover', <>The name of an image in the <code>art/</code> folder, without the path.</>],
          ['contentWarnings', 'Optional. Short warnings, like “death” or “alcohol”.'],
        ]}
      />

      <h2 id="idiomas">Translating it</h2>
      <p>
        Set the original language in <code>language</code> and the others in <code>translations</code>, for example <code>{'["es"]'}</code>. The translation goes in <code>i18n/es/</code> with the same file names, and each
        file has only the text that changes. You need at least <code>i18n/es/pack.json</code>. Anything you do not translate appears in the original language.
      </p>

      <h2 id="imagenes">Images and sizes</h2>
      <ul>
        <li>Images in WebP, PNG or JPG. SVG is not accepted.</li>
        <li>
          Portraits in <code>portraits/</code> are cropped to a 512-pixel square. Maps wider than 2048 pixels are scaled down.
        </li>
        <li>The zip can be up to 20 MB; uncompressed, 40 MB, with a maximum of 8 MB per file and 400 files.</li>
        <li>Besides data and images, only .md or .txt notes are allowed.</li>
      </ul>

      <h2 id="fallos">If it will not upload</h2>
      <p>It is checked right away and we tell you which file each problem is in. The most common ones:</p>
      <ul>
        <li>A comma or a quotation mark is missing, or there is a comma after the last item.</li>
        <li>
          The <code>id</code> inside does not match the file name.
        </li>
        <li>
          <code>pack.json</code> mentions a character, a place or an image that is not in the zip.
        </li>
        <li>It is the same zip you already uploaded. Change the version and compress it again.</li>
      </ul>

      <p>
        Ready? <Link href="/mundos">Upload your world</Link>. And if something is unclear, write to us at <a href="mailto:soporte@adastramentis.com">soporte@adastramentis.com</a>.
      </p>
    </main>
  )
}

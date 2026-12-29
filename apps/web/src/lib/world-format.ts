/**
 * Los ejemplos de la pagina del formato de mundos: un mundo minimo que se
 * puede subir tal cual, y piezas sueltas. Son datos para que una prueba los
 * cargue con el mismo validador que revisa lo que se sube.
 */
export type WorldExample = {
  pack: Record<string, unknown>
  character: Record<string, unknown>
  location: Record<string, unknown>
  npc: Record<string, unknown>
  session: Record<string, unknown>
  secret: Record<string, unknown>
  /** Va dentro de pack.json. */
  catalog: Record<string, unknown>
  /** Va dentro de una sesion. */
  arc: Record<string, unknown>
}

const provenance = (license: string) => ({ class: 'original', authors: ['Ana López'], sources: [], license, createdAt: '2026-12-01', updatedAt: '2026-12-01' })
const collections = { characters: ['lucia'], npcs: ['tomas'], locations: ['faro', 'muelle'], sessions: ['001'], secrets: ['tomas-apago-la-luz'] }
const stats = { fue: 10, des: 12, con: 11, int: 14, sab: 13, car: 10 }

export const exampleEs: WorldExample = {
  pack: {
    id: 'el-faro',
    type: 'campaign',
    version: '0.1.0',
    name: 'El faro apagado',
    tagline: 'Alguien apagó la luz a propósito',
    system: 'fantasy-d20-lite',
    language: 'es',
    provenance: provenance('Todos los derechos reservados'),
    ...collections,
  },
  character: {
    id: 'lucia',
    name: 'Lucía',
    race: 'Humana',
    class: 'Farera',
    age: '34 años',
    quote: 'La luz no se apaga sola.',
    bio: 'Creció en el faro y lo dejó hace diez años. Hoy vuelve porque la luz no encendió.',
    stats,
    hp: 11,
    ac: 12,
    attacks: [{ id: 'farol', name: 'Golpe de farol', use: 'fue', damage: '1d6', damageType: 'contundente', range: 'cuerpo a cuerpo' }],
    abilities: [{ id: 'leer-el-mar', name: 'Leer el mar', type: 'rasgo', effect: 'Sabe qué tiempo hará en las próximas horas.' }],
    skills: ['Navegación', 'Percepción'],
    roles: ['Exploración'],
    goal: 'Volver a encender el faro antes del amanecer.',
    portrait: null,
  },
  location: {
    id: 'faro',
    name: 'El faro',
    description: 'Una torre blanca con la lámpara rota desde dentro. La escalera tiene barro fresco.',
    newcomerView: 'Una torre a oscuras al final del camino.',
    connections: ['muelle'],
  },
  npc: {
    id: 'tomas',
    name: 'Tomás',
    description: 'El guarda del muelle. Contesta rápido y no mira a los ojos.',
    location: 'muelle',
    goals: ['Que nadie suba al faro esta noche'],
  },
  session: {
    id: '001',
    title: 'La noche sin luz',
    date: '2026-12-01',
    status: 'planned',
    briefing: 'El faro lleva tres horas apagado y un barco viene de camino.',
    howToPlay: ['Di qué hace tu personaje, con tus palabras.'],
    startLocation: 'muelle',
    party: [],
  },
  secret: {
    id: 'tomas-apago-la-luz',
    about: 'npc:tomas',
    text: 'Tomás rompió la lámpara: el barco que llega trae a quien le cobra una deuda.',
    keywords: ['Tomás rompió la lámpara', 'la deuda de Tomás'],
    revealWhen: { manual: true },
    revealedBy: 'npc:tomas',
  },
  catalog: {
    genre: 'Misterio',
    genres: ['misterio', 'drama'],
    tags: ['mar', 'noche'],
    players: { min: 1, max: 4 },
    duration: 'corta',
    format: 'one-shot',
    style: 'mision',
    synopsis: 'Un faro apagado, un barco en camino y un pueblo que prefiere no hablar.',
    cover: 'portada.webp',
  },
  arc: {
    turns: { target: 8 },
    objective: 'Encender el faro antes de que llegue el barco.',
    beats: ['Alguien ve barro fresco en la escalera', 'Se oye la sirena del barco'],
    endings: [
      { id: 'luz', when: 'El faro vuelve a encenderse', title: 'Luz en la costa', default: true },
      { id: 'naufragio', when: 'El barco llega y el faro sigue apagado', title: 'La roca' },
    ],
  },
}

export const exampleEn: WorldExample = {
  pack: { ...exampleEs.pack, id: 'the-lighthouse', name: 'The Dark Lighthouse', tagline: 'Someone put out the light on purpose', language: 'en', provenance: provenance('All rights reserved'), locations: ['lighthouse', 'pier'], secrets: ['tomas-broke-the-lamp'] },
  character: {
    ...exampleEs.character,
    race: 'Human',
    class: 'Lighthouse keeper',
    age: '34',
    quote: 'Lights do not go out on their own.',
    bio: 'She grew up in the lighthouse and left ten years ago. She is back today because the light never came on.',
    attacks: [{ id: 'lantern', name: 'Lantern swing', use: 'fue', damage: '1d6', damageType: 'bludgeoning', range: 'melee' }],
    abilities: [{ id: 'read-the-sea', name: 'Read the sea', type: 'rasgo', effect: 'She knows what the weather will be for the next few hours.' }],
    skills: ['Navigation', 'Perception'],
    roles: ['Exploration'],
    goal: 'Light the lighthouse again before dawn.',
  },
  location: {
    id: 'lighthouse',
    name: 'The lighthouse',
    description: 'A white tower whose lamp was broken from the inside. There is fresh mud on the stairs.',
    newcomerView: 'A dark tower at the end of the road.',
    connections: ['pier'],
  },
  npc: {
    id: 'tomas',
    name: 'Tomás',
    description: 'The pier guard. Quick to answer, never looks you in the eye.',
    location: 'pier',
    goals: ['Keep everyone away from the lighthouse tonight'],
  },
  session: {
    id: '001',
    title: 'The night without a light',
    date: '2026-12-01',
    status: 'planned',
    briefing: 'The lighthouse has been dark for three hours and a ship is on its way.',
    howToPlay: ['Say what your character does, in your own words.'],
    startLocation: 'pier',
    party: [],
  },
  secret: {
    id: 'tomas-broke-the-lamp',
    about: 'npc:tomas',
    text: 'Tomás broke the lamp: the ship brings the man he owes money to.',
    keywords: ['Tomás broke the lamp', "Tomás's debt"],
    revealWhen: { manual: true },
    revealedBy: 'npc:tomas',
  },
  catalog: {
    ...exampleEs.catalog,
    genre: 'Mystery',
    tags: ['sea', 'night'],
    synopsis: 'A dark lighthouse, a ship on its way and a town that would rather not talk.',
    cover: 'cover.webp',
  },
  arc: {
    turns: { target: 8 },
    objective: 'Light the lighthouse before the ship arrives.',
    beats: ['Someone sees fresh mud on the stairs', 'The ship sounds its horn'],
    endings: [
      { id: 'light', when: 'The lighthouse is lit again', title: 'Light on the coast', default: true },
      { id: 'wreck', when: 'The ship arrives and the lighthouse is still dark', title: 'The rock' },
    ],
  },
}

/** El ejemplo como los archivos que irian en el zip. El segundo lugar no se enseña en la pagina: es igual que el primero. */
export function exampleFiles(example: WorldExample): Record<string, unknown> {
  const [here, there] = example.pack['locations'] as string[]
  return {
    'pack.json': example.pack,
    [`characters/${String(example.character['id'])}.json`]: example.character,
    [`locations/${here}.json`]: example.location,
    [`locations/${there}.json`]: { ...example.location, id: there, connections: [here] },
    [`npcs/${String(example.npc['id'])}.json`]: example.npc,
    'sessions/001.json': example.session,
    [`secrets/${String(example.secret['id'])}.json`]: example.secret,
  }
}

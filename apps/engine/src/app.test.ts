import { readFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import type Anthropic from '@anthropic-ai/sdk'
import { ENGINE_CONTRACT_VERSION, ResolveLine, type ProbeResponse, type ProjectResponse, type ResolveTurnRequest } from '@rpg-ngn/engine-contract'
import type { AnthropicClientLike, OpenAIClientLike } from '@rpg-ngn/narrative'
import { describe, expect, it } from 'vitest'
import { createEngine } from './app.js'
import { PackStore } from './packs.js'
import { cp, mkdir, mkdtemp, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'

const repoRoot = resolve(import.meta.dirname, '../../..')
const TOKEN = 'secreto-de-prueba'
const headers = { 'content-type': 'application/json', 'x-engine-token': TOKEN, 'x-engine-contract': String(ENGINE_CONTRACT_VERSION) }

const app = createEngine({ token: TOKEN, packs: new PackStore(join(repoRoot, 'content/packs')), now: () => new Date('2026-09-06T20:00:00Z') })

/**
 * Los packs con lugares y mapas viven en repos privados (docs/07), asi que
 * aqui hay uno propio y versionado: sin el, este test pasaba en la laptop de
 * quien tuviera el enlace y fallaba en CI.
 */
const conPackDePrueba = createEngine({ token: TOKEN, packs: new PackStore(join(import.meta.dirname, '../tests/packs')), now: () => new Date('2026-09-06T20:00:00Z') })

async function pilotEvents(): Promise<unknown[]> {
  const text = await readFile(join(repoRoot, 'campaigns/pilot/events.jsonl'), 'utf8')
  return text.split('\n').filter((l) => l.trim() !== '').map((l) => JSON.parse(l) as unknown)
}

async function pilotSnapshot(): Promise<{ seq: number; state: unknown }> {
  const snapshot = JSON.parse(await readFile(join(repoRoot, 'campaigns/pilot/snapshots/002.json'), 'utf8')) as { seq: number; state: unknown }
  return snapshot
}

function sessionStarted(seq: number) {
  return {
    id: `evt-${String(seq).padStart(5, '0')}`,
    v: 1,
    seq,
    type: 'session_started',
    sessionId: '003',
    recordedAt: '2026-09-06T19:00:00Z',
    payload: { party: ['character:zahira', 'character:calder'] },
  }
}

async function readLines(response: Response): Promise<ResolveLine[]> {
  const text = await response.text()
  return text.split('\n').filter((l) => l.trim() !== '').map((l) => ResolveLine.parse(JSON.parse(l)))
}

describe('apps/engine', () => {
  it('exige token y contrato', async () => {
    expect((await app.request('/v1/turns/resolve', { method: 'POST', body: '{}' })).status).toBe(401)
    expect((await app.request('/v1/turns/resolve', { method: 'POST', body: '{}', headers: { ...headers, 'x-engine-contract': '2' } })).status).toBe(400)
    expect((await app.request('/health')).status).toBe(200)
  })

  it('resuelve un turno sobre el snapshot de la 002 con la sesion 003 abierta', async () => {
    const snapshot = await pilotSnapshot()
    const request: ResolveTurnRequest = {
      contract: ENGINE_CONTRACT_VERSION,
      campaignId: '1',
      pack: { id: 'pilot', version: '0.4.0' },
      ruleset: 'fantasy-d20-lite@1.0.0',
      snapshot: snapshot.state,
      events: [sessionStarted(22)],
      turn: {
        id: 't-1',
        number: 1,
        sessionId: '003',
        responses: [
          { characterId: 'zahira', playerId: 'jaz', text: 'Miro la campana.', submittedAt: '2026-09-06T19:30:00Z', late: false },
        ],
      },
      provider: { kind: 'scripted' },
    }

    const response = await app.request('/v1/turns/resolve', { method: 'POST', headers, body: JSON.stringify(request) })
    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toContain('application/x-ndjson')

    const lines = await readLines(response)
    const blocks = lines.filter((l) => l.kind === 'block')
    const result = lines.at(-1)

    expect(blocks.map((b) => (b.kind === 'block' ? b.block.type : ''))).toEqual(['system', 'dialogue', 'narration'])
    expect(result?.kind).toBe('result')
    if (result?.kind !== 'result') return
    expect(result.events.map((e) => [e.seq, e.id, e.type])).toEqual([
      [23, 'evt-00023', 'player_action'],
      [24, 'evt-00024', 'narration'],
    ])
    expect(result.events[0]?.recordedAt).toBe('2026-09-06T20:00:00.000Z')
    expect(result.addressed).toEqual(['zahira', 'calder'])
    expect((result.state as { meta: { headSeq: number } }).meta.headSeq).toBe(24)
    expect(Object.keys(result.projections.players)).toContain('zahira')
    expect((result.projections.narrative as { log: unknown[] }).log).toHaveLength(3)
  })

  it('al abrir sesion coloca a la party donde el pack dice, para que el mapa no salga vacio de gente', async () => {
    const request: ResolveTurnRequest = {
      contract: ENGINE_CONTRACT_VERSION,
      campaignId: '2',
      pack: { id: 'salon', version: '0.1.0' },
      ruleset: 'fantasy-d20-lite@1.0.0',
      snapshot: null,
      events: [
        {
          id: 'evt-00001',
          v: 1,
          seq: 1,
          type: 'session_started',
          sessionId: '001',
          recordedAt: '2026-09-20T20:00:00Z',
          payload: { party: ['character:ana', 'character:bruno'] },
        },
      ],
      turn: { id: 't-1', number: 1, sessionId: '001', responses: [] },
      provider: { kind: 'scripted' },
    }

    const lines = await readLines(await conPackDePrueba.request('/v1/turns/resolve', { method: 'POST', headers, body: JSON.stringify(request) }))
    const result = lines.at(-1)

    expect(result?.kind).toBe('result')
    if (result?.kind !== 'result') return
    const colocacion = result.events.find((e) => e.type === 'world_event')
    expect(colocacion?.effects).toEqual([
      { op: 'move', who: 'character:ana', to: 'salon' },
      { op: 'move', who: 'character:bruno', to: 'salon' },
    ])
    const world = result.projections.world as { characters: Record<string, { location?: string | null }> }
    expect(world.characters['ana']?.location).toBe('salon')
    expect(world.characters['bruno']?.location).toBe('salon')
  })

  it('da los NPC de un pack con nombre y retrato, para que hablen con cara en un cliente sin el pack', async () => {
    const response = await app.request('/v1/packs/pilot/0.4.0/npcs', { headers })
    expect(response.status).toBe(200)
    const { npcs } = (await response.json()) as { npcs: Array<{ id: string; name: string; portrait: string | null }> }
    expect(npcs.map((n) => n.id).sort()).toEqual(['bren', 'mera', 'osric', 'tomas'])
    expect(npcs.find((n) => n.id === 'osric')).toEqual({ id: 'osric', name: 'Osric', portrait: 'portraits/osric.webp' })

    expect((await app.request('/v1/packs/nope/1.0.0/npcs', { headers })).status).toBe(404)
  })

  it('da las fichas completas y las sesiones de un pack, con el velo por hacer en el cliente', async () => {
    const response = await app.request('/v1/packs/pilot/0.4.0/sheets', { headers })
    expect(response.status).toBe(200)
    const { characters, sessions } = (await response.json()) as { characters: Array<{ id: string; bio?: string; stats?: unknown }>; sessions: Array<{ id: string; party: unknown[] }> }
    expect(characters).toHaveLength(9)
    expect(characters[0]).toMatchObject({ id: expect.any(String), bio: expect.any(String) })
    expect(sessions.map((s) => s.id)).toEqual(['001', '002', '003'])
    expect((await app.request('/v1/packs/nope/1.0.0/sheets', { headers })).status).toBe(404)
  })

  it('con ?lang=en las fichas salen traducidas y el español sigue igual (i18n)', async () => {
    type Sheets = { characters: Array<{ id: string; race: string }> }
    const en = (await (await app.request('/v1/packs/pilot/0.4.0/sheets?lang=en', { headers })).json()) as Sheets
    const es = (await (await app.request('/v1/packs/pilot/0.4.0/sheets', { headers })).json()) as Sheets
    expect(en.characters.find((c) => c.id === 'zahira')?.race).toBe('Dwarf')
    expect(es.characters.find((c) => c.id === 'zahira')?.race).toBe('Enana')
  })

  it('falla limpio si la sesion no esta abierta o el pack no existe', async () => {
    const snapshot = await pilotSnapshot()
    const base = {
      contract: ENGINE_CONTRACT_VERSION,
      campaignId: '1',
      pack: { id: 'pilot', version: '0.4.0' },
      ruleset: 'fantasy-d20-lite@1.0.0',
      snapshot: snapshot.state,
      events: [],
      turn: { id: 't', number: 1, sessionId: '002', responses: [] },
      provider: { kind: 'scripted' as const },
    }

    const closed = await readLines(await app.request('/v1/turns/resolve', { method: 'POST', headers, body: JSON.stringify(base) }))
    expect(closed).toEqual([{ kind: 'error', message: 'la sesion 002 no esta abierta en la campaña' }])

    const missing = await readLines(
      await app.request('/v1/turns/resolve', { method: 'POST', headers, body: JSON.stringify({ ...base, pack: { id: 'nope', version: '1.0.0' } }) }),
    )
    expect(missing[0]?.kind).toBe('error')

    const invalid = await app.request('/v1/turns/resolve', { method: 'POST', headers, body: JSON.stringify({ contract: 1 }) })
    expect(invalid.status).toBe(422)
  })

  it('valida y reproyecta el log del piloto, y detecta un snapshot manipulado', async () => {
    const events = await pilotEvents()

    const validated = await app.request('/v1/validate/events', {
      method: 'POST',
      headers,
      body: JSON.stringify({ contract: 1, pack: { id: 'pilot', version: '0.4.0' }, events }),
    })
    expect(validated.status).toBe(200)
    expect(((await validated.json()) as { ok: boolean; events: unknown[] })).toMatchObject({ ok: true })

    const snapshot = await pilotSnapshot()
    const projected = await app.request('/v1/project', {
      method: 'POST',
      headers,
      body: JSON.stringify({ contract: 1, pack: { id: 'pilot', version: '0.4.0' }, ruleset: 'fantasy-d20-lite@1.0.0', events, compareWith: snapshot }),
    })
    expect(projected.status).toBe(200)
    const body = (await projected.json()) as ProjectResponse
    expect(body.seq).toBe(21)
    expect(body.divergence).toEqual([])

    const tampered = JSON.parse(JSON.stringify(snapshot)) as { seq: number; state: { world: { characters: Record<string, { memoriesRecovered: number }> } } }
    tampered.state.world.characters['zahira']!.memoriesRecovered = 7
    const audited = await app.request('/v1/project', {
      method: 'POST',
      headers,
      body: JSON.stringify({ contract: 1, pack: { id: 'pilot', version: '0.4.0' }, ruleset: 'fantasy-d20-lite@1.0.0', events, compareWith: tampered }),
    })
    expect(((await audited.json()) as ProjectResponse).divergence?.map((d) => d.path)).toEqual(['state.world.characters.zahira.memoriesRecovered'])
  })

  it('probe del proveedor scripted', async () => {
    const response = await app.request('/v1/providers/probe?kind=scripted', { headers })
    expect(await response.json()).toMatchObject({ ok: true, provider: 'scripted' })
  })

  describe('con proveedores de modelo falsos', () => {
    const KEY = 'sk-ant-api03-SECRETA-abcdefghijklmnop'
    const ndjson = [
      '{"kind":"block","block":{"type":"narration","text":"La campana suena sola."}}',
      '{"kind":"event","event":{"type":"world_event","payload":{"note":"La campana suena sola"}}}',
      '{"kind":"addressed","characterIds":["calder"]}',
    ].join('\n')

    const anthropicCalls: Anthropic.MessageCreateParamsStreaming[] = []
    /** Cliente falso de Anthropic que devuelve `text` como un solo delta. */
    function anthropicWith(text: string): AnthropicClientLike {
      return {
        messages: {
          async create(params) {
            anthropicCalls.push(params)
            async function* events(): AsyncGenerator<Anthropic.RawMessageStreamEvent> {
              yield { type: 'message_start', message: { usage: { input_tokens: 900, cache_read_input_tokens: 3800, cache_creation_input_tokens: 0 } } } as unknown as Anthropic.RawMessageStreamEvent
              yield { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text } }
              yield { type: 'message_delta', delta: { stop_reason: 'end_turn' }, usage: { output_tokens: 120 } } as unknown as Anthropic.RawMessageStreamEvent
            }
            return events()
          },
        },
        models: {
          async retrieve(id) {
            if (id === 'claude-roto') throw new Error(`404 model not found (x-api-key ${KEY})`)
            return { id, display_name: 'Claude Sonnet 5' }
          },
        },
      }
    }
    const anthropicClient = anthropicWith(ndjson)

    const openaiClient: OpenAIClientLike = {
      chat: {
        completions: {
          async create() {
            throw Object.assign(new Error(`401 Incorrect API key provided: ${KEY}`), { status: 401, code: 'invalid_api_key' })
          },
        },
      },
      models: {
        async *list() {
          yield { id: 'qwen2.5:14b' }
        },
      },
    }

    const withFakes = createEngine({
      token: TOKEN,
      packs: new PackStore(join(repoRoot, 'content/packs')),
      now: () => new Date('2026-09-12T20:00:00Z'),
      providers: { anthropicClient, openaiClient },
    })

    async function request(provider: ResolveTurnRequest['provider']): Promise<ResolveTurnRequest> {
      const snapshot = await pilotSnapshot()
      return {
        contract: ENGINE_CONTRACT_VERSION,
        campaignId: '1',
        pack: { id: 'pilot', version: '0.4.0' },
        ruleset: 'fantasy-d20-lite@1.0.0',
        snapshot: snapshot.state,
        events: [sessionStarted(22)],
        turn: { id: 't-1', number: 1, sessionId: '003', responses: [{ characterId: 'zahira', playerId: 'jaz', text: 'Miro la campana.', submittedAt: '2026-09-12T19:30:00Z', late: false }] },
        provider,
        context: { premise: 'Esta noche esperan a Calder en la posada.', sessionNote: 'Anochecer' },
        budget: { maxOutputTokens: 1200 },
      }
    }

    it('resuelve un turno con anthropic: bloques al vuelo, eventos validados, contexto y presupuesto en el prompt', async () => {
      const response = await withFakes.request('/v1/turns/resolve', { method: 'POST', headers, body: JSON.stringify(await request({ kind: 'anthropic', model: 'claude-sonnet-5', credential: KEY })) })
      const lines = await readLines(response)
      const result = lines.at(-1)
      expect(lines.filter((l) => l.kind === 'block').map((l) => (l.kind === 'block' ? l.block.type : ''))).toEqual(['dialogue', 'narration'])
      expect(result?.kind).toBe('result')
      if (result?.kind !== 'result') return
      expect(result.events.map((e) => [e.seq, e.type])).toEqual([[23, 'player_action'], [24, 'narration'], [25, 'world_event']])
      expect(result.addressed).toEqual(['calder'])
      // El consumo del turno es el del narrador; las ideas van aparte, al modelo barato (docs/27, bloque I).
      expect(result.usage).toEqual({ inputTokens: 900, outputTokens: 120, cacheReadTokens: 3800, cacheWriteTokens: 0 })
      // (El cliente falso contesta lo mismo a todo, asi que esa llamada no trae ideas: queda apuntado y el turno sale igual.)
      expect(result.diagnostics?.dropped.join(' ')).toContain('sin ideas para calder')
      const ideas = anthropicCalls.at(-1)!
      expect(ideas.model).toBe('claude-haiku-5-5')
      expect(String(ideas.messages[0]?.content)).not.toContain('Capa del GM')
      // Lo tecnico del turno viaja en el resultado, no en la historia.
      expect(result.diagnostics).toMatchObject({ finish: 'stop', ignoredCount: 0, lostStory: 0 })
      expect(result.diagnostics?.raw).toContain('"kind"')

      const params = anthropicCalls.filter((c) => c.model === 'claude-sonnet-5').at(-1)!
      expect(params.max_tokens).toBe(1200)
      // El mensaje de usuario va en dos bloques: el prefijo fijo (mundo y fichas, cacheado) y lo vivo del turno.
      const content = params.messages[0]?.content as Array<{ type: string; text: string; cache_control?: unknown }>
      expect(content).toHaveLength(2)
      expect(content[0]).toMatchObject({ cache_control: { type: 'ephemeral', ttl: '1h' } })
      const user = content.map((c) => c.text).join('')
      expect(content[0]!.text).toContain('<premisa_de_la_mesa>\nEsta noche esperan a Calder en la posada.\n</premisa_de_la_mesa>')
      expect(user).toContain('Anochecer')
      expect(JSON.stringify(params)).not.toContain(KEY)
    })

    it('el lint de conocimiento corta la filtracion de un secreto, deja el motivo en result.lint y ninguna proyeccion lleva el secreto', async () => {
      const leak = [
        '{"kind":"block","block":{"type":"narration","text":"Zahira, lo entiendes de golpe: fue Brorg quien te empujó hacia arriba."}}',
        '{"kind":"block","block":{"type":"narration","text":"El silencio pesa. ¿Qué hacéis?"}}',
        '{"kind":"addressed","characterIds":["zahira"]}',
      ].join('\n')
      const leaking = createEngine({ token: TOKEN, packs: new PackStore(join(repoRoot, 'content/packs')), now: () => new Date('2026-09-12T20:00:00Z'), providers: { anthropicClient: anthropicWith(leak) } })
      const provider = { kind: 'anthropic' as const, model: 'claude-sonnet-5', credential: KEY }

      const lines = await readLines(await leaking.request('/v1/turns/resolve', { method: 'POST', headers, body: JSON.stringify(await request(provider)) }))
      expect(lines.filter((l) => l.kind === 'block').map((l) => (l.kind === 'block' ? l.block : null))).toEqual([
        { type: 'dialogue', speaker: 'Zahira', speakerRef: 'character:zahira', text: 'Miro la campana.', declared: true },
        { type: 'narration', text: 'El silencio pesa. ¿Qué hacéis?' },
      ])
      const result = lines.at(-1)
      expect(result?.kind).toBe('result')
      if (result?.kind !== 'result') return
      // El corte ya no es un aviso dentro de la historia: va en el diagnostico del turno.
      expect(result.diagnostics?.lintCuts).toBe(1)
      expect(result.lint).toEqual([{ level: 'error', secretId: 'brorg-pago-por-zahira', marker: 'fue Brorg', receivers: ['zahira', 'calder'], message: 'usa "fue Brorg" del secreto brorg-pago-por-zahira, que zahira, calder no conocen' }])
      expect(result.events.map((e) => e.type)).toEqual(['player_action', 'narration'])
      const serialized = JSON.stringify({ state: result.state, projections: result.projections })
      expect(serialized).not.toContain('Brorg pagó')
      expect(serialized).not.toContain('quemaduras de bronce')
      expect(serialized).not.toContain('secrets')

      // En modo report el bloque pasa y el hallazgo se anota igual; el engine acepta el campo sin subir el contrato.
      const reported = await readLines(await leaking.request('/v1/turns/resolve', { method: 'POST', headers, body: JSON.stringify({ ...(await request(provider)), lint: 'report' }) }))
      expect(reported.filter((l) => l.kind === 'block').map((l) => (l.kind === 'block' ? l.block.type : ''))).toEqual(['dialogue', 'narration', 'narration'])
      expect(reported.at(-1)?.kind === 'result' && reported.at(-1)?.kind === 'result' ? (reported.at(-1) as { lint?: unknown[] }).lint : null).toHaveLength(1)

      // Un secret_revealed propuesto por el modelo entra al log con la party de testigos y queda proyectado en knowledge.
      const revealing = createEngine({
        token: TOKEN,
        packs: new PackStore(join(repoRoot, 'content/packs')),
        now: () => new Date('2026-09-12T20:00:00Z'),
        providers: { anthropicClient: anthropicWith('{"kind":"event","event":{"type":"secret_revealed","payload":{"secretId":"osric-esta-abajo"}}}\n{"kind":"block","block":{"type":"narration","text":"Osric está abajo. Lo veis bajar."}}') },
      })
      const revealed = await readLines(await revealing.request('/v1/turns/resolve', { method: 'POST', headers, body: JSON.stringify(await request(provider)) }))
      const last = revealed.at(-1)
      expect(last?.kind).toBe('result')
      if (last?.kind !== 'result') return
      expect(last.lint).toBeUndefined()
      expect(last.events.map((e) => [e.seq, e.type])).toEqual([[23, 'player_action'], [24, 'secret_revealed'], [25, 'narration']])
      expect((last.projections.players['zahira'] as { knowledge: { secrets?: Record<string, unknown> } }).knowledge.secrets).toEqual({ 'osric-esta-abajo': { event: 'evt-00024', seq: 24, how: 'secret_revealed' } })
    })

    it('un fallo del modelo sale como error NDJSON sin la credencial', async () => {
      const response = await withFakes.request('/v1/turns/resolve', {
        method: 'POST',
        headers,
        body: JSON.stringify(await request({ kind: 'openai', model: 'qwen2.5:14b', credential: KEY, baseUrl: 'http://127.0.0.1:11434/v1', contextProfile: 'compact' })),
      })
      const text = await response.text()
      expect(text).not.toContain(KEY)
      expect(text).not.toContain('SECRETA')
      const lines = text.split('\n').filter((l) => l.trim() !== '').map((l) => ResolveLine.parse(JSON.parse(l)))
      const error = lines.at(-1)
      expect(error?.kind).toBe('error')
      expect(error?.kind === 'error' && error.message).toMatch(/openai\/qwen2\.5:14b falló: 401/)
      expect(error?.kind === 'error' && error.message).toContain('[credencial redactada]')
      expect(error?.kind === 'error' && error.keyFailure).toBe('auth')
    })

    it('probe de anthropic y de un compatible con OpenAI, con la credencial en cabecera y nunca en la respuesta', async () => {
      const probeHeaders = { ...headers, 'x-provider-credential': KEY }
      const ok = await withFakes.request('/v1/providers/probe?kind=anthropic&model=claude-sonnet-5', { headers: probeHeaders })
      expect(await ok.json()).toEqual({ ok: true, provider: 'anthropic', model: 'claude-sonnet-5', message: 'Anthropic: Claude Sonnet 5 disponible' })

      const broken = await withFakes.request('/v1/providers/probe?kind=anthropic&model=claude-roto', { headers: probeHeaders })
      const brokenBody = (await broken.json()) as ProbeResponse
      expect(brokenBody.ok).toBe(false)
      expect(JSON.stringify(brokenBody)).not.toContain('SECRETA')

      const ollama = await withFakes.request(`/v1/providers/probe?kind=openai&model=qwen2.5:14b&baseUrl=${encodeURIComponent('http://127.0.0.1:11434/v1')}`, { headers: { ...headers, 'x-provider-credential': 'ollama' } })
      expect(await ollama.json()).toMatchObject({ ok: true, provider: 'openai', model: 'qwen2.5:14b' })

      const missing = await withFakes.request(`/v1/providers/probe?kind=openai&model=llama3.1:8b&baseUrl=${encodeURIComponent('http://127.0.0.1:11434/v1')}`, { headers: { ...headers, 'x-provider-credential': 'ollama' } })
      expect(((await missing.json()) as ProbeResponse).message).toContain('ollama pull llama3.1:8b')

      const invalid = await withFakes.request('/v1/providers/probe?kind=anthropic', { headers })
      expect(invalid.status).toBe(400)
      expect(((await invalid.json()) as ProbeResponse).message).toContain('configuracion invalida')
    })
  })
})

describe('packs de usuario (entrega 8)', () => {
  it('valida un pack en cuarentena y lo sirve por id desde la raiz de usuario', async () => {
    const userRoot = await mkdtemp(join(tmpdir(), 'packs-usuario-'))
    try {
      const salon = join(import.meta.dirname, '../tests/packs/salon')
      const cuarentena = join(userRoot, 'quarantine', 'x1')
      await cp(salon, cuarentena, { recursive: true })
      const engine = createEngine({ token: TOKEN, packs: new PackStore(join(import.meta.dirname, '../tests/packs-vacio'), userRoot), now: () => new Date('2026-09-23T20:00:00Z') })

      const validado = await engine.request('/v1/packs/validate', { method: 'POST', headers: { ...headers, 'content-type': 'application/json' }, body: JSON.stringify({ dir: cuarentena }) })
      expect(validado.status).toBe(200)
      const cuerpo = (await validado.json()) as { ok: boolean; issues: unknown[]; pack: { id: string; characters: number } | null }
      expect(cuerpo.ok).toBe(true)
      expect(cuerpo.pack).toMatchObject({ id: 'salon', characters: 2 })

      // Fuera de la raiz de usuario no se lee nada, venga de donde venga.
      const fuera = await engine.request('/v1/packs/validate', { method: 'POST', headers: { ...headers, 'content-type': 'application/json' }, body: JSON.stringify({ dir: salon }) })
      expect(((await fuera.json()) as { ok: boolean }).ok).toBe(false)

      // Aceptado: pasa a la raiz de usuario con su id definitivo, y el engine lo encuentra ahi.
      await cp(cuarentena, join(userRoot, 'salon-abc123'), { recursive: true })
      const personajes = await engine.request('/v1/packs/salon-abc123/0.1.0/characters', { headers })
      expect(personajes.status).toBe(200)
      expect(((await personajes.json()) as { characters: unknown[] }).characters).toHaveLength(2)
      // El catalogo publico no lo lista: eso lo sabe la plataforma.
      expect(((await (await engine.request('/v1/packs', { headers })).json()) as { packs: unknown[] }).packs).toHaveLength(0)
    } finally {
      await rm(userRoot, { recursive: true, force: true })
    }
  })

  it('valida tambien cada traduccion declarada y anuncia los idiomas del pack (i18n)', async () => {
    const userRoot = await mkdtemp(join(tmpdir(), 'packs-usuario-'))
    try {
      const cuarentena = join(userRoot, 'quarantine', 'x2')
      await cp(join(import.meta.dirname, '../tests/packs/salon'), cuarentena, { recursive: true })
      const manifiesto = JSON.parse(await readFile(join(cuarentena, 'pack.json'), 'utf8')) as Record<string, unknown>
      await writeFile(join(cuarentena, 'pack.json'), JSON.stringify({ ...manifiesto, translations: ['en'] }))
      await mkdir(join(cuarentena, 'i18n/en/characters'), { recursive: true })
      await writeFile(join(cuarentena, 'i18n/en/pack.json'), JSON.stringify({ name: 'The Hall' }))
      const engine = createEngine({ token: TOKEN, packs: new PackStore(join(import.meta.dirname, '../tests/packs-vacio'), userRoot), now: () => new Date('2026-09-23T20:00:00Z') })
      const validar = async () => (await (await engine.request('/v1/packs/validate', { method: 'POST', headers: { ...headers, 'content-type': 'application/json' }, body: JSON.stringify({ dir: cuarentena }) })).json()) as { ok: boolean; issues: Array<{ path: string }>; pack: { languages: string[] } | null }

      const bueno = await validar()
      expect(bueno.ok).toBe(true)
      expect(bueno.pack?.languages).toEqual(['es', 'en'])

      // Una traduccion que rompe el schema se señala en su propio archivo.
      const [ficha] = await readdir(join(cuarentena, 'characters'))
      await writeFile(join(cuarentena, 'i18n/en/characters', ficha!), JSON.stringify({ name: '' }))
      const roto = await validar()
      expect(roto.ok).toBe(false)
      expect(roto.issues.some((i) => i.path === `i18n/en/characters/${ficha}`)).toBe(true)
    } finally {
      await rm(userRoot, { recursive: true, force: true })
    }
  })
})

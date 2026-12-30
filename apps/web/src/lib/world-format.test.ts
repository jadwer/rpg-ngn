import { loadPack, memorySource } from '@rpg-ngn/content'
import { describe, expect, it } from 'vitest'
import { exampleEn, exampleEs, exampleFiles, type WorldExample } from './world-format'

const load = (files: Record<string, unknown>) => loadPack(memorySource(Object.fromEntries(Object.entries(files).map(([path, data]) => [path, JSON.stringify(data)]))))

/** Quien copie los ejemplos de /mundos/formato tiene que poder subirlos. */
describe.each<[string, WorldExample]>([
  ['español', exampleEs],
  ['ingles', exampleEn],
])('ejemplos del formato de mundos en %s', (_, example) => {
  it('el mundo minimo carga sin un solo aviso', async () => {
    const { pack, issues } = await load(exampleFiles(example))
    expect(issues).toEqual([])
    expect(pack?.characters.size).toBe(1)
  })

  it('tambien con la ficha del catalogo y los finales', async () => {
    const files = exampleFiles(example)
    const { issues } = await load({
      ...files,
      'pack.json': { ...example.pack, catalog: example.catalog },
      'sessions/001.json': { ...example.session, arc: example.arc },
      [`art/${String(example.catalog['cover'])}`]: 'imagen',
    })
    expect(issues).toEqual([])
  })
})

/**
 * El borrador de la respuesta, para que cerrar la app no borre lo escrito.
 * Como en la web, va atado a su cuenta, su mesa y su turno. Aqui hay uno solo
 * por telefono, el ultimo: el almacen seguro no sabe enumerar sus claves y al
 * salir hay que poder borrarlo.
 */
export interface DraftStore {
  read: () => Promise<string | null>
  write: (value: string | null) => Promise<void>
}

export interface DraftPlace {
  userId: string
  tableId: string
  turnId: number
}

export function createDrafts(store: DraftStore) {
  // Una escritura a la vez y solo la mas nueva: al teclear rapido, una vieja no debe terminar despues.
  let next: { value: string | null } | null = null
  let running: Promise<void> | null = null

  const put = (value: string | null): Promise<void> => {
    next = { value }
    running ??= (async () => {
      while (next) {
        const { value: current } = next
        next = null
        await store.write(current).catch(() => undefined)
      }
      running = null
    })()
    return running
  }

  const drafts = {
    save: (place: DraftPlace, text: string) => put(text.trim() === '' ? null : JSON.stringify({ ...place, text })),
    /** Lo escrito para ese turno de esa mesa; vacio si no hay o es de otra cuenta, mesa o turno. */
    async read(place: DraftPlace): Promise<string> {
      await running
      try {
        const draft = JSON.parse((await store.read()) ?? 'null') as Partial<DraftPlace & { text: string }> | null
        const same = draft?.userId === place.userId && draft.tableId === place.tableId && draft.turnId === place.turnId
        return same && typeof draft.text === 'string' ? draft.text : ''
      } catch {
        return ''
      }
    },
    /**
     * Al abrirse un turno: que texto va en el cuadro. Si ya hay algo escrito
     * (el turno cambio a media frase), manda eso y se guarda con el turno nuevo.
     */
    async open(place: DraftPlace, onScreen: () => string): Promise<string> {
      const draft = await drafts.read(place)
      const now = onScreen()
      if (now.trim() === '') return draft
      if (now !== draft) void drafts.save(place, now)
      return now
    },
    drop: () => put(null),
    /** Al entrar: lo que dejo otra cuenta en este telefono se borra; lo propio espera a su mesa. */
    async dropOthers(userId: string): Promise<void> {
      await running
      try {
        const raw = await store.read()
        // Null puede ser un texto al que le falta un trozo: tampoco se queda.
        if (raw === null || ownerOf(raw) !== userId) await put(null)
      } catch {
        // Sin almacen no hay nada que borrar.
      }
    },
  }
  return drafts
}

function ownerOf(raw: string): unknown {
  try {
    return (JSON.parse(raw) as { userId?: unknown } | null)?.userId
  } catch {
    return undefined
  }
}

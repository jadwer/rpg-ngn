import type { DraftStore } from './drafts'

/** Bytes por valor. El almacen seguro de iOS puede rechazar los de mas de unos 2 KB, y el fallo no se ve. */
export const PIECE_BYTES = 1800
/** De sobra para los 4000 caracteres que admite una respuesta. */
export const MAX_PIECES = 10

/**
 * Guarda un texto largo en varias claves. Cada trozo lleva la marca de su
 * escritura y cuantos son: si alguno falta o es de otra, no se lee ninguno,
 * para no devolver medio texto como si fuera entero.
 */
export function inPieces(read: (key: string) => Promise<string | null>, write: (key: string, value: string | null) => Promise<void>, key: string): DraftStore {
  const at = (index: number) => (index === 0 ? key : `${key}.${index}`)
  // Al arrancar no se sabe cuantos dejo la vez anterior.
  let used = MAX_PIECES
  return {
    async read() {
      const first = await read(key)
      const head = first === null ? null : split(first)
      // Lo que guardo una version anterior iba entero en una clave.
      if (!head) return first
      const pieces = [head.text]
      for (let index = 1; index < head.count; index += 1) {
        const piece = split((await read(at(index))) ?? '')
        if (piece?.mark !== head.mark) return null
        pieces.push(piece.text)
      }
      return pieces.join('')
    },
    async write(value) {
      const cut = value === null ? [] : cutByBytes(value, PIECE_BYTES)
      const pieces = cut.length > MAX_PIECES ? [] : cut
      const mark = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
      const before = used
      used = Math.max(before, pieces.length)
      for (const [index, text] of pieces.entries()) await write(at(index), `${mark}/${pieces.length}/${text}`)
      for (let index = pieces.length; index < before; index += 1) await write(at(index), null)
      used = pieces.length
    },
  }
}

function split(value: string): { mark: string; count: number; text: string } | null {
  const found = /^([a-z0-9]+)\/(\d+)\/([\s\S]*)$/.exec(value)
  return found ? { mark: found[1]!, count: Number(found[2]), text: found[3]! } : null
}

/** Corta sin partir un caracter: medio emoji no se puede guardar. */
export function cutByBytes(text: string, limit: number): string[] {
  const pieces: string[] = []
  let piece = ''
  let bytes = 0
  for (const char of text) {
    const code = char.codePointAt(0)!
    const size = code < 0x80 ? 1 : code < 0x800 ? 2 : code < 0x10000 ? 3 : 4
    if (bytes + size > limit) {
      pieces.push(piece)
      piece = ''
      bytes = 0
    }
    piece += char
    bytes += size
  }
  return piece === '' ? pieces : [...pieces, piece]
}

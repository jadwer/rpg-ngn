const REDACTED = '[credencial redactada]'

/** Patrones de claves de API conocidos, por si una credencial distinta se cuela en un mensaje del SDK. */
const KEY_PATTERNS = [/sk-ant-[A-Za-z0-9_-]{8,}/g, /sk-(?:proj-)?[A-Za-z0-9_-]{16,}/g]

/**
 * Quita la credencial (y cualquier cosa con forma de clave) de un texto.
 * Se aplica a todo mensaje de error que sale del proveedor: docs/11 D6 exige
 * que la clave no aparezca en logs ni en respuestas.
 */
export function redact(text: string, credential?: string): string {
  let out = text
  // Las claves reales tienen decenas de caracteres; un marcador como `ollama` no es secreto y se deja legible.
  if (credential && credential.length >= 12) {
    out = out.split(credential).join(REDACTED)
  }
  for (const pattern of KEY_PATTERNS) {
    out = out.replace(pattern, REDACTED)
  }
  return out
}

export type KeyFailure = 'auth' | 'credit'

/**
 * Si el proveedor rechazo la clave, por el codigo HTTP y el tipo que traen los
 * errores de los SDK; nunca por un numero suelto en el texto. Ante la duda no
 * dice nada: quien lo lee gasta turnos de una persona segun la respuesta.
 */
export function keyFailureOf(error: unknown): KeyFailure | undefined {
  if (typeof error !== 'object' || error === null) return undefined
  const { status, type, code, error: body } = error as { status?: unknown; type?: unknown; code?: unknown; error?: unknown }
  if (status === 401) return 'auth'
  if (status === 402) return 'credit'
  // La clave existe pero no tiene permiso para esto. Otros 403 son de region o de red.
  if (status === 403) return type === 'permission_error' ? 'auth' : undefined
  if (status === 429) return code === 'insufficient_quota' || type === 'insufficient_quota' ? 'credit' : undefined
  // Anthropic avisa que no hay saldo con un 400 generico: solo lo distingue su frase.
  if (status === 400 && type === 'invalid_request_error') {
    const message = (body as { error?: { message?: unknown } } | null | undefined)?.error?.message
    if (typeof message === 'string' && message.startsWith('Your credit balance is too low')) return 'credit'
  }
  return undefined
}

/** Error del proveedor con el mensaje ya redactado y sin causa encadenada (la causa podria traer cabeceras). */
export class GMProviderError extends Error {
  /** Lo que el modelo escribio antes del fallo, sin la credencial: para el diagnostico del intento (docs/27, D). */
  readonly raw: string | undefined
  /** La clave no sirve o no tiene saldo, segun la respuesta del proveedor. */
  readonly keyFailure: KeyFailure | undefined

  constructor(message: string, credential?: string, raw?: string, keyFailure?: KeyFailure) {
    super(redact(message, credential))
    this.name = 'GMProviderError'
    this.raw = raw ? redact(raw, credential) : undefined
    this.keyFailure = keyFailure
  }
}

export function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message
  return String(error)
}

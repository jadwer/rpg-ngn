/**
 * Todo texto que ve una persona en la web pasa por `t()`: si se escribe suelto,
 * la version en ingles lo muestra en español y nadie se entera.
 *
 * Marca tres sitios: el texto entre etiquetas, los textos dentro de `{...}`
 * entre etiquetas (tambien en condicionales y plantillas) y los atributos que se
 * leen o se escuchan. No mira los `setError('...')`: eso pide saber que es error
 * y que es estado.
 */
const ATTRIBUTES = new Set(['title', 'placeholder', 'alt', 'label', 'aria-label', 'aria-description', 'aria-roledescription', 'aria-valuetext'])
const WORD = /\p{L}{2,}/u
/** Una direccion o un correo se escriben igual en todos los idiomas. */
const ADDRESS = /^(https?:\/\/\S+|[\w.+-]+@[\w-]+(\.[\w-]+)+|[\w-]+(\.[\w-]+)*\.(com|app|io))$/

/** Los textos que una expresion puede terminar mostrando. */
function* shown(node) {
  if (!node) return
  switch (node.type) {
    case 'Literal':
      if (typeof node.value === 'string') yield [node, node.value]
      break
    case 'TemplateLiteral':
      yield [node, node.quasis.map((q) => q.value.cooked).join(' ')]
      break
    case 'ConditionalExpression':
      yield* shown(node.consequent)
      yield* shown(node.alternate)
      break
    case 'LogicalExpression':
      if (node.operator !== '&&') yield* shown(node.left)
      yield* shown(node.right)
      break
    case 'BinaryExpression':
      if (node.operator === '+') {
        yield* shown(node.left)
        yield* shown(node.right)
      }
      break
    case 'TSAsExpression':
    case 'TSNonNullExpression':
      yield* shown(node.expression)
      break
  }
}

export const visibleText = {
  meta: {
    type: 'problem',
    schema: [{ type: 'object', properties: { allow: { type: 'array', items: { type: 'string' } } }, additionalProperties: false }],
    messages: { loose: 'Texto visible sin traducir: "{{text}}". Va en packages/i18n y se pinta con t().' },
  },
  create(context) {
    const allow = new Set(context.options[0]?.allow ?? [])
    const check = (node, raw) => {
      const text = raw.replace(/&\w+;/g, ' ').replace(/\s+/g, ' ').replace(/^[\s·:,.;]+/, '').trim()
      if (WORD.test(text) && !ADDRESS.test(text) && !allow.has(text)) context.report({ node, messageId: 'loose', data: { text: text.slice(0, 80) } })
    }
    const expression = (node) => {
      for (const [at, text] of shown(node)) check(at, text)
    }
    return {
      JSXText: (node) => check(node, node.value),
      JSXExpressionContainer(node) {
        if (node.parent.type !== 'JSXAttribute') expression(node.expression)
      },
      JSXAttribute(node) {
        if (node.name.type !== 'JSXIdentifier' || !ATTRIBUTES.has(node.name.name) || !node.value) return
        if (node.value.type === 'Literal') check(node.value, String(node.value.value))
        else if (node.value.type === 'JSXExpressionContainer') expression(node.value.expression)
      },
    }
  },
}

/** Frase: empieza en mayuscula y tiene al menos dos palabras. */
const SENTENCE = /^[¿¡]?\p{Lu}\p{L}+ \S/u

/**
 * Las frases escritas en el codigo que no son JSX: el texto de respaldo de un
 * error, la respuesta de una ruta, un `setError('...')`. Lo que se lanza con
 * `throw new Error('...')` es para quien programa y no cuenta.
 */
export const visibleSentence = {
  meta: visibleText.meta,
  create(context) {
    const allow = new Set(context.options[0]?.allow ?? [])
    const check = (node, text) => {
      const thrown = node.parent.type === 'NewExpression' && node.parent.callee.name === 'Error'
      const key = node.parent.type === 'JSXAttribute' || node.parent.type === 'JSXExpressionContainer'
      if (!thrown && !key && SENTENCE.test(text) && !allow.has(text)) context.report({ node, messageId: 'loose', data: { text: text.slice(0, 80) } })
    }
    return {
      Literal: (node) => {
        if (typeof node.value === 'string') check(node, node.value)
      },
      TemplateLiteral: (node) => check(node, node.quasis.map((q) => q.value.cooked).join('…')),
    }
  },
}

export type SecretTokenKind = 'text' | 'digit' | 'symbol'

export interface SecretToken {
  text: string
  kind: SecretTokenKind
}

const TOKEN_SPLIT_RE = /([0-9]+|[^a-zA-Z0-9]+)/g

/**
 * Split a single-line generated secret into plain text, digit, and symbol runs.
 * Multi-line blocks (e.g. PEM/PGP/SSH keys) return a single plain token so
 * syntax highlighting never fragments structured key material.
 */
export function tokenizeSecret(value: string): SecretToken[] {
  if (!value) return []
  if (value.includes('\n')) return [{ text: value, kind: 'text' }]

  const tokens: SecretToken[] = []
  let lastIndex = 0
  TOKEN_SPLIT_RE.lastIndex = 0

  let match: RegExpExecArray | null
  while ((match = TOKEN_SPLIT_RE.exec(value)) !== null) {
    if (match.index > lastIndex) {
      tokens.push({ text: value.slice(lastIndex, match.index), kind: 'text' })
    }
    const segment = match[0]
    const firstCode = segment.charCodeAt(0)
    const isDigit = firstCode >= 48 && firstCode <= 57
    tokens.push({ text: segment, kind: isDigit ? 'digit' : 'symbol' })
    lastIndex = match.index + segment.length
  }

  if (lastIndex < value.length) {
    tokens.push({ text: value.slice(lastIndex), kind: 'text' })
  }

  return tokens
}

/**
 * Safely render syntax-colored secret tokens into an element using DOM nodes
 * (never innerHTML), preventing XSS or `<`/`>` truncation in passwords.
 */
export function renderColoredSecret(el: HTMLElement, value: string): void {
  el.textContent = ''
  const tokens = tokenizeSecret(value)
  if (tokens.length === 0) return

  const frag = document.createDocumentFragment()
  for (const token of tokens) {
    if (token.kind === 'text') {
      frag.appendChild(document.createTextNode(token.text))
    } else {
      const span = document.createElement('span')
      span.className = token.kind === 'digit' ? 'syn-d' : 'syn-s'
      span.textContent = token.text
      frag.appendChild(span)
    }
  }
  el.appendChild(frag)
}

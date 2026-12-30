import { ALLOWED_FUNCTION_NAMES, MATH_FUNCTIONS } from './formulaRegistry'

type Token =
  | { type: 'number'; value: number }
  | { type: 'ident'; value: string }
  | { type: 'op'; value: string }
  | { type: 'paren'; value: '(' | ')' }
  | { type: 'comma' }

const OPS = new Set(['+', '-', '*', '/', '^'])

export class FormulaError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'FormulaError'
  }
}

export function tokenize(source: string): Token[] {
  const tokens: Token[] = []
  let i = 0
  const s = source.trim()
  while (i < s.length) {
    const ch = s[i]!
    if (/\s/.test(ch)) {
      i += 1
      continue
    }
    if (/[0-9.]/.test(ch)) {
      let j = i + 1
      while (j < s.length && /[0-9.]/.test(s[j]!)) j += 1
      const raw = s.slice(i, j)
      const value = Number(raw)
      if (!Number.isFinite(value)) throw new FormulaError(`Invalid number ${raw}`)
      tokens.push({ type: 'number', value })
      i = j
      continue
    }
    if (/[A-Za-z_]/.test(ch)) {
      let j = i + 1
      while (j < s.length && /[A-Za-z0-9_]/.test(s[j]!)) j += 1
      tokens.push({ type: 'ident', value: s.slice(i, j) })
      i = j
      continue
    }
    if (OPS.has(ch)) {
      tokens.push({ type: 'op', value: ch })
      i += 1
      continue
    }
    if (ch === '(' || ch === ')') {
      tokens.push({ type: 'paren', value: ch })
      i += 1
      continue
    }
    if (ch === ',') {
      tokens.push({ type: 'comma' })
      i += 1
      continue
    }
    throw new FormulaError(`Unsupported character "${ch}"`)
  }
  return tokens
}

class Parser {
  private index = 0
  constructor(
    private readonly tokens: Token[],
    private readonly vars: Record<string, number>,
  ) {}

  parse(): number {
    const value = this.expr()
    if (this.index < this.tokens.length) throw new FormulaError('Unexpected token after expression')
    return value
  }

  private peek(): Token | undefined {
    return this.tokens[this.index]
  }

  private take(): Token {
    const token = this.tokens[this.index]
    if (!token) throw new FormulaError('Unexpected end of formula')
    this.index += 1
    return token
  }

  private expr(): number {
    let left = this.term()
    while (this.peek()?.type === 'op' && (this.peek() as { value: string }).value.match(/^[+-]$/)) {
      const op = (this.take() as { value: string }).value
      const right = this.term()
      left = op === '+' ? left + right : left - right
    }
    return left
  }

  private term(): number {
    let left = this.power()
    while (this.peek()?.type === 'op' && (this.peek() as { value: string }).value.match(/^[*/]$/)) {
      const op = (this.take() as { value: string }).value
      const right = this.power()
      if (op === '/') {
        if (right === 0) return Number.NaN
        left = left / right
      } else {
        left = left * right
      }
    }
    return left
  }

  private power(): number {
    const left = this.unary()
    if (this.peek()?.type === 'op' && (this.peek() as { value: string }).value === '^') {
      this.take()
      const right = this.power()
      return left ** right
    }
    return left
  }

  private unary(): number {
    if (this.peek()?.type === 'op' && (this.peek() as { value: string }).value === '-') {
      this.take()
      return -this.unary()
    }
    if (this.peek()?.type === 'op' && (this.peek() as { value: string }).value === '+') {
      this.take()
      return this.unary()
    }
    return this.primary()
  }

  private primary(): number {
    const token = this.take()
    if (token.type === 'number') return token.value
    if (token.type === 'paren' && token.value === '(') {
      const value = this.expr()
      const close = this.take()
      if (close.type !== 'paren' || close.value !== ')') throw new FormulaError('Missing closing parenthesis')
      return value
    }
    if (token.type === 'ident') {
      if (this.peek()?.type === 'paren' && (this.peek() as { value: string }).value === '(') {
        this.take()
        const args: number[] = []
        if (!(this.peek()?.type === 'paren' && (this.peek() as { value: string }).value === ')')) {
          args.push(this.expr())
          while (this.peek()?.type === 'comma') {
            this.take()
            args.push(this.expr())
          }
        }
        const close = this.take()
        if (close.type !== 'paren' || close.value !== ')') throw new FormulaError('Missing closing parenthesis')
        if (!ALLOWED_FUNCTION_NAMES.has(token.value)) throw new FormulaError(`Function ${token.value} is not allowed`)
        return MATH_FUNCTIONS[token.value]!(...args)
      }
      if (!(token.value in this.vars)) throw new FormulaError(`Unknown identifier ${token.value}`)
      return this.vars[token.value]!
    }
    throw new FormulaError('Unexpected token')
  }
}

export function evaluateFormula(formula: string, vars: Record<string, number>): number {
  if (!formula.trim()) throw new FormulaError('Empty formula')
  if (/[;{}[\]=<>!&|`'"]/.test(formula) || /\beval\b|\bFunction\b|\bwindow\b|\bglobal\b/i.test(formula)) {
    throw new FormulaError('Formula contains disallowed syntax')
  }
  return new Parser(tokenize(formula), vars).parse()
}

export function identifiersIn(formula: string): string[] {
  return tokenize(formula)
    .filter((t): t is { type: 'ident'; value: string } => t.type === 'ident')
    .map((t) => t.value)
    .filter((name) => !ALLOWED_FUNCTION_NAMES.has(name))
}

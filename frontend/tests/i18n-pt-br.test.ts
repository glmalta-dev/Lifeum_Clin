import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue }

function walk(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    if (entry.name === 'node_modules') return []
    const path = join(directory, entry.name)
    return entry.isDirectory() ? walk(path) : [path]
  })
}

function flatten(value: JsonValue, path = '', output = new Map<string, string>()): Map<string, string> {
  if (typeof value === 'string') {
    output.set(path, value)
  } else if (Array.isArray(value)) {
    value.forEach((item, index) => flatten(item, `${path}.${index}`, output))
  } else if (value && typeof value === 'object') {
    Object.entries(value).forEach(([key, item]) => flatten(item, path ? `${path}.${key}` : key, output))
  }
  return output
}

function placeholders(text: string): string[] {
  return text.match(/\{\{[\s\S]*?\}\}|\{%[\s\S]*?%\}|\{[^{}]+\}/g)?.sort() ?? []
}

describe('catálogos pt-BR', () => {
  const repositoryRoot = resolve(process.cwd(), '..')
  const spanishCatalogs = walk(repositoryRoot).filter(path =>
    path.includes(join('i18n', 'locales'))
    && (path.endsWith(`${join('locales', 'es.json')}`) || path.endsWith('notifications-es.json'))
  )

  it('oferece um catálogo pt-BR para cada catálogo espanhol', () => {
    expect(spanishCatalogs.length).toBeGreaterThan(0)
    for (const source of spanishCatalogs) {
      const target = source.endsWith('notifications-es.json')
        ? join(dirname(source), 'notifications-pt-BR.json')
        : join(dirname(source), 'pt-BR.json')
      expect(existsSync(target), target).toBe(true)
    }
  })

  it('mantém todas as chaves e placeholders do catálogo espanhol', () => {
    for (const source of spanishCatalogs) {
      const target = source.endsWith('notifications-es.json')
        ? join(dirname(source), 'notifications-pt-BR.json')
        : join(dirname(source), 'pt-BR.json')
      const es = flatten(JSON.parse(readFileSync(source, 'utf8')) as JsonValue)
      const ptBr = flatten(JSON.parse(readFileSync(target, 'utf8')) as JsonValue)
      expect([...ptBr.keys()].sort(), target).toEqual([...es.keys()].sort())
      for (const [key, sourceText] of es) {
        expect(placeholders(ptBr.get(key) ?? ''), `${target}: ${key}`).toEqual(placeholders(sourceText))
      }
    }
  })
})

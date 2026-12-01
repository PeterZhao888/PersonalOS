import { memoryCategories, type ImportEntry } from '../../lib/assets'
import { maxProjectBytes } from '../projects/import-text'

export type ImportFormat = 'auto' | 'markdown' | 'text' | 'json'
const ids = Object.keys(memoryCategories)
const categories = new Map([...ids.map((id) => [id, id] as const), ...Object.entries(memoryCategories).map(([id, label]) => [label, id] as const)])
const knownSensitivity = new Set(['ordinary', 'private', 'high'])

function normalizeCategory(value: string) {
  return categories.get(value.trim()) ?? categories.get(value.toLowerCase().trim().replace(/\s+/g, '_')) ?? value
}

function draft(title: string, content: string, source: string): ImportEntry {
  return { importId: null, input: { title, content, source, category: 'other', tags: [], status: 'draft', sensitivity: 'ordinary', projectId: null } }
}

function fromJson(source: string, provenance: string): ImportEntry[] {
  const value: unknown = JSON.parse(source)
  if (!value || typeof value !== 'object' || !('version' in value) || value.version !== 1 || !('format' in value)) {
    throw new Error('请选择版本 1 的 PersonalOS 记忆或上下文 JSON。')
  }
  let rows: unknown[]
  if (value.format === 'personalos-memory' && 'memories' in value && Array.isArray(value.memories)) {
    rows = value.memories
  } else if (value.format === 'personalos-context' && 'sections' in value && value.sections && typeof value.sections === 'object') {
    const sections = value.sections as Record<string, unknown>
    rows = ['memories', 'aiInstructions'].flatMap((key) => {
      const entries = sections[key]
      if (entries === undefined) return []
      if (!Array.isArray(entries)) throw new Error('PersonalOS JSON 的记忆分组格式无效。')
      return entries
    })
  } else throw new Error('请选择版本 1 的 PersonalOS 记忆或上下文 JSON。')
  return rows.map((item, index) => {
    if (!item || typeof item !== 'object') throw new Error('第 ' + (index + 1) + ' 条 JSON 记忆格式无效。')
    const row = item as Record<string, unknown>
    const valid = typeof row.title === 'string' && typeof row.content === 'string' && typeof row.category === 'string'
      && typeof row.source === 'string' && typeof row.sensitivity === 'string' && knownSensitivity.has(row.sensitivity)
      && Array.isArray(row.tags) && row.tags.every((tag) => typeof tag === 'string')
      && (row.id === undefined || (typeof row.id === 'string' && row.id.trim().length > 0))
    if (!valid) throw new Error('第 ' + (index + 1) + ' 条 JSON 记忆的字段格式无效。')
    const title = row.title as string
    const content = row.content as string
    const original = row.source as string
    const result = draft(title, content, original || provenance)
    result.input.category = normalizeCategory(row.category as string)
    result.input.sensitivity = row.sensitivity as string
    result.input.tags = row.tags as string[]
    result.importId = typeof row.id === 'string' ? row.id : null
    return result
  })
}

function fromMarkdown(source: string, filename: string, provenance: string): ImportEntry[] {
  const headings: { start: number; end: number; depth: number; title: string }[] = []
  let fence: string | undefined
  const lines = /[^\r\n]*(?:\r\n|\n|\r|$)/g
  for (const match of source.matchAll(lines)) {
    const line = match[0].replace(/[\r\n]+$/, '')
    const fenceMatch = /^ {0,3}(\x60{3,}|~{3,})(.*)$/.exec(line)
    if (fence) {
      if (fenceMatch && fenceMatch[1][0] === fence[0] && fenceMatch[1].length >= fence.length && !fenceMatch[2].trim()) fence = undefined
      continue
    }
    if (fenceMatch) { fence = fenceMatch[1]; continue }
    const heading = /^ {0,3}(#{1,6})[ \t]+(.+?)\s*$/.exec(line)
    if (heading && heading[2].replace(/[ \t]+#+$/, '').trim()) {
      headings.push({ start: match.index, end: match.index + match[0].length, depth: heading[1].length, title: heading[2].replace(/[ \t]+#+$/, '').trim() })
    }
  }
  const minimum = headings.reduce((min, { depth }) => Math.min(min, depth), Infinity)
  let chosen = headings.filter(({ depth }) => depth === minimum)
  if (chosen.length === 1 && headings[0] === chosen[0]) {
    const next = headings.slice(1).reduce((min, { depth }) => Math.min(min, depth), Infinity)
    const subsections = headings.filter(({ depth }) => depth === next)
    if (subsections.length >= 2) chosen = subsections
  }
  if (!chosen.length) return [draft(filename, source, provenance)]
  const preamble = source.slice(0, chosen[0].start)
  const rows: ImportEntry[] = preamble.trim() ? [draft(filename + ' · 前言', preamble, provenance)] : []
  for (const [index, heading] of chosen.entries()) {
    const next = chosen[index + 1]?.start ?? source.length
    const body = source.slice(heading.end, next)
    rows.push(draft(heading.title, body.trim() ? body : source.slice(heading.start, next), provenance))
  }
  return rows
}

export function parseMemories(source: string, format: ImportFormat, filename?: string) {
  if (!source.trim() || source.includes('\0')) throw new Error('请提供有效的文本内容。')
  if (new TextEncoder().encode(source).byteLength > maxProjectBytes) throw new Error('导入大小上限为 2 MiB。')
  if (format === 'auto') {
    format = /^\s*\{/.test(source) && /"format"\s*:\s*"personalos-(memory|context)"/.test(source) ? 'json' : 'markdown'
  }
  const provenance = filename ? '本地文件 · ' + filename : '粘贴的个人总结'
  const title = filename?.replace(/\.(md|markdown|txt|json)$/i, '') || '导入的个人总结'
  const entries = format === 'json' ? fromJson(source, provenance) :
    format === 'markdown' ? fromMarkdown(source, title, provenance) : [draft(title, source, provenance)]
  if (!entries.length || entries.length > 200) throw new Error('每次请选择 1 至 200 条记忆。')
  return entries
}


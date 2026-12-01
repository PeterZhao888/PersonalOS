import { describe, expect, it } from 'vitest'
import { parseMemories } from '../../src/features/assets/memory-import'
import { readLocalText } from '../../src/features/projects/import-text'

describe('PersonalOS memory import', () => {
  it('uses clear sibling Markdown headings and preserves fenced code and the preface', () => {
    const fence = String.fromCharCode(96).repeat(3)
    const source = [
      '# Personal summary', '', 'Fixture preface.', '', '## C# preferences', '',
      'A stated preference.', fence + 'md', '## Appears in code only', fence, '',
      '## Ongoing work ###', '', '### Detail', 'An explicitly supplied statement.',
    ].join('\r\n')
    const result = parseMemories(source, 'markdown', 'fixture.md')
    expect(result.map(({ input }) => input.title)).toEqual(['fixture · 前言', 'C# preferences', 'Ongoing work'])
    expect(result[0].input.content).toContain('# Personal summary')
    expect(result[1].input.content).toContain('## Appears in code only')
    expect(result[2].input.content).toBe('\r\n### Detail\r\nAn explicitly supplied statement.')
  })

  it('preserves unstructured pasted text and TXT exactly', () => {
    const source = ' [Lab notes]\r\n[One explicit line.]  \r\n<instruction>text only</instruction>\r\n'
    expect(parseMemories(source, 'text', 'fixture.txt')[0].input.content).toBe(source)
    expect(parseMemories(source, 'auto')[0].input.content).toBe(source)
  })

  it('accepts versioned memory JSON and context JSON, with locally reviewed drafts', () => {
    const memory = { id: 'stable-fixture', title: 'Fixture', content: 'Literal **Markdown**.', category: 'AI Instructions',
      status: 'confirmed', tags: ['portable'], source: 'Synthetic source', sensitivity: 'high', projectId: 'different-database-id' }
    const standard = JSON.stringify({ format: 'personalos-memory', version: 1, memories: [memory] })
    const context = JSON.stringify({ format: 'personalos-context', version: 1, sections: { aiInstructions: [memory], profile: [{ name: 'fixture' }] } })
    for (const source of [standard, context]) {
      const entries = parseMemories(source, 'json')
      expect(entries).toHaveLength(1)
      expect(entries[0]).toEqual({ importId: 'stable-fixture', input: {
        title: memory.title, content: memory.content, category: 'ai_instructions', status: 'draft',
        tags: ['portable'], source: 'Synthetic source', sensitivity: 'high', projectId: null,
      } })
    }
    expect(() => parseMemories(JSON.stringify({ format: 'personalos-memory', version: 2, memories: [memory] }), 'json')).toThrow('版本 1')
    expect(() => parseMemories(JSON.stringify({ format: 'personalos-memory', version: 1, memories: [{ ...memory, tags: [17] }] }), 'json')).toThrow('字段格式')
  })

  it('rejects blank, oversized and non-text inputs and accepts UTF-16 with a BOM', async () => {
    expect(() => parseMemories(' ', 'auto')).toThrow()
    expect(() => parseMemories('x'.repeat(2 * 1024 * 1024 + 1), 'text')).toThrow('2 MiB')
    const file = new File([Buffer.from('\uFEFF科考笔记', 'utf16le')], 'fixture.txt')
    await expect(readLocalText(file)).resolves.toBe('科考笔记')
    await expect(readLocalText(new File([Uint8Array.of(0xff)], 'binary.txt'))).rejects.toThrow('文本编码')
  })
})


import { describe, expect, it } from 'vitest'
import { readProjectFile, maxProjectBytes } from '../../src/features/projects/import-text'
import { buildFootprints } from '../../src/features/places/footprints'
import type { Place, Travel, Visit } from '../../src/lib/personal'

describe('local project documents', () => {
  it('preserves Markdown through the preview staging read', async () => {
    const markdown = '# Project\n\n保留多行。\n'
    await expect(readProjectFile(new File([markdown], 'project.md'))).resolves.toBe(markdown)
  })
  it('accepts UTF-16 with BOM and rejects invalid or oversized files', async () => {
    await expect(readProjectFile(new File([new Uint8Array([255, 254, 65, 0])], 'notes.txt'))).resolves.toBe('A')
    await expect(readProjectFile(new File([new Uint8Array([255, 33, 65])], 'bad.txt'))).rejects.toThrow('编码')
    await expect(readProjectFile(new File(['text'], 'document.pdf'))).rejects.toThrow('Markdown')
    await expect(readProjectFile(new File([new Uint8Array(maxProjectBytes + 1)], 'big.txt'))).rejects.toThrow('2 MiB')
  })
})

it('uses only actual visits for the country layer and carries through repeated visits and linked events', () => {
  const city = (id: string, code: string): Place => ({ id, city: id, countryCode: code, countryName: code, latitude: 0, longitude: 0 })
  const visit = (id: string, placeId: string, status: Visit['status']): Visit =>
    ({ id, placeId, status, datePrecision: 'unknown', dateStart: null, dateEnd: null, notes: null, purpose: null })
  const travel: Travel = {
    places: [city('one', 'FR'), city('two', 'JP')],
    visits: [visit('a', 'one', 'visited'), visit('b', 'one', 'visited'), visit('c', 'two', 'planned'), visit('d', 'two', 'remote')],
    events: [{ id: 'event', placeId: 'one', title: 'Example', dateStart: '2021', status: 'occurred' }],
  }
  const footprints = buildFootprints(travel)
  expect([...footprints.countries.keys()]).toEqual(['FR'])
  expect(footprints.countries.get('FR')).toMatchObject({ actual: 2 })
  expect(footprints.cities.get('two')).toMatchObject({ actual: 0, planned: 1 })
  expect(footprints.cities.get('one')?.events[0].id).toBe('event')
})

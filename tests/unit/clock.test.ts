import { describe, expect, it } from 'vitest'
import { clockReading, createClockFormatter, defaultCities } from '../../src/features/world/clock'
import instruments from '../../src/features/world/instruments.json'

describe('24-hour IANA world clocks', () => {
  it.each([
    ['2026-01-15T12:00:00Z', ['07:00', '12:00', '20:00', '21:00'], ['UTC-5', 'UTC', 'UTC+8', 'UTC+9']],
    ['2026-07-15T12:00:00Z', ['08:00', '13:00', '20:00', '21:00'], ['UTC-4', 'UTC+1', 'UTC+8', 'UTC+9']],
  ] as const)('uses the applicable offset on %s', (instant, times, offsets) => {
    const readings = defaultCities.map(({ zone }) => clockReading(createClockFormatter(zone), new Date(instant)))
    expect(readings.map(({ time }) => time)).toEqual(times)
    expect(readings.map(({ offset }) => offset.replace('−', '-'))).toEqual(offsets)
  })

  it('rolls to 00:00 and advances the date at midnight', () => {
    const before = clockReading(createClockFormatter('Asia/Tokyo'), new Date('2026-07-15T14:59:59Z'))
    const after = clockReading(createClockFormatter('Asia/Tokyo'), new Date('2026-07-15T15:00:00Z'))
    expect(before).toMatchObject({ time: '23:59', seconds: '59', date: '15/07' })
    expect(after).toMatchObject({ time: '00:00', seconds: '00', date: '16/07' })
  })
})

it('keeps the shared market catalog free of seed quotes', () => {
  expect(instruments.map(({ symbol }) => symbol)).toEqual([
    'XAU/USD', 'XAG/USD', 'DXY', 'USD/CNY', 'S&P 500', 'NASDAQ Composite', 'VIX', 'BTC/USD', 'WTI',
  ])
  expect(instruments.every((instrument) => !('price' in instrument))).toBe(true)
})

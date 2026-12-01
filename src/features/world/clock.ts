export const defaultCities = [
  { id: 'new-york', name: 'New York', code: 'NYC', zone: 'America/New_York' },
  { id: 'london', name: 'London', code: 'LON', zone: 'Europe/London' },
  { id: 'beijing', name: 'Beijing', code: 'BJS', zone: 'Asia/Shanghai' },
  { id: 'tokyo', name: 'Tokyo', code: 'TYO', zone: 'Asia/Tokyo' },
] as const

export type ClockCity = { id: string; name: string; code: string; zone: string }

export function createClockFormatter(zone: string) {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: zone, hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
    month: '2-digit', day: '2-digit', timeZoneName: 'shortOffset',
  })
}

export function clockReading(formatter: Intl.DateTimeFormat, now: Date) {
  const fields = Object.fromEntries(formatter.formatToParts(now).map(({ type, value }) => [type, value]))
  return {
    time: `${fields.hour}:${fields.minute}`,
    seconds: fields.second,
    date: `${fields.day}/${fields.month}`,
    offset: fields.timeZoneName.replace('GMT', 'UTC').replace(/^UTC[+-]0$/, 'UTC'),
  }
}

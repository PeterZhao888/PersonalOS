import type { Place, PlaceEvent, Travel, Visit } from '../../lib/personal'

export type CityFootprint = { place: Place; visits: Visit[]; events: PlaceEvent[]; actual: number; planned: number }
export type CountryFootprint = { code: string; name: string; cities: CityFootprint[]; actual: number }

export function buildFootprints(travel: Travel) {
  const cities = new Map<string, CityFootprint>()
  for (const place of travel.places) {
    cities.set(place.id, { place, visits: [], events: [], actual: 0, planned: 0 })
  }
  for (const visit of travel.visits) {
    const city = cities.get(visit.placeId)
    if (!city) continue
    city.visits.push(visit)
    if (visit.status === 'visited') city.actual++
    if (visit.status === 'planned') city.planned++
  }
  for (const event of travel.events) cities.get(event.placeId)?.events.push(event)
  const countries = new Map<string, CountryFootprint>()
  for (const city of cities.values()) {
    if (!city.actual) continue
    const { countryCode: code, countryName: name } = city.place
    const country = countries.get(code)
    if (country) {
      country.actual += city.actual
      country.cities.push(city)
    } else {
      countries.set(code, { code, name, actual: city.actual, cities: [city] })
    }
  }
  return { cities, countries }
}

export const visitLabels = { visited: '实际到访', planned: '未来计划', remote: '远程经历' }

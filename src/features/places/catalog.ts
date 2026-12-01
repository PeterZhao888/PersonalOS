type CatalogCity = {
  id: string; city: string; english: string; alias: string; countryCode: string; region: string;
  latitude: number; longitude: number
}
type CatalogCountry = { code: string; label: string; english: string }

const chinese = new Intl.DisplayNames(['zh-CN'], { type: 'region', fallback: 'none' })
const english = new Intl.DisplayNames(['en'], { type: 'region', fallback: 'none' })
export function countryName(code: string) {
  return /^[A-Z]{2}$/.test(code) ? chinese.of(code) ?? code : code
}

let request: Promise<{ cities: CatalogCity[]; countries: CatalogCountry[] }> | undefined
export function loadCatalog() {
  request ??= Promise.all([
    fetch('/globe/cities.json').then((response) => {
      if (!response.ok) throw new Error('无法读取离线城市目录。')
      return response.json() as Promise<CatalogCity[]>
    }),
    fetch('/globe/country-index.json').then((response) => {
      if (!response.ok) throw new Error('无法读取离线国家目录。')
      return response.json() as Promise<(string | null)[]>
    }),
  ]).then(([cities, index]) => {
    const codes = new Set([...index.filter((code): code is string => !!code), ...cities.map(({ countryCode }) => countryCode)])
    const countries = [...codes].map((code) => ({ code, label: countryName(code), english: english.of(code) ?? code }))
      .sort((left, right) => left.label.localeCompare(right.label, 'zh-CN'))
    return { cities, countries }
  }).catch((error) => {
    request = undefined
    throw error
  })
  return request
}

function normalize(value: string) {
  return value.normalize('NFKD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase().trim()
}

export function searchCatalog(catalog: Awaited<ReturnType<typeof loadCatalog>>, query: string) {
  const needle = normalize(query)
  if (!needle) return { cities: [], countries: [] }
  return {
    countries: catalog.countries.filter(({ label, english, code }) => normalize(`${label} ${english} ${code}`).includes(needle)).slice(0, 5),
    cities: catalog.cities.filter(({ city, english, alias, region, countryCode }) =>
      normalize(`${city} ${english} ${alias} ${region} ${countryName(countryCode)} ${countryCode}`).includes(needle),
    ).slice(0, 10),
  }
}

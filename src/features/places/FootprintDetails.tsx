import { Globe2, MapPin, X } from 'lucide-react'
import { dateLabel } from '../../components/DateFields'
import { visitLabels, type CityFootprint, type CountryFootprint } from './footprints'

export function CityDetails({ city, close, manage }: { city: CityFootprint; close: () => void; manage?: () => void }) {
  const { place, visits, events, actual, planned } = city
  return <aside className="place-detail footprint-detail" aria-label="地点详情">
    <div><span className="place-detail-meta">{place.countryName}</span>
      <button className="icon-button" aria-label="关闭地点详情" onClick={close}><X size={16} /></button></div>
    <h2><MapPin size={18} />{place.city}</h2>
    <span className="mono">{place.latitude.toFixed(3)}, {place.longitude.toFixed(3)}</span>
    <p>{actual} 次实际到访{planned > 0 && ` · ${planned} 次计划`}</p>
    {visits.length > 0 && <ul aria-label="城市访问明细">
      {visits.map((item) => <li key={item.id}><strong>{dateLabel(item)}</strong>
        <small>{visitLabels[item.status]}{item.purpose && ` · ${item.purpose}`}</small>
        {item.notes && <p>{item.notes}</p>}</li>)}
    </ul>}
    {!!events.length && <><h3>关联人生事件</h3><ul aria-label="城市关联事件">{events.map((item) => <li key={item.id}>
      <strong>{item.title}</strong><small>{item.dateStart ?? '日期未知'} · {item.status === 'planned' ? '计划中' : '已发生'}</small>
    </li>)}</ul></>}
    {manage && <button className="record-button" type="button" onClick={manage}>管理该城市</button>}
  </aside>
}

export function CountryDetails({ country, close, select }: {
  country: CountryFootprint; close: () => void; select: (id: string) => void
}) {
  return <aside className="place-detail footprint-detail" aria-label="国家到访详情">
    <div><span className="place-detail-meta mono">{country.code}</span>
      <button className="icon-button" aria-label="关闭国家详情" onClick={close}><X size={16} /></button></div>
    <h2><Globe2 size={18} />{country.name}</h2>
    <p>{country.cities.length} 个到访城市 · {country.actual} 次实际到访</p>
    <ul aria-label="国家到访城市">{country.cities.map(({ place, visits, actual }) => {
      const years = [...new Set(visits.flatMap((item) => item.status === 'visited' && item.dateStart ? [item.dateStart.slice(0, 4)] : []))]
      return <li key={place.id}>
        <button className="record-title-link" onClick={() => select(place.id)}>{place.city}</button>
        <small>{actual} 次到访{years.length > 0 && ` · ${years.join('、')}`}</small>
      </li>
    })}</ul>
  </aside>
}

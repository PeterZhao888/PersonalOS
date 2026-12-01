import { useEffect, useState } from 'react'
import { DateFields, emptyDate } from '../../components/DateFields'
import { Field, RecordEditor } from '../../components/RecordEditor'
import { errorText, type Place, type Visit, type VisitInput } from '../../lib/personal'
import { usePersonalData } from '../../lib/personal-data'
import { countryName, loadCatalog, searchCatalog } from './catalog'
import { visitLabels } from './footprints'

export function PlaceEditor({ place, close, saved }: { place: Place | null; close: () => void; saved: (id: string) => void }) {
  const { write } = usePersonalData()
  const [query, setQuery] = useState('')
  const [catalog, setCatalog] = useState<Awaited<ReturnType<typeof loadCatalog>>>()
  const [error, setError] = useState('')
  const [draft, setDraft] = useState({
    city: place?.city ?? '', countryCode: place?.countryCode ?? '', countryName: place?.countryName ?? '',
    latitude: place ? String(place.latitude) : '', longitude: place ? String(place.longitude) : '',
  })
  useEffect(() => {
    let active = true
    loadCatalog().then(
      (data) => { if (active) setCatalog(data) },
      (reason) => { if (active) setError(errorText(reason)) },
    )
    return () => { active = false }
  }, [])
  const results = catalog ? searchCatalog(catalog, query) : null
  return <RecordEditor title={place ? '编辑城市' : '新增城市'} close={close} action="保存城市" save={async () => {
    if (!draft.latitude.trim() || !draft.longitude.trim()) throw new Error('请填写城市的纬度和经度。')
    saved(await write({ kind: 'savePlace', id: place?.id ?? null, input: {
      ...draft, latitude: Number(draft.latitude), longitude: Number(draft.longitude),
    } }))
  }}>
    <section className="field-wide catalog-picker">
      <Field label="搜索国家或城市"><input type="search" value={query} placeholder="例如 北京、Paris 或 JP"
        onChange={(event) => setQuery(event.target.value)} autoFocus /></Field>
      {error && <p className="form-error" role="alert">{error} 可以手动填写。</p>}
      {query.trim() && !error && (results ? <ul className="catalog-results" aria-label="离线地点搜索结果">
        {results.countries.map(({ code, label, english }) => <li key={code}>
          <button type="button" onClick={() => { setDraft({ ...draft, countryCode: code, countryName: label }); setQuery('') }}>
            <strong>{label}</strong><small>{english} · {code}</small>
          </button>
        </li>)}
        {results.cities.map((item) => <li key={item.id}>
          <button type="button" onClick={() => {
            setDraft({ city: item.city, countryCode: item.countryCode, countryName: countryName(item.countryCode),
              latitude: String(item.latitude), longitude: String(item.longitude) })
            setQuery('')
          }}><strong>{item.city}</strong><small>{[item.english, item.region, countryName(item.countryCode)].filter(Boolean).join(' · ')}</small></button>
        </li>)}
        {!results.cities.length && !results.countries.length && <li className="record-muted">没有匹配的离线地点，可以手动填写。</li>}
      </ul> : <p className="section-loading" role="status">正在读取离线地点目录…</p>)}
    </section>
    <Field label="城市名称" wide><input required maxLength={80} value={draft.city}
      onChange={(event) => setDraft({ ...draft, city: event.target.value })} /></Field>
    <Field label="国家或地区名称"><input required maxLength={80} value={draft.countryName}
      onChange={(event) => setDraft({ ...draft, countryName: event.target.value })} /></Field>
    <Field label="国家或地区代码"><input required pattern="[A-Za-z]{2}" maxLength={2} value={draft.countryCode} placeholder="CN"
      onChange={(event) => setDraft({ ...draft, countryCode: event.target.value.toUpperCase() })} /></Field>
    <Field label="纬度"><input type="number" required min={-90} max={90} step="any" value={draft.latitude}
      onChange={(event) => setDraft({ ...draft, latitude: event.target.value })} /></Field>
    <Field label="经度"><input type="number" required min={-180} max={180} step="any" value={draft.longitude}
      onChange={(event) => setDraft({ ...draft, longitude: event.target.value })} /></Field>
  </RecordEditor>
}

const blankVisit: VisitInput = { ...emptyDate, status: 'visited', purpose: null, notes: null }

export function VisitEditor({ place, visit, close }: { place: Place; visit: Visit | null; close: () => void }) {
  const { write } = usePersonalData()
  const [draft, setDraft] = useState<VisitInput>(() => visit ? {
    dateStart: visit.dateStart, dateEnd: visit.dateEnd, datePrecision: visit.datePrecision,
    status: visit.status, purpose: visit.purpose, notes: visit.notes,
  } : blankVisit)
  return <RecordEditor title={visit ? '编辑到访记录' : '新增到访'} close={close} action="保存到访" save={async () => {
    await write({ kind: 'saveVisit', id: visit?.id ?? null, placeId: place.id, input: draft })
    close()
  }}>
    <p className="record-muted field-wide">{place.city} · {place.countryName}</p>
    <Field label="到访状态"><select value={draft.status} onChange={(event) => setDraft({ ...draft, status: event.target.value as VisitInput['status'] })}>
      {Object.entries(visitLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
    </select></Field>
    <Field label="到访目的"><input value={draft.purpose ?? ''} placeholder="例如 观光、求学或科研" maxLength={300}
      onChange={(event) => setDraft({ ...draft, purpose: event.target.value || null })} /></Field>
    <DateFields dates={draft} update={(dates) => setDraft({ ...draft, ...dates })} />
    <Field label="到访备注" wide><textarea rows={5} value={draft.notes ?? ''}
      onChange={(event) => setDraft({ ...draft, notes: event.target.value || null })} /></Field>
  </RecordEditor>
}

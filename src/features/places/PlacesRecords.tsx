import { Compass, MapPin, Plus, Search } from 'lucide-react'
import { useState } from 'react'
import { dateLabel } from '../../components/DateFields'
import { EmptyState, PanelTitle } from '../../components/Panel'
import { ConfirmDelete, Field, ResourceNotice } from '../../components/RecordEditor'
import type { Place, Visit } from '../../lib/personal'
import { usePersonalData } from '../../lib/personal-data'
import { buildFootprints, visitLabels } from './footprints'
import { PlaceEditor, VisitEditor } from './PlaceEditors'

export function PlacesRecords({ footprints, selected, select }: {
  footprints: ReturnType<typeof buildFootprints>; selected: string | null; select: (id: string | null) => void
}) {
  const { write, travelReady, travelError } = usePersonalData()
  const [search, setSearch] = useState('')
  const [placeDraft, setPlaceDraft] = useState<Place | null>()
  const [visitDraft, setVisitDraft] = useState<Visit | null>()
  const [removePlace, setRemovePlace] = useState(false)
  const [removeVisit, setRemoveVisit] = useState<Visit | null>(null)
  const active = selected ? footprints.cities.get(selected) : undefined
  const needle = search.trim().toLocaleLowerCase()
  const cities = [...footprints.cities.values()].filter(({ place }) =>
    !needle || `${place.city} ${place.countryName} ${place.countryCode}`.toLocaleLowerCase().includes(needle),
  )

  return <section className="page-frame places-records" id="place-records" aria-label="足迹管理" tabIndex={-1}>
    <header className="places-records-header"><div><h2>足迹管理</h2><p>保存城市，再为每次实际到访或计划添加独立记录。</p></div>
      <button className="record-button record-primary" disabled={!travelReady} onClick={() => setPlaceDraft(null)}><Plus size={18} />新增城市</button>
    </header>
    <ResourceNotice loading={!travelReady && !travelError} error={travelError} />
    <section className="panel standalone-panel">
      <PanelTitle icon={Compass} title="已保存的城市" />
      {footprints.cities.size > 0 && <div className="record-filters"><Field label="搜索已保存城市" icon={<Search size={17} />}>
        <input type="search" value={search}
          placeholder="城市、国家或地区" onChange={(event) => setSearch(event.target.value)} />
      </Field></div>}
      {cities.length ? <ul className="record-rows project-list">
        {cities.map(({ place, actual, planned }) => <li key={place.id}>
          <div><button className="record-title-link" aria-pressed={selected === place.id}
            onClick={() => select(place.id)}>{place.city}</button><small>{place.countryName}</small></div>
          <div className="record-tags"><span>{actual} 次实际到访</span>{planned > 0 && <span>{planned} 次计划</span>}</div>
        </li>)}
      </ul> : travelReady && <EmptyState icon={MapPin} title={needle ? '没有匹配的城市' : '暂无城市记录'}
        detail="可用离线目录查找，或手动输入经纬度。" />}
    </section>
    {active && <section className="panel standalone-panel" aria-label="城市到访记录">
      <PanelTitle icon={MapPin} title={active.place.city}>
        <div className="record-actions">
          <button className="record-button record-primary" onClick={() => setVisitDraft(null)}><Plus size={16} />新增到访</button>
          <button className="record-button" onClick={() => setPlaceDraft(active.place)}>编辑城市</button>
          <button className="record-button record-subtle-danger" onClick={() => setRemovePlace(true)}>删除城市</button>
        </div>
      </PanelTitle>
      <p className="record-content place-coordinates">{active.place.countryName} · <span className="mono">{active.place.latitude.toFixed(4)}, {active.place.longitude.toFixed(4)}</span></p>
      {active.visits.length ? <ul className="record-rows" aria-label="到访记录">
        {active.visits.map((visit) => <li key={visit.id}>
          <div><strong>{dateLabel(visit)}</strong>
            <small>{visitLabels[visit.status]}{visit.purpose && ` · ${visit.purpose}`}</small>
            {visit.notes && <p className="record-prose">{visit.notes}</p>}
          </div>
          <div className="record-actions">
            <button className="record-button" aria-label={`编辑到访 ${dateLabel(visit)}`} onClick={() => setVisitDraft(visit)}>编辑</button>
            <button className="record-button record-subtle-danger" aria-label={`删除到访 ${dateLabel(visit)}`} onClick={() => setRemoveVisit(visit)}>删除</button>
          </div>
        </li>)}
      </ul> : <p className="record-content record-muted">暂无到访记录。</p>}
    </section>}
    {placeDraft !== undefined && <PlaceEditor place={placeDraft} close={() => setPlaceDraft(undefined)} saved={(id) => {
      select(id); setPlaceDraft(undefined)
    }} />}
    {active && visitDraft !== undefined && <VisitEditor place={active.place} visit={visitDraft} close={() => setVisitDraft(undefined)} />}
    {active && removePlace && <ConfirmDelete title="删除城市" close={() => setRemovePlace(false)} confirm={async () => {
      await write({ kind: 'deletePlace', id: active.place.id })
      select(null); setRemovePlace(false)
    }}>「{active.place.city}」及其 {active.visits.length} 条到访记录将一并删除。关联人生事件会保留，地点关联将移除。</ConfirmDelete>}
    {removeVisit && <ConfirmDelete title="删除到访记录" close={() => setRemoveVisit(null)} confirm={async () => {
      await write({ kind: 'deleteVisit', id: removeVisit.id, placeId: removeVisit.placeId })
      setRemoveVisit(null)
    }}>将删除「{dateLabel(removeVisit)}」的{visitLabels[removeVisit.status]}记录。城市及其他到访记录会保留。</ConfirmDelete>}
  </section>
}

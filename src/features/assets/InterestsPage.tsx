import { Plus, Sparkles } from 'lucide-react'
import { useId, useState } from 'react'
import { ConfirmDelete, Field, RecordEditor, RecordHeader } from '../../components/RecordEditor'
import { interestCategories, writeAsset, type Interest, type InterestInput } from '../../lib/assets'
import { inDesktop } from '../../lib/desktop'
import { usePersonalData } from '../../lib/personal-data'
import { AssetDetailHeader, AssetLayout, categoryOptions, dateLabel, matches, Options, parseTags, Row, SearchField, Tags, useAssets, useRecordSelection } from './shared'

const blank: InterestInput = { name: '', category: 'Other', rating: '', notes: '', recordedOn: null, tags: [] }

function InterestEditor({ item, categories, close, saved }: { item: Interest | null; categories: Record<string, string>; close: () => void; saved: (id: string) => void }) {
  const [entry, setEntry] = useState<InterestInput>(item ?? blank)
  const list = useId()
  const update = (patch: Partial<InterestInput>) => setEntry((current) => ({ ...current, ...patch }))
  return <RecordEditor title={item ? '编辑兴趣' : '新建兴趣'} close={close}
    save={async () => saved(await writeAsset({ kind: 'saveInterest', id: item?.id ?? null, input: entry }))}>
    <Field label="兴趣名称" wide><input required autoFocus value={entry.name} onChange={(event) => update({ name: event.target.value })} /></Field>
    <Field label="兴趣分类"><input list={list} required value={entry.category} onChange={(event) => update({ category: event.target.value })} /></Field>
    <datalist id={list}>{Object.entries(categories).map(([key, label]) => <option key={key} value={key} label={label} />)}</datalist>
    <Field label="记录日期"><input type="date" value={entry.recordedOn ?? ''} onChange={(event) => update({ recordedOn: event.target.value || null })} /></Field>
    <Field label="个人评价" wide><input value={entry.rating} onChange={(event) => update({ rating: event.target.value })} /></Field>
    <Field label="标签" wide><input defaultValue={entry.tags.join('，')} placeholder="用逗号分隔" onChange={(event) => update({ tags: parseTags(event.target.value) })} /></Field>
    <Field label="备注" wide><textarea rows={6} value={entry.notes} onChange={(event) => update({ notes: event.target.value })} /></Field>
  </RecordEditor>
}

export default function InterestsPage() {
  const resource = useAssets('interests')
  const { refresh } = usePersonalData()
  const [selected, select] = useRecordSelection()
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('')
  const [draft, setDraft] = useState<Interest | null>()
  const [deleting, setDeleting] = useState<Interest>()
  const categories = categoryOptions(interestCategories, resource.list.map((item) => item.category))
  const list = resource.list.filter((item) => (!category || item.category === category) &&
    matches(search, item.name, item.notes, item.rating, item.category, categories[item.category] ?? '', ...item.tags))
  const item = resource.list.find((entry) => entry.id === selected) ?? list[0]
  return <div className="page-frame assets-page">
    <RecordHeader title="兴趣档案" section="INTERESTS" detail="保存看过、读过和正在探索的内容，以及自己的评价。">
      {inDesktop && <button className="record-button record-primary" onClick={() => setDraft(null)}><Plus size={17} />新建兴趣</button>}
    </RecordHeader>
    <AssetLayout loading={resource.loading} error={resource.error} icon={Sparkles}
      empty={resource.list.length ? '没有匹配的兴趣' : '暂无兴趣记录'} emptyDetail="记录影视、阅读、运动或任何自定义兴趣。"
      filters={<>
        <SearchField label="搜索兴趣" value={search} setValue={(value) => { select(undefined); setSearch(value) }} />
        <Field label="分类"><select value={category} onChange={(event) => { select(undefined); setCategory(event.target.value) }}>
          <Options labels={categories} all="全部分类" />
        </select></Field>
      </>}
      toolbar={list.length > 0 && <div className="asset-list-meta">{list.length} 条兴趣</div>}
      rows={list.length > 0 && <ul className="asset-list">{list.map((entry) => <Row key={entry.id} title={entry.name}
        summary={(categories[entry.category] ?? entry.category) + (entry.recordedOn ? ' · ' + entry.recordedOn : '')}
        select={() => select(entry.id)} selected={item?.id === entry.id}><Tags values={entry.tags} /></Row>)}</ul>}
      detail={item && <>
        <AssetDetailHeader title={item.name} meta={categories[item.category] ?? item.category}>
          <button className="record-button" onClick={() => setDraft(item)}>编辑兴趣</button>
          <button className="record-button record-subtle-danger" onClick={() => setDeleting(item)}>删除兴趣</button>
        </AssetDetailHeader>
        <dl className="asset-meta">
          {item.recordedOn && <div><dt>记录日期</dt><dd>{item.recordedOn}</dd></div>}
          <div><dt>更新</dt><dd>{dateLabel(item.updatedAt)}</dd></div>
        </dl>
        <Tags values={item.tags} />
        <div className="asset-document">
          {item.rating && <><h3>个人评价</h3><p className="record-prose">{item.rating}</p></>}
          {item.notes && <><h3>备注</h3><p className="record-prose">{item.notes}</p></>}
          {!item.rating && !item.notes && <p>尚无评价或备注。</p>}
        </div>
      </>}
    />
    {draft !== undefined && <InterestEditor item={draft} categories={categories} close={() => setDraft(undefined)} saved={(id) => {
      select(id); setDraft(undefined); refresh()
    }} />}
    {deleting && <ConfirmDelete title="删除兴趣" close={() => setDeleting(undefined)} confirm={async () => {
      await writeAsset({ kind: 'deleteInterest', id: deleting.id }); setDeleting(undefined); select(undefined); refresh()
    }}>将从本地数据库删除「{deleting.name}」。</ConfirmDelete>}
  </div>
}


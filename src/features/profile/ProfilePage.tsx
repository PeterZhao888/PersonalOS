import { Plus, UserRound } from 'lucide-react'
import { useState } from 'react'
import { EmptyState, PanelTitle } from '../../components/Panel'
import { ConfirmDelete, Field, RecordEditor, RecordHeader, ResourceNotice } from '../../components/RecordEditor'
import { inDesktop } from '../../lib/desktop'
import { usePersonalData, usePersonalResource } from '../../lib/personal-data'
import type { Profile, ProfileItem } from '../../lib/personal'

const sections: Record<string, string> = {
  education: '教育背景', research: '研究方向', career: '职业方向', languages: '语言能力', custom: '自定义字段',
}
const sensitivity: Record<string, string> = { ordinary: '普通', private: '私人', high: '高敏感' }
type DraftItem = ProfileItem & { key: string }

function ProfileEditor({ profile, close }: { profile: Profile | null; close: () => void }) {
  const { write } = usePersonalData()
  const [name, setName] = useState(profile?.displayName ?? '')
  const [bio, setBio] = useState(profile?.bio ?? '')
  const [items, setItems] = useState<DraftItem[]>(() =>
    (profile?.items ?? []).map((item) => ({ ...item, key: item.id ?? crypto.randomUUID() })),
  )
  const [removed, setRemoved] = useState<string[]>([])
  const [remove, setRemove] = useState<DraftItem | null>(null)
  function update(key: string, patch: Partial<ProfileItem>) {
    setItems((current) => current.map((item) => item.key === key ? { ...item, ...patch } : item))
  }
  return <>
    <RecordEditor title={profile ? '编辑档案' : '新建档案'} close={close} action="保存档案" save={async () => {
      await write({ kind: 'saveProfile', id: profile?.id ?? null, input: {
        displayName: name, bio: bio || null, items: items.map(({ id, section, label, value, sensitivity }) => ({ id, section, label, value, sensitivity })),
        removedItemIds: removed,
      } })
      close()
    }}>
      <Field label="显示名称" wide><input value={name} onChange={(event) => setName(event.target.value)} maxLength={80} required autoFocus /></Field>
      <Field label="个人简介" wide><textarea value={bio} onChange={(event) => setBio(event.target.value)} rows={4} maxLength={40_000} /></Field>
      <div className="field-wide form-section-heading"><h3>档案字段</h3>
        <button className="record-button" type="button" disabled={items.length >= 200} onClick={() => setItems((current) => [
          ...current, { key: crypto.randomUUID(), id: null, section: 'custom', label: '', value: '', sensitivity: 'ordinary' },
        ])}><Plus size={16} />添加字段</button>
      </div>
      {items.map((item) => <div className="field-wide field-card" key={item.key}>
        <Field label="字段分组"><select value={item.section} onChange={(event) => update(item.key, { section: event.target.value })}>
          {!Object.hasOwn(sections, item.section) && <option value={item.section}>{item.section}</option>}
          {Object.entries(sections).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select></Field>
        <Field label="字段名称"><input value={item.label} required maxLength={80} onChange={(event) => update(item.key, { label: event.target.value })} /></Field>
        <Field label="字段内容" wide><textarea rows={2} value={item.value} required onChange={(event) => update(item.key, { value: event.target.value })} /></Field>
        <Field label="敏感级别"><select value={item.sensitivity} onChange={(event) => update(item.key, { sensitivity: event.target.value })}>
          {Object.entries(sensitivity).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select></Field>
        <button className="record-button record-subtle-danger field-card-remove" type="button" onClick={() => {
          if (item.id) setRemove(item)
          else setItems((current) => current.filter(({ key }) => key !== item.key))
        }}>移除字段</button>
      </div>)}
    </RecordEditor>
    {remove && <ConfirmDelete title="移除档案字段" close={() => setRemove(null)} confirm={async () => {
      if (remove.id) setRemoved((current) => [...current, remove.id!])
      setItems((current) => current.filter(({ key }) => key !== remove.key))
      setRemove(null)
    }}>保存档案时将删除字段「{remove.label}」。</ConfirmDelete>}
  </>
}

export function ProfilePage() {
  const { revision, write } = usePersonalData()
  const { data: profile, loading, error } = usePersonalResource('profile', revision)
  const [editing, setEditing] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const groups = new Map<string, ProfileItem[]>()
  for (const item of profile?.items ?? []) {
    const group = groups.get(item.section)
    if (group) group.push(item)
    else groups.set(item.section, [item])
  }
  return <div className="page-frame">
    <RecordHeader title="个人档案" section="PROFILE" detail="个人背景、研究方向与语言能力。">
      {inDesktop && <button className="record-button record-primary" disabled={loading || !!error} onClick={() => setEditing(true)}>
        {profile ? '编辑档案' : '新建档案'}
      </button>}
    </RecordHeader>
    <ResourceNotice loading={loading} error={error} />
    <section className="panel standalone-panel">
      <PanelTitle title="个人信息" icon={UserRound}>
        {profile && <button className="record-button record-subtle-danger" onClick={() => setDeleting(true)}>删除档案</button>}
      </PanelTitle>
      {profile ? <div className="record-content">
        <h3>{profile.displayName}</h3>{profile.bio && <p className="record-prose">{profile.bio}</p>}
      </div> : !loading && !error && <EmptyState icon={UserRound} title="暂无个人档案" detail={inDesktop ? '新建档案后可添加自定义字段。' : '在桌面端编辑本机档案。'} />}
    </section>
    {[...groups].map(([section, items]) => <section className="panel standalone-panel" key={section}>
      <PanelTitle title={Object.hasOwn(sections, section) ? sections[section] : section} icon={UserRound} />
      <dl className="profile-values">
        {items.map((item) => <div key={item.id}><dt>{item.label}{item.sensitivity !== 'ordinary' && <small>{sensitivity[item.sensitivity]}</small>}</dt><dd>{item.value}</dd></div>)}
      </dl>
    </section>)}
    {editing && <ProfileEditor profile={profile ?? null} close={() => setEditing(false)} />}
    {deleting && profile && <ConfirmDelete title="删除个人档案" close={() => setDeleting(false)} confirm={async () => {
      await write({ kind: 'deleteProfile', id: profile.id })
      setDeleting(false)
    }}>个人简介和所有档案字段将一并删除。</ConfirmDelete>}
  </div>
}

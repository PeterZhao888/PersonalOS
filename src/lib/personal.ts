import { invoke } from '@tauri-apps/api/core'

export const displayScales = [90, 100, 110, 125, 150] as const
export type DisplayScale = typeof displayScales[number]
export type DatePrecision = 'day' | 'month' | 'year' | 'unknown'
export type Dated = { dateStart: string | null; dateEnd: string | null; datePrecision: DatePrecision }

export type ProfileItem = { id: string | null; section: string; label: string; value: string; sensitivity: string }
export type Profile = { id: string; displayName: string; bio: string | null; items: ProfileItem[] }
export type ProfileInput = Omit<Profile, 'id'> & { removedItemIds: string[] }

export const projectCategories = { research: '科研', learning: '学习', personal: '个人', open_source: '开源', other: '其他' }
export const projectStatuses = { planned: '计划中', active: '进行中', paused: '已暂停', completed: '已完成', archived: '已归档' }
export type Project = {
  id: string; title: string; category: keyof typeof projectCategories; status: keyof typeof projectStatuses;
  summary: string | null; startedOn: string | null
}
export type ProjectInput = Omit<Project, 'id'> & { localPath: string | null; externalUrl: string | null; bodyMarkdown: string }
export type LogInput = { date: string; kind: string; content: string }
export type MilestoneInput = { title: string; status: 'pending' | 'completed'; dueOn: string | null }
export type ProjectLog = LogInput & { id: string }
export type Milestone = MilestoneInput & { id: string; completedOn: string | null }
export type ProjectDetail = ProjectInput & { id: string; logs: ProjectLog[]; milestones: Milestone[] }

export const eventCategories = { education: '教育', research: '科研', travel: '旅行', career: '职业', achievement: '成就', personal: '生活', other: '其他' }
export type EventInput = Dated & {
  title: string; category: keyof typeof eventCategories; status: 'occurred' | 'planned'; description: string | null;
  projectIds: string[]; placeIds: string[]
}
export type TimelineEvent = EventInput & { id: string }

export type PlaceInput = { city: string; countryCode: string; countryName: string; latitude: number; longitude: number }
export type Place = PlaceInput & { id: string }
export type VisitInput = Dated & { status: 'visited' | 'planned' | 'remote'; purpose: string | null; notes: string | null }
export type Visit = VisitInput & { id: string; placeId: string }
export type PlaceEvent = { id: string; placeId: string; title: string; dateStart: string | null; status: TimelineEvent['status'] }
export type Travel = { places: Place[]; visits: Visit[]; events: PlaceEvent[] }

export type PersonalData = {
  profile: Profile | null
  projects: Project[]
  project: ProjectDetail
  timeline: TimelineEvent[]
  travel: Travel
  displayScale: DisplayScale
}
export type ResourceKind = keyof PersonalData
export type PersonalChange =
  | { kind: 'saveProfile'; id: string | null; input: ProfileInput }
  | { kind: 'deleteProfile'; id: string }
  | { kind: 'saveProject'; id: string | null; input: ProjectInput }
  | { kind: 'archiveProject' | 'deleteProject'; id: string }
  | { kind: 'saveLog'; id: string | null; projectId: string; input: LogInput }
  | { kind: 'deleteLog'; id: string; projectId: string }
  | { kind: 'saveMilestone'; id: string | null; projectId: string; input: MilestoneInput }
  | { kind: 'deleteMilestone'; id: string; projectId: string }
  | { kind: 'saveEvent'; id: string | null; input: EventInput }
  | { kind: 'deleteEvent'; id: string }
  | { kind: 'savePlace'; id: string | null; input: PlaceInput }
  | { kind: 'deletePlace'; id: string }
  | { kind: 'saveVisit'; id: string | null; placeId: string; input: VisitInput }
  | { kind: 'deleteVisit'; id: string; placeId: string }

export async function personalRead<K extends ResourceKind>(kind: K, id?: string): Promise<PersonalData[K]> {
  const result = await invoke<{ kind: K; data: PersonalData[K] }>('personal_read', { request: { kind, id } })
  return result.data
}

export function personalWrite(change: PersonalChange): Promise<string> {
  return invoke<string>('personal_write', { change })
}

export function setDisplayScale(percent: DisplayScale): Promise<void> {
  return invoke<void>('set_display_scale', { percent })
}

export function errorText(reason: unknown) {
  return typeof reason === 'string' ? reason : reason instanceof Error ? reason.message : '操作暂时无法完成。'
}

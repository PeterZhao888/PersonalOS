import { invoke } from '@tauri-apps/api/core'

export const memoryCategories: Record<string, string> = {
  personal_background: '个人背景', education: '教育经历', research: '科研方向',
  projects: '项目经历', career: '职业规划', preferences: '个人偏好',
  interests: '兴趣爱好', goals: '长期目标', ai_instructions: 'AI 交互指令', other: '其他',
}
export const memoryStates: Record<string, string> = { draft: '待确认', confirmed: '已确认', superseded: '已替代', archived: '已归档' }
export const sensitivities: Record<string, string> = { ordinary: '普通', private: '私人', high: '高敏感' }
export const noteCategories: Record<string, string> = { research: '科研', reference: '资料', learning: '学习', projects: '项目', personal: '个人', other: '其他' }
export const goalCategories: Record<string, string> = { academic: '学业', research: '科研', career: '职业', personal: '个人', other: '其他' }
export const goalStates: Record<string, string> = { planned: '未开始', active: '进行中', completed: '已完成', paused: '已暂停', archived: '已归档' }
export const horizons: Record<string, string> = { short: '短期', medium: '中期', long: '长期' }
export const interestCategories: Record<string, string> = {
  'Movies & TV': '影视', Books: '图书', Sports: '运动', Travel: '旅行', Technology: '科技', Finance: '金融', Other: '其他',
}
export const scopes = {
  profile: '个人档案', education: '教育经历', research: '科研方向', projects: '项目详情',
  timeline: '人生时间线', travel: '旅行足迹', interests: '兴趣爱好', goals: '长期目标',
  aiInstructions: 'AI 交互指令', memories: '已确认记忆', knowledge: '指定知识文档',
}
export type Scope = keyof typeof scopes
export type Template = 'general' | 'research' | 'project'

export type MemoryInput = { title: string; content: string; category: string; tags: string[]; source: string; status: string; sensitivity: string; projectId: string | null }
export type Memory = MemoryInput & { id: string; createdAt: string; updatedAt: string; supersedesId: string | null }
export type ImportEntry = { input: MemoryInput; importId: string | null }
export type ImportDecision = ImportEntry & { replaceId?: string; keepConflict?: boolean }
export type ImportCheck = { duplicate: boolean; conflicts: { id: string; title: string; status: string }[]; batchConflict: boolean }
export type ImportResult = { inserted: number; duplicates: number }
export type Attachment = { id: string; name: string; size: number }
export type NoteInput = { title: string; markdown: string; category: string; tags: string[]; projectId: string | null; sensitivity: string }
export type Note = NoteInput & { id: string; updatedAt: string; attachments: Attachment[] }
export type GoalMilestone = { id: string | null; title: string; dueOn: string | null; completed: boolean }
export type GoalInput = { title: string; category: string; horizon: string; status: string; startedOn: string | null; dueOn: string | null; notes: string; projectId: string | null; progress: number | null; milestones: GoalMilestone[] }
export type Goal = GoalInput & { id: string; updatedAt: string }
export type InterestInput = { name: string; category: string; notes: string; rating: string; recordedOn: string | null; tags: string[] }
export type Interest = InterestInput & { id: string; updatedAt: string }
export type ProjectFile = { id: string; label: string; path: string }
export type ProjectAssets = { files: ProjectFile[]; notes: Note[] }
export type SearchHit = { page: 'memory' | 'knowledge' | 'goals' | 'interests' | 'projects' | 'timeline'; id: string; title: string }
export type ContextOptions = {
  template: Template; scopes: Scope[]; category: string | null; tag: string | null; projectId: string | null;
  updatedSince: string | null; noteIds: string[]; includeHigh: boolean
}
export type ContextFiles = { markdown: string; json: string; count: number }

export type AssetQueries = {
  memories: [void, Memory[]]; notes: [void, Note[]]; goals: [void, Goal[]]; interests: [void, Interest[]]
  search: [{ query: string }, SearchHit[]]
  importCheck: [{ entries: ImportEntry[] }, ImportCheck[]]
  projectAssets: [{ projectId: string }, ProjectAssets]
  context: [{ options: ContextOptions }, ContextFiles]
}

type ListKind = 'memories' | 'notes' | 'goals' | 'interests'
export function readAsset<K extends ListKind>(kind: K): Promise<AssetQueries[K][1]>
export function readAsset<K extends Exclude<keyof AssetQueries, ListKind>>(kind: K, options: AssetQueries[K][0]): Promise<AssetQueries[K][1]>
export async function readAsset(kind: keyof AssetQueries, options?: object): Promise<AssetQueries[keyof AssetQueries][1]> {
  const result = await invoke<{ data: AssetQueries[keyof AssetQueries][1] }>('asset_read', { request: { kind, ...options } })
  return result.data
}

export type AssetChange =
  | { kind: 'saveMemory'; id: string | null; input: MemoryInput; replaceId?: string }
  | { kind: 'memoryBatch'; ids: string[]; operation: 'confirm' | 'archive' | 'delete' }
  | { kind: 'importMemories'; entries: ImportDecision[] }
  | { kind: 'saveNote'; id: string | null; input: NoteInput }
  | { kind: 'deleteNote'; id: string }
  | { kind: 'linkNote'; id: string; projectId: string | null }
  | { kind: 'deleteAttachment'; noteId: string; id: string }
  | { kind: 'saveGoal'; id: string | null; input: GoalInput }
  | { kind: 'deleteGoal'; id: string }
  | { kind: 'saveInterest'; id: string | null; input: InterestInput }
  | { kind: 'deleteInterest'; id: string }
  | { kind: 'saveProjectFile'; id: string | null; projectId: string; label: string; path: string }
  | { kind: 'deleteProjectFile'; projectId: string; id: string }

export function writeAsset(change: Exclude<AssetChange, { kind: 'importMemories' }>): Promise<string>
export function writeAsset(change: Extract<AssetChange, { kind: 'importMemories' }>): Promise<ImportResult>
export function writeAsset(change: AssetChange): Promise<string | ImportResult> {
  return invoke('asset_write', { change })
}

export function openProjectTarget(projectId: string, target: 'folder' | 'link' | { file: { id: string } }) {
  return invoke<void>('open_project_target', { projectId, target })
}

export function chooseAttachment(noteId: string) {
  return invoke<boolean>('choose_note_attachment', { noteId })
}

type FileRequest = { kind: 'contextMarkdown' | 'contextJson' | 'note'; text: string } | { kind: 'attachment'; noteId: string; id: string }
export function saveAssetFile(request: FileRequest) {
  return invoke<boolean>('save_asset_file', { request })
}

export type BackupItem = { name: string; folderId: string; createdAt: string; bytes: number; directory: string }
export type BackupOverview = { directory: string; defaultDirectory: string; daily: boolean; lastDaily: string | null; dailyError: boolean; history: BackupItem[] }
export type BackupPreview = { token: string; name: string; bytes: number; counts: Record<string, number>;
  manifest: { appVersion: string; schemaVersion: number; createdAt: string; files: Record<string, { bytes: number; sha256: string }> }
}
type BackupSetting = { kind: 'overview' | 'chooseDirectory' | 'resetDirectory' } | { kind: 'daily'; enabled: boolean }
type BackupInspect = { kind: 'previewFile' } | { kind: 'previewHistory'; name: string; folderId: string }
type BackupAction = { kind: 'create' | 'exportData' | 'cancelPreview' } | { kind: 'restore'; token: string }
export function backupRequest(request: BackupSetting): Promise<BackupOverview>
export function backupRequest(request: BackupInspect): Promise<BackupPreview | null>
export function backupRequest(request: BackupAction): Promise<string | null>
export async function backupRequest(request: BackupSetting | BackupInspect | BackupAction) {
  const response = await invoke<{ data?: BackupOverview | BackupPreview | string | null }>('asset_backup', { request })
  return response.data ?? null
}


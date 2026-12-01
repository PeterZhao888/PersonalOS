import { invoke, isTauri } from '@tauri-apps/api/core'

export type RecordItem = { id: string; title: string; detail: string | null }
export type ProjectItem = RecordItem & { category: string; status: string }
export type Profile = { displayName: string; bio: string | null }

export interface Workspace {
  profile: Profile | null
  counts: { projects: number; visitedCities: number; visitedCountries: number; visitCount: number; memories: number }
  projects: ProjectItem[]
  projectStatuses: { status: string; count: number }[]
  events: RecordItem[]
  memories: RecordItem[]
  goals: RecordItem[]
  dataDirectory: string
}

export const inDesktop = isTauri()

export function loadWorkspace(): Promise<Workspace> {
  return invoke<Workspace>('workspace_summary')
}

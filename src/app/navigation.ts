import {
  BookOpen, BrainCircuit, BriefcaseBusiness, Compass, FileOutput, Globe2, History,
  LayoutDashboard, Settings2, Sparkles, Target, UserRound,
} from 'lucide-react'

export const navigation = [
  { id: 'overview', label: 'Overview', title: '个人概览', icon: LayoutDashboard },
  { id: 'profile', label: 'Profile', title: '个人档案', icon: UserRound },
  { id: 'timeline', label: 'Timeline', title: '人生时间线', icon: History },
  { id: 'projects', label: 'Projects', title: '项目', icon: BriefcaseBusiness },
  { id: 'places', label: 'Places', title: '地点与足迹', icon: Compass },
  { id: 'world', label: 'World', title: '全球视窗', icon: Globe2 },
  { id: 'goals', label: 'Goals', title: '目标', icon: Target },
  { id: 'interests', label: 'Interests', title: '兴趣', icon: Sparkles },
  { id: 'memory', label: 'AI Memory', title: 'AI 记忆', icon: BrainCircuit },
  { id: 'knowledge', label: 'Knowledge', title: '知识库', icon: BookOpen },
  { id: 'context', label: 'AI Context', title: '导出 AI 上下文', icon: FileOutput },
  { id: 'settings', label: 'Settings', title: '设置', icon: Settings2 },
] as const

export type Page = typeof navigation[number]['id']

export function currentPage(): Page {
  const path = window.location.hash.slice(1).split('/')[0]
  return navigation.find(({ id }) => id === path)?.id ?? 'overview'
}

export function currentMarket() {
  const [page, instrument] = window.location.hash.slice(1).split('/')
  return page === 'world' && instrument ? instrument : null
}

export function currentContextProject() {
  const [page, project] = window.location.hash.slice(1).split('/')
  return page === 'context' && project ? project : undefined
}

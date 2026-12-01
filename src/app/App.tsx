import { ArrowUpRight, HardDrive, Menu, Search, Settings2, X } from 'lucide-react'
import { LazyMotion, domAnimation, m, MotionConfig } from 'motion/react'
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { CommandPalette } from '../components/CommandPalette'
import { Overview } from '../features/overview/Overview'
import { Settings } from '../features/WorkspacePage'
import { buildFootprints } from '../features/places/footprints'
import { MarketWatch } from '../features/world/MarketWatch'
import { World } from '../features/world/World'
import { WorldClock } from '../features/world/WorldClock'
import { MarketProvider } from '../features/world/market-data'
import { inDesktop, loadWorkspace, type Workspace } from '../lib/desktop'
import { useAppearance } from '../lib/preferences'
import { personalWrite, type PersonalChange } from '../lib/personal'
import { emptyTravel, PersonalDataContext, usePersonalResource } from '../lib/personal-data'
import { currentContextProject, currentMarket, currentPage, navigation, type Page } from './navigation'

const MemoryPage = lazy(() => import('../features/assets/MemoryPage'))
const KnowledgePage = lazy(() => import('../features/assets/KnowledgePage'))
const GoalsPage = lazy(() => import('../features/assets/GoalsPage'))
const InterestsPage = lazy(() => import('../features/assets/InterestsPage'))
const ContextPage = lazy(() => import('../features/assets/ContextPage'))
const Earth = lazy(() => import('../features/places/Earth'))
const ProfilePage = lazy(() => import('../features/profile/ProfilePage').then((module) => ({ default: module.ProfilePage })))
const ProjectsPage = lazy(() => import('../features/projects/ProjectsPage').then((module) => ({ default: module.ProjectsPage })))
const TimelinePage = lazy(() => import('../features/timeline/TimelinePage').then((module) => ({ default: module.TimelinePage })))
const PlacesRecords = lazy(() => import('../features/places/PlacesRecords').then((module) => ({ default: module.PlacesRecords })))

function Bar({ openSearch, menuOpen, toggleMenu }: { openSearch: () => void; menuOpen: boolean; toggleMenu: () => void }) {
  return <header className="topbar">
    <button className="icon-button mobile-toggle" aria-label={menuOpen ? '关闭导航' : '打开导航'}
      aria-expanded={menuOpen} aria-controls="main-navigation" onClick={toggleMenu}>{menuOpen ? <X size={20} /> : <Menu size={20} />}</button>
    <a href="#overview" className="brand" aria-label="PersonalOS 首页">
      <img src="/mark.svg" width="33" height="33" alt="" /><span>Personal<span>OS</span></span>
    </a>
    <button className="search-trigger" aria-label="快速跳转" onClick={openSearch}><Search size={16} /><span>快速跳转</span><kbd>Ctrl K</kbd></button>
    <div className="topbar-right">
      <span className="local-status"><span className="status-dot green" />本地运行</span>
      <a className="icon-button settings-link" href="#settings" aria-label="打开设置"><Settings2 size={17} /></a>
    </div>
  </header>
}

function Sidebar({ page, open, loaded, failed, close }: { page: Page; open: boolean; loaded: boolean; failed: boolean; close: () => void }) {
  return <aside className={`sidebar ${open ? 'sidebar-open' : ''}`} id="main-navigation">
    <nav aria-label="主导航">
      {navigation.map(({ id, label, title, icon: Icon }) => <div key={id}>
        {id === 'overview' && <p className="nav-group">工作区</p>}
        {id === 'goals' && <p className="nav-group">计划与知识</p>}
        {id === 'settings' && <div className="nav-divider" />}
        <a className="nav-link" href={`#${id}`} aria-current={page === id ? 'page' : undefined}
          title={title} aria-label={label} onClick={close}><Icon size={17} aria-hidden="true" /><span>{label}</span></a>
      </div>)}
    </nav>
    <a className="workspace-link" href="#settings" onClick={close} aria-label="本地工作区设置">
      <span className="workspace-icon"><HardDrive size={17} /></span>
      <span><strong>本地工作区</strong><small>{failed ? '存储不可用' : inDesktop ? loaded ? 'SQLite 已就绪' : '正在读取' : '浏览器预览'}</small></span>
      <ArrowUpRight size={13} />
    </a>
  </aside>
}

function EarthLoading() {
  return <div className="earth-suspense panel" role="status">正在加载地球仪…</div>
}

export function App() {
  const [page, setPage] = useState(currentPage)
  const [marketSelection, setMarketSelection] = useState(currentMarket)
  const [contextProject, setContextProject] = useState(currentContextProject)
  const [search, setSearch] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [demo, setDemo] = useState(false)
  const [workspace, setWorkspace] = useState<Workspace | null>(null)
  const [failed, setFailed] = useState(false)
  const [revision, setRevision] = useState(0)
  const [travelRevision, setTravelRevision] = useState(0)
  const [placeSelection, setPlaceSelection] = useState<string | null>(null)
  const content = useRef<HTMLElement>(null)
  const { animation, updateAnimation } = useAppearance()
  const toggleDemo = () => setDemo((visible) => !visible)
  const travelResource = usePersonalResource('travel', travelRevision)
  const travel = travelResource.data ?? emptyTravel
  const footprints = useMemo(() => buildFootprints(travel), [travel])
  const write = useCallback(async (change: PersonalChange) => {
    const id = await personalWrite(change)
    setRevision((value) => value + 1)
    if (/(Place|Visit|Event)$/.test(change.kind)) setTravelRevision((value) => value + 1)
    return id
  }, [])
  const refresh = useCallback((travelChanged = false) => {
    setRevision((value) => value + 1)
    if (travelChanged) setTravelRevision((value) => value + 1)
  }, [])
  const personal = useMemo(() => ({
    revision, write, refresh, travel, travelReady: !!travelResource.data,
    travelError: travelResource.error ?? null,
  }), [revision, write, refresh, travel, travelResource.data, travelResource.error])

  useEffect(() => {
    const onRoute = () => {
      if (currentPage() === 'world') content.current?.scrollTo(0, 0)
      setPage(currentPage())
      setMarketSelection(currentMarket())
      setContextProject(currentContextProject())
      setMenuOpen(false)
    }
    const shortcuts = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setSearch((visible) => !visible)
      }
      if (event.key === 'Escape') setMenuOpen(false)
    }
    window.addEventListener('hashchange', onRoute)
    window.addEventListener('keydown', shortcuts)
    return () => {
      window.removeEventListener('hashchange', onRoute)
      window.removeEventListener('keydown', shortcuts)
    }
  }, [])

  useEffect(() => {
    if (!inDesktop) return
    let active = true
    loadWorkspace().then((data) => { if (active) { setWorkspace(data); setFailed(false) } }, () => { if (active) setFailed(true) })
    return () => { active = false }
  }, [revision])

  const managePlaces = (id?: string) => {
    if (id) setPlaceSelection(id)
    const section = document.getElementById('place-records')
    section?.focus({ preventScroll: true })
    section?.scrollIntoView({ block: 'start' })
  }

  const earth = (immersive = false) => <Suspense fallback={<EarthLoading />}>
    <Earth immersive={immersive} animation={animation} demo={demo} toggleDemo={toggleDemo}
      footprints={footprints} manage={immersive && inDesktop ? managePlaces : undefined} />
  </Suspense>
  const jump = (page: Page, id?: string) => {
    window.location.hash = id ? page + '/' + id : page
    setSearch(false)
  }

  return <MarketProvider><PersonalDataContext.Provider value={personal}><MotionConfig reducedMotion={animation ? 'user' : 'always'}><LazyMotion features={domAnimation}>
    <div className="app-shell" data-animation={animation}>
      <a className="skip-link" href="#main-content" onClick={(event) => { event.preventDefault(); content.current?.focus() }}>跳到主要内容</a>
      <Bar openSearch={() => setSearch(true)} menuOpen={menuOpen} toggleMenu={() => setMenuOpen(!menuOpen)} />
      <div className={`app-body ${page === 'overview' ? 'app-overview' : ''}`}>
        <Sidebar page={page} open={menuOpen} loaded={!!workspace} failed={failed} close={() => setMenuOpen(false)} />
        {menuOpen && <button className="menu-backdrop" aria-label="收起导航" onClick={() => setMenuOpen(false)} />}
        <main className={`main-pane ${page === 'places' ? 'places-pane' : ''}`} key={page} id="main-content" tabIndex={-1} ref={content}>
          <m.div className="route-view" initial={animation ? { opacity: 0, y: 4 } : false} animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}>
            <Suspense fallback={<p className="section-loading" role="status">正在打开页面…</p>}>
              {page === 'overview' ? <Overview workspace={workspace} failed={failed} />
                : page === 'places' ? <div className="places-view">{earth(true)}
                  {inDesktop && <PlacesRecords footprints={footprints} selected={placeSelection} select={setPlaceSelection} />}
                </div>
                : page === 'world' ? <World selected={marketSelection} />
                : page === 'settings' ? <Settings animation={animation} updateAnimation={updateAnimation} workspace={workspace} failed={failed} />
                : page === 'profile' ? <ProfilePage />
                : page === 'projects' ? <ProjectsPage workspace={workspace} />
                : page === 'timeline' ? <TimelinePage />
                : page === 'memory' ? <MemoryPage />
                : page === 'knowledge' ? <KnowledgePage />
                : page === 'goals' ? <GoalsPage />
                : page === 'interests' ? <InterestsPage />
                : <ContextPage key={contextProject ?? "general"} />}
            </Suspense>
          </m.div>
        </main>
        {page === 'overview' && <aside className="world-rail" aria-label="全球信息"><div className="world-rail-inner">
          {earth()}
          <WorldClock />
          <MarketWatch />
        </div></aside>}
      </div>
      {search && <CommandPalette close={() => setSearch(false)} navigate={jump} />}
    </div>
  </LazyMotion></MotionConfig></PersonalDataContext.Provider></MarketProvider>
}

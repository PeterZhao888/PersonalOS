import {
  ArrowDownRight, ArrowUpRight, CircleHelp, Compass, Crosshair, FlaskConical, Globe2,
  Layers3, MapPin, Maximize2, Minimize2, Minus, Pause, Play, Plus, X,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { demoPlaces } from '../../../fixtures/demo-places'
import { PanelTitle } from '../../components/Panel'
import { createEarthScene, type EarthScene } from './earth-scene'
import { CityDetails, CountryDetails } from './FootprintDetails'
import type { buildFootprints } from './footprints'

const movementKeys = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', '+', '=', '-'])
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

type Selection = { kind: 'demo' | 'city' | 'country'; id: string }
type Marker = { id: string; name: string; lat: number; lng: number; style: 'demo' | 'visited' | 'planned' }

export default function Earth({ immersive = false, animation, demo, toggleDemo, footprints, manage }: {
  immersive?: boolean; animation: boolean; demo: boolean; toggleDemo: () => void
  footprints: ReturnType<typeof buildFootprints>; manage?: (id?: string) => void
}) {
  const host = useRef<HTMLDivElement>(null)
  const globe = useRef<EarthScene>(null)
  const markers = useRef(new Map<string, HTMLButtonElement>())
  const layout = useRef<HTMLElement>(null)
  const pointerDown = useRef<{ x: number; y: number } | null>(null)
  const [status, setStatus] = useState<'loading' | 'ready' | 'fallback'>('loading')
  const [paused, setPaused] = useState(false)
  const [reduced, setReduced] = useState(reducedMotion)
  const [borders, setBorders] = useState(true)
  const [showVisited, setShowVisited] = useState(true)
  const [showPlanned, setShowPlanned] = useState(false)
  const [focused, setFocused] = useState(false)
  const [selected, setSelected] = useState<Selection | null>(null)
  const [fullscreen, setFullscreen] = useState(false)
  const [fullscreenError, setFullscreenError] = useState(false)
  const rotating = animation && !reduced && !paused && !focused
  const points = useMemo<Marker[]>(() => {
    if (demo) return demoPlaces.map(({ id, name, lat, lng }) => ({ id, name, lat, lng, style: 'demo' }))
    return [...footprints.cities.values()].flatMap(({ place, actual, planned }) => {
      const style = showVisited && actual ? 'visited' : showPlanned && planned ? 'planned' : null
      return style ? [{ id: place.id, name: place.city, lat: place.latitude, lng: place.longitude, style }] : []
    })
  }, [demo, footprints, showVisited, showPlanned])
  const demoPlace = demo && selected?.kind === 'demo' ? demoPlaces.find(({ id }) => id === selected.id) : undefined
  const selectedCity = !demo && selected?.kind === 'city' ? footprints.cities.get(selected.id) : undefined
  const selectedCountry = !demo && selected?.kind === 'country' ? footprints.countries.get(selected.id) : undefined
  const selectCity = (id: string) => {
    const city = footprints.cities.get(id)
    setSelected({ kind: 'city', id })
    setPaused(true)
    if (city) globe.current?.focus({ lat: city.place.latitude, lng: city.place.longitude })
  }

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    const change = () => setReduced(media.matches)
    media.addEventListener('change', change)
    return () => media.removeEventListener('change', change)
  }, [])

  useEffect(() => {
    const element = host.current
    if (!element) return
    const controller = new AbortController()
    createEarthScene(element, controller.signal, immersive).then((scene) => {
      if (controller.signal.aborted) { scene.dispose(); return }
      globe.current = scene
      setStatus('ready')
    }).catch(() => {
      if (!controller.signal.aborted) setStatus('fallback')
    })
    const lost = (event: Event) => { if (element.contains(event.target as Node)) setStatus('fallback') }
    element.addEventListener('webglcontextlost', lost, true)
    return () => {
      controller.abort()
      element.removeEventListener('webglcontextlost', lost, true)
      globe.current?.dispose()
      globe.current = null
    }
  }, [immersive])

  useEffect(() => {
    if (status === 'ready') globe.current?.setOptions(rotating, borders)
    if (status === 'fallback') { globe.current?.dispose(); globe.current = null }
  }, [status, rotating, borders])

  useEffect(() => {
    if (status !== 'ready') return
    const mounted = points.flatMap((place) => {
      const element = markers.current.get(place.id)
      return element ? [{ place, element }] : []
    })
    globe.current?.setMarkers(mounted)
  }, [points, status])

  useEffect(() => {
    if (status === 'ready') {
      globe.current?.setVisitedCountries(new Set(!demo && showVisited ? footprints.countries.keys() : []))
    }
  }, [status, demo, showVisited, footprints.countries])

  useEffect(() => {
    const change = () => setFullscreen(document.fullscreenElement === layout.current)
    document.addEventListener('fullscreenchange', change)
    return () => document.removeEventListener('fullscreenchange', change)
  }, [])

  const selectMarker = (place: Marker, focus: boolean) => {
    setSelected({ kind: place.style === 'demo' ? 'demo' : 'city', id: place.id })
    setPaused(true)
    if (focus) globe.current?.focus(place)
  }

  async function toggleFullscreen() {
    setFullscreenError(false)
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await layout.current?.requestFullscreen()
    } catch {
      setFullscreenError(true)
    }
  }

  return <section ref={layout} className={`earth-panel ${immersive ? 'earth-immersive' : 'panel'}`} aria-label="3D 地球仪">
    {!immersive && <PanelTitle icon={Globe2} title="3D Earth" action={{ page: 'places', label: '打开地球仪' }} />}
    <div className="earth-stage" data-earth-status={status}>
      {immersive && <div className="places-heading page-heading">
        <span className="page-kicker">PLACES</span><h1>地点与足迹</h1>
      </div>}
      <div className="earth-stars" aria-hidden="true" />
      <div className="earth-viewport" ref={host} data-testid="earth-canvas"
        tabIndex={status === 'ready' ? 0 : undefined} role="group"
        aria-label="地球视角，方向键旋转，加号和减号缩放"
        onFocus={(event) => { if (event.target.matches(':focus-visible')) setFocused(true) }}
        onBlur={() => setFocused(false)}
        onPointerDown={(event) => { pointerDown.current = event.button === 0 ? { x: event.clientX, y: event.clientY } : null }}
        onPointerCancel={() => { pointerDown.current = null }}
        onPointerUp={(event) => {
          const start = pointerDown.current
          pointerDown.current = null
          if (!start || demo || !showVisited || Math.hypot(start.x - event.clientX, start.y - event.clientY) > 5) return
          const code = globe.current?.countryAt(event.clientX, event.clientY)
          if (code && footprints.countries.has(code)) {
            setSelected({ kind: 'country', id: code })
            setPaused(true)
          }
        }}
        onKeyDown={(event) => {
          if (!movementKeys.has(event.key) || status !== 'ready') return
          event.preventDefault()
          globe.current?.move(event.key)
        }}
      />
      <div className="earth-markers">
        {status === 'ready' && points.map((place) => <button type="button" key={place.id}
          ref={(element) => { if (element) markers.current.set(place.id, element); else markers.current.delete(place.id) }}
          hidden className={`city-marker marker-${place.style}`} data-marker={place.id} title={place.name}
          aria-label={`${place.style === 'demo' ? 'DEMO' : place.style === 'visited' ? '到访城市' : '计划城市'} ${place.name}`}
          aria-pressed={selected?.id === place.id} onClick={() => selectMarker(place, false)}>
          <span aria-hidden="true" />
        </button>)}
      </div>
      <div className="earth-overlay">
        <div className="earth-topline">
          <span className="earth-caption mono"><Compass size={14} aria-hidden="true" />WGS 84</span>
          <button className="demo-button" aria-pressed={demo} onClick={() => { setSelected(null); toggleDemo() }}
            aria-label={demo ? '关闭 DEMO 城市' : '显示 DEMO 城市'} title={demo ? '关闭演示城市' : '显示演示城市'}>
            <FlaskConical size={13} />DEMO
          </button>
        </div>
        <div className="earth-controls" aria-label="地球控制">
          {animation && !reduced && <button className="icon-button" disabled={status !== 'ready'}
            aria-label={paused ? '恢复自转' : '暂停自转'} title={paused ? '恢复自转' : '暂停自转'}
            onClick={() => setPaused(!paused)}>{paused ? <Play size={15} /> : <Pause size={15} />}</button>}
          <button className="icon-button" disabled={status !== 'ready'} aria-label="恢复默认视角" title="恢复默认视角"
            onClick={() => { setSelected(null); globe.current?.reset() }}><Crosshair size={16} /></button>
          <button className="icon-button" disabled={status !== 'ready'} aria-label="放大地球" title="放大地球"
            onClick={() => globe.current?.move('+')}><Plus size={16} /></button>
          <button className="icon-button" disabled={status !== 'ready'} aria-label="缩小地球" title="缩小地球"
            onClick={() => globe.current?.move('-')}><Minus size={16} /></button>
          {immersive && <button className="icon-button" aria-label={fullscreen ? '退出全屏' : '全屏地球仪'}
            title={fullscreen ? '退出全屏' : '全屏地球仪'} onClick={toggleFullscreen}>
            {fullscreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}</button>}
        </div>
        {status === 'ready' && <span className="earth-hint"><ArrowDownRight size={13} />拖动旋转 · 滚轮缩放</span>}
        {immersive && <span className="earth-credit">NASA/GSFC SVS · Natural Earth</span>}
      </div>
      {status === 'loading' && <p className="earth-message" role="status">正在加载本地地球资源…</p>}
      {status === 'fallback' && <div className="earth-message earth-fallback" role="status">
        <CircleHelp size={22} /><strong>3D 地球暂不可用</strong><span>下方地点列表仍可使用。</span>
      </div>}
      {fullscreenError && <p className="full-screen-error" role="status">当前窗口暂时无法切换全屏。</p>}
      {demoPlace && <aside className="place-detail" aria-label="地点详情">
        <div><span className="demo-label">DEMO</span><button className="icon-button" aria-label="关闭地点详情"
          onClick={() => setSelected(null)}><X size={15} /></button></div>
        <h2><MapPin size={17} />{demoPlace.name}</h2>
        <span className="mono">{demoPlace.lat.toFixed(1)}° N · {Math.abs(demoPlace.lng).toFixed(1)}° {demoPlace.lng < 0 ? 'W' : 'E'}</span>
        <p>虚构演示地点。{demoPlace.note}</p>
      </aside>}
      {selectedCity && <CityDetails city={selectedCity} close={() => setSelected(null)} manage={manage && !fullscreen ? () => manage(selectedCity.place.id) : undefined} />}
      {selectedCountry && <CountryDetails country={selectedCountry} close={() => setSelected(null)} select={selectCity} />}
      {immersive && <aside className="earth-layers panel">
        <h2><Layers3 size={16} />地图图层</h2>
        <label><input type="checkbox" checked={borders} disabled={status !== 'ready'}
          onChange={(event) => setBorders(event.target.checked)} />国家边界</label>
        {!demo && <>
          <label><input type="checkbox" checked={showVisited} disabled={status !== 'ready'}
            onChange={(event) => setShowVisited(event.target.checked)} />实际到访</label>
          <label><input type="checkbox" checked={showPlanned} disabled={status !== 'ready'}
            onChange={(event) => setShowPlanned(event.target.checked)} />未来计划</label>
        </>}
      </aside>}
    </div>
    {(immersive || status === 'fallback') && <div className="earth-place-list">
      {demo ? <>
        <span className="demo-label">DEMO</span>
        {points.map((place) => <button key={place.id} onClick={() => selectMarker(place, true)}>
          <MapPin size={14} />{place.name}<ArrowUpRight size={13} />
        </button>)}
      </> : <>
        <span><MapPin size={15} />{footprints.cities.size ? `${footprints.countries.size} 个到访国家或地区` : '暂无地点记录'}</span>
        {footprints.cities.size > 0 && <select aria-label="查看城市" value={selectedCity?.place.id ?? ''} onChange={(event) => {
          if (event.target.value) selectCity(event.target.value)
          else setSelected(null)
        }}>
          <option value="">查看城市</option>
          {[...footprints.cities.values()].map(({ place }) => <option key={place.id} value={place.id}>{place.city} · {place.countryName}</option>)}
        </select>}
        {footprints.countries.size > 0 && <select aria-label="查看到访国家" value={selectedCountry?.code ?? ''} onChange={(event) => {
          setSelected(event.target.value ? { kind: 'country', id: event.target.value } : null)
          setPaused(true)
        }}>
          <option value="">查看到访国家</option>
          {[...footprints.countries.values()].map(({ code, name }) => <option key={code} value={code}>{name}</option>)}
        </select>}
      </>}
      {manage && !fullscreen && <button className="earth-manage" onClick={() => manage()}>管理足迹<ArrowDownRight size={15} /></button>}
    </div>}
  </section>
}

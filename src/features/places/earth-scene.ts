import {
  AdditiveBlending, BackSide, Color, DataTexture, Mesh, NearestFilter, PerspectiveCamera, Raycaster,
  RedFormat, Scene, ShaderMaterial, SphereGeometry, Spherical, SRGBColorSpace, TextureLoader, Vector2, Vector3, WebGLRenderer,
} from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'

type Coordinates = { lat: number; lng: number }

const vertex = `
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vPosition;
  void main() {
    vUv = uv;
    vNormal = normalize(normalMatrix * normal);
    vec4 view = modelViewMatrix * vec4(position, 1.0);
    vPosition = view.xyz;
    gl_Position = projectionMatrix * view;
  }
`

const surface = `
  uniform sampler2D earth;
  uniform sampler2D boundaries;
  uniform sampler2D countryIds;
  uniform sampler2D visitedPalette;
  uniform bool borders;
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vPosition;
  void main() {
    vec3 normal = normalize(vNormal);
    vec3 eye = normalize(-vPosition);
    float facing = max(0.0, dot(normal, eye));
    float light = max(0.0, dot(normal, normalize(vec3(-0.48, 0.63, 0.73))));
    vec3 base = texture2D(earth, vUv).rgb;
    float boundary = borders ? texture2D(boundaries, vUv).r : 0.0;
    vec3 color = base * (0.30 + light * 0.83)
      + vec3(0.022, 0.068, 0.090) * boundary * (0.28 + light * 0.55);
    float region = floor(texture2D(countryIds, vUv).r * 255.0 + 0.5);
    float visited = texture2D(visitedPalette, vec2((region + 0.5) / 256.0, 0.5)).r;
    color = mix(color, color * 0.66 + vec3(0.025, 0.25, 0.33) * (0.44 + light * 0.50), visited * 0.79);
    color += vec3(0.014, 0.085, 0.16) * pow(1.0 - facing, 4.2) * (0.40 + 0.60 * light);
    gl_FragColor = vec4(color, 1.0);
    #include <colorspace_fragment>
  }
`

const air = `
  varying vec3 vNormal;
  varying vec3 vPosition;
  void main() {
    vec3 ray = normalize(vPosition);
    float impact = length(cameraPosition) * length(ray.xy);
    float density = pow(clamp((1.045 - impact) / 0.045, 0.0, 1.0), 2.4);
    float light = mix(0.15, 0.65, smoothstep(-0.71, 0.72, ray.y - 0.45 * ray.x));
    gl_FragColor = vec4(0.20, 0.60, 0.95, density * light);
  }
`

function earthPosition(lat: number, lng: number, radius = 1) {
  const phi = lat * Math.PI / 180
  const theta = lng * Math.PI / 180
  return new Vector3(
    radius * Math.cos(phi) * Math.cos(theta),
    radius * Math.sin(phi),
    -radius * Math.cos(phi) * Math.sin(theta),
  )
}

export async function createEarthScene(host: HTMLDivElement, signal: AbortSignal, immersive: boolean) {
  const loader = new TextureLoader()
  const [surfaceTexture, bordersTexture, countryTexture, catalog] = await Promise.allSettled([
    loader.loadAsync('/globe/earth.webp'), loader.loadAsync('/globe/boundaries.png'),
    loader.loadAsync('/globe/country-ids.png'),
    fetch('/globe/country-index.json', { signal }).then((response) => {
      if (!response.ok) throw new Error('Country index unavailable')
      return response.json() as Promise<(string | null)[]>
    }),
  ])
  if (signal.aborted || surfaceTexture.status === 'rejected' || bordersTexture.status === 'rejected' ||
      countryTexture.status === 'rejected' || catalog.status === 'rejected') {
    for (const texture of [surfaceTexture, bordersTexture, countryTexture]) {
      if (texture.status === 'fulfilled') texture.value.dispose()
    }
    throw new Error('Earth assets unavailable')
  }
  const [earth, borders, countryIds] = [surfaceTexture.value, bordersTexture.value, countryTexture.value]
  const countryCodes = catalog.value
  earth.colorSpace = SRGBColorSpace

  let renderer: WebGLRenderer
  try {
    const canvas = document.createElement('canvas')
    const options = { antialias: true, alpha: true, powerPreference: 'low-power' } as const
    const context = canvas.getContext('webgl2', options) as WebGL2RenderingContext | null
    if (!context) throw new Error('WebGL 2 unavailable')
    renderer = new WebGLRenderer({ canvas, context, ...options })
  } catch (error) {
    earth.dispose()
    borders.dispose()
    countryIds.dispose()
    throw error
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5))
  renderer.setClearColor(new Color('#080e1a'), 0)
  renderer.domElement.setAttribute('aria-hidden', 'true')
  host.appendChild(renderer.domElement)
  const scene = new Scene()
  const camera = new PerspectiveCamera(39, 1, 0.1, 30)
  const defaultDistance = immersive ? 3.95 : 3.51
  const defaultPosition = earthPosition(21, 21, defaultDistance)
  camera.position.copy(defaultPosition)
  const controls = new OrbitControls(camera, renderer.domElement)
  controls.enablePan = false
  controls.enableDamping = true
  controls.dampingFactor = 0.14
  controls.minDistance = 1.70
  controls.maxDistance = 7
  controls.rotateSpeed = 0.63
  controls.zoomSpeed = 0.72
  controls.autoRotateSpeed = 0.42

  const geometry = new SphereGeometry(1, 112, 72)
  countryIds.magFilter = NearestFilter
  countryIds.minFilter = NearestFilter
  countryIds.generateMipmaps = false
  const palette = new Uint8Array(256)
  const visitedPalette = new DataTexture(palette, 256, 1, RedFormat)
  visitedPalette.needsUpdate = true
  const mask = document.createElement('canvas')
  const atlas = countryIds.image as HTMLImageElement
  mask.width = atlas.naturalWidth
  mask.height = atlas.naturalHeight
  const maskContext = mask.getContext('2d', { willReadFrequently: true })
  maskContext?.drawImage(atlas, 0, 0)
  const atlasPixels = maskContext?.getImageData(0, 0, mask.width, mask.height).data
  const raycaster = new Raycaster()
  const pointer = new Vector2()

  const surfaceMaterial = new ShaderMaterial({
    uniforms: { earth: { value: earth }, boundaries: { value: borders }, borders: { value: true },
      countryIds: { value: countryIds }, visitedPalette: { value: visitedPalette } },
    vertexShader: vertex, fragmentShader: surface,
  })
  const airMaterial = new ShaderMaterial({
    vertexShader: vertex, fragmentShader: air, transparent: true, side: BackSide,
    depthWrite: false, blending: AdditiveBlending,
  })
  const atmosphere = new Mesh(geometry, airMaterial)
  atmosphere.scale.setScalar(1.045)
  const world = new Mesh(geometry, surfaceMaterial)
  scene.add(world, atmosphere)

  let width = 1
  let height = 1
  let dirty = true
  let visible = true
  let frame = 0
  let last = 0
  let markers: { position: Vector3; element: HTMLButtonElement }[] = []
  const projected = new Vector3()

  function draw(time: number) {
    frame = 0
    if (!visible || document.hidden) return
    const elapsed = time - last
    if (elapsed >= 31 || last === 0) {
      last = time
      const changed = controls.update(Math.min(elapsed, 50) / 1000)
      if (changed || dirty) {
        dirty = false
        renderer.render(scene, camera)
        host.dataset.view = camera.position.toArray().map((coordinate) => coordinate.toFixed(4)).join(',')
        for (const { position, element } of markers) {
          projected.copy(position).project(camera)
          const front = position.dot(camera.position) > 1.10
          element.hidden = !front || Math.abs(projected.x) > 0.94 || Math.abs(projected.y) > 0.90
          if (!element.hidden) {
            element.style.left = `${((projected.x + 1) * width / 2).toFixed(2)}px`
            element.style.top = `${((1 - projected.y) * height / 2).toFixed(2)}px`
          }
        }
      }
      if (!controls.autoRotate && !changed && !dirty) return
    }
    requestDraw()
  }

  function requestDraw() {
    if (!frame && visible && !document.hidden) frame = requestAnimationFrame(draw)
  }

  function orient(position: Vector3) {
    const rotating = controls.autoRotate
    controls.autoRotate = false
    controls.enableDamping = false
    controls.update()
    camera.position.copy(position)
    controls.update()
    controls.enableDamping = true
    controls.autoRotate = rotating
    wake()
  }

  const resize = new ResizeObserver(([{ contentRect }]) => {
    width = contentRect.width
    height = contentRect.height
    if (!width || !height) return
    camera.aspect = width / height
    camera.zoom = Math.min(1, camera.aspect / 0.90)
    camera.updateProjectionMatrix()
    const ratio = Math.min(window.devicePixelRatio, 1.5)
    if (renderer.getPixelRatio() !== ratio) renderer.setPixelRatio(ratio)
    renderer.setSize(width, height)
    dirty = true
    requestDraw()
  })
  const intersection = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    if (visible) { dirty = true; requestDraw() }
  })
  const wake = () => { dirty = true; requestDraw() }
  resize.observe(host)
  intersection.observe(host)
  controls.addEventListener('change', requestDraw)
  document.addEventListener('visibilitychange', wake)
  requestDraw()

  return {
    setOptions(rotate: boolean, boundaries: boolean) {
      controls.autoRotate = rotate
      surfaceMaterial.uniforms.borders.value = boundaries
      wake()
    },
    setMarkers(next: readonly { place: Coordinates; element: HTMLButtonElement }[]) {
      markers = next.map(({ place, element }) => ({ element, position: earthPosition(place.lat, place.lng, 1.015) }))
      wake()
    },
    setVisitedCountries(codes: ReadonlySet<string>) {
      const painted = new Set<string>()
      countryCodes.forEach((code, index) => {
        const visited = code !== null && codes.has(code)
        palette[index] = visited ? 255 : 0
        if (visited) painted.add(code)
      })
      visitedPalette.needsUpdate = true
      host.dataset.highlightedCountries = [...painted].sort().join(',')
      wake()
    },
    countryAt(clientX: number, clientY: number) {
      if (!atlasPixels) return null
      const rect = renderer.domElement.getBoundingClientRect()
      if (!rect.width || !rect.height) return null
      pointer.set((clientX - rect.left) / rect.width * 2 - 1, 1 - (clientY - rect.top) / rect.height * 2)
      raycaster.setFromCamera(pointer, camera)
      const hit = raycaster.intersectObject(world)[0]?.uv
      if (!hit) return null
      const x = Math.min(mask.width - 1, Math.floor(hit.x * mask.width))
      const y = Math.min(mask.height - 1, Math.floor((1 - hit.y) * mask.height))
      return countryCodes[atlasPixels[(y * mask.width + x) * 4]] ?? null
    },
    reset() { orient(defaultPosition) },
    focus(place: Coordinates) {
      orient(earthPosition(place.lat, place.lng, camera.position.length()))
    },
    move(key: string) {
      const orbit = new Spherical().setFromVector3(camera.position)
      if (key === 'ArrowLeft') orbit.theta -= 0.14
      if (key === 'ArrowRight') orbit.theta += 0.14
      if (key === 'ArrowUp') orbit.phi -= 0.14
      if (key === 'ArrowDown') orbit.phi += 0.14
      if (key === '+' || key === '=') orbit.radius = Math.max(controls.minDistance, orbit.radius * 0.88)
      if (key === '-') orbit.radius = Math.min(controls.maxDistance, orbit.radius / 0.88)
      camera.position.setFromSpherical(orbit.makeSafe())
      controls.update()
      wake()
    },
    dispose() {
      cancelAnimationFrame(frame)
      resize.disconnect()
      intersection.disconnect()
      document.removeEventListener('visibilitychange', wake)
      controls.removeEventListener('change', requestDraw)
      controls.dispose()
      geometry.dispose()
      surfaceMaterial.dispose()
      airMaterial.dispose()
      earth.dispose()
      borders.dispose()
      countryIds.dispose()
      visitedPalette.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
      renderer.domElement.remove()
    },
  }
}

export type EarthScene = Awaited<ReturnType<typeof createEarthScene>>

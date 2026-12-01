export const demoPlaces = [
  { id: 'aurora', name: '极光港', lat: 48.8, lng: 8.4, note: '用于验证欧洲视角下的城市标记。' },
  { id: 'star-bay', name: '星湾城', lat: 15.1, lng: -16.3, note: '用于验证大西洋沿岸的城市标记。' },
  { id: 'cloud-ridge', name: '云岭站', lat: 25.6, lng: 60.3, note: '用于验证亚洲视角下的城市标记。' },
] as const

export type DemoPlace = typeof demoPlaces[number]

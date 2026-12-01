import { useState } from 'react'

const key = 'personalos.appearance.v1'

function readPreference() {
  try {
    return window.localStorage.getItem(key) !== 'reduced'
  } catch {
    return true
  }
}

export function useAppearance() {
  const [animation, setAnimation] = useState(readPreference)
  const updateAnimation = (enabled: boolean) => {
    setAnimation(enabled)
    try {
      window.localStorage.setItem(key, enabled ? 'full' : 'reduced')
    } catch {
      // Appearance remains available in memory when local storage is disabled.
    }
  }
  return { animation, updateAnimation }
}

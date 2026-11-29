import { useEffect, useState } from 'react'
import api from './api'

/* Admin on/off switches for optional features (recognition, accountability).
   Off until loaded, so switched-off features never flash on screen. Cached per page load. */
const OFF = { recognition: false, accountability: false, loaded: false }
let cache = null
let pending = null
const listeners = new Set()

function load() {
  if (!pending) {
    pending = api.get('/features')
      .then(f => { cache = { recognition: !!f.recognition, accountability: !!f.accountability, loaded: true } })
      .catch(() => { cache = { ...OFF, loaded: true } })
      .finally(() => listeners.forEach(fn => fn(cache)))
  }
  return pending
}

/* Call after the admin changes a switch so the current page updates. */
export function setFeatureFlags(flags) {
  cache = { recognition: !!flags.recognition, accountability: !!flags.accountability, loaded: true }
  listeners.forEach(fn => fn(cache))
}

export function useFeatures() {
  const [flags, setFlags] = useState(cache || OFF)
  useEffect(() => {
    listeners.add(setFlags)
    if (cache) setFlags(cache); else load()
    return () => listeners.delete(setFlags)
  }, [])
  return flags
}

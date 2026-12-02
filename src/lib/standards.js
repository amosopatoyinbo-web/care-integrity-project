import { useEffect, useState } from 'react'
import { contentApi } from './api'
/* The 10 Care Integrity Standards from Admin → The 10 Standards (Phase 5b).
   useStandards() returns null until loaded or when the request fails. When `edited` is false, pages keep
   their built-in wording, so nothing changes until an admin publishes an edit. One request per page load. */
let request = null
export function loadStandards() {
  if (!request) request = contentApi.standards().catch(() => { request = null; return null })
  return request
}
export function useStandards() {
  const [s, setS] = useState(null)
  useEffect(() => { let live = true; loadStandards().then(r => { if (live) setS(r) }); return () => { live = false } }, [])
  return s
}
/* Names and keys as the API knows them (used if the list cannot be loaded). */
export const STANDARD_FALLBACK = [
  ['compassion', 'Compassion'], ['dependability', 'Dependability'], ['accountability', 'Accountability'], ['safety', 'Safety'], ['communication', 'Communication'],
  ['dignity_respect', 'Dignity & Respect'], ['professionalism', 'Professionalism'], ['integrity', 'Integrity'], ['advocacy', 'Advocacy'], ['person_centered', 'Person-Centered Care'],
].map(([key, name], i) => ({ key, name, num: String(i + 1).padStart(2, '0') }))

import { createElement, useEffect, useState } from 'react'
import { contentApi } from '../lib/api'
import { BUILTIN_CATEGORIES, OPTION_KEYS, applyCategoryLists, roleValuesFor } from './categories'

/* Admin → Categories & Choice Lists (Phase 5c). Built-in lists below are the starting data; published edits
   from the admin replace them. Every option has a fixed id (its original wording for built-in options), so a
   rename can be followed to the profiles that store the old wording.
   Employer lists: one list per field for both registration and Edit profile (they used to differ; the
   registration lists match every value stored today). */
export const EMPLOYER_LISTS = [
  { key: 'orgTypes', label: 'Organization type', field: 'orgType', single: true, items: ['Home Care Agency', 'Assisted Living Facility', 'Memory Care Facility', 'Adult Day Program', 'Skilled Nursing Facility', 'Nursing Home / Long-Term Care Facility', 'Staffing Agency', 'Nonprofit Organization', 'Other'] },
  { key: 'careTypes', label: 'Care types offered', field: 'careTypes', items: ['Personal Care', 'Companion Care', 'Home Health', 'Dementia / Memory Care', 'Hospice / Palliative', 'Post-Surgery Recovery', 'Pediatric Care', 'Disability Support'] },
  { key: 'serviceAreas', label: 'Service areas', field: 'serviceAreas', items: ['Seattle Metro', 'Portland Metro', 'Los Angeles', 'San Francisco Bay Area', 'New York Metro', 'Chicago Metro', 'Houston Metro', 'Phoenix Metro', 'Other / Nationwide'] },
  { key: 'settings', label: 'Care settings', field: 'settings', items: ['Private Home', 'Assisted Living', 'Memory Care Facility', 'Adult Day Program', 'Skilled Nursing', 'Community-Based', 'Group Home'] },
  { key: 'focus', label: 'Professional focus', field: 'focus', items: ['Caregiver Development', 'Professional Recognition', 'Quality Assurance', 'Employment Verification', 'Fair Accountability', 'Culture Building'] },
  { key: 'sizes', label: 'Organization size', field: 'size', single: true, items: ['1\u201310 caregivers', '11\u201325 caregivers', '26\u201350 caregivers', '51\u2013100 caregivers', '100+ caregivers'] },
]
export const OTHER_LISTS = [
  { key: 'interviewReasons', label: 'Interview request reasons', hint: 'Employers pick one when they send an interview request. Requests already sent keep their reason.', items: ['General Introduction', 'Caregiving Opportunity', 'Experience / Qualifications', 'Availability', 'Other'] },
  { key: 'employmentSettings', label: 'Employment history settings', hint: 'Professionals pick one for each position in their employment history.', items: ['Private Home', 'Assisted Living', 'Memory Care', 'Nursing Home', 'Hospital', 'Hospice', 'Adult Day Center', 'Other'] },
]
export const CATEGORY_OPTION_LABELS = { experience: 'Care experience', settings: 'Care settings', services: 'Services provided', skills: 'Professional skills', certifications: 'Suggested certifications' }

const opts = items => items.map(label => ({ id: label, label, hidden: false }))
/* The full editable state with nothing edited. */
export function builtInLists() {
  return {
    categories: BUILTIN_CATEGORIES.map(c => ({ value: c.value, label: c.label, group: c.group, summary: c.summary, hidden: false, roles: roleValuesFor(c.value), fields: Object.fromEntries(OPTION_KEYS.map(k => [k, opts(c[k] || [])])) })),
    employer: Object.fromEntries(EMPLOYER_LISTS.map(l => [l.key, opts(l.items)])),
    other: Object.fromEntries(OTHER_LISTS.map(l => [l.key, opts(l.items)])),
  }
}

let current = builtInLists()
export const listOptions = (scope, key) => (current[scope]?.[key] || []).filter(o => !o.hidden).map(o => o.label)
/* Options for a form field, keeping values already selected on the profile so they can be seen and removed. */
export const listOptionsWith = (scope, key, selected) => { const base = listOptions(scope, key); return [...base, ...[].concat(selected || []).filter(v => v && !base.includes(v))] }

let loaded = false
let request = null
export function loadChoiceLists() {
  if (!request) {
    request = contentApi.lists().then(r => {
      if (r?.edited && r.data) {
        const b = builtInLists()
        current = { categories: r.data.categories || b.categories, employer: { ...b.employer, ...(r.data.employer || {}) }, other: { ...b.other, ...(r.data.other || {}) } }
        applyCategoryLists(current.categories)
      }
    }).catch(() => { request = null }).finally(() => { loaded = true })
  }
  return request
}
/* Waits for the lists before showing a form (at most 4 seconds; the built-in lists are used if they do not load). */
export function ListsGate({ children }) {
  const [ready, setReady] = useState(loaded)
  useEffect(() => {
    if (ready) return
    let live = true
    const t = setTimeout(() => live && setReady(true), 4000)
    loadChoiceLists().finally(() => { if (live) setReady(true) })
    return () => { live = false; clearTimeout(t) }
  }, [ready])
  return ready ? children : createElement('div', { style: { minHeight: '60vh' }, 'aria-busy': 'true' })
}

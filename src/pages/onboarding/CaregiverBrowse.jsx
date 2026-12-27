import { useState, useEffect, useMemo } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { FiSearch, FiSliders, FiX, FiCheckCircle, FiChevronDown } from 'react-icons/fi'
import { caregiverApi, agencyApi, auth, authApi } from '../../lib/api'
import RecognitionModal from './RecognitionModal'
import { useFeatures } from '../../lib/features'
import InterviewRequestModal from './InterviewRequestModal'
import { fixMojibake } from '../../lib/fixText'
import ProBadge from '../../components/billing/ProBadge'
import { formatTravelDistance, getCountyShortName } from '../../constants/locations'
import { EMPLOYMENT_STATUS_OPTIONS, PREFERRED_EMPLOYMENT_TYPE_OPTIONS, PREFERRED_SHIFT_OPTIONS } from '../../constants/professionalCategories'
import { groupedCategories, getCategory, categoryLabel, roleValuesFor, allOptions } from '../../constants/categories'
import SubNav from '../../components/SubNav'
import { homePath } from '../../lib/navTrail'
import './CaregiverBrowse.css'
import './CaregiverBrowseSearch.css'

/* Card photo with an initials fallback when there is no photo or it fails to load. */
function BrowseAvatar({ photoUrl, fullName }) {
  const [failed, setFailed] = useState(false)
  useEffect(() => { setFailed(false) }, [photoUrl])
  if (photoUrl && !failed) {
    return <img src={photoUrl} alt={fullName || 'Caregiver'} className="cbr-card__photo" loading="lazy" onError={() => setFailed(true)} />
  }
  return (
    <span className="cbr-card__initials">
      {(fullName || 'CG').trim().split(/\s+/).map(n => n[0]).join('').slice(0, 2).toUpperCase()}
    </span>
  )
}

const PAGE_SIZE = 12
const YEARS = [['', 'Any experience'], ['1', '1+ years'], ['3', '3+ years'], ['6', '6+ years'], ['10', '10+ years']]
const TRAVEL = [['', 'Any distance'], ['10', 'At least 10 miles'], ['20', 'At least 20 miles'], ['30', 'At least 30 miles'], ['50', '50+ miles']]
const SORTS = [['relevance', 'Most relevant'], ['verified', 'Most verified'], ['experience', 'Most experience'], ['newest', 'Newest']]
const RADII = [['10', 'Within 10 miles'], ['25', 'Within 25 miles'], ['50', 'Within 50 miles'], ['100', 'Within 100 miles']]
// A ZIP, or a place name with a state ("Louisville, KY") before we search by distance.
const usableNear = v => /^\d{5}$/.test(v) || /[a-z]{2,}.*[\s,][a-z]{2,}/i.test(v)
/* Chip filters: state key -> dataset key in constants/categories.js, and the label shown */
const CHIP_FILTERS = [
  ['skills', 'skills', 'Skills'],
  ['certifications', 'certifications', 'Certifications'],
  ['services', 'services', 'Services provided'],
  ['experience', 'experience', 'Care experience'],
  ['settings', 'settings', 'Care settings'],
]
const EMPTY = {
  category: '', skills: [], certifications: [], services: [], experience: [], settings: [], employmentTypes: [], shifts: [],
  license: false, verified: false, verifiedCreds: false, employmentStatus: '', minYears: '', minTravel: '', location: '',
  near: '', radius: '25', travelCovers: false,
}

/* Collapsible chip group with "show more". */
function ChipFilter({ label, options, selected, onToggle }) {
  const [open, setOpen] = useState(selected.length > 0)
  const [all, setAll] = useState(false)
  const shown = all ? options : options.slice(0, 8)
  return (
    <div className="cbs-group" data-ui={`browse.group.${String(label).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`}>
      <button type="button" className="cbs-group__head" onClick={() => setOpen(o => !o)} aria-expanded={open}>
        <span>{label}{selected.length > 0 && <span className="cbs-group__count">{selected.length}</span>}</span>
        <FiChevronDown className={`cbs-group__chev${open ? ' is-open' : ''}`} aria-hidden="true" />
      </button>
      {open && (
        <div className="cbs-chips">
          {shown.map(o => (
            <button key={o} type="button" className={`cbs-chip${selected.includes(o) ? ' is-on' : ''}`} aria-pressed={selected.includes(o)} onClick={() => onToggle(o)}>{o}</button>
          ))}
          {options.length > 8 && (
            <button type="button" className="cbs-more" onClick={() => setAll(a => !a)}>{all ? 'Show less' : `Show all ${options.length}`}</button>
          )}
        </div>
      )}
    </div>
  )
}

export default function CaregiverBrowse() {
  const features = useFeatures() // admin switch: recognition
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const [q, setQ] = useState(searchParams.get('q') || '')
  const [debouncedQ, setDebouncedQ] = useState(q)
  const [filters, setFilters] = useState(EMPTY)
  const [debouncedLocation, setDebouncedLocation] = useState('')
  const [debouncedNear, setDebouncedNear] = useState('')
  const [sort, setSort] = useState('relevance')
  const [page, setPage] = useState(1)
  const [caregivers, setCaregivers] = useState([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [recognitionCaregiver, setRecognitionCaregiver] = useState(null)
  const [interviewCaregiver, setInterviewCaregiver] = useState(null)

  // Debounce typing in the keyword and location boxes
  useEffect(() => { const t = setTimeout(() => setDebouncedQ(q.trim()), 400); return () => clearTimeout(t) }, [q])
  useEffect(() => { const t = setTimeout(() => setDebouncedLocation(filters.location.trim()), 400); return () => clearTimeout(t) }, [filters.location])
  useEffect(() => { const t = setTimeout(() => setDebouncedNear(filters.near.trim()), 500); return () => clearTimeout(t) }, [filters.near])

  // Agencies: start distance search from their own ZIP code (they can change it).
  useEffect(() => {
    if (auth.getUser()?.role !== 'agency') return
    agencyApi.getMe().then(a => { if (a?.zipCode) setFilters(f => (f.near ? f : { ...f, near: a.zipCode })) }).catch(() => {})
  }, [])
  const nearActive = usableNear(debouncedNear)
  // Nearest first while searching by distance; back to relevance when the distance search is cleared.
  useEffect(() => {
    if (nearActive && sort === 'relevance') setSort('distance')
    if (!nearActive && sort === 'distance') setSort('relevance')
  }, [nearActive]) // eslint-disable-line react-hooks/exhaustive-deps

  // Options follow the selected category; with no category, show everything
  const optionsFor = key => (filters.category ? getCategory(filters.category)[key] : allOptions(key))

  const params = useMemo(() => ({
    q: debouncedQ,
    roles: filters.category ? roleValuesFor(filters.category) : [],
    skills: filters.skills, certifications: filters.certifications, services: filters.services,
    experience: filters.experience, settings: filters.settings,
    employmentTypes: filters.employmentTypes, shifts: filters.shifts,
    license: filters.license ? '1' : '', verified: filters.verified ? '1' : '', verifiedCreds: filters.verifiedCreds ? '1' : '',
    employmentStatus: filters.employmentStatus, minYears: filters.minYears, minTravel: filters.minTravel,
    location: debouncedLocation, sort, limit: PAGE_SIZE,
    ...(nearActive ? { near: debouncedNear, radius: filters.radius, travelCovers: filters.travelCovers ? '1' : '' } : {}),
  }), [debouncedQ, filters, debouncedLocation, debouncedNear, nearActive, sort])

  // Any change to the search goes back to page 1
  const paramsKey = JSON.stringify(params)
  useEffect(() => { setPage(1) }, [paramsKey])

  useEffect(() => {
    let alive = true
    setLoading(true)
    setError('')
    caregiverApi.list({ ...params, page })
      .then(res => { if (!alive) return; setCaregivers(res.data || []); setTotal(res.pagination?.total || 0) })
      .catch(err => { if (alive) setError(err.message || 'Could not load professionals.') })
      .finally(() => { if (alive) setLoading(false) })
    return () => { alive = false }
  }, [paramsKey, page]) // eslint-disable-line react-hooks/exhaustive-deps

  // Lock page scroll while the mobile filter drawer is open
  useEffect(() => {
    document.body.style.overflow = drawerOpen ? 'hidden' : ''
    return () => { document.body.style.overflow = '' }
  }, [drawerOpen])

  const set = (key, value) => setFilters(f => ({ ...f, [key]: value }))
  const toggle = (key, value) => setFilters(f => ({ ...f, [key]: f[key].includes(value) ? f[key].filter(v => v !== value) : [...f[key], value] }))

  /* Changing category drops chip selections that don't belong to the new category. */
  function setCategory(value) {
    setFilters(f => {
      const next = { ...f, category: value }
      if (value) {
        const cat = getCategory(value)
        for (const [key, dataKey] of CHIP_FILTERS) next[key] = f[key].filter(v => cat[dataKey].includes(v))
      }
      return next
    })
  }

  // Active filter chips (for the summary row)
  const active = []
  if (filters.category) active.push({ label: categoryLabel(filters.category), clear: () => setCategory('') })
  for (const [key, , label] of CHIP_FILTERS) for (const v of filters[key]) active.push({ label: v, title: label, clear: () => toggle(key, v) })
  for (const v of filters.employmentTypes) active.push({ label: v, title: 'Employment type', clear: () => toggle('employmentTypes', v) })
  for (const v of filters.shifts) active.push({ label: v, title: 'Shift availability', clear: () => toggle('shifts', v) })
  if (filters.minYears) active.push({ label: YEARS.find(y => y[0] === filters.minYears)[1], clear: () => set('minYears', '') })
  if (filters.minTravel) active.push({ label: `Travels ${TRAVEL.find(t => t[0] === filters.minTravel)[1].toLowerCase()}`, clear: () => set('minTravel', '') })
  if (filters.employmentStatus) active.push({ label: EMPLOYMENT_STATUS_OPTIONS.find(o => o.value === filters.employmentStatus)?.label, clear: () => set('employmentStatus', '') })
  if (filters.location) active.push({ label: `Area: ${filters.location}`, clear: () => set('location', '') })
  if (nearActive) active.push({ label: `${RADII.find(r => r[0] === filters.radius)?.[1] || 'Within 25 miles'} of ${debouncedNear}${filters.travelCovers ? ' (willing to travel)' : ''}`, clear: () => setFilters(f => ({ ...f, near: '', travelCovers: false })) })
  if (filters.license) active.push({ label: 'License on file', clear: () => set('license', false) })
  if (filters.verified) active.push({ label: 'Employer-confirmed employment', clear: () => set('verified', false) })
  if (filters.verifiedCreds) active.push({ label: 'Credential documents on file', clear: () => set('verifiedCreds', false) })
  const clearAll = () => { setFilters(EMPTY); setQ('') }

  const totalPages = Math.ceil(total / PAGE_SIZE)
  const statusLabel = v => EMPLOYMENT_STATUS_OPTIONS.find(o => o.value === v)?.label || v

  const filterPanel = (
    <div className="cbs-filters" aria-label="Filters">
      <div className="cbs-filters__top">
        <h2 className="cbs-filters__title">Filters</h2>
        {active.length > 0 && <button type="button" className="cbs-clear" onClick={() => setFilters(EMPTY)}>Clear all</button>}
        <button type="button" className="cbs-drawer-close" onClick={() => setDrawerOpen(false)} aria-label="Close filters"><FiX /></button>
      </div>

      <label className="cbs-field">
        <span className="cbs-field__label">Professional category</span>
        <select className="cbs-select" value={filters.category} onChange={e => setCategory(e.target.value)}>
          <option value="">All categories</option>
          {groupedCategories().map(g => (
            <optgroup key={g.group} label={g.group}>
              {g.items.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
            </optgroup>
          ))}
        </select>
        {filters.category && <span className="cbs-field__hint">Skills and certifications below are for this category.</span>}
      </label>

      <div className="cbs-field cbs-distance">
        <label className="cbs-field__label" htmlFor="cbs-near">Distance</label>
        <input id="cbs-near" className="cbs-input" value={filters.near} onChange={e => set('near', e.target.value)} placeholder="ZIP code or City, State" autoComplete="postal-code" />
        <select className="cbs-select" aria-label="Search radius" value={filters.radius} onChange={e => set('radius', e.target.value)}>
          {RADII.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        <label className="cbs-check">
          <input type="checkbox" checked={filters.travelCovers} onChange={e => set('travelCovers', e.target.checked)} />
          <span>Only professionals willing to travel this far</span>
        </label>
        {filters.near.trim() && !usableNear(filters.near.trim())
          ? <span className="cbs-field__hint cbs-field__hint--warn" role="status">Enter a 5-digit ZIP code, or a city with its state (for example "Louisville, KY").</span>
          : <span className="cbs-field__hint">Uses each profile's ZIP code. Professionals without a ZIP don't appear in distance results.</span>}
      </div>

      <label className="cbs-field" data-ui="browse.area">
        <span className="cbs-field__label">Area name</span>
        <input className="cbs-input" value={filters.location} onChange={e => set('location', e.target.value)} placeholder="City, county or region" />
      </label>

      <div className="cbs-row">
        <label className="cbs-field" data-ui="browse.experience">
          <span className="cbs-field__label">Experience</span>
          <select className="cbs-select" value={filters.minYears} onChange={e => set('minYears', e.target.value)}>
            {YEARS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </label>
        <label className="cbs-field" data-ui="browse.travel">
          <span className="cbs-field__label">Travel radius</span>
          <select className="cbs-select" value={filters.minTravel} onChange={e => set('minTravel', e.target.value)}>
            {TRAVEL.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </label>
      </div>

      <label className="cbs-field" data-ui="browse.availability">
        <span className="cbs-field__label">Availability</span>
        <select className="cbs-select" value={filters.employmentStatus} onChange={e => set('employmentStatus', e.target.value)}>
          <option value="">Any availability</option>
          {EMPLOYMENT_STATUS_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      </label>

      {/* Employment / shift preferences are not category-dependent, so they get their own chip groups */}
      <ChipFilter label="Preferred Employment Types" options={PREFERRED_EMPLOYMENT_TYPE_OPTIONS} selected={filters.employmentTypes} onToggle={v => toggle('employmentTypes', v)} />
      <ChipFilter label="Shift Availability" options={PREFERRED_SHIFT_OPTIONS} selected={filters.shifts} onToggle={v => toggle('shifts', v)} />

      <fieldset className="cbs-checks">
        <legend className="cbs-field__label">Employment &amp; Credentials</legend>
        <label className="cbs-check"><input type="checkbox" checked={filters.verified} onChange={e => set('verified', e.target.checked)} /> Employer-confirmed employment</label>
        <label className="cbs-check"><input type="checkbox" checked={filters.verifiedCreds} onChange={e => set('verifiedCreds', e.target.checked)} /> Credential documents on file</label>
        <label className="cbs-check"><input type="checkbox" checked={filters.license} onChange={e => set('license', e.target.checked)} /> License / certification number on file</label>
      </fieldset>

      {CHIP_FILTERS.map(([key, dataKey, label]) => (
        <ChipFilter key={`${key}-${filters.category}`} label={label} options={optionsFor(dataKey)} selected={filters[key]} onToggle={v => toggle(key, v)} />
      ))}

      <button type="button" className="btn btn-blue cbs-apply" onClick={() => setDrawerOpen(false)}>
        Show {total} result{total === 1 ? '' : 's'}
      </button>
    </div>
  )

  return (
    <div className="cbr-page">
      {/* Topbar */}
      <div className="cbr-topbar">
        <Link to={homePath()} className="cbr-topbar__logo">
          <img src="/Main Logo.png" alt="The Care Integrity Project" />
        </Link>
        <div className="cbr-topbar__right">
          <button className="btn btn-sm cbr-logout-btn" onClick={async () => {
            await authApi.logout().catch(() => {})
            auth.clearTokens()
            navigate('/agency/login', { replace: true })
          }}>Sign Out</button>
        </div>
      </div>
      <SubNav />

      <div className="cbr-inner">
        <div className="cbr-header">
          <h1 className="cbr-heading">Find Care Professionals</h1>
          <p className="cbr-sub">Search by name, role, skill, certification, past employer or location, then narrow down with filters.</p>
          <div className="cbr-privacy-note" role="note">
            <span>🔒 Personal contact information is private. Use <strong>Connect</strong> to request an interview.</span>
          </div>
        </div>

        {/* Search + sort */}
        <div className="cbs-bar">
          <label className="cbs-search">
            <FiSearch aria-hidden="true" />
            <input type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="e.g. LPN wound care, dementia, Busy Health Home, Louisville" aria-label="Search care professionals" />
          </label>
          <button type="button" className="btn btn-blue-outline cbs-filter-btn" onClick={() => setDrawerOpen(true)}>
            <FiSliders aria-hidden="true" /> Filters{active.length > 0 ? ` (${active.length})` : ''}
          </button>
          <label className="cbs-sort">
            <span>Sort</span>
            <select className="cbs-select" value={sort} onChange={e => setSort(e.target.value)}>
              {[...(nearActive ? [['distance', 'Nearest']] : []), ...SORTS].map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </label>
        </div>

        <div className="cbs-layout">
          {/* Sidebar on desktop / drawer on mobile */}
          {drawerOpen && <div className="cbs-backdrop" onClick={() => setDrawerOpen(false)} aria-hidden="true" />}
          <aside className={`cbs-sidebar${drawerOpen ? ' is-open' : ''}`}>{filterPanel}</aside>

          <section className="cbs-results" aria-live="polite">
            <div className="cbs-summary">
              <span className="cbs-summary__count">{loading ? 'Searching…' : `${total} professional${total === 1 ? '' : 's'}`}</span>
              {active.length > 0 && (
                <div className="cbs-active">
                  {active.map((a, i) => (
                    <button key={i} type="button" className="cbs-active__chip" onClick={a.clear} title={a.title ? `${a.title}: remove` : 'Remove'}>
                      {a.label} <FiX aria-hidden="true" />
                    </button>
                  ))}
                  <button type="button" className="cbs-clear" onClick={clearAll}>Clear all</button>
                </div>
              )}
            </div>

            {error && <div className="cbr-state cbr-state--error">{error}</div>}
            {!loading && !error && caregivers.length === 0 && (
              <div className="cbr-state">
                No professionals match{debouncedQ ? ` "${debouncedQ}"` : ''} with these filters.
                {(active.length > 0 || q) && <> <button type="button" className="cbs-clear" onClick={clearAll}>Clear search and filters</button></>}
              </div>
            )}

            <div className={`cbr-grid${loading ? ' cbs-dim' : ''}`}>
              {caregivers.map(cg => {
                const verifiedCreds = (cg.credentials || []).filter(c => c.status === 'verified')
                const otherCreds = (cg.credentials || []).filter(c => c.status !== 'verified')
                return (
                  <div key={cg._id} className="cbr-card">
                    <div className="cbr-card__avatar">
                      <BrowseAvatar photoUrl={cg.photoUrl} fullName={cg.fullName} />
                    </div>
                    <div className="cbr-card__body">
                      <h3 className="cbr-card__name">{fixMojibake(cg.fullName)}</h3>
                      <ProBadge badge={cg.badge} featured={cg.featured} />
                      <p className="cbr-card__role">{categoryLabel(cg.role) || 'Caregiver'}</p>
                      <div className="cbs-trust">
                        {cg.verifiedEmploymentCount > 0
                          ? <span className="cbs-trust__item is-ok"><FiCheckCircle aria-hidden="true" /> {cg.verifiedEmploymentCount} verified position{cg.verifiedEmploymentCount === 1 ? '' : 's'}</span>
                          : <span className="cbs-trust__item">Employment self-reported</span>}
                        {cg.verifiedCredentialCount > 0 && <span className="cbs-trust__item is-ok"><FiCheckCircle aria-hidden="true" /> {cg.verifiedCredentialCount} verified credential{cg.verifiedCredentialCount === 1 ? '' : 's'}</span>}
                      </div>
                      {cg.employmentStatus && <p className="cbr-card__status cbs-status">{statusLabel(cg.employmentStatus)}</p>}
                      <p className="cbr-card__area">{fixMojibake(cg.serviceArea)}{cg.distanceMiles != null && <span className="cbs-distance-tag"> · about {cg.distanceMiles < 1 ? 'less than 1' : Math.round(cg.distanceMiles)} mile{Math.round(cg.distanceMiles) === 1 ? '' : 's'} away</span>}</p>
                      {cg.yearsExp && <p className="cbr-card__years">{fixMojibake(cg.yearsExp)} experience</p>}

                      {(verifiedCreds.length > 0 || otherCreds.length > 0) && (
                        <div className="cbs-creds">
                          {[...verifiedCreds, ...otherCreds].slice(0, 3).map(c => (
                            <span key={c._id} className={`cbs-cred${c.status === 'verified' ? ' is-verified' : ''}`}>{c.status === 'verified' && '✓ '}{c.name}</span>
                          ))}
                          {cg.credentials.length > 3 && <span className="cbr-card__std-more">+{cg.credentials.length - 3}</span>}
                        </div>
                      )}

                      {cg.skills?.length > 0 && (
                        <div className="cbr-card__skills">
                          {cg.skills.slice(0, 3).map(s => <span key={s} className="cbr-card__skill">{s}</span>)}
                          {cg.skills.length > 3 && <span className="cbr-card__std-more">+{cg.skills.length - 3}</span>}
                        </div>
                      )}

                      {cg.certificateCount > 0 && (
                        <div className="cbr-card__certificates">
                          <span>🎓 {cg.certificateCount} Training {cg.certificateCount === 1 ? 'Certificate' : 'Certificates'}</span>
                        </div>
                      )}

                      {(cg.travelDistance || cg.workAreas?.length > 0) && (
                        <div className="cbr-card__travel">
                          {cg.travelDistance && (
                            <div className="cbr-card__travel-item">
                              <span className="cbr-card__travel-label">Travel:</span>
                              <span className="cbr-card__travel-value">{formatTravelDistance(cg.travelDistance)}</span>
                            </div>
                          )}
                          {cg.workAreas?.length > 0 && (
                            <div className="cbr-card__travel-item">
                              <span className="cbr-card__travel-label">Areas:</span>
                              <span className="cbr-card__travel-value">
                                {cg.workAreas.slice(0, 2).map(getCountyShortName).join(', ')}
                                {cg.workAreas.length > 2 && ` +${cg.workAreas.length - 2}`}
                              </span>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                    <div className="cbr-card__footer">
                      <Link to={`/caregiver/profile?view=agency&id=${cg._id}`} className="btn btn-blue-outline btn-sm" style={{ flex: 1 }}>View Profile</Link>
                      <button className="btn btn-blue btn-sm" style={{ flex: 1 }} onClick={() => setInterviewCaregiver(cg)}>Connect</button>
                      {features.recognition && <button className="btn btn-green btn-sm" style={{ flex: 1 }} onClick={() => setRecognitionCaregiver(cg)}>Give Recognition</button>}
                    </div>
                  </div>
                )
              })}
            </div>

            {totalPages > 1 && (
              <div className="cbr-pagination" role="navigation" aria-label="Pagination">
                <button className="btn btn-blue-outline btn-sm" disabled={page <= 1 || loading} onClick={() => { setPage(p => p - 1); window.scrollTo({ top: 0, behavior: 'smooth' }) }}>← Previous</button>
                <span className="cbr-pagination__label">Page {page} of {totalPages} ({total} total)</span>
                <button className="btn btn-blue-outline btn-sm" disabled={page >= totalPages || loading} onClick={() => { setPage(p => p + 1); window.scrollTo({ top: 0, behavior: 'smooth' }) }}>Next →</button>
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Connect = same Request an Interview flow as the profile page */}
      {interviewCaregiver && (
        <InterviewRequestModal
          caregiverName={interviewCaregiver.fullName}
          caregiverId={interviewCaregiver._id}
          onClose={() => setInterviewCaregiver(null)}
        />
      )}
      {recognitionCaregiver && features.recognition && (
        <RecognitionModal
          caregiver={recognitionCaregiver}
          onClose={() => setRecognitionCaregiver(null)}
          onSuccess={() => setRecognitionCaregiver(null)}
        />
      )}
    </div>
  )
}

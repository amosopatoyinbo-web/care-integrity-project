import { useEffect, useMemo, useState } from 'react'
import { FiUser, FiBriefcase, FiList, FiPlus, FiArrowUp, FiArrowDown, FiTrash2, FiUploadCloud, FiRotateCcw, FiClock, FiEyeOff, FiFolder } from 'react-icons/fi'
import { adminContentApi } from '../../lib/api'
import { toast, confirmDialog, promptDialog } from '../../components/feedback/feedback'
import { RequirePerm } from '../AdminLayout'
import { PageHeader, Card, Tabs, Alert, Pill, Switch, fmtDateTime, num } from '../ui'
import { builtInLists, EMPLOYER_LISTS, OTHER_LISTS, CATEGORY_OPTION_LABELS } from '../../constants/choiceLists'
import { OPTION_KEYS } from '../../constants/categories'
import './choiceLists.css'

/* Admin → Categories & Choice Lists (Phase 5c): add, rename, reorder or hide the options people choose from
   at registration, on profiles and in search. Hidden options stay on the profiles that already have them.
   Renaming an option also updates the profiles that use it. Nothing changes until you publish. */
const newId = () => `n:${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
const clone = x => JSON.parse(JSON.stringify(x))

export default function ChoiceLists() {
  const [meta, setMeta] = useState(null)
  const [base, setBase] = useState(null)   // published state (or built-in), to compare with
  const [d, setD] = useState(null)         // working copy
  const [usage, setUsage] = useState(null)
  const [tab, setTab] = useState('categories')
  const [busy, setBusy] = useState(false)
  const apply = r => { const s = r.edited && r.data ? withBuiltIns(r.data) : builtInLists(); setMeta(r); setBase(s); setD(clone(s)) }
  useEffect(() => {
    adminContentApi.lists().then(apply).catch(e => toast.error(e.message))
    adminContentApi.listUsage().then(setUsage).catch(() => {})
  }, [])
  const dirty = d && base && JSON.stringify(d) !== JSON.stringify(base)
  useEffect(() => {
    if (!dirty) return
    const h = e => { e.preventDefault(); e.returnValue = '' }
    window.addEventListener('beforeunload', h)
    return () => window.removeEventListener('beforeunload', h)
  }, [dirty])
  const changes = useMemo(() => (d && base ? summarize(base, d) : null), [d, base])

  async function publish() {
    const err = problems(d)
    if (err) { toast.error(err); return }
    const lines = [
      changes.renamed.length && `Renamed: ${changes.renamed.slice(0, 8).join('; ')}${changes.renamed.length > 8 ? '…' : ''}. Profiles using the old wording are updated (interview requests already sent keep their reason).`,
      changes.added && `${changes.added} added.`,
      changes.hidden && `${changes.hidden} hidden (kept on the profiles that have them).`,
      changes.shown && `${changes.shown} shown again.`,
    ].filter(Boolean).join('\n\n')
    if (!(await confirmDialog({ title: 'Publish the lists?', message: `${lines || 'Order or wording changes.'}\n\nRegistration, profile pages and search use the new lists within a minute.`, confirmText: 'Publish' }))) return
    setBusy(true)
    try {
      const r = await adminContentApi.publishLists(d)
      apply(r); adminContentApi.listUsage().then(setUsage).catch(() => {})
      toast.success(r.profilesUpdated ? `Lists published. ${r.profilesUpdated} profile update${r.profilesUpdated === 1 ? '' : 's'} for renamed options.` : 'Lists published.')
    } catch (e) { toast.error(e.errors?.[0]?.message || e.message) } finally { setBusy(false) }
  }
  async function restore(h) {
    if (!(await confirmDialog({ title: `Restore version ${h.version}?`, message: `${h.original ? 'The built-in lists' : `The lists published ${fmtDateTime(h.at)}`} are published again. Renamed options go back to that wording on profiles too. Options added since then stay on the profiles that have them.`, confirmText: 'Restore' }))) return
    try { apply(await adminContentApi.restoreLists(h.version)); adminContentApi.listUsage().then(setUsage).catch(() => {}); toast.success(`Version ${h.version} restored.`) } catch (e) { toast.error(e.message) }
  }
  return (
    <>
      <PageHeader title="Categories & Choice Lists" subtitle="The options people choose from at registration, on profiles and in search." crumbs={[{ label: 'Content' }, { label: 'Categories & Choice Lists' }]}
        actions={<>
          <button type="button" className="ad-btn ad-btn--outline" disabled={!dirty || busy} onClick={() => setD(clone(base))}><FiRotateCcw aria-hidden="true" />Undo changes</button>
          <button type="button" className="ad-btn ad-btn--primary" disabled={!dirty || busy} onClick={publish}><FiUploadCloud aria-hidden="true" />{busy ? 'Publishing…' : 'Publish'}</button>
        </>} />
      <RequirePerm perm="content.lists">
        <div style={{ marginBottom: 14 }}><Alert kind="info">Hide an option instead of deleting it: it disappears from forms and search but stays on the profiles that have it. Renaming an option also changes it on those profiles. {meta ? (meta.edited ? `Version ${meta.version} published ${fmtDateTime(meta.publishedAt)}${meta.publishedBy ? ` by ${meta.publishedBy}` : ''}.` : 'The built-in lists are in use.') : ''}{dirty ? ' You have unpublished changes.' : ''}</Alert></div>
        <Tabs value={tab} onChange={setTab} tabs={[{ key: 'categories', label: 'Professional categories', icon: FiUser }, { key: 'employer', label: 'Employer lists', icon: FiBriefcase }, { key: 'other', label: 'Other lists', icon: FiList }, { key: 'versions', label: 'Versions', icon: FiClock }]} />
        <div style={{ marginTop: 16 }}>
          {!d ? <div className="ad-card ad-skel" style={{ height: 400 }} /> : (
            <>
              {tab === 'categories' && <Categories d={d} base={base} setD={setD} usage={usage} />}
              {tab === 'employer' && (
                <div className="ad-grid ad-grid--2" style={{ alignItems: 'start' }}>
                  {EMPLOYER_LISTS.map(l => <ListEditor key={l.key} title={l.label} hint={l.single ? 'One choice per employer.' : 'Employers can choose several.'} list={d.employer[l.key]} baseList={base.employer[l.key]} usage={usage?.employer?.[l.key]} onChange={v => setD(x => ({ ...x, employer: { ...x.employer, [l.key]: v } }))} />)}
                </div>
              )}
              {tab === 'other' && (
                <div className="ad-grid ad-grid--2" style={{ alignItems: 'start' }}>
                  {OTHER_LISTS.map(l => <ListEditor key={l.key} title={l.label} hint={l.hint} list={d.other[l.key]} baseList={base.other[l.key]} usage={usage?.other?.[l.key]} usageWord={l.key === 'interviewReasons' ? 'request' : 'position'} onChange={v => setD(x => ({ ...x, other: { ...x.other, [l.key]: v } }))} />)}
                </div>
              )}
              {tab === 'versions' && (
                <Card title="Versions" subtitle="Restore an earlier version, or the built-in lists.">
                  {!meta?.history?.length ? <p className="ad-hint" style={{ margin: 0 }}>Earlier versions appear here after you publish.</p> : (
                    <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
                      {meta.history.map(h => (
                        <li key={`${h.version}-${h.at}`} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, padding: '8px 0', borderBottom: '1px solid var(--ad-border)' }}>
                          <span><strong>Version {h.version}</strong><span className="ad-sub">{h.original ? 'The built-in lists' : `${fmtDateTime(h.at)}${h.by ? ` · ${h.by}` : ''}`}</span></span>
                          <button type="button" className="ad-btn ad-btn--ghost ad-btn--sm" onClick={() => restore(h)}><FiRotateCcw aria-hidden="true" />Restore</button>
                        </li>
                      ))}
                    </ul>
                  )}
                </Card>
              )}
            </>
          )}
        </div>
      </RequirePerm>
    </>
  )
}

/* Published data may predate a built-in list or category added in code later: add those from the built-ins. */
function withBuiltIns(data) {
  const b = builtInLists()
  const cats = [...data.categories, ...b.categories.filter(c => !data.categories.some(x => x.value === c.value))]
  return { categories: cats, employer: { ...b.employer, ...data.employer }, other: { ...b.other, ...data.other } }
}
function summarize(base, d) {
  const out = { renamed: [], added: 0, hidden: 0, shown: 0 }
  const cmp = (b, a, where) => {
    for (const o of a) {
      const p = b.find(x => x.id === o.id)
      if (!p) { out.added++; continue }
      if (p.label !== o.label) out.renamed.push(`${where}"${p.label}" → "${o.label}"`)
      if (!p.hidden && o.hidden) out.hidden++
      if (p.hidden && !o.hidden) out.shown++
    }
  }
  for (const c of d.categories) {
    const bc = base.categories.find(x => x.value === c.value)
    if (!bc) { out.added++; continue }
    if (bc.label !== c.label) out.renamed.push(`category "${bc.label}" → "${c.label}"`)
    if (!bc.hidden && c.hidden) out.hidden++
    if (bc.hidden && !c.hidden) out.shown++
    for (const k of OPTION_KEYS) cmp(bc.fields[k], c.fields[k], '')
  }
  for (const l of EMPLOYER_LISTS) cmp(base.employer[l.key], d.employer[l.key], '')
  for (const l of OTHER_LISTS) cmp(base.other[l.key], d.other[l.key], '')
  return out
}
function problems(d) {
  const dup = (list, where) => { const s = new Set(); for (const o of list) { if (!o.label.trim()) return `${where}: an option is empty.`; const k = o.label.trim().toLowerCase(); if (s.has(k)) return `${where}: "${o.label.trim()}" is listed twice.`; s.add(k) } return null }
  const names = new Set()
  for (const c of d.categories) {
    if (c.label.trim().length < 2) return 'Each category needs a name.'
    if (names.has(c.label.trim().toLowerCase())) return `Two categories are called "${c.label.trim()}".`
    names.add(c.label.trim().toLowerCase())
    if (!c.group.trim()) return `${c.label}: choose a group.`
    for (const k of OPTION_KEYS) { const e = dup(c.fields[k], `${c.label} · ${CATEGORY_OPTION_LABELS[k]}`); if (e) return e }
  }
  if (!d.categories.some(c => !c.hidden)) return 'Keep at least one category visible.'
  for (const l of EMPLOYER_LISTS) { const e = dup(d.employer[l.key], l.label); if (e) return e }
  for (const l of OTHER_LISTS) { const e = dup(d.other[l.key], l.label); if (e) return e }
  if (!d.other.interviewReasons.some(o => !o.hidden)) return 'Keep at least one interview request reason visible.'
  return null
}

function ListEditor({ title, hint, list, baseList, onChange, usage, usageWord = 'profile' }) {
  const [add, setAdd] = useState('')
  const set = (i, patch) => onChange(list.map((o, j) => (j === i ? { ...o, ...patch } : o)))
  const move = (i, dir) => { const l = [...list]; const [o] = l.splice(i, 1); l.splice(i + dir, 0, o); onChange(l) }
  function addOne(e) {
    e.preventDefault()
    const label = add.trim()
    if (!label) return
    if (list.some(o => o.label.trim().toLowerCase() === label.toLowerCase())) { toast.error(`"${label}" is already in the list.`); return }
    onChange([...list, { id: newId(), label, hidden: false }]); setAdd('')
  }
  const visible = list.filter(o => !o.hidden).length
  return (
    <Card title={title} subtitle={`${visible} shown${list.length - visible ? ` · ${list.length - visible} hidden` : ''}${hint ? ` · ${hint}` : ''}`} flush>
      <ul className="cl-list">
        {list.map((o, i) => {
          const b = baseList?.find(x => x.id === o.id)
          const n = usage?.[b?.label ?? o.label] || 0
          return (
            <li key={o.id} className={`cl-row${o.hidden ? ' is-hidden' : ''}`}>
              <span className="cl-move">
                <button type="button" className="ad-btn ad-btn--icon ad-btn--sm" aria-label={`Move ${o.label} up`} disabled={i === 0} onClick={() => move(i, -1)}><FiArrowUp /></button>
                <button type="button" className="ad-btn ad-btn--icon ad-btn--sm" aria-label={`Move ${o.label} down`} disabled={i === list.length - 1} onClick={() => move(i, 1)}><FiArrowDown /></button>
              </span>
              <span className="cl-main">
                <input className="ad-input" aria-label={`Option: ${b?.label || o.label}`} maxLength={120} value={o.label} onChange={e => set(i, { label: e.target.value })} />
                <span className="ad-sub">
                  {b && b.label !== o.label && <>Was "{b.label}" · </>}
                  {!b && <Pill status="info">New</Pill>} {n ? `on ${num(n)} ${usageWord}${n === 1 ? '' : 's'}` : `not used yet`}
                  {o.hidden && <> · <FiEyeOff aria-hidden="true" style={{ verticalAlign: -2 }} /> hidden</>}
                </span>
              </span>
              <span className="cl-side">
                <Switch on={!o.hidden} onChange={v => set(i, { hidden: !v })} label={`${o.label}: ${o.hidden ? 'hidden' : 'shown'}`} />
                {!b && <button type="button" className="ad-btn ad-btn--icon ad-btn--sm" aria-label={`Remove ${o.label}`} onClick={() => onChange(list.filter((_, j) => j !== i))}><FiTrash2 /></button>}
              </span>
            </li>
          )
        })}
      </ul>
      <form className="cl-add" onSubmit={addOne}>
        <input className="ad-input" maxLength={120} value={add} onChange={e => setAdd(e.target.value)} placeholder="New option" aria-label={`Add an option to ${title}`} />
        <button type="submit" className="ad-btn ad-btn--outline ad-btn--sm" disabled={!add.trim()}><FiPlus aria-hidden="true" />Add</button>
      </form>
    </Card>
  )
}

function Categories({ d, base, setD, usage }) {
  const [sel, setSel] = useState(d.categories[0]?.value)
  const idx = d.categories.findIndex(c => c.value === sel)
  const cat = d.categories[idx]
  const groups = [...new Set(d.categories.map(c => c.group))]
  const setCat = patch => setD(x => ({ ...x, categories: x.categories.map((c, i) => (i === idx ? { ...c, ...patch } : c)) }))
  const move = dir => setD(x => { const l = [...x.categories]; const [c] = l.splice(idx, 1); l.splice(idx + dir, 0, c); return { ...x, categories: l } })
  const baseCat = base.categories.find(c => c.value === sel)
  async function addCategory() {
    const name = (await promptDialog({ title: 'Add a category', message: 'The name professionals see, e.g. "Respiratory Therapist (RT)". It is also saved on their profile, so choose it carefully.', confirmText: 'Add category' }))?.trim()
    if (!name) return
    if (d.categories.some(c => c.value.toLowerCase() === name.toLowerCase() || c.label.toLowerCase() === name.toLowerCase())) { toast.error('A category with that name already exists.'); return }
    const fields = Object.fromEntries(OPTION_KEYS.map(k => [k, []]))
    setD(x => ({ ...x, categories: [...x.categories, { value: name, label: name, group: 'Other', summary: '', hidden: false, roles: [name], fields }] }))
    setSel(name)
  }
  return (
    <div className="cl-cats">
      <Card title="Categories" flush footer={<button type="button" className="ad-btn ad-btn--outline ad-btn--sm" onClick={addCategory}><FiPlus aria-hidden="true" />Add a category</button>}>
        <ul className="cl-catlist">
          {groups.map(g => (
            <li key={g}>
              <div className="cl-group"><FiFolder aria-hidden="true" /> {g}</div>
              <ul>
                {d.categories.filter(c => c.group === g).map(c => {
                  const n = (usage?.roles?.[c.value] || 0) + (c.roles || []).filter(r => r !== c.value).reduce((s, r) => s + (usage?.roles?.[r] || 0), 0)
                  return (
                    <li key={c.value}>
                      <button type="button" className={`cl-cat${c.value === sel ? ' is-active' : ''}${c.hidden ? ' is-hidden' : ''}`} onClick={() => setSel(c.value)} aria-pressed={c.value === sel}>
                        <span>{c.label}</span>
                        <span className="ad-sub">{c.hidden ? 'Hidden · ' : ''}{num(n)} professional{n === 1 ? '' : 's'}{!base.categories.some(x => x.value === c.value) ? ' · new' : ''}</span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            </li>
          ))}
        </ul>
      </Card>
      {cat && (
        <div className="cl-catedit">
          <Card title={cat.label || 'Category'} subtitle={`Saved on profiles as "${cat.value}"${baseCat && baseCat.label !== cat.label ? ` · was "${baseCat.label}"` : ''}`}
            actions={<span className="ad-actions">
              <button type="button" className="ad-btn ad-btn--icon ad-btn--sm" aria-label="Move category up" disabled={idx === 0} onClick={() => move(-1)}><FiArrowUp /></button>
              <button type="button" className="ad-btn ad-btn--icon ad-btn--sm" aria-label="Move category down" disabled={idx === d.categories.length - 1} onClick={() => move(1)}><FiArrowDown /></button>
            </span>}>
            <div className="ad-form-row">
              <div className="ad-field"><label className="ad-label" htmlFor="cl-name">Name</label><input id="cl-name" className="ad-input" maxLength={120} value={cat.label} onChange={e => setCat({ label: e.target.value })} /></div>
              <div className="ad-field"><label className="ad-label" htmlFor="cl-group">Group</label><input id="cl-group" className="ad-input" list="cl-groups" maxLength={60} value={cat.group} onChange={e => setCat({ group: e.target.value })} /><datalist id="cl-groups">{groups.map(g => <option key={g} value={g} />)}</datalist></div>
            </div>
            <div className="ad-field"><label className="ad-label" htmlFor="cl-sum">Summary</label><input id="cl-sum" className="ad-input" maxLength={300} value={cat.summary} onChange={e => setCat({ summary: e.target.value })} /><span className="ad-hint">One line shown under the category picker.</span></div>
            <div style={{ display: 'flex', gap: 10, alignItems: 'center', marginTop: 6 }}>
              <Switch on={!cat.hidden} onChange={v => setCat({ hidden: !v })} label={`Category ${cat.label}: ${cat.hidden ? 'hidden' : 'shown'}`} />
              <span>{cat.hidden ? 'Hidden: not offered at registration or in search. Professionals who have it keep it.' : 'Shown at registration, on profiles and in search.'}</span>
            </div>
          </Card>
          <div className="ad-grid ad-grid--2" style={{ alignItems: 'start', marginTop: 16 }}>
            {OPTION_KEYS.map(k => <ListEditor key={`${cat.value}-${k}`} title={CATEGORY_OPTION_LABELS[k]} hint={k === 'certifications' ? 'Suggested when adding a credential and offered as a search filter.' : null} list={cat.fields[k]} baseList={baseCat?.fields?.[k]} usage={k === 'certifications' ? null : usage?.caregiver?.[k]} onChange={v => setCat({ fields: { ...cat.fields, [k]: v } })} />)}
          </div>
          <p className="ad-hint" style={{ marginTop: 10 }}>Profile counts are across all professionals. Renaming an option here updates professionals in this category only.</p>
        </div>
      )}
    </div>
  )
}

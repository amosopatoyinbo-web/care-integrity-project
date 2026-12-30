import { useEffect, useMemo, useState } from 'react'
import { FiSave, FiRotateCcw, FiExternalLink, FiClock, FiCheckSquare } from 'react-icons/fi'
import { adminContentApi } from '../../lib/api'
import { toast, confirmDialog } from '../../components/feedback/feedback'
import { RequirePerm } from '../AdminLayout'
import { PageHeader, Card, Alert, Pill, Accordion, fmtDateTime } from '../ui'

/* Admin → The 10 Standards (Phase 5b): edit the wording of each standard and the commitment professionals
   accept at registration. Always exactly 10; each has a fixed key, so renaming one updates recognitions
   already given. Shown on the Standards page, at registration and in the recognition form. */
const toForm = d => ({ items: d.items.map(s => ({ key: s.key, num: s.num, name: s.name, tagline: s.tagline, description: s.description, tags: (s.tags || []).join(', ') })), commitmentText: d.commitment.text })
const tagsOf = t => t.split(',').map(x => x.trim()).filter(Boolean)
function problems(f) {
  const e = []
  f.items.forEach(s => {
    if (s.name.trim().length < 2) e.push(`Standard ${s.num}: add a name.`)
    if (s.tagline.trim().length < 2) e.push(`Standard ${s.num}: add a tagline.`)
    if (s.description.trim().length < 10) e.push(`Standard ${s.num}: add a description (at least 10 characters).`)
    if (tagsOf(s.tags).length > 8) e.push(`Standard ${s.num}: up to 8 tags.`)
  })
  if (new Set(f.items.map(s => s.name.trim().toLowerCase())).size !== f.items.length) e.push('Two standards cannot have the same name.')
  if (f.commitmentText.trim().length < 10) e.push('Add the commitment wording.')
  return e
}

export default function StandardsEditor() {
  const [d, setD] = useState(null)
  const [f, setF] = useState(null)
  const [busy, setBusy] = useState(false)
  const apply = r => { setD(r); setF(toForm(r)) }
  useEffect(() => { adminContentApi.standards().then(apply).catch(e => toast.error(e.message)) }, [])
  const orig = useMemo(() => (d ? JSON.stringify(toForm(d)) : ''), [d])
  const dirty = f && JSON.stringify(f) !== orig
  useEffect(() => {
    if (!dirty) return
    const h = e => { e.preventDefault(); e.returnValue = '' }
    window.addEventListener('beforeunload', h)
    return () => window.removeEventListener('beforeunload', h)
  }, [dirty])
  const errs = f ? problems(f) : []
  const setItem = (key, patch) => setF(x => ({ ...x, items: x.items.map(s => (s.key === key ? { ...s, ...patch } : s)) }))
  const changedKeys = f && d ? f.items.filter(s => { const o = d.items.find(x => x.key === s.key); return s.name !== o.name || s.tagline !== o.tagline || s.description !== o.description || s.tags !== (o.tags || []).join(', ') }).map(s => s.key) : []
  const commitmentChanged = f && d && f.commitmentText.trim() !== d.commitment.text
  const renamed = f && d ? f.items.filter(s => s.name.trim() !== d.items.find(x => x.key === s.key).name) : []

  async function save() {
    if (errs.length) { toast.error(errs[0]); return }
    const lines = [
      changedKeys.length && `Changed: ${changedKeys.map(k => f.items.find(s => s.key === k).name.trim()).join(', ')}.`,
      renamed.length && `Renamed standards also update recognitions already given and the names on profiles.`,
      commitmentChanged && `New commitment wording (version ${d.commitment.version + 1}). It applies to new registrations only; professionals already registered keep the version they accepted.`,
    ].filter(Boolean).join('\n\n')
    if (!(await confirmDialog({ title: 'Publish the 10 Standards?', message: `${lines}\n\nThe Standards page, registration and the recognition form show the new wording within a minute.`, confirmText: 'Publish' }))) return
    setBusy(true)
    try {
      apply(await adminContentApi.saveStandards({ items: f.items.map(s => ({ key: s.key, name: s.name.trim(), tagline: s.tagline.trim(), description: s.description.trim(), tags: tagsOf(s.tags) })), commitmentText: f.commitmentText.trim() }))
      toast.success('The 10 Standards are published.')
    } catch (e) { toast.error(e.errors?.[0]?.message || e.message) } finally { setBusy(false) }
  }
  async function restore(h) {
    if (!(await confirmDialog({ title: `Restore version ${h.version}?`, message: `${h.original ? 'The original wording' : `The wording published ${fmtDateTime(h.at)}`} is published again. The current wording stays in the history.`, confirmText: 'Restore' }))) return
    try { apply(await adminContentApi.restoreStandards(h.version)); toast.success(`Version ${h.version} restored.`) } catch (e) { toast.error(e.message) }
  }
  async function reset() {
    if (!(await confirmDialog({ title: 'Go back to the original wording?', message: 'All 10 standards and the commitment return to the wording the site started with. The current wording stays in the history.', confirmText: 'Use original wording' }))) return
    try { apply(await adminContentApi.resetStandards()); toast.success('Original wording restored.') } catch (e) { toast.error(e.message) }
  }
  return (
    <>
      <PageHeader title="The 10 Standards" subtitle="The wording of the Care Integrity Standards and the commitment professionals accept at registration." crumbs={[{ label: 'Content' }, { label: 'The 10 Standards' }]}
        actions={<>
          <a className="ad-btn ad-btn--outline" href="/standards" target="_blank" rel="noopener noreferrer"><FiExternalLink aria-hidden="true" />View page</a>
          <button type="button" className="ad-btn ad-btn--outline" disabled={!dirty || busy} onClick={() => setF(toForm(d))}><FiRotateCcw aria-hidden="true" />Undo changes</button>
          <button type="button" className="ad-btn ad-btn--primary" disabled={!dirty || busy} onClick={save}><FiSave aria-hidden="true" />{busy ? 'Publishing…' : 'Publish'}</button>
        </>} />
      <RequirePerm perm="content.pages">
        <div style={{ marginBottom: 16 }}><Alert kind="info">There are always exactly 10 standards; you change their wording, not their number. They appear on the Standards page, at registration and in the form employers use to give recognition.</Alert></div>
        {!f ? <div className="ad-card ad-skel" style={{ height: 420 }} /> : (
          <div className="ad-grid ad-grid--main" style={{ alignItems: 'start' }}>
            <div>
              {f.items.map(s => {
                const changed = changedKeys.includes(s.key)
                return (
                  <Accordion key={s.key} title={`${s.num}  ${s.name || '(no name)'}`} subtitle={s.tagline} right={changed ? <Pill status="info">Unsaved</Pill> : null}>
                    <div className="ad-form-row">
                      <div className="ad-field"><label className="ad-label" htmlFor={`st-n-${s.key}`}>Name</label><input id={`st-n-${s.key}`} className="ad-input" maxLength={60} value={s.name} onChange={e => setItem(s.key, { name: e.target.value })} /></div>
                      <div className="ad-field"><label className="ad-label" htmlFor={`st-t-${s.key}`}>Tagline</label><input id={`st-t-${s.key}`} className="ad-input" maxLength={160} value={s.tagline} onChange={e => setItem(s.key, { tagline: e.target.value })} /></div>
                    </div>
                    <div className="ad-field"><label className="ad-label" htmlFor={`st-d-${s.key}`}>Description</label><textarea id={`st-d-${s.key}`} className="ad-textarea" rows={5} maxLength={1500} value={s.description} onChange={e => setItem(s.key, { description: e.target.value })} /></div>
                    <div className="ad-field"><label className="ad-label" htmlFor={`st-g-${s.key}`}>Tags</label><input id={`st-g-${s.key}`} className="ad-input" value={s.tags} onChange={e => setItem(s.key, { tags: e.target.value })} /><span className="ad-hint">Separate with commas. Shown under the description on the Standards page.</span></div>
                  </Accordion>
                )
              })}
            </div>
            <div className="ad-grid">
              <Card title={<h2><FiCheckSquare aria-hidden="true" style={{ marginRight: 8, verticalAlign: -2 }} />Commitment at registration</h2>} subtitle="The sentence professionals check before creating their account.">
                <div className="ad-field"><label className="ad-label" htmlFor="st-c">Wording</label><textarea id="st-c" className="ad-textarea" rows={4} maxLength={600} value={f.commitmentText} onChange={e => setF(x => ({ ...x, commitmentText: e.target.value }))} /></div>
                <p className="ad-hint" style={{ margin: 0 }}>Version {d.commitment.version}{commitmentChanged ? ` → ${d.commitment.version + 1} when published` : ''}. A change applies to new registrations only; each professional's profile records the version they accepted.</p>
              </Card>
              <Card title={<h2><FiClock aria-hidden="true" style={{ marginRight: 8, verticalAlign: -2 }} />Versions</h2>} subtitle={d.edited ? `Version ${d.version} published ${fmtDateTime(d.publishedAt)}${d.publishedBy ? ` by ${d.publishedBy}` : ''}.` : 'The original wording is in use.'}
                footer={d.edited && <button type="button" className="ad-btn ad-btn--ghost ad-btn--sm" onClick={reset}><FiRotateCcw aria-hidden="true" />Use the original wording</button>}>
                {d.history.length === 0 ? <p className="ad-hint" style={{ margin: 0 }}>Earlier versions appear here after you publish.</p> : (
                  <ul className="ad-list" style={{ margin: 0, padding: 0, listStyle: 'none' }}>
                    {d.history.map(h => (
                      <li key={`${h.version}-${h.at}`} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, padding: '8px 0', borderBottom: '1px solid var(--ad-border)' }}>
                        <span><strong>Version {h.version}</strong><span className="ad-sub">{h.original ? 'Original wording' : `${fmtDateTime(h.at)}${h.by ? ` · ${h.by}` : ''}`}</span></span>
                        <button type="button" className="ad-btn ad-btn--ghost ad-btn--sm" onClick={() => restore(h)}>Restore</button>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
              {errs.length > 0 && dirty && <Alert kind="warning">{errs[0]}</Alert>}
            </div>
          </div>
        )}
      </RequirePerm>
    </>
  )
}

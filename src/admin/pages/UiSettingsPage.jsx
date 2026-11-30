import { useEffect, useMemo, useState } from 'react'
import { FiHome, FiFileText, FiUserPlus, FiCompass, FiUser, FiBriefcase, FiLayout, FiSearch, FiExternalLink, FiRotateCcw, FiSave, FiInfo } from 'react-icons/fi'
import { uiSettingsApi } from '../../lib/api'
import { toast, confirmDialog } from '../../components/feedback/feedback'
import { UI_GROUPS, UI_BY_KEY } from '../../constants/uiComponents'
import { RequirePerm } from '../AdminLayout'
import { PageHeader, Card, Accordion, Switch, Alert, Pill, fmtDateTime } from '../ui'

/* Admin → UI Settings: show or hide each user-side component. Saved as one change, applied for everyone. */
const ICONS = { home: FiHome, pages: FiFileText, signup: FiUserPlus, nav: FiCompass, cgdash: FiUser, agdash: FiBriefcase, profile: FiLayout, browse: FiSearch }

export default function UiSettingsPage() {
  const [saved, setSaved] = useState(null)
  const [hidden, setHidden] = useState([])
  const [meta, setMeta] = useState({})
  const [busy, setBusy] = useState(false)
  const [filter, setFilter] = useState('')
  useEffect(() => { uiSettingsApi.get().then(r => { setSaved(r.hidden); setHidden(r.hidden); setMeta(r) }).catch(e => toast.error(e.message)) }, [])
  const dirty = saved && JSON.stringify([...hidden].sort()) !== JSON.stringify([...saved].sort())
  const changes = useMemo(() => {
    if (!saved) return { off: [], on: [] }
    return { off: hidden.filter(k => !saved.includes(k)), on: saved.filter(k => !hidden.includes(k)) }
  }, [hidden, saved])
  useEffect(() => {
    if (!dirty) return
    const h = e => { e.preventDefault(); e.returnValue = '' }
    window.addEventListener('beforeunload', h)
    return () => window.removeEventListener('beforeunload', h)
  }, [dirty])
  const toggle = (key, on) => setHidden(h => (on ? h.filter(k => k !== key) : [...new Set([...h, key])]))
  const setGroup = (g, on) => setHidden(h => (on ? h.filter(k => !g.items.some(i => i.key === k)) : [...new Set([...h, ...g.items.map(i => i.key)])]))
  async function save() {
    const label = k => UI_BY_KEY[k]?.label || k
    const msg = [changes.off.length && `Hide: ${changes.off.map(label).join(', ')}.`, changes.on.length && `Show: ${changes.on.map(label).join(', ')}.`].filter(Boolean).join('\n\n')
    if (!(await confirmDialog({ title: 'Apply these changes for all users?', message: `${msg}\n\nVisitors see the change within a few minutes (or when they reload the page).`, confirmText: 'Apply changes' }))) return
    setBusy(true)
    try { const r = await uiSettingsApi.save(hidden); setSaved(r.hidden); setHidden(r.hidden); setMeta(r); toast.success('UI settings saved.') } catch (e) { toast.error(e.message) } finally { setBusy(false) }
  }
  async function reset() {
    if (!(await confirmDialog({ title: 'Show every component?', message: 'All user-side components become visible again (after you click Save).', confirmText: 'Show all' }))) return
    setHidden([])
  }
  const q = filter.trim().toLowerCase()
  return (
    <>
      <PageHeader title="UI Settings" subtitle="Show or hide components on the user side of the platform." crumbs={[{ label: 'Settings' }, { label: 'UI Settings' }]}
        actions={<>
          <button type="button" className="ad-btn ad-btn--outline" onClick={reset} disabled={!saved || hidden.length === 0}><FiRotateCcw aria-hidden="true" />Show all</button>
          <button type="button" className="ad-btn ad-btn--primary" onClick={save} disabled={!dirty || busy}><FiSave aria-hidden="true" />{busy ? 'Saving…' : dirty ? `Save ${changes.off.length + changes.on.length} change${changes.off.length + changes.on.length === 1 ? '' : 's'}` : 'Saved'}</button>
        </>} />
      <RequirePerm perm="settings.ui">
        <div className="ad-grid" style={{ marginBottom: 16 }}>
          <Alert kind="info">Hiding a component removes it from view only. Security and data rules stay in force. Features such as Recognition, Accountability, memberships and payments keep their own switches on Feature Switches and Billing.</Alert>
          {meta.updatedAt && <p className="ad-hint" style={{ margin: 0 }}>Last saved {fmtDateTime(meta.updatedAt)}{meta.updatedBy ? ` by ${meta.updatedBy}` : ''}. {hidden.length} component{hidden.length === 1 ? '' : 's'} hidden.</p>}
        </div>
        <Card flush>
          <div className="ad-filters" style={{ borderBottom: 'none' }}>
            <label className="ad-filters__search"><FiSearch aria-hidden="true" /><input type="search" value={filter} onChange={e => setFilter(e.target.value)} placeholder="Find a component" aria-label="Find a component" /></label>
          </div>
        </Card>
        <div style={{ marginTop: 16 }}>
          {!saved ? <div className="ad-card ad-skel" style={{ height: 300 }} /> : UI_GROUPS.map(g => {
            const items = g.items.filter(i => !q || i.label.toLowerCase().includes(q) || g.label.toLowerCase().includes(q))
            if (!items.length) return null
            const off = g.items.filter(i => hidden.includes(i.key)).length
            const Icon = ICONS[g.key] || FiLayout
            return (
              <Accordion key={g.key} icon={Icon} title={g.label} subtitle={`${g.items.length - off} of ${g.items.length} shown${g.description ? ` · ${g.description}` : ''}`} defaultOpen={!!q}
                right={<span className="ad-actions">{off > 0 && <Pill status="warning">{off} hidden</Pill>}<button type="button" className="ad-btn ad-btn--ghost ad-btn--sm" onClick={() => setGroup(g, off > 0)}>{off > 0 ? 'Show all' : 'Hide all'}</button></span>}>
                {items.map(i => {
                  const on = !hidden.includes(i.key)
                  const changed = saved.includes(i.key) !== !on
                  return (
                    <div key={i.key} className="ad-ui-row">
                      <div className="ad-ui-row__text">
                        <strong id={`ui-${i.key}`}>{i.label}{changed && <Pill status="info">Unsaved</Pill>}</strong>
                        {(i.description || i.note || i.route) && <span>{[i.description, i.route && `Page: ${i.route}`, i.note].filter(Boolean).join(' · ')}</span>}
                      </div>
                      <div className="ad-ui-row__side">
                        {i.preview && <a className="ad-btn ad-btn--icon" href={i.preview} target="_blank" rel="noopener noreferrer" aria-label={`Preview ${i.label}`} title="Preview"><FiExternalLink /></a>}
                        <span className="ad-sub" style={{ minWidth: 48, textAlign: 'right' }}>{on ? 'Shown' : 'Hidden'}</span>
                        <Switch on={on} onChange={v => toggle(i.key, v)} label={`${i.label}: ${on ? 'shown' : 'hidden'}`} />
                      </div>
                    </div>
                  )
                })}
              </Accordion>
            )
          })}
        </div>
        <p className="ad-hint" style={{ marginTop: 14 }}><FiInfo aria-hidden="true" /> Preview links open the website in a new tab. Saved changes show for visitors after a reload.</p>
      </RequirePerm>
    </>
  )
}

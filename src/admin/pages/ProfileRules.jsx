import { useEffect, useMemo, useState } from 'react'
import { FiUser, FiBriefcase, FiSave, FiRotateCcw, FiCheckCircle, FiAlertCircle } from 'react-icons/fi'
import { adminProfileRulesApi } from '../../lib/api'
import { toast, confirmDialog } from '../../components/feedback/feedback'
import { RequirePerm } from '../AdminLayout'
import { PageHeader, Card, Kpi, Alert, Pill, num } from '../ui'

/* Admin → Profile Completion Rules (Phase 5b): which checklist items count towards "Complete your profile".
   Required = counts towards the percentage; Recommended = shown but not counted; Off = not shown. */
const OPTIONS = [['required', 'Required'], ['recommended', 'Recommended'], ['off', 'Off']]
const TYPES = [['caregiver', 'Healthcare professionals', FiUser], ['agency', 'Employers', FiBriefcase]]

export default function ProfileRules() {
  const [d, setD] = useState(null)
  const [rules, setRules] = useState(null)
  const [busy, setBusy] = useState(false)
  const apply = r => { setD(r); setRules(JSON.parse(JSON.stringify(r.rules))) }
  useEffect(() => { adminProfileRulesApi.get().then(apply).catch(e => toast.error(e.message)) }, [])
  const changes = useMemo(() => (d && rules ? TYPES.flatMap(([t]) => d.items[t].filter(i => rules[t][i.key] !== d.rules[t][i.key]).map(i => ({ t, ...i }))) : []), [d, rules])
  async function save() {
    for (const [t, label] of TYPES) if (!d.items[t].some(i => rules[t][i.key] === 'required')) { toast.error(`Keep at least one required item for ${label.toLowerCase()}.`); return }
    const lines = changes.map(c => `${c.t === 'caregiver' ? 'Professionals' : 'Employers'}: ${c.label} → ${OPTIONS.find(o => o[0] === rules[c.t][c.key])[1]}`).join('\n')
    if (!(await confirmDialog({ title: 'Save profile completion rules?', message: `${lines}\n\nDashboards show the new checklist the next time they load.`, confirmText: 'Save rules' }))) return
    setBusy(true)
    try { apply(await adminProfileRulesApi.save(rules)); toast.success('Profile completion rules saved.') } catch (e) { toast.error(e.message) } finally { setBusy(false) }
  }
  return (
    <>
      <PageHeader title="Profile Completion Rules" subtitle={'Choose which steps count towards "Complete your profile" on the professional and employer dashboards.'} crumbs={[{ label: 'Settings' }, { label: 'Profile Completion Rules' }]}
        actions={<>
          <button type="button" className="ad-btn ad-btn--outline" disabled={!changes.length || busy} onClick={() => setRules(JSON.parse(JSON.stringify(d.rules)))}><FiRotateCcw aria-hidden="true" />Undo changes</button>
          <button type="button" className="ad-btn ad-btn--primary" disabled={!changes.length || busy} onClick={save}><FiSave aria-hidden="true" />{busy ? 'Saving…' : changes.length ? `Save ${changes.length} change${changes.length === 1 ? '' : 's'}` : 'Saved'}</button>
        </>} />
      <RequirePerm perm="settings.profile">
        <div className="ad-grid ad-grid--kpi" style={{ marginBottom: 20 }}>
          {TYPES.map(([t, label, Icon]) => {
            const r = d?.report?.[t]
            return <Kpi key={t} icon={Icon} color={t === 'caregiver' ? 'green' : 'blue'} label={`${label}: complete profiles`} value={r ? `${num(r.complete)} of ${num(r.profiles)}` : '—'} sub={r?.mostMissed ? `Most missed: ${r.mostMissed.label} (${num(r.mostMissed.missing)})` : r ? 'Nothing missing' : ' '} />
          })}
        </div>
        <div style={{ marginBottom: 16 }}><Alert kind="info">Required steps make up the percentage. Recommended steps still appear in the checklist, marked "recommended". Off hides a step. The rules only change the checklist; no profile data is changed.</Alert></div>
        {!rules ? <div className="ad-card ad-skel" style={{ height: 360 }} /> : (
          <div className="ad-grid ad-grid--2" style={{ alignItems: 'start' }}>
            {TYPES.map(([t, label, Icon]) => (
              <Card key={t} title={<h2><Icon aria-hidden="true" style={{ marginRight: 8, verticalAlign: -2 }} />{label}</h2>} subtitle={`${d.items[t].filter(i => rules[t][i.key] === 'required').length} required · ${d.items[t].filter(i => rules[t][i.key] === 'recommended').length} recommended`} flush>
                <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
                  {d.items[t].map(i => {
                    const miss = d.report[t].missing.find(m => m.key === i.key)?.missing ?? d.report[t].profiles
                    const changed = rules[t][i.key] !== d.rules[t][i.key]
                    return (
                      <li key={i.key} style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', justifyContent: 'space-between', padding: '12px 18px', borderTop: '1px solid var(--ad-border)' }}>
                        <span style={{ minWidth: 0, flex: '1 1 180px' }}>
                          <strong>{i.label}</strong>{changed && <> <Pill status="info">Unsaved</Pill></>}
                          <span className="ad-sub">{miss ? <><FiAlertCircle aria-hidden="true" style={{ verticalAlign: -2 }} /> Missing on {num(miss)} of {num(d.report[t].profiles)} profiles</> : <><FiCheckCircle aria-hidden="true" style={{ verticalAlign: -2 }} /> Done on every profile</>}</span>
                        </span>
                        <span className="ad-tabs ad-tabs--pills" role="radiogroup" aria-label={`${i.label}: rule`} style={{ border: 0, padding: 0, margin: 0 }}>
                          {OPTIONS.map(([v, l]) => (
                            <button key={v} type="button" role="radio" aria-checked={rules[t][i.key] === v} className={`ad-tab${rules[t][i.key] === v ? ' is-active' : ''}`} onClick={() => setRules(x => ({ ...x, [t]: { ...x[t], [i.key]: v } }))}>{l}</button>
                          ))}
                        </span>
                      </li>
                    )
                  })}
                </ul>
              </Card>
            ))}
          </div>
        )}
      </RequirePerm>
    </>
  )
}

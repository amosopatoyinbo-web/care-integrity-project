import { useEffect, useMemo, useState } from 'react'
import { FiBriefcase, FiLifeBuoy, FiClock, FiArchive, FiSave, FiRotateCcw } from 'react-icons/fi'
import { adminSystemApi } from '../../lib/api'
import { toast, confirmDialog } from '../../components/feedback/feedback'
import { RequirePerm } from '../AdminLayout'
import { PageHeader, Card, Alert, Pill } from '../ui'

/* Admin → Platform Settings (Phase 5a): organisation details, support contact, reminder timings and
   how long files and deleted accounts are kept. Every default equals the value the platform used before. */
const SECTIONS = [
  { key: 'org', title: 'Organisation details', icon: FiBriefcase, subtitle: 'Printed at the top of every invoice and receipt.', fields: [
    { key: 'orgName', label: 'Organisation name', max: 120, required: true },
    { key: 'orgTagline', label: 'Tagline', max: 120 },
    { key: 'orgWebsite', label: 'Website', max: 120 },
    { key: 'orgAddress', label: 'Postal address', max: 300, multiline: true, hint: 'Optional. Shown on invoices when set.' },
    { key: 'orgEmail', label: 'Billing email', max: 200, type: 'email', hint: 'Optional. Shown on invoices when set.' },
    { key: 'orgPhone', label: 'Phone', max: 40, hint: 'Optional. Shown on invoices when set.' },
    { key: 'orgTaxId', label: 'Tax ID', max: 60, hint: 'Optional, for example an EIN or VAT number. Shown on invoices when set.' },
  ] },
  { key: 'support', title: 'Support contact', icon: FiLifeBuoy, subtitle: 'Shown to members in the website footer.', fields: [
    { key: 'supportEmail', label: 'Support email', max: 200, type: 'email' },
    { key: 'supportPhone', label: 'Support phone', max: 40, hint: 'Optional.' },
  ] },
  { key: 'reminders', title: 'Interview reminders', icon: FiClock, subtitle: 'When the reminder and follow-up emails go out.', fields: [
    { key: 'reminderFirstHours', label: 'First reminder', unit: 'hours before', num: [2, 168] },
    { key: 'reminderSecondMinutes', label: 'Second reminder', unit: 'minutes before', num: [10, 180] },
    { key: 'followUpMinutes', label: 'Follow-up after the interview', unit: 'minutes after the start', num: [15, 1440], hint: 'The follow-up job runs once an hour, so emails can go out up to an hour later.' },
  ] },
  { key: 'retention', title: 'Files and deleted accounts', icon: FiArchive, subtitle: 'How long things are kept before they are removed automatically.', fields: [
    { key: 'idRetentionDays', label: 'Keep ID documents after review', unit: 'days', num: [1, 365], hint: 'Applies to reviews decided after the change.' },
    { key: 'documentAccessDays', label: 'Employer access to shared documents', unit: 'days', num: [1, 365], hint: 'Applies to access granted after the change.' },
    { key: 'restoreDays', label: 'Deleted accounts can be restored for', unit: 'days', num: [1, 365], hint: 'After this, the account is removed for good.' },
  ] },
]
const FIELDS = SECTIONS.flatMap(s => s.fields)
const BY_KEY = Object.fromEntries(FIELDS.map(f => [f.key, f]))
const norm = v => (v === undefined || v === null ? '' : String(v))
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function validate(f) {
  const e = {}
  for (const d of FIELDS) {
    const v = norm(f[d.key]).trim()
    if (d.required && v.length < 2) e[d.key] = 'Enter at least 2 characters.'
    else if (d.type === 'email' && v && !EMAIL.test(v)) e[d.key] = 'Enter a valid email address.'
    else if (d.num) {
      const n = Number(v)
      if (!v || !Number.isInteger(n) || n < d.num[0] || n > d.num[1]) e[d.key] = `Enter a whole number from ${d.num[0]} to ${d.num[1]}.`
    }
  }
  if (!e.reminderFirstHours && !e.reminderSecondMinutes && Number(f.reminderFirstHours) * 60 <= Number(f.reminderSecondMinutes) + 60) e.reminderFirstHours = 'The first reminder must be more than an hour before the second.'
  return e
}

export default function PlatformSettings() {
  const [saved, setSaved] = useState(null)
  const [defaults, setDefaults] = useState({})
  const [f, setF] = useState({})
  const [busy, setBusy] = useState(false)
  const [tried, setTried] = useState(false)
  const apply = r => { const v = Object.fromEntries(FIELDS.map(d => [d.key, norm(r.values[d.key])])); setSaved(v); setF(v); setDefaults(r.defaults || {}) }
  useEffect(() => { adminSystemApi.platform().then(apply).catch(e => toast.error(e.message)) }, [])
  const changed = useMemo(() => (saved ? FIELDS.filter(d => norm(f[d.key]).trim() !== saved[d.key]).map(d => d.key) : []), [f, saved])
  const errors = useMemo(() => validate(f), [f])
  useEffect(() => {
    if (!changed.length) return
    const h = e => { e.preventDefault(); e.returnValue = '' }
    window.addEventListener('beforeunload', h)
    return () => window.removeEventListener('beforeunload', h)
  }, [changed.length])
  async function save() {
    setTried(true)
    if (Object.keys(errors).length) { toast.error('Please fix the highlighted fields.'); return }
    const keys = new Set(changed)
    if (keys.has('reminderFirstHours') || keys.has('reminderSecondMinutes')) { keys.add('reminderFirstHours'); keys.add('reminderSecondMinutes') }
    const body = Object.fromEntries([...keys].map(k => [k, BY_KEY[k].num ? Number(f[k]) : norm(f[k]).trim()]))
    const list = changed.map(k => `${BY_KEY[k].label}: ${saved[k] || '(empty)'} → ${norm(f[k]).trim() || '(empty)'}`).join('\n')
    if (!(await confirmDialog({ title: 'Save platform settings?', message: `${list}\n\nThe change takes effect within a minute and is recorded in the Audit Log.`, confirmText: 'Save changes' }))) return
    setBusy(true)
    try { apply(await adminSystemApi.savePlatform(body)); setTried(false); toast.success('Platform settings saved.') } catch (e) { toast.error(e.message) } finally { setBusy(false) }
  }
  return (
    <>
      <PageHeader title="Platform Settings" subtitle="Organisation details, support contact, reminder timings and how long files are kept." crumbs={[{ label: 'Settings' }, { label: 'Platform Settings' }]}
        actions={<>
          <button type="button" className="ad-btn ad-btn--outline" disabled={!changed.length || busy} onClick={() => { setF(saved); setTried(false) }}><FiRotateCcw aria-hidden="true" />Undo changes</button>
          <button type="button" className="ad-btn ad-btn--primary" disabled={!changed.length || busy} onClick={save}><FiSave aria-hidden="true" />{busy ? 'Saving…' : changed.length ? `Save ${changed.length} change${changed.length === 1 ? '' : 's'}` : 'Saved'}</button>
        </>} />
      <RequirePerm perm="settings.platform">
        <div style={{ marginBottom: 16 }}><Alert kind="info">Each setting starts at the value the platform has always used. "Use default" puts that value back.</Alert></div>
        {!saved ? <div className="ad-card ad-skel" style={{ height: 400 }} /> : (
          <div className="ad-grid ad-grid--2" style={{ alignItems: 'start' }}>
            {SECTIONS.map(s => (
              <Card key={s.key} title={<h2><s.icon aria-hidden="true" style={{ marginRight: 8, verticalAlign: -2 }} />{s.title}</h2>} subtitle={s.subtitle}>
                {s.fields.map(d => {
                  const id = `ps-${d.key}`
                  const err = (tried || changed.includes(d.key)) && errors[d.key]
                  const def = norm(defaults[d.key])
                  const isDefault = norm(f[d.key]).trim() === def
                  const props = { id, className: 'ad-input', value: f[d.key], 'aria-invalid': !!err, 'aria-describedby': `${id}-h`, onChange: e => setF(x => ({ ...x, [d.key]: e.target.value })) }
                  return (
                    <div key={d.key} className="ad-field">
                      <label className="ad-label" htmlFor={id}>{d.label}{changed.includes(d.key) && <> <Pill status="info">Unsaved</Pill></>}</label>
                      {d.num ? (
                        <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <input {...props} type="number" inputMode="numeric" min={d.num[0]} max={d.num[1]} step={1} style={{ maxWidth: 120 }} />
                          <span className="ad-sub">{d.unit}</span>
                        </span>
                      ) : d.multiline ? <textarea {...props} className="ad-textarea" rows={3} maxLength={d.max} />
                        : <input {...props} type={d.type || 'text'} maxLength={d.max} />}
                      <span id={`${id}-h`} className="ad-hint" style={err ? { color: 'var(--ad-red)' } : undefined}>
                        {err || d.hint}{!err && def && !isDefault && <> {d.hint ? ' ' : ''}Default: {def}{d.unit ? ` ${d.unit}` : ''}. <button type="button" className="ad-link" style={{ background: 'none', border: 0, padding: 0, color: 'var(--ad-primary)', cursor: 'pointer' }} onClick={() => setF(x => ({ ...x, [d.key]: def }))}>Use default</button></>}
                      </span>
                    </div>
                  )
                })}
              </Card>
            ))}
          </div>
        )}
      </RequirePerm>
    </>
  )
}

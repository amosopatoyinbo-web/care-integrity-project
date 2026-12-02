import { useCallback, useEffect, useMemo, useState } from 'react'
import { FiUserX, FiGlobe, FiDollarSign, FiMonitor, FiLink, FiSave, FiRotateCcw, FiLogOut, FiLock } from 'react-icons/fi'
import { adminSystemApi, staffApi } from '../../lib/api'
import { toast, confirmDialog } from '../../components/feedback/feedback'
import { RequirePerm, useAdmin } from '../AdminLayout'
import { PageHeader, Card, Alert, Pill, DataTable, Switch, fmtDateTime, ago, money } from '../ui'

/* Admin → Security Settings (Phase 5a): sign-in lockout rules, the refund limit, admin sessions and
   allowed website addresses. Everyone with System access can view; only a Super Admin can change. */
const LOCK = [
  { key: 'user', title: 'Lock an account after failed sign-ins', icon: FiUserX, subtitle: 'Protects one account from password guessing.', fields: [
    { key: 'userLockAttempts', label: 'Failed attempts', unit: 'attempts', num: [3, 50] },
    { key: 'userLockWindowMinutes', label: 'Counted over', unit: 'minutes', num: [1, 1440] },
    { key: 'userLockMinutes', label: 'Locked for', unit: 'minutes', num: [1, 1440] },
  ] },
  { key: 'ip', title: 'Block a network after failed sign-ins', icon: FiGlobe, subtitle: 'Protects against one connection trying many accounts.', fields: [
    { key: 'ipLockAttempts', label: 'Failed attempts', unit: 'attempts', num: [5, 500] },
    { key: 'ipLockWindowMinutes', label: 'Counted over', unit: 'minutes', num: [1, 1440] },
    { key: 'ipLockMinutes', label: 'Blocked for', unit: 'minutes', num: [1, 1440] },
  ] },
]
const NUMS = LOCK.flatMap(s => s.fields)
const BY_KEY = Object.fromEntries(NUMS.map(f => [f.key, f]))

function toForm(v) {
  return { ...Object.fromEntries(NUMS.map(d => [d.key, String(v[d.key] ?? '')])), refundOn: v.refundLimitCents !== null && v.refundLimitCents !== undefined, refundDollars: v.refundLimitCents === null || v.refundLimitCents === undefined ? '100' : String(v.refundLimitCents / 100) }
}
function fromForm(f) {
  return { ...Object.fromEntries(NUMS.map(d => [d.key, Number(f[d.key])])), refundLimitCents: f.refundOn ? Math.round(Number(f.refundDollars) * 100) : null }
}

export default function SecuritySettings() {
  const { me } = useAdmin()
  const [d, setD] = useState(null)
  const [f, setF] = useState(null)
  const [busy, setBusy] = useState(false)
  const load = useCallback(() => adminSystemApi.security().then(r => { setD(r); setF(toForm(r.values)) }).catch(e => toast.error(e.message)), [])
  useEffect(() => { load() }, [load])
  const canEdit = !!d?.canEdit
  const before = useMemo(() => (d ? fromForm(toForm(d.values)) : null), [d])
  const after = f ? fromForm(f) : null
  const changed = before && after ? Object.keys(after).filter(k => after[k] !== before[k]) : []
  const errors = useMemo(() => {
    if (!f) return {}
    const e = {}
    for (const x of NUMS) { const n = Number(f[x.key]); if (f[x.key] === '' || !Number.isInteger(n) || n < x.num[0] || n > x.num[1]) e[x.key] = `Enter a whole number from ${x.num[0]} to ${x.num[1]}.` }
    if (f.refundOn) { const n = Number(f.refundDollars); if (f.refundDollars === '' || !Number.isFinite(n) || n < 0 || n > 1000000) e.refundDollars = 'Enter an amount from 0 to 1,000,000.' }
    return e
  }, [f])
  const label = k => (k === 'refundLimitCents' ? 'Refund limit' : `${LOCK.find(s => s.fields.some(x => x.key === k)).key === 'user' ? 'Account' : 'Network'}: ${BY_KEY[k].label.toLowerCase()}`)
  const show = (k, v) => (k === 'refundLimitCents' ? (v === null ? 'no limit' : money(v)) : `${v} ${BY_KEY[k].unit}`)
  async function save() {
    if (Object.keys(errors).length) { toast.error('Please fix the highlighted fields.'); return }
    const body = Object.fromEntries(changed.map(k => [k, after[k]]))
    const list = changed.map(k => `${label(k)}: ${show(k, before[k])} → ${show(k, after[k])}`).join('\n')
    if (!(await confirmDialog({ title: 'Save security settings?', message: `${list}\n\nThe change applies to the next sign-in or refund and is recorded in the Audit Log.`, confirmText: 'Save changes' }))) return
    setBusy(true)
    try { const r = await adminSystemApi.saveSecurity(body); setD(x => ({ ...x, ...r })); setF(toForm(r.values)); toast.success('Security settings saved.') } catch (e) { toast.error(e.message) } finally { setBusy(false) }
  }
  async function signOut(s) {
    if (!(await confirmDialog({ title: `Sign out ${s.name} everywhere?`, message: 'All their sessions end and trusted devices are forgotten. They need to sign in again with their password and two-step code.', confirmText: 'Sign out everywhere', danger: true }))) return
    try { await staffApi.signout(s.id); toast.success(`${s.name} was signed out everywhere.`); load() } catch (e) { toast.error(e.message) }
  }
  const def = k => d?.defaults?.[k]
  return (
    <>
      <PageHeader title="Security Settings" subtitle="Sign-in lockout rules, the refund limit, admin sessions and allowed website addresses." crumbs={[{ label: 'Settings' }, { label: 'Security Settings' }]}
        actions={canEdit && <>
          <button type="button" className="ad-btn ad-btn--outline" disabled={!changed.length || busy} onClick={() => setF(toForm(d.values))}><FiRotateCcw aria-hidden="true" />Undo changes</button>
          <button type="button" className="ad-btn ad-btn--primary" disabled={!changed.length || busy} onClick={save}><FiSave aria-hidden="true" />{busy ? 'Saving…' : changed.length ? `Save ${changed.length} change${changed.length === 1 ? '' : 's'}` : 'Saved'}</button>
        </>} />
      <RequirePerm perm="system.view">
        {d && !canEdit && <div style={{ marginBottom: 16 }}><Alert kind="info"><FiLock aria-hidden="true" style={{ verticalAlign: -2 }} /> Only a Super Admin can change these settings. You can view them.</Alert></div>}
        {!f ? <div className="ad-card ad-skel" style={{ height: 400 }} /> : (
          <>
            <div className="ad-grid ad-grid--2" style={{ alignItems: 'start' }}>
              {LOCK.map(s => (
                <Card key={s.key} title={<h2><s.icon aria-hidden="true" style={{ marginRight: 8, verticalAlign: -2 }} />{s.title}</h2>} subtitle={s.subtitle}>
                  {s.fields.map(x => {
                    const id = `ss-${x.key}`
                    const err = changed.includes(x.key) || errors[x.key] ? errors[x.key] : ''
                    return (
                      <div key={x.key} className="ad-field">
                        <label className="ad-label" htmlFor={id}>{x.label}</label>
                        <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <input id={id} className="ad-input" type="number" inputMode="numeric" min={x.num[0]} max={x.num[1]} step={1} style={{ maxWidth: 120 }} disabled={!canEdit} value={f[x.key]} aria-invalid={!!err} aria-describedby={`${id}-h`} onChange={e => setF(v => ({ ...v, [x.key]: e.target.value }))} />
                          <span className="ad-sub">{x.unit}</span>
                        </span>
                        <span id={`${id}-h`} className="ad-hint" style={err ? { color: 'var(--ad-red)' } : undefined}>{err || `Default: ${def(x.key)} ${x.unit}.`}</span>
                      </div>
                    )
                  })}
                  <p className="ad-hint" style={{ marginTop: 4 }}>Currently: {s.key === 'user' ? 'an account' : 'a network'} is {s.key === 'user' ? 'locked' : 'blocked'} for {f[s.fields[2].key]} minutes after {f[s.fields[0].key]} failed sign-ins within {f[s.fields[1].key]} minutes.</p>
                </Card>
              ))}
              <Card title={<h2><FiDollarSign aria-hidden="true" style={{ marginRight: 8, verticalAlign: -2 }} />Refund limit</h2>} subtitle="Refunds above this amount can only be made by a Super Admin.">
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
                  <Switch on={f.refundOn} disabled={!canEdit} onChange={v => setF(x => ({ ...x, refundOn: v }))} label={`Refund limit: ${f.refundOn ? 'on' : 'off'}`} />
                  <span>{f.refundOn ? 'Limit on' : 'No limit: anyone with refund access can refund any amount'}</span>
                </div>
                {f.refundOn && (
                  <div className="ad-field">
                    <label className="ad-label" htmlFor="ss-refund">Largest refund without a Super Admin</label>
                    <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span className="ad-sub">$</span>
                      <input id="ss-refund" className="ad-input" type="number" inputMode="decimal" min={0} step="0.01" style={{ maxWidth: 140 }} disabled={!canEdit} value={f.refundDollars} aria-invalid={!!errors.refundDollars} aria-describedby="ss-refund-h" onChange={e => setF(x => ({ ...x, refundDollars: e.target.value }))} />
                      <span className="ad-sub">USD</span>
                    </span>
                    <span id="ss-refund-h" className="ad-hint" style={errors.refundDollars ? { color: 'var(--ad-red)' } : undefined}>{errors.refundDollars || `Default: ${def('refundLimitCents') === null || def('refundLimitCents') === undefined ? 'no limit' : money(def('refundLimitCents'))}. Applies to each single refund.`}</span>
                  </div>
                )}
              </Card>
              <Card title={<h2><FiLink aria-hidden="true" style={{ marginRight: 8, verticalAlign: -2 }} />Allowed website addresses</h2>} subtitle="Only these addresses may call the API from a browser (CORS).">
                <ul style={{ margin: 0, paddingLeft: 18 }}>{(d.allowedOrigins || []).map(o => <li key={o} className="ad-mono" style={{ wordBreak: 'break-all' }}>{o}</li>)}</ul>
                <p className="ad-hint" style={{ marginTop: 10 }}>Read-only here. They are set by ALLOWED_ORIGINS on the API service in Railway, so a mistake cannot lock the website out from this page.</p>
              </Card>
            </div>
            <div style={{ marginTop: 20 }}>
              <Card title={<h2><FiMonitor aria-hidden="true" style={{ marginRight: 8, verticalAlign: -2 }} />Admin sessions</h2>} subtitle="Every staff account and how many devices are signed in." flush>
                <DataTable rows={d.sessions || []} rowKey={s => s.id} empty="No staff accounts."
                  columns={[
                    { key: 'name', label: 'Staff member', main: true, render: s => <><strong>{s.name}{String(s.id) === String(me?.id) ? ' (you)' : ''}</strong><span className="ad-sub">{s.email} · {s.role}</span></> },
                    { key: 'status', label: 'Status', render: s => <Pill status={s.status === 'active' ? 'active' : 'inactive'}>{s.status === 'active' ? 'Active' : s.status.replace(/_/g, ' ')}</Pill> },
                    { key: 'devices', label: 'Signed-in devices', render: s => (s.devices ? `${s.devices} device${s.devices === 1 ? '' : 's'}` : <span className="ad-sub">None</span>) },
                    { key: 'lastActive', label: 'Last active', render: s => (s.lastActive ? <span title={fmtDateTime(s.lastActive)}>{ago(s.lastActive)}</span> : <span className="ad-sub">—</span>) },
                    { key: 'lastSignIn', label: 'Last sign-in', render: s => <span className="ad-sub">{fmtDateTime(s.lastSignIn)}</span> },
                    ...(canEdit ? [{ key: 'act', label: '', render: s => (s.devices > 0 && String(s.id) !== String(me?.id) ? <button type="button" className="ad-btn ad-btn--ghost ad-btn--sm" onClick={e => { e.stopPropagation(); signOut(s) }}><FiLogOut aria-hidden="true" />Sign out everywhere</button> : null) }] : []),
                  ]} />
              </Card>
            </div>
          </>
        )}
      </RequirePerm>
    </>
  )
}

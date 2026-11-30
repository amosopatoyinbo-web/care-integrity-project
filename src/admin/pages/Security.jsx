import { useEffect, useState } from 'react'
import { FiShield, FiKey, FiSmartphone, FiMonitor, FiUser, FiCopy, FiDownload, FiTrash2, FiCheckCircle, FiClock } from 'react-icons/fi'
import { auth, adminAuthApi } from '../../lib/api'
import { toast, confirmDialog } from '../../components/feedback/feedback'
import { useAdmin } from '../AdminLayout'
import { PageHeader, Card, Modal, Alert, Pill, Empty, fmtDate, fmtDateTime, ago } from '../ui'

/* Own account security: name, password, two-factor status, backup codes, trusted devices. */
export default function Security() {
  const { me, reloadMe } = useAdmin()
  const [name, setName] = useState(me.name || '')
  const [pw, setPw] = useState({ current: '', next: '', again: '' })
  const [codeModal, setCodeModal] = useState(false)
  const [busy, setBusy] = useState('')
  useEffect(() => { setName(me.name || '') }, [me.name])
  const saveName = async e => { e.preventDefault(); setBusy('name'); try { await adminAuthApi.updateName(name.trim()); auth.setUser({ ...auth.getUser(), name: name.trim() }); toast.success('Name saved.'); reloadMe() } catch (err) { toast.error(err.message) } finally { setBusy('') } }
  const savePw = async e => {
    e.preventDefault()
    if (pw.next !== pw.again) { toast.error('The two new passwords do not match.'); return }
    setBusy('pw')
    try { const r = await adminAuthApi.changePassword(pw.current, pw.next); auth.setTokens(r.accessToken, r.refreshToken); setPw({ current: '', next: '', again: '' }); toast.success('Password changed. Your other sessions were signed out.') } catch (err) { toast.error(err.message) } finally { setBusy('') }
  }
  const removeDevice = async d => {
    if (!(await confirmDialog({ title: d ? `Forget ${d.label}?` : 'Forget all trusted devices?', message: 'The authenticator code will be asked again at the next sign-in on ' + (d ? 'that device.' : 'every device.'), confirmText: 'Forget' }))) return
    try { await adminAuthApi.removeDevice(d?.id); if (!d) localStorage.removeItem('cip_admin_device'); toast.success('Done.'); reloadMe() } catch (e) { toast.error(e.message) }
  }
  return (
    <>
      <PageHeader title="My Security" subtitle="Your password, two-factor sign-in and trusted devices." crumbs={[{ label: 'Settings' }, { label: 'My Security' }]} />
      <div className="ad-grid ad-grid--2">
        <Card title="Profile" subtitle={`${me.email} · ${me.role}`}>
          <form className="ad-form" onSubmit={saveName}>
            <div className="ad-field"><label className="ad-label" htmlFor="me-n"><FiUser aria-hidden="true" /> Display name</label><input id="me-n" className="ad-input" value={name} onChange={e => setName(e.target.value)} maxLength={80} /></div>
            <button type="submit" className="ad-btn ad-btn--primary" disabled={busy === 'name' || name.trim().length < 2 || name.trim() === (me.name || '')}>Save name</button>
          </form>
          <dl className="ad-dl" style={{ marginTop: 18 }}><dt>Role</dt><dd>{me.role}</dd><dt>Permissions</dt><dd>{me.permissions.length}</dd><dt>Last sign-in</dt><dd>{fmtDateTime(me.lastSignIn)}</dd></dl>
        </Card>
        <Card title="Two-factor sign-in" subtitle="Authenticator app codes are required for every admin account.">
          <div className="ad-actions" style={{ marginBottom: 14 }}>
            {!me.twoFactor.required ? <Pill status="warning">Not required for this account</Pill> : me.twoFactor.enabled ? <Pill status="active"><FiCheckCircle aria-hidden="true" /> On since {fmtDate(me.twoFactor.enabledAt)}</Pill> : <Pill status="warning">Not set up</Pill>}
            <Pill status={me.twoFactor.backupCodesLeft > 3 ? 'soft-green' : 'warning'}>{me.twoFactor.backupCodesLeft} backup code{me.twoFactor.backupCodesLeft === 1 ? '' : 's'} left</Pill>
          </div>
          <p className="ad-hint"><FiSmartphone aria-hidden="true" /> Codes come from the authenticator app on your phone. If you change phone, ask a Super Admin to reset your two-factor sign-in, then set it up again when you next sign in.</p>
          <button type="button" className="ad-btn ad-btn--outline" style={{ marginTop: 12 }} onClick={() => setCodeModal(true)}><FiKey aria-hidden="true" />Create new backup codes</button>
        </Card>
      </div>
      <div className="ad-grid ad-grid--2 ad-mt">
        <Card title="Change password">
          <form className="ad-form" onSubmit={savePw}>
            <div className="ad-field"><label className="ad-label" htmlFor="pw-c">Current password</label><input id="pw-c" type="password" className="ad-input" autoComplete="current-password" value={pw.current} onChange={e => setPw(x => ({ ...x, current: e.target.value }))} /></div>
            <div className="ad-form-row">
              <div className="ad-field"><label className="ad-label" htmlFor="pw-n">New password</label><input id="pw-n" type="password" className="ad-input" autoComplete="new-password" value={pw.next} onChange={e => setPw(x => ({ ...x, next: e.target.value }))} /></div>
              <div className="ad-field"><label className="ad-label" htmlFor="pw-a">Repeat new password</label><input id="pw-a" type="password" className="ad-input" autoComplete="new-password" value={pw.again} onChange={e => setPw(x => ({ ...x, again: e.target.value }))} /></div>
            </div>
            <span className="ad-hint">At least 10 characters, with letters and a number. Your other sessions are signed out.</span>
            <button type="submit" className="ad-btn ad-btn--primary" disabled={busy === 'pw' || !pw.current || !pw.next}>Change password</button>
          </form>
        </Card>
        <Card title="Trusted devices" subtitle={`Devices that skip the code for ${me.trustDays} days`} actions={me.trustedDevices.length > 0 && <button type="button" className="ad-btn ad-btn--danger-outline ad-btn--sm" onClick={() => removeDevice(null)}>Forget all</button>}>
          {me.trustedDevices.length ? (
            <ul className="ad-list">{me.trustedDevices.map(d => (
              <li key={d.id}><FiMonitor aria-hidden="true" /><span className="ad-list__main"><strong>{d.label}</strong><span className="ad-sub">Added {fmtDate(d.createdAt)} · used {ago(d.lastUsedAt)} · until {fmtDate(d.expiresAt)}</span></span>
                <button type="button" className="ad-btn ad-btn--icon is-danger" onClick={() => removeDevice(d)} aria-label={`Forget ${d.label}`}><FiTrash2 /></button></li>
            ))}</ul>
          ) : <Empty icon={FiShield}>No trusted devices. The code is asked at every sign-in.</Empty>}
        </Card>
      </div>
      <SessionCard me={me} />
      {codeModal && <BackupCodesModal onClose={() => { setCodeModal(false); reloadMe() }} email={me.email} />}
    </>
  )
}

function SessionCard({ me }) {
  const s = me.session || {}
  const superAdmin = me.isOwner || me.roleKey === 'super_admin'
  const [f, setF] = useState({ idleMinutes: s.idleMinutes || 30, sessionHours: s.sessionHours || 12 })
  const [busy, setBusy] = useState(false)
  const save = async e => {
    e.preventDefault(); setBusy(true)
    try { const p = await adminAuthApi.saveSessionPolicy({ idleMinutes: Number(f.idleMinutes), sessionHours: Number(f.sessionHours) }); setF(p); toast.success('Session policy saved. It applies to new sign-ins and to the idle timer straight away after a reload.') } catch (err) { toast.error(err.message) } finally { setBusy(false) }
  }
  return (
    <Card className="ad-mt" title="Session" subtitle="Admin sessions end automatically so nobody stays signed in forever.">
      <dl className="ad-dl">
        <dt><FiClock aria-hidden="true" /> This session</dt><dd>Started {fmtDateTime(s.startedAt)} · ends {fmtDateTime(s.expiresAt)} at the latest</dd>
        <dt>Idle sign-out</dt><dd>After {s.idleMinutes} minutes without activity (you get a warning first)</dd>
        <dt>Maximum session</dt><dd>{s.sessionHours} hours, then sign in again</dd>
      </dl>
      {superAdmin && (
        <form className="ad-form" onSubmit={save} style={{ marginTop: 18 }}>
          <div className="ad-form-row">
            <div className="ad-field"><label className="ad-label" htmlFor="sp-i">Sign out after inactivity (minutes)</label><input id="sp-i" type="number" min={5} max={240} className="ad-input" value={f.idleMinutes} onChange={e => setF(x => ({ ...x, idleMinutes: e.target.value }))} /><span className="ad-hint">5 to 240 minutes.</span></div>
            <div className="ad-field"><label className="ad-label" htmlFor="sp-h">Maximum session length (hours)</label><input id="sp-h" type="number" min={1} max={72} className="ad-input" value={f.sessionHours} onChange={e => setF(x => ({ ...x, sessionHours: e.target.value }))} /><span className="ad-hint">1 to 72 hours. Applies to sign-ins from now on.</span></div>
          </div>
          <button type="submit" className="ad-btn ad-btn--primary" disabled={busy}>{busy ? 'Saving…' : 'Save session policy'}</button>
        </form>
      )}
    </Card>
  )
}

function BackupCodesModal({ onClose, email }) {
  const [code, setCode] = useState('')
  const [codes, setCodes] = useState(null)
  const [busy, setBusy] = useState(false)
  const go = async e => { e.preventDefault(); setBusy(true); try { setCodes((await adminAuthApi.newBackupCodes(code)).backupCodes) } catch (err) { toast.error(err.message) } finally { setBusy(false) } }
  const text = codes ? `The Care Integrity Project – admin backup codes for ${email}\nEach code works once.\n\n${codes.join('\n')}\n` : ''
  return (
    <Modal title="New backup codes" subtitle={codes ? 'Your old backup codes no longer work.' : 'Confirm with a code from your authenticator app.'} onClose={onClose} footer={codes && <button type="button" className="ad-btn ad-btn--primary" onClick={onClose}>I have saved them</button>}>
      {!codes ? (
        <form className="ad-form" onSubmit={go}>
          <input className="ad-input ad-input--code" inputMode="numeric" maxLength={6} value={code} onChange={e => setCode(e.target.value.replace(/\D/g, ''))} aria-label="6-digit code" placeholder="000000" autoFocus />
          <button type="submit" className="ad-btn ad-btn--primary" disabled={busy || code.length !== 6}>{busy ? 'Checking…' : 'Create new codes'}</button>
        </form>
      ) : (
        <>
          <Alert kind="success">Save these somewhere safe. Each works once. They are shown only now.</Alert>
          <div className="ad-codes">{codes.map(c => <code key={c}>{c}</code>)}</div>
          <div className="ad-actions">
            <button type="button" className="ad-btn ad-btn--outline ad-btn--sm" onClick={() => navigator.clipboard?.writeText(text)}><FiCopy aria-hidden="true" />Copy</button>
            <a className="ad-btn ad-btn--outline ad-btn--sm" href={`data:text/plain;charset=utf-8,${encodeURIComponent(text)}`} download="cip-admin-backup-codes.txt"><FiDownload aria-hidden="true" />Download</a>
          </div>
        </>
      )}
    </Modal>
  )
}

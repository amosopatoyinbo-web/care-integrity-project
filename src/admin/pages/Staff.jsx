import { useCallback, useEffect, useMemo, useState } from 'react'
import { FiUserPlus, FiShield, FiUsers, FiEdit2, FiKey, FiSmartphone, FiLogOut, FiShieldOff, FiTrash2, FiCopy, FiCheck, FiPlus, FiLayers, FiLock, FiCheckCircle, FiAlertTriangle, FiActivity, FiRotateCcw, FiEye, FiEyeOff } from 'react-icons/fi'
import { staffApi, rolesApi } from '../../lib/api'
import { toast, confirmDialog, promptDialog } from '../../components/feedback/feedback'
import { useAdmin, RequirePerm } from '../AdminLayout'
import { PageHeader, Card, Tabs, DataTable, Pill, Avatar, Modal, Drawer, Steps, Accordion, Alert, Empty, Switch, ago, fmtDateTime } from '../ui'

/* Staff & Roles: add staff (the admin creates the login), roles with permissions, staff management. */
export default function Staff() {
  const { me } = useAdmin()
  const [tab, setTab] = useState('staff')
  const [staff, setStaff] = useState(null)
  const [roles, setRoles] = useState(null)
  const [adding, setAdding] = useState(false)
  const [open, setOpen] = useState(null)
  const [cred, setCred] = useState(null)   // { email, password, emailed, reset }
  const load = useCallback(() => {
    staffApi.list().then(setStaff).catch(e => toast.error(e.message))
    rolesApi.list().then(setRoles).catch(e => toast.error(e.message))
  }, [])
  useEffect(() => { load() }, [load])
  return (
    <>
      <PageHeader title="Staff & Roles" subtitle="Add team members with limited access. You create their sign-in details; they set up two-factor sign-in at first sign-in." crumbs={[{ label: 'Users' }, { label: 'Staff & Roles' }]}
        actions={tab === 'staff' && <button type="button" className="ad-btn ad-btn--primary" onClick={() => setAdding(true)} disabled={!roles}><FiUserPlus aria-hidden="true" />Add staff</button>} />
      <RequirePerm perm="staff.manage">
        <div className="ad-card">
          <Tabs value={tab} onChange={setTab} tabs={[{ key: 'staff', label: 'Staff', icon: FiUsers, count: staff?.length }, { key: 'roles', label: 'Roles & permissions', icon: FiShield, count: roles?.roles.length }]} />
          {tab === 'staff' ? (
            <DataTable rows={staff || []} loading={!staff} rowKey={s => String(s.id)} onRowClick={s => setOpen(s)} empty="No staff yet."
              columns={[
                { key: 'n', label: 'Name', main: true, render: s => <div className="ad-person"><Avatar name={s.name || s.email} size="sm" /><div><strong>{s.name || s.email}{String(s.id) === String(me.id) ? ' (you)' : ''}</strong><span>{s.email}</span></div></div> },
                { key: 'r', label: 'Role', render: s => <Pill status={s.roleKey === 'super_admin' ? 'navy' : 'soft'}>{s.role}</Pill> },
                { key: 'st', label: 'Status', render: s => <Pill status={s.status === 'active' ? (s.mustChangePassword ? 'pending' : 'active') : s.status}>{s.status === 'active' ? (s.mustChangePassword ? 'Invited' : 'Active') : s.status}</Pill> },
                { key: '2fa', label: 'Two-factor', render: s => !s.twoFactorRequired ? <span className="ad-sub"><FiAlertTriangle aria-hidden="true" /> Not required</span> : s.twoFactor ? <span style={{ color: 'var(--ad-green)' }}><FiCheckCircle aria-hidden="true" /> On</span> : <span className="ad-sub"><FiAlertTriangle aria-hidden="true" /> Not set up yet</span> },
                { key: 'la', label: 'Last Active', render: s => ago(s.lastActive || s.lastSignIn) },
                { key: 'a', label: 'Actions', render: s => <button type="button" className="ad-btn ad-btn--icon" onClick={() => setOpen(s)} aria-label={`Manage ${s.name || s.email}`}><FiEdit2 /></button> },
              ]} />
          ) : <Roles data={roles} reload={load} />}
        </div>
      </RequirePerm>
      {adding && roles && <AddStaffWizard roles={roles} onClose={() => setAdding(false)} onCreated={r => { setAdding(false); setCred({ email: r.staff.email, name: r.staff.name, password: r.tempPassword, emailed: r.emailed }); load() }} />}
      {open && roles && <StaffDrawer s={open} roles={roles} meId={me.id} onClose={() => setOpen(null)} onChanged={load} onCred={c => setCred(c)} />}
      {cred && <CredentialsModal cred={cred} onClose={() => setCred(null)} />}
    </>
  )
}

function CredentialsModal({ cred, onClose }) {
  const [show, setShow] = useState(false)
  const [copied, setCopied] = useState(false)
  const text = `Admin sign-in: ${window.location.origin}/admin/login\nEmail: ${cred.email}\nTemporary password: ${cred.password}`
  return (
    <Modal title={cred.reset ? 'New temporary password' : 'Staff member added'} subtitle="This password is shown only once." onClose={onClose} footer={<button type="button" className="ad-btn ad-btn--primary" onClick={onClose}>Done</button>}>
      <div className="ad-form">
        <Alert kind="success">{cred.emailed ? <>The sign-in details were emailed to <strong>{cred.email}</strong>.</> : <>The email could not be sent. Share these details with <strong>{cred.email}</strong> yourself.</>}</Alert>
        <dl className="ad-dl">
          <dt>Sign-in page</dt><dd>{window.location.origin}/admin/login</dd>
          <dt>Email</dt><dd>{cred.email}</dd>
          <dt>Temporary password</dt><dd><span className="ad-mono" style={{ fontSize: '1rem' }}>{show ? cred.password : '•'.repeat(cred.password.length)}</span> <button type="button" className="ad-btn ad-btn--icon" onClick={() => setShow(s => !s)} aria-label={show ? 'Hide password' : 'Show password'}>{show ? <FiEyeOff /> : <FiEye />}</button></dd>
        </dl>
        <button type="button" className="ad-btn ad-btn--outline" onClick={() => navigator.clipboard?.writeText(text).then(() => setCopied(true))}>{copied ? <FiCheck aria-hidden="true" /> : <FiCopy aria-hidden="true" />}{copied ? 'Copied' : 'Copy sign-in details'}</button>
        <p className="ad-hint">At first sign-in they choose their own password and set up two-factor sign-in with an authenticator app.</p>
      </div>
    </Modal>
  )
}

/* Permission picker: role permissions + per-person extra / removed permissions. */
function PermissionPicker({ groups, base, granted, revoked, onChange, readOnly }) {
  const has = p => (base.includes(p) && !revoked.includes(p)) || granted.includes(p)
  const toggle = p => {
    if (readOnly) return
    const on = has(p)
    if (base.includes(p)) onChange({ granted, revoked: on ? [...revoked, p] : revoked.filter(x => x !== p) })
    else onChange({ granted: on ? granted.filter(x => x !== p) : [...granted, p], revoked })
  }
  return groups.map(g => {
    const n = g.items.filter(i => has(i.key)).length
    return (
      <Accordion key={g.key} icon={FiLayers} title={g.label} subtitle={`${n} of ${g.items.length} allowed`}>
        <div className="ad-perm-grid">
          {g.items.map(i => (
            <label key={i.key} className={`ad-perm${granted.includes(i.key) ? ' is-extra' : ''}${revoked.includes(i.key) ? ' is-removed' : ''}`}>
              <input type="checkbox" checked={has(i.key)} disabled={readOnly} onChange={() => toggle(i.key)} />
              <span>{i.label}{granted.includes(i.key) ? ' (extra)' : revoked.includes(i.key) ? ' (removed for this person)' : ''}</span>
            </label>
          ))}
        </div>
      </Accordion>
    )
  })
}

function AddStaffWizard({ roles, onClose, onCreated }) {
  const [step, setStep] = useState(0)
  const [f, setF] = useState({ name: '', email: '', phone: '', roleId: roles.roles.find(r => r.key === 'support')?._id || '', granted: [], revoked: [], password: '', sendEmail: true, ownPassword: false })
  const [busy, setBusy] = useState(false)
  const role = roles.roles.find(r => r._id === f.roleId)
  const valid0 = f.name.trim().length >= 2 && /^\S+@\S+\.\S+$/.test(f.email)
  const pwOk = !f.ownPassword || (f.password.length >= 10 && /[a-z]/i.test(f.password) && /\d/.test(f.password))
  const create = async () => {
    setBusy(true)
    try {
      onCreated(await staffApi.create({ name: f.name.trim(), email: f.email.trim().toLowerCase(), phone: f.phone.trim(), roleId: f.roleId, permissionsGranted: f.granted, permissionsRevoked: f.revoked, password: f.ownPassword ? f.password : '', sendEmail: f.sendEmail }))
    } catch (e) { toast.error(e.message) } finally { setBusy(false) }
  }
  const allowed = role ? new Set([...(role.permissions || []).filter(p => !f.revoked.includes(p)), ...f.granted]) : new Set()
  return (
    <Modal size="lg" title="Add a staff member" onClose={onClose}>
      <Steps steps={['Details', 'Role & access', 'Review']} current={step} />
      {step === 0 && (
        <div className="ad-form">
          <div className="ad-form-row">
            <div className="ad-field"><label className="ad-label" htmlFor="st-n">Full name</label><input id="st-n" className="ad-input" value={f.name} onChange={e => setF(x => ({ ...x, name: e.target.value }))} maxLength={80} /></div>
            <div className="ad-field"><label className="ad-label" htmlFor="st-e">Work email</label><input id="st-e" type="email" className="ad-input" value={f.email} onChange={e => setF(x => ({ ...x, email: e.target.value }))} /><span className="ad-hint">They sign in with this email.</span></div>
          </div>
          <div className="ad-field"><label className="ad-label" htmlFor="st-p">Phone (optional)</label><input id="st-p" className="ad-input" value={f.phone} onChange={e => setF(x => ({ ...x, phone: e.target.value }))} maxLength={30} /></div>
        </div>
      )}
      {step === 1 && (
        <div className="ad-form">
          <div className="ad-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 10 }}>
            {roles.roles.map(r => <button key={r._id} type="button" className={`ad-role-card${f.roleId === r._id ? ' is-on' : ''}`} onClick={() => setF(x => ({ ...x, roleId: r._id, granted: [], revoked: [] }))} aria-pressed={f.roleId === r._id}><strong>{r.name}</strong><span>{r.description || `${r.permissions.length} permissions`}</span></button>)}
          </div>
          {role && <><h3 style={{ fontSize: '0.92rem', marginTop: 8 }}>Fine-tune access (optional)</h3><p className="ad-hint" style={{ marginTop: -8 }}>Check or uncheck permissions for this person only. The role itself does not change.</p>
            <PermissionPicker groups={roles.groups} base={role.key === 'super_admin' ? roles.groups.flatMap(g => g.items.map(i => i.key)) : role.permissions} granted={f.granted} revoked={f.revoked} readOnly={role.key === 'super_admin'} onChange={v => setF(x => ({ ...x, ...v }))} /></>}
        </div>
      )}
      {step === 2 && role && (
        <div className="ad-form">
          <dl className="ad-dl"><dt>Name</dt><dd>{f.name}</dd><dt>Email</dt><dd>{f.email}</dd><dt>Role</dt><dd>{role.name}</dd><dt>Access</dt><dd>{allowed.size} permissions{f.granted.length ? ` (${f.granted.length} extra)` : ''}{f.revoked.length ? ` (${f.revoked.length} removed)` : ''}</dd></dl>
          <label className="ad-check"><input type="checkbox" checked={!f.ownPassword} onChange={e => setF(x => ({ ...x, ownPassword: !e.target.checked }))} />Generate a strong temporary password</label>
          {f.ownPassword && <div className="ad-field"><label className="ad-label" htmlFor="st-pw">Temporary password</label><input id="st-pw" className="ad-input ad-mono" value={f.password} onChange={e => setF(x => ({ ...x, password: e.target.value }))} autoComplete="new-password" /><span className="ad-hint">At least 10 characters with letters and a number. They must change it at first sign-in.</span></div>}
          <label className="ad-check"><input type="checkbox" checked={f.sendEmail} onChange={e => setF(x => ({ ...x, sendEmail: e.target.checked }))} />Email the sign-in details to {f.email}</label>
          <Alert kind="info">The password is also shown once on the next screen. At first sign-in they choose their own password and must set up two-factor sign-in with an authenticator app.</Alert>
        </div>
      )}
      <div className="ad-wizard__foot">
        <button type="button" className="ad-btn ad-btn--outline" onClick={() => (step ? setStep(step - 1) : onClose())}>{step ? 'Back' : 'Cancel'}</button>
        {step < 2
          ? <button type="button" className="ad-btn ad-btn--primary" disabled={(step === 0 && !valid0) || (step === 1 && !f.roleId)} onClick={() => setStep(step + 1)}>Next</button>
          : <button type="button" className="ad-btn ad-btn--green" disabled={busy || !pwOk} onClick={create}><FiUserPlus aria-hidden="true" />{busy ? 'Creating…' : 'Create staff account'}</button>}
      </div>
    </Modal>
  )
}

function StaffDrawer({ s: initial, roles, meId, onClose, onChanged, onCred }) {
  const [s, setS] = useState(initial)
  const [detail, setDetail] = useState(null)
  const [edit, setEdit] = useState({ name: initial.name, roleId: String(initial.roleId || roles.roles.find(r => r.key === 'super_admin')?._id), granted: initial.permissionsGranted, revoked: initial.permissionsRevoked })
  const [busy, setBusy] = useState('')
  const self = String(s.id) === String(meId)
  const { me } = useAdmin()
  const superAdmin = me.isOwner || me.roleKey === 'super_admin'
  const role = roles.roles.find(r => String(r._id) === String(edit.roleId))
  useEffect(() => { staffApi.get(s.id).then(setDetail).catch(() => {}) }, [s.id])
  const run = async (key, fn, msg) => { setBusy(key); try { const r = await fn(); if (r?.id) setS(r); toast.success(msg); onChanged(); return r } catch (e) { toast.error(e.message) } finally { setBusy('') } }
  const dirty = edit.name !== s.name || String(edit.roleId) !== String(s.roleId || roles.roles.find(r => r.key === 'super_admin')?._id) || JSON.stringify(edit.granted) !== JSON.stringify(s.permissionsGranted) || JSON.stringify(edit.revoked) !== JSON.stringify(s.permissionsRevoked)
  const save = () => run('save', () => staffApi.update(s.id, { name: edit.name, ...(self || s.isOwner ? {} : { roleId: edit.roleId, permissionsGranted: edit.granted, permissionsRevoked: edit.revoked }) }), 'Saved.')
  return (
    <Drawer title={s.name || s.email} subtitle={`${s.email} · ${s.role}`} onClose={onClose}
      footer={<><button type="button" className="ad-btn ad-btn--outline" onClick={onClose}>Close</button><button type="button" className="ad-btn ad-btn--primary" disabled={!dirty || busy === 'save'} onClick={save}>{busy === 'save' ? 'Saving…' : 'Save changes'}</button></>}>
      <div className="ad-form">
        <div className="ad-actions">
          <Pill status={s.status === 'active' ? 'active' : s.status}>{s.status}</Pill>
          {s.twoFactor ? <Pill status="soft-green">Two-factor on</Pill> : <Pill status="warning">Two-factor not set up</Pill>}
          {s.mustChangePassword && <Pill status="pending">Must change password</Pill>}
        </div>
        <dl className="ad-dl"><dt>Last signed in</dt><dd>{fmtDateTime(s.lastSignIn)}</dd><dt>Added</dt><dd>{fmtDateTime(s.createdAt)}{s.createdBy ? ` by ${s.createdBy}` : ''}</dd>{detail && <><dt>Trusted devices</dt><dd>{detail.trustedDevices}</dd></>}</dl>
        <div className="ad-field"><label className="ad-label" htmlFor="sd-n">Name</label><input id="sd-n" className="ad-input" value={edit.name} onChange={e => setEdit(x => ({ ...x, name: e.target.value }))} /></div>
        {superAdmin && (
          <div className="ad-setting">
            <div className="ad-setting__text"><strong id={`tf-${s.id}`}>Require two-factor sign-in</strong><span>{s.twoFactorRequired ? 'An authenticator code is needed at sign-in.' : 'Not required: this account signs in with the password only. Less secure.'}</span></div>
            <Switch on={s.twoFactorRequired} label="Require two-factor sign-in" disabled={!!busy} onChange={async v => { if (await confirmDialog({ title: v ? 'Require two-factor sign-in?' : 'Switch off two-factor for this account?', message: v ? `${s.name || s.email} will need an authenticator code (or set one up) at the next sign-in.` : `${s.name || s.email} will sign in with the password only. This makes the account easier to break into.`, confirmText: v ? 'Require' : 'Switch off' })) run('tf', () => staffApi.setTwoFactor(s.id, v), v ? 'Two-factor required.' : 'Two-factor switched off for this account.') }} />
          </div>
        )}
        {self || s.isOwner ? <Alert kind="info">{self ? 'You cannot change your own role or access. Ask another Super Admin.' : 'This is the original owner account (Super Admin). Its access cannot be reduced.'}</Alert> : (
          <>
            <div className="ad-field"><label className="ad-label" htmlFor="sd-r">Role</label>
              <select id="sd-r" className="ad-select" value={edit.roleId} onChange={e => setEdit(x => ({ ...x, roleId: e.target.value, granted: [], revoked: [] }))}>{roles.roles.map(r => <option key={r._id} value={r._id}>{r.name}</option>)}</select>
            </div>
            {role && <PermissionPicker groups={roles.groups} base={role.key === 'super_admin' ? roles.groups.flatMap(g => g.items.map(i => i.key)) : role.permissions} granted={edit.granted} revoked={edit.revoked} readOnly={role.key === 'super_admin'} onChange={v => setEdit(x => ({ ...x, ...v }))} />}
          </>
        )}
        {!self && (
          <Card title="Account actions">
            <div className="ad-actions" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
              <button type="button" className="ad-btn ad-btn--outline" disabled={!!busy} onClick={async () => { if (!(await confirmDialog({ title: 'Reset the password?', message: 'A new temporary password is created and they are signed out everywhere. They choose a new password at next sign-in.', confirmText: 'Reset password' }))) return; const r = await run('pw', () => staffApi.resetPassword(s.id, { sendEmail: true }), 'Password reset.'); if (r) onCred({ email: s.email, password: r.tempPassword, emailed: r.emailed, reset: true }) }}><FiKey aria-hidden="true" />Reset password</button>
              <button type="button" className="ad-btn ad-btn--outline" disabled={!!busy || !s.twoFactor} onClick={async () => { if (await confirmDialog({ title: 'Reset two-factor sign-in?', message: 'Use this when they lost their phone. They are signed out and set up the authenticator app again at next sign-in.', confirmText: 'Reset two-factor' })) run('2fa', async () => { await staffApi.reset2fa(s.id); return { ...s, twoFactor: false } }, 'Two-factor reset.') }}><FiSmartphone aria-hidden="true" />Reset two-factor</button>
              <button type="button" className="ad-btn ad-btn--outline" disabled={!!busy} onClick={async () => { if (await confirmDialog({ title: 'Sign out everywhere?', message: 'All their sessions end and trusted devices are forgotten.', confirmText: 'Sign out' })) run('so', () => staffApi.signout(s.id), 'Signed out everywhere.') }}><FiLogOut aria-hidden="true" />Sign out everywhere</button>
              {s.status === 'suspended'
                ? <button type="button" className="ad-btn ad-btn--green" disabled={!!busy} onClick={() => run('re', () => staffApi.reactivate(s.id), 'Reactivated.')}><FiRotateCcw aria-hidden="true" />Reactivate</button>
                : <button type="button" className="ad-btn ad-btn--danger-outline" disabled={!!busy} onClick={async () => { const reason = await promptDialog({ title: `Suspend ${s.name || s.email}?`, message: 'They are signed out and cannot sign in until reactivated. Reason (optional):', confirmText: 'Suspend' }); if (reason !== null) run('sus', () => staffApi.suspend(s.id, reason), 'Suspended.') }}><FiShieldOff aria-hidden="true" />Suspend</button>}
              <button type="button" className="ad-btn ad-btn--danger-outline" disabled={!!busy} onClick={async () => { if (await confirmDialog({ title: `Remove ${s.name || s.email}?`, message: 'They lose access immediately. Their past actions stay in the audit log.', confirmText: 'Remove staff member' })) { await run('rm', () => staffApi.remove(s.id), 'Staff member removed.'); onClose() } }}><FiTrash2 aria-hidden="true" />Remove staff member</button>
            </div>
          </Card>
        )}
        {detail?.activity?.length > 0 && (
          <Accordion icon={FiActivity} title="Recent activity" subtitle={`${detail.activity.length} recent actions`}>
            <ul className="ad-timeline" style={{ marginTop: 12 }}>{detail.activity.slice(0, 20).map(a => <li key={a._id}>{a.summary || a.action}<time>{fmtDateTime(a.at)}</time></li>)}</ul>
          </Accordion>
        )}
      </div>
    </Drawer>
  )
}

function Roles({ data, reload }) {
  const [editing, setEditing] = useState(null)
  if (!data) return <div className="ad-card__body"><div className="ad-skel" style={{ height: 200 }} /></div>
  const total = data.groups.reduce((s, g) => s + g.items.length, 0)
  return (
    <div className="ad-card__body">
      <div className="ad-actions" style={{ justifyContent: 'flex-end', marginBottom: 14 }}><button type="button" className="ad-btn ad-btn--primary" onClick={() => setEditing({ name: '', description: '', permissions: [] })}><FiPlus aria-hidden="true" />New role</button></div>
      <div className="ad-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))' }}>
        {data.roles.map(r => (
          <div key={r._id} className="ad-card" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'flex-start' }}>
              <div><strong style={{ fontSize: '0.95rem' }}>{r.name}</strong>{r.builtIn && <span className="ad-sub">Built-in role</span>}</div>
              {r.locked ? <FiLock aria-label="Locked" style={{ color: 'var(--ad-faint)' }} /> : null}
            </div>
            <p className="ad-hint" style={{ margin: 0, flex: 1 }}>{r.description || 'No description.'}</p>
            <div className="ad-actions"><Pill status="soft">{r.key === 'super_admin' ? total : r.permissions.length} of {total} permissions</Pill><Pill status="soft-green">{r.members} member{r.members === 1 ? '' : 's'}</Pill></div>
            <div className="ad-actions">
              <button type="button" className="ad-btn ad-btn--outline ad-btn--sm" onClick={() => setEditing(r)}>{r.locked ? 'View' : 'Edit'}</button>
              <button type="button" className="ad-btn ad-btn--ghost ad-btn--sm" onClick={() => rolesApi.clone(r._id).then(() => { toast.success('Copy created.'); reload() }).catch(e => toast.error(e.message))}><FiCopy aria-hidden="true" />Duplicate</button>
              {!r.builtIn && <button type="button" className="ad-btn ad-btn--icon is-danger" aria-label={`Delete ${r.name}`} onClick={async () => { if (await confirmDialog({ title: `Delete the role ${r.name}?`, message: 'Only roles without members can be deleted.', confirmText: 'Delete role' })) rolesApi.remove(r._id).then(() => { toast.success('Role deleted.'); reload() }).catch(e => toast.error(e.message)) }}><FiTrash2 /></button>}
            </div>
          </div>
        ))}
      </div>
      {editing && <RoleEditor role={editing} groups={data.groups} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload() }} />}
    </div>
  )
}

function RoleEditor({ role, groups, onClose, onSaved }) {
  const isNew = !role._id
  const [f, setF] = useState({ name: role.name, description: role.description || '', permissions: role.key === 'super_admin' ? groups.flatMap(g => g.items.map(i => i.key)) : role.permissions })
  const [busy, setBusy] = useState(false)
  const locked = !!role.locked
  const set = useMemo(() => new Set(f.permissions), [f.permissions])
  const toggle = k => setF(x => ({ ...x, permissions: set.has(k) ? x.permissions.filter(p => p !== k) : [...x.permissions, k] }))
  const toggleGroup = (g, on) => setF(x => ({ ...x, permissions: on ? [...new Set([...x.permissions, ...g.items.map(i => i.key)])] : x.permissions.filter(p => !g.items.some(i => i.key === p)) }))
  const save = async () => {
    setBusy(true)
    try { isNew ? await rolesApi.create(f) : await rolesApi.update(role._id, locked ? { name: f.name, description: f.description } : f); toast.success('Role saved.'); onSaved() } catch (e) { toast.error(e.message) } finally { setBusy(false) }
  }
  return (
    <Modal size="lg" title={isNew ? 'New role' : `${locked ? 'View' : 'Edit'} role: ${role.name}`} subtitle={locked ? 'The Super Admin role always has every permission.' : 'Changes apply to everyone with this role within a minute.'} onClose={onClose}
      footer={<><button type="button" className="ad-btn ad-btn--outline" onClick={onClose}>Cancel</button><button type="button" className="ad-btn ad-btn--primary" disabled={busy || f.name.trim().length < 2} onClick={save}>{busy ? 'Saving…' : 'Save role'}</button></>}>
      <div className="ad-form">
        <div className="ad-form-row">
          <div className="ad-field"><label className="ad-label" htmlFor="re-n">Role name</label><input id="re-n" className="ad-input" value={f.name} onChange={e => setF(x => ({ ...x, name: e.target.value }))} maxLength={60} /></div>
          <div className="ad-field"><label className="ad-label" htmlFor="re-d">Description</label><input id="re-d" className="ad-input" value={f.description} onChange={e => setF(x => ({ ...x, description: e.target.value }))} maxLength={300} /></div>
        </div>
        <div>
          {groups.map(g => {
            const n = g.items.filter(i => set.has(i.key)).length
            return (
              <Accordion key={g.key} icon={FiLayers} title={g.label} subtitle={`${n} of ${g.items.length} allowed`} defaultOpen={isNew}
                right={!locked && <span className="ad-actions" onClick={e => e.stopPropagation()} role="presentation"><button type="button" className="ad-btn ad-btn--ghost ad-btn--sm" onClick={() => toggleGroup(g, n < g.items.length)}>{n < g.items.length ? 'Allow all' : 'Allow none'}</button></span>}>
                <div className="ad-perm-grid">{g.items.map(i => <label key={i.key} className="ad-perm"><input type="checkbox" checked={set.has(i.key)} disabled={locked} onChange={() => toggle(i.key)} /><span>{i.label}</span></label>)}</div>
              </Accordion>
            )
          })}
        </div>
      </div>
    </Modal>
  )
}

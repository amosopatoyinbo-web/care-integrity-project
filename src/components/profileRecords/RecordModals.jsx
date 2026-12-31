import { useEffect, useRef, useState } from 'react'
import { FiX } from 'react-icons/fi'
import { caregiverApi, agencyApi, employmentVerificationApi } from '../../lib/api'
import SecureDocUpload from '../onboarding/SecureDocUpload'
import { toast } from '../feedback/feedback'
import { listOptions } from '../../constants/choiceLists'
import './RecordModals.css'

function fmtYearMonth(ym) {
  if (!ym) return ''
  const [year, month] = ym.split('-')
  if (!year || !month) return ym
  const date = new Date(Number(year), Number(month) - 1, 1)
  return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
}

/* Opens the caregiver's own credential document through a short-lived link.
   The tab is opened first (synchronously) so pop-up blockers allow it. */
export async function openCredentialDocument(credentialId) {
  const tab = window.open('', '_blank')
  try {
    const { url } = await caregiverApi.credentialDocument(credentialId)
    if (tab) { tab.opener = null; tab.location.href = url } else window.location.href = url
  } catch (err) {
    tab?.close()
    toast.error(err.message || 'Could not open the document. Please try again.')
  }
}

/* Shared modal shell: Escape and backdrop close it, focus moves inside on open, bottom sheet on mobile. */
function Modal({ title, subtitle, onClose, children, busy }) {
  const boxRef = useRef(null)
  // On open only: lock page scroll and focus the first field.
  useEffect(() => {
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    boxRef.current?.querySelector('input, select, textarea, button.btn')?.focus()
    return () => { document.body.style.overflow = prevOverflow }
  }, [])
  useEffect(() => {
    const onKey = e => { if (e.key === 'Escape' && !busy) onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose, busy])
  return (
    <div className="rec-modal" role="dialog" aria-modal="true" aria-labelledby="rec-modal-title">
      <div className="rec-modal__backdrop" onClick={() => !busy && onClose()} />
      <div className="rec-modal__box" ref={boxRef}>
        <button type="button" className="rec-modal__x" aria-label="Close" onClick={onClose} disabled={busy}><FiX /></button>
        <h2 id="rec-modal-title" className="rec-modal__title">{title}</h2>
        {subtitle && <p className="rec-modal__sub">{subtitle}</p>}
        {children}
      </div>
    </div>
  )
}

function Field({ label, required, hint, children }) {
  return (
    <label className="rec-field">
      <span className="rec-field__label">{label}{required && <span className="rec-req" aria-hidden="true"> *</span>}</span>
      {children}
      {hint && <span className="rec-field__hint">{hint}</span>}
    </label>
  )
}


/* ── Credential: name, issuer, dates, optional document ── */
export function CredentialModal({ credential, onClose, onSaved }) {
  const editing = !!credential?._id
  const [form, setForm] = useState({
    name: credential?.name || '',
    org: credential?.org || '',
    issuedDate: credential?.issuedDate || '',
    expiryDate: credential?.expiryDate || '',
  })
  // newDoc: { key, token, filename, previewUrl } for a fresh private upload; '' = remove existing; null = unchanged
  const [newDoc, setNewDoc] = useState(null)
  const hadDoc = !!(credential?.documentPath || credential?.documentUrl)
  const existingName = hadDoc && newDoc === null ? (credential?.documentName || 'Current document') : ''
  const [uploading, setUploading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const set = k => e => setForm(f => ({ ...f, [k]: e.target.value }))
  const busy = uploading || saving

  async function handleSubmit(e) {
    e.preventDefault()
    if (form.name.trim().length < 2) { setError('Enter the credential name.'); return }
    if (form.org.trim().length < 2) { setError('Enter the issuing organization.'); return }
    if (form.issuedDate && form.expiryDate && form.expiryDate < form.issuedDate) { setError('The expiry date is before the issue date.'); return }
    setError('')
    setSaving(true)
    const payload = {
      name: form.name.trim(),
      org: form.org.trim(),
      issuedDate: form.issuedDate || undefined,
      expiryDate: form.expiryDate || undefined,
      // Only send document changes: a new private upload, or '' to remove the existing one.
      ...(newDoc && newDoc.key
        ? { documentKey: newDoc.key, documentToken: newDoc.token, documentName: newDoc.filename }
        : newDoc === '' && hadDoc ? { documentKey: '' } : {}),
    }
    try {
      const saved = editing
        ? await caregiverApi.updateCredential(credential._id, payload)
        : await caregiverApi.addCredential(payload)
      onSaved(saved, editing)
    } catch (err) {
      setError(err.message || 'Could not save the credential. Please try again.')
      setSaving(false)
    }
  }

  return (
    <Modal
      title={editing ? 'Edit credential' : 'Add a credential'}
      subtitle="Certifications, licenses and training. Attaching a document lets agencies review it."
      onClose={onClose}
      busy={busy}
    >
      <form className="rec-form" onSubmit={handleSubmit} noValidate>
        <Field label="Credential name" required>
          <input className="rec-input" value={form.name} onChange={set('name')} placeholder="e.g. CNA Certification, CPR / First Aid" maxLength={150} required />
        </Field>
        <Field label="Issuing organization" required>
          <input className="rec-input" value={form.org} onChange={set('org')} placeholder="e.g. State Board of Nursing, American Red Cross" maxLength={150} required />
        </Field>
        <div className="rec-row">
          <Field label="Issue date">
            <input type="date" className="rec-input" value={form.issuedDate} onChange={set('issuedDate')} />
          </Field>
          <Field label="Expiry date" hint="Leave empty if it does not expire.">
            <input type="date" className="rec-input" value={form.expiryDate} min={form.issuedDate || undefined} onChange={set('expiryDate')} />
          </Field>
        </div>

        <div className="rec-field">
          <span className="rec-field__label">Supporting document</span>
          <SecureDocUpload
            value={newDoc && newDoc.key ? newDoc : null}
            onChange={v => setNewDoc(v === null ? (hadDoc ? '' : null) : v)}
            onBusyChange={setUploading}
            existingName={existingName}
            onViewExisting={credential?._id ? () => openCredentialDocument(credential._id) : undefined}
            hint="Optional. PDF, JPG or PNG, up to 10MB. Kept private."
          />
        </div>

        {error && <p className="rec-error" role="alert">{error}</p>}

        <div className="rec-actions">
          <button type="button" className="btn btn-outline" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="submit" className="btn btn-green" disabled={busy}>{saving ? 'Saving…' : editing ? 'Save changes' : 'Add credential'}</button>
        </div>
      </form>
    </Modal>
  )
}

/* Employer field: search agencies on the platform, or type any employer name.
   Picking a platform agency links the position so that agency can confirm it. */
function EmployerPicker({ value, employer, onChange }) {
  const [results, setResults] = useState([])
  const [open, setOpen] = useState(false)
  const [searching, setSearching] = useState(false)

  useEffect(() => {
    const q = (value || '').trim()
    if (employer && employer.name === value) { setResults([]); return }
    if (q.length < 2) { setResults([]); return }
    let alive = true
    setSearching(true)
    const t = setTimeout(async () => {
      try { const list = await agencyApi.searchDirectory(q); if (alive) setResults(list || []) }
      catch { if (alive) setResults([]) }
      finally { if (alive) setSearching(false) }
    }, 300)
    return () => { alive = false; clearTimeout(t) }
  }, [value, employer])

  return (
    <div className="rec-field rec-employer">
      <span className="rec-field__label">Employer<span className="rec-req" aria-hidden="true"> *</span></span>
      <input
        className="rec-input"
        value={value}
        onChange={e => { onChange(e.target.value, null); setOpen(true) }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        placeholder="Search agencies on the platform, or type the employer's name"
        maxLength={150}
        role="combobox"
        aria-expanded={open && results.length > 0}
        aria-autocomplete="list"
        required
      />
      {open && results.length > 0 && (
        <ul className="rec-employer__list" role="listbox">
          {results.map(a => (
            <li key={a._id} role="option" aria-selected={employer?._id === a._id}>
              <button type="button" onMouseDown={e => e.preventDefault()} onClick={() => { onChange(a.name, a); setOpen(false) }}>
                <strong>{a.name}</strong>
                <span>{[a.location, a.verified ? 'Confirmed agency' : null].filter(Boolean).join(' · ')}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {employer
        ? <span className="rec-employer__note rec-employer__note--linked">✓ On the platform. {employer.name} can confirm this position for you.</span>
        : <span className="rec-field__hint">{searching ? 'Searching…' : 'Not on the platform? Just type the name. You can provide an HR contact to request confirmation of your job title and dates.'}</span>}
    </div>
  )
}

// Phase 5c: from Admin → Categories & Choice Lists (built-in list until edited)
const SETTINGS = () => listOptions('other', 'employmentSettings')

/* ── Employment: organization, role, dates, setting, responsibilities ── */
export function EmploymentModal({ position, defaultRole, onClose, onSaved }) {
  const editing = !!position?._id
  const [form, setForm] = useState({
    orgName: position?.orgName || '',
    role: position?.role || defaultRole || '',
    startDate: position?.startDate || '',
    endDate: position?.endDate || '',
    setting: position?.setting || '',
    responsibilities: position?.responsibilities || '',
  })
  const [current, setCurrent] = useState(editing ? !position?.endDate : false)
  // Employer on the platform (picked from search) or null for a free-text employer
  const [employer, setEmployer] = useState(position?.agencyId ? { _id: String(position.agencyId), name: position.orgName } : null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const set = k => e => setForm(f => ({ ...f, [k]: e.target.value }))
  const thisMonth = new Date().toISOString().slice(0, 7)

  async function handleSubmit(e) {
    e.preventDefault()
    if (form.orgName.trim().length < 2) { setError('Enter the organization name.'); return }
    if (form.role.trim().length < 2) { setError('Enter your role or job title.'); return }
    if (!form.startDate) { setError('Choose a start date.'); return }
    if (!current && form.endDate && form.endDate < form.startDate) { setError('The end date is before the start date.'); return }
    setError('')
    setSaving(true)
    const payload = {
      orgName: form.orgName.trim(),
      role: form.role.trim(),
      startDate: form.startDate,
      endDate: current ? (editing ? '' : undefined) : (form.endDate || undefined),
      setting: form.setting || undefined,
      responsibilities: form.responsibilities.trim() || undefined,
      // Link to the employer on the platform, or unlink when a free-text name is used
      agencyId: employer ? employer._id : (editing && position?.agencyId ? '' : undefined),
    }
    try {
      const saved = editing
        ? await caregiverApi.updateEmployment(position._id, payload)
        : await caregiverApi.addEmployment(payload)
      onSaved(saved, editing)
    } catch (err) {
      setError(err.message || 'Could not save the position. Please try again.')
      setSaving(false)
    }
  }

  return (
    <Modal
      title={editing ? 'Edit position' : 'Add a position'}
      subtitle="After saving, you can ask the employer to confirm the job title and dates."
      onClose={onClose}
      busy={saving}
    >
      <form className="rec-form" onSubmit={handleSubmit} noValidate>
        <EmployerPicker
          value={form.orgName}
          employer={employer}
          onChange={(name, picked) => { setForm(f => ({ ...f, orgName: name })); setEmployer(picked) }}
        />
        <Field label="Role / job title" required>
          <input className="rec-input" value={form.role} onChange={set('role')} placeholder="e.g. Certified Nursing Assistant" maxLength={150} required />
        </Field>
        <div className="rec-row">
          <Field label="Start date" required>
            <input type="month" className="rec-input" value={form.startDate} max={thisMonth} onChange={set('startDate')} required />
          </Field>
          <Field label="End date">
            <input type="month" className="rec-input" value={current ? '' : form.endDate} min={form.startDate || undefined} max={thisMonth} onChange={set('endDate')} disabled={current} />
          </Field>
        </div>
        <label className="rec-check">
          <input type="checkbox" checked={current} onChange={e => setCurrent(e.target.checked)} />
          I currently work here
        </label>
        <Field label="Care setting">
          <select className="rec-input" value={form.setting} onChange={set('setting')}>
            <option value="">Select a setting (optional)</option>
            {SETTINGS().map(s => <option key={s} value={s}>{s}</option>)}
            {form.setting && !SETTINGS().includes(form.setting) && <option value={form.setting}>{form.setting}</option>}
          </select>
        </Field>
        <Field label="Responsibilities" hint="Optional. A few lines about the care you provided.">
          <textarea className="rec-input rec-textarea" value={form.responsibilities} onChange={set('responsibilities')} rows={3} maxLength={1000} />
        </Field>

        {error && <p className="rec-error" role="alert">{error}</p>}

        <div className="rec-actions">
          <button type="button" className="btn btn-outline" onClick={onClose} disabled={saving}>Cancel</button>
          <button type="submit" className="btn btn-green" disabled={saving}>{saving ? 'Saving…' : editing ? 'Save changes' : 'Add position'}</button>
        </div>
      </form>
    </Modal>
  )
}

/* ── Request employment confirmation (or add information to an open request) ── */
export function VerificationRequestModal({ position, existing, endDateScope, onClose, onSaved, userEmail }) {
  const resubmit = !!existing
  const onPlatform = !!position?.agencyId
  const isCurrent = !position?.endDate || position.endDate === ''
  const [hrEmail, setHrEmail] = useState(existing?.hr?.email || '')
  const [hrName, setHrName] = useState(existing?.hr?.name || '')
  const [note, setNote] = useState(existing?.note || '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [currentConsent, setCurrentConsent] = useState(false)
  const emailOk = !hrEmail || /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(hrEmail.trim())
  const isOwnEmail = userEmail && hrEmail.trim().toLowerCase() === userEmail.toLowerCase()

  async function handleSubmit(e) {
    e.preventDefault()

    if (!onPlatform && !hrEmail.trim() && !resubmit) {
      setError('Enter the HR or company contact email so we can send a confirmation request.')
      return
    }
    if (!emailOk) { setError('Enter a valid HR email address.'); return }
    if (isOwnEmail) { setError('You cannot use your own registered email address as the HR contact.'); return }

    if (isCurrent && !onPlatform && hrEmail.trim() && !resubmit && !currentConsent) {
      setError('You must authorize CIP to contact your current employer before the request can be sent.')
      return
    }

    if (resubmit && !note.trim() && hrEmail.trim() === (existing?.hr?.email || '')) {
      setError('Add a note or a different HR contact before sending.')
      return
    }

    setError('')
    setSaving(true)
    try {
      const body = {
        hrEmail: hrEmail.trim() || undefined,
        hrName:  hrName.trim() || undefined,
        note:    note.trim() || undefined,
        ...(isCurrent && currentConsent ? { currentEmployerConsent: true } : {}),
        ...(endDateScope ? { scope: 'end_date', pendingEndDate: position.endDate } : {}),
      }
      const saved = resubmit
        ? await employmentVerificationApi.update(existing._id, body)
        : await employmentVerificationApi.request({ employmentId: position._id, ...body })
      onSaved(saved)
    } catch (err) {
      setError(err.message || 'Could not send the request. Please try again.')
      setSaving(false)
    }
  }

  return (
    <Modal
      title={endDateScope ? 'Request End Date Confirmation' : resubmit ? 'Add information' : 'Request Employment Confirmation'}
      subtitle={endDateScope
        ? 'Ask the employer to confirm that you left this position on the date you entered.'
        : resubmit
          ? 'More information is needed. Add a note or an updated HR contact.'
          : onPlatform
            ? 'This employer is on the platform and will be asked to confirm your job title and dates directly. If confirmed, the position will be automatically marked as confirmed.'
            : 'Enter the HR or company contact email. We will email them a secure link to confirm your employment.'}
      onClose={onClose}
      busy={saving}
    >
      <form className="rec-form" onSubmit={handleSubmit} noValidate>
        <div className="rec-summary">
          <strong>{position.role}</strong> at <strong>{position.orgName}</strong>
          <span>{fmtYearMonth(position.startDate) || '?'} – {position.endDate ? fmtYearMonth(position.endDate) : 'Present'}</span>
          {onPlatform && <span className="rec-employer__note--linked">✓ This employer is on the platform and will be asked to confirm.</span>}
          {isCurrent && !onPlatform && <span className="rec-employer__note--current" style={{ color: '#d97706', fontSize: '.85rem', display: 'block', marginTop: 4 }}>⚠ You are currently employed here.</span>}
        </div>

        {resubmit && existing?.adminMessage && (
          <div className="rec-callout" role="note"><strong>What our team needs:</strong> {existing.adminMessage}</div>
        )}

        {/* Current employer consent */}
        {isCurrent && !onPlatform && hrEmail.trim() && !resubmit && (
          <div className="rec-consent-box" style={{ background: '#fffbe6', border: '1px solid #f0c040', borderRadius: 8, padding: '12px 14px', marginBottom: 16 }}>
            <label style={{ display: 'flex', alignItems: 'flex-start', gap: 10, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={currentConsent}
                onChange={e => setCurrentConsent(e.target.checked)}
                style={{ marginTop: 3, flexShrink: 0 }}
              />
              <span style={{ fontSize: '.875rem', lineHeight: 1.5 }}>
                I authorize The Care Integrity Project to contact my current employer to confirm my employment, job title and dates of employment.
              </span>
            </label>
          </div>
        )}

        {!onPlatform && (
          <div className="rec-row">
            <Field label={`HR / company contact email${resubmit ? ' (optional)' : ''}`} required={!resubmit} hint="We email them a secure link to confirm your employment.">
              <input
                type="email" className="rec-input" value={hrEmail}
                onChange={e => setHrEmail(e.target.value)}
                placeholder="hr@company.com" maxLength={254} autoComplete="off"
              />
              {isOwnEmail && <span className="rec-field__hint" style={{ color: '#dc2626' }}>You cannot use your own email address.</span>}
            </Field>
            <Field label="Contact name (optional)">
              <input className="rec-input" value={hrName} onChange={e => setHrName(e.target.value)} placeholder="e.g. Jane Smith, HR Manager" maxLength={120} />
            </Field>
          </div>
        )}

        <Field label="Note for the reviewer (optional)">
          <textarea className="rec-input rec-textarea" value={note} onChange={e => setNote(e.target.value)} rows={2} maxLength={1000} placeholder="Anything that helps us confirm this position" />
        </Field>

        {error && <p className="rec-error" role="alert">{error}</p>}
        <div className="rec-actions">
          <button type="button" className="btn btn-outline" onClick={onClose} disabled={saving}>Cancel</button>
          <button type="submit" className="btn btn-green" disabled={saving}>
            {saving ? 'Sending…' : resubmit ? 'Send information' : 'Request Confirmation'}
          </button>
        </div>
      </form>
    </Modal>
  )
}

/* ── Add end date to a confirmed position ── */
export function AddEndDateModal({ position, onClose, onSaved }) {
  const thisMonth = new Date().toISOString().slice(0, 7)
  const [endDate, setEndDate] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(e) {
    e.preventDefault()
    if (!endDate) { setError('Choose the end date for this position.'); return }
    if (endDate < (position.startDate || '')) { setError('The end date is before the start date.'); return }
    setError('')
    setSaving(true)
    try {
      const saved = await caregiverApi.updateEmployment(position._id, { endDate })
      onSaved(saved)
    } catch (err) {
      setError(err.message || 'Could not save the end date. Please try again.')
      setSaving(false)
    }
  }

  return (
    <Modal
      title="Add End Date"
      subtitle={`You are recording that you left ${position.orgName}. The end date will be shown as self-reported until confirmed by the employer.`}
      onClose={onClose}
      busy={saving}
    >
      <form className="rec-form" onSubmit={handleSubmit} noValidate>
        <div className="rec-summary">
          <strong>{position.role}</strong> at <strong>{position.orgName}</strong>
          <span>{fmtYearMonth(position.startDate) || '?'} – Present</span>
        </div>
        <Field label="End date" required>
          <input
            type="month"
            className="rec-input"
            value={endDate}
            min={position.startDate || undefined}
            max={thisMonth}
            onChange={e => setEndDate(e.target.value)}
            required
          />
        </Field>
        {error && <p className="rec-error" role="alert">{error}</p>}
        <div className="rec-actions">
          <button type="button" className="btn btn-outline" onClick={onClose} disabled={saving}>Cancel</button>
          <button type="submit" className="btn btn-green" disabled={saving}>{saving ? 'Saving…' : 'Save end date'}</button>
        </div>
      </form>
    </Modal>
  )
}

/* ── Small confirm dialog for deletes ── */export function ConfirmDelete({ what, onCancel, onConfirm }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function go() {
    setBusy(true)
    setError('')
    try { await onConfirm() } catch (err) { setError(err.message || 'Could not delete. Please try again.'); setBusy(false) }
  }
  return (
    <Modal title={`Delete ${what}?`} subtitle="This removes it from your profile. You can add it again later." onClose={onCancel} busy={busy}>
      {error && <p className="rec-error" role="alert">{error}</p>}
      <div className="rec-actions">
        <button type="button" className="btn btn-outline" onClick={onCancel} disabled={busy}>Cancel</button>
        <button type="button" className="btn rec-btn-danger" onClick={go} disabled={busy}>{busy ? 'Deleting…' : 'Delete'}</button>
      </div>
    </Modal>
  )
}

import React from 'react'
import { useCallback, useEffect, useState } from 'react'
import { adminAccountsApi } from '../../lib/api'
import { toast, confirmDialog, promptDialog } from '../feedback/feedback'
import { DOC_INFO } from '../accountReview/verificationDocs'
import './AdminTrustQueues.css'
import './AdminHiringApprovals.css'
import QueueTools from './QueueTools'

/* ── Prewritten template sets per account type ── */
const ACCOUNT_TEMPLATES = {
  caregiver: [
    { label: 'Select a template (optional)', value: '' },
    { label: 'Upload clearer photo ID', value: 'Please upload a clearer copy of your government-issued photo ID, front and back.' },
    { label: 'ID is expired', value: 'Your photo ID has expired. Please upload a current government-issued photo ID.' },
    { label: 'Name mismatch', value: 'The name on your photo ID does not match your profile. Please review your profile information and resubmit.' },
    { label: 'Incomplete upload', value: 'Your uploaded document is incomplete. Please upload both required sides of your government-issued photo ID.' },
    { label: 'Invalid document', value: 'The document submitted could not be used to confirm your identity. Please upload a valid government-issued photo ID.' },
    { label: 'Must use secure dashboard', value: 'All ID documents must be uploaded through the secure dashboard.' },
  ],
  agency: [
    { label: 'Select a template (optional)', value: '' },
    { label: 'Business registration unavailable', value: 'We were unable to confirm your business registration through the state registry. Please upload a certificate of organization or certificate of good standing.' },
    { label: 'Upload EIN letter', value: 'Please upload an IRS EIN confirmation letter (CP 575 or 147C).' },
    { label: 'Upload state business license', value: 'Please upload a current state-issued business or agency license, if applicable.' },
    { label: 'Business name or address mismatch', value: 'The business name or address provided does not match the available registration records. Please review and correct the information.' },
    { label: 'Authorized representative needed', value: 'Please provide the name and title of an authorized business representative.' },
  ],
}

/* ── Template-aware message dialog ── */
function AccountTemplateDialog({ title, label, templates, onSubmit, onCancel }) {
  const [text, setText] = React.useState('')
  const [busy, setBusy] = React.useState(false)
  const ref = React.useRef(null)
  React.useEffect(() => { ref.current?.focus() }, [])
  async function submit(e) {
    e.preventDefault()
    if (!text.trim()) return
    setBusy(true)
    try { onSubmit(text.trim()) } finally { setBusy(false) }
  }
  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,.45)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ background: '#fff', borderRadius: 12, padding: 28, maxWidth: 520, width: '92%', maxHeight: '90vh', overflowY: 'auto', boxShadow: '0 8px 32px rgba(0,0,0,.18)' }}>
        <h3 style={{ margin: '0 0 14px', fontSize: '1.05rem', color: '#0F4C81' }}>{title}</h3>
        <form onSubmit={submit} noValidate>
          {templates && (
            <div style={{ marginBottom: 12 }}>
              <label style={{ display: 'block', fontWeight: 600, fontSize: '.82rem', marginBottom: 4, color: '#555' }}>Use a template</label>
              <select
                style={{ width: '100%', border: '1px solid #d0d0d0', borderRadius: 6, padding: '7px 10px', fontSize: '.875rem', background: '#fff', cursor: 'pointer' }}
                defaultValue=""
                onChange={e => { if (e.target.value) setText(e.target.value) }}
              >
                {templates.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
              </select>
            </div>
          )}
          <label style={{ display: 'block', fontWeight: 600, fontSize: '.82rem', marginBottom: 4, color: '#555' }}>{label}</label>
          <textarea
            ref={ref}
            rows={4}
            value={text}
            onChange={e => setText(e.target.value)}
            placeholder="Sent by email and shown on their dashboard."
            style={{ width: '100%', border: '1px solid #d0d0d0', borderRadius: 6, padding: '8px 10px', fontSize: '.875rem', boxSizing: 'border-box', resize: 'vertical', fontFamily: 'inherit' }}
          />
          <div style={{ display: 'flex', gap: 10, marginTop: 16, justifyContent: 'flex-end' }}>
            <button type="button" onClick={onCancel} disabled={busy} style={{ padding: '8px 18px', border: '1px solid #d0d0d0', borderRadius: 6, background: '#fff', cursor: 'pointer', fontSize: '.9rem' }}>Cancel</button>
            <button type="submit" disabled={busy || !text.trim()} style={{ padding: '8px 18px', border: 'none', borderRadius: 6, background: '#0F4C81', color: '#fff', cursor: 'pointer', fontSize: '.9rem', fontWeight: 600 }}>Send request</button>
          </div>
        </form>
      </div>
    </div>
  )
}

function askDocumentRequest({ title, label, templates }) {
  return new Promise(resolve => {
    const container = document.createElement('div')
    document.body.appendChild(container)
    import('react-dom/client').then(({ createRoot }) => {
      const root = createRoot(container)
      const done = val => { root.unmount(); container.remove(); resolve(val) }
      root.render(<AccountTemplateDialog title={title} label={label} templates={templates} onSubmit={done} onCancel={() => done(null)} />)
    })
  })
}

const fmt = d => (d ? new Date(d).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : '')
const STATE_LABEL = { submitted: 'Ready for review', pending: 'Not submitted yet', changes_requested: 'Documents requested', approved: 'Approved', rejected: 'Rejected' }

/* Official places to check what the documents claim. */
const LOOKUPS = {
  caregiver: [
    ['Kentucky Board of Nursing (SRNA / nurses)', 'https://kybn.boardsofnursing.org/licenseslookup'],
    ['Nursys (nurse licenses, all states)', 'https://www.nursys.com/'],
  ],
  agency: [
    ['Kentucky Secretary of State business search', 'https://sosbes.sos.ky.gov/BusSearchNProfile/search.aspx'],
    ['Kentucky licensed health facilities (CHFS OIG)', 'https://www.chfs.ky.gov/agencies/os/oig/dhc/pages/hcf.aspx'],
    ['NPI Registry (NPPES)', 'https://npiregistry.cms.hhs.gov/'],
  ],
}

async function openDoc(id) {
  const tab = window.open('', '_blank')
  try {
    const { url } = await adminAccountsApi.file(id)
    if (tab) { tab.opener = null; tab.location.href = url } else window.location.href = url
  } catch (err) { tab?.close(); toast.error(err.message || 'Could not open the document.') }
}

function Details({ type, p, review }) {
  const rows = type === 'agency'
    ? [
        ['Email', p.email],
        ['Legal name', p.legalName],
        ['DBA / Trade name', p.dbaName],
        ['State of registration', p.stateOfRegistration],
        ['Organization type', p.orgType],
        ['Business address', [p.businessAddress, p.businessCity, p.businessState, p.businessZip].filter(Boolean).join(', ')],
        ['Business phone', p.businessPhone],
        ['Business email', p.businessEmail],
        ['Authorized representative', p.authorizedRep],
        ['Rep job title', p.repTitle],
        ['EIN / identifier', p.orgIdentifier],
        ['Website', p.website],
        ['NPI number', review.npiNumber],
      ]
    : [
        ['Email', p.email],
        ['Category', p.role],
        ['Service area', p.serviceArea],
        ['License / registry number', p.licenseNumber],
        ['Licensing state', p.licensingState],
        ['License expiry', p.licenseExpiry],
      ]
  return (
    <dl className="aac-details">
      {rows.filter(([, v]) => v).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
    </dl>
  )
}

function Queue({ type }) {
  const [state, setState] = useState('submitted')
  const [data, setData] = useState({ data: [], counts: {} })
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(null)
  const load = useCallback(async () => {
    setLoading(true)
    try { setData(await adminAccountsApi.queue(type, state)) } catch (err) { toast.error(err.message) } finally { setLoading(false) }
  }, [type, state])
  useEffect(() => { load() }, [load])

  async function act(row, action) {
    const name = row.profile.fullName || row.profile.name
    let reason, internalNotes, sosConfirmed, reviewerName

    if (action === 'approve') {
      if (type === 'caregiver') {
        // Professional approval — ID review. Reviewer name auto-recorded from logged-in admin.
        const result = await new Promise(resolve => {
          const el = document.createElement('div')
          el.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.5);z-index:9999;display:flex;align-items:center;justify-content:center'
          el.innerHTML = `
            <div style="background:#fff;border-radius:12px;padding:28px;max-width:480px;width:90%;max-height:90vh;overflow-y:auto">
              <h3 style="margin:0 0 8px;font-size:1.1rem">Confirm Identity — ${name}?</h3>
              <p style="margin:0 0 16px;color:#555;font-size:.9rem">Confirm you have reviewed the government-issued photo ID uploaded by this professional. The profile will only become visible if the professional has opted in to employer visibility.</p>
              <p style="margin:0 0 16px;color:#555;font-size:.85rem;background:#f0f9f4;padding:10px 12px;border-radius:6px;border-left:3px solid #2eab6f">Your name, the date and time will be automatically recorded with this decision.</p>
              <label style="display:flex;align-items:flex-start;gap:10px;margin-bottom:16px;cursor:pointer">
                <input type="checkbox" id="id-confirmed" style="margin-top:3px">
                <span style="font-size:.9rem">I confirm the ID matches the professional's profile</span>
              </label>
              <label style="display:block;margin-bottom:4px;font-weight:600;font-size:.85rem">Internal notes (CIP only — never shown to professional)</label>
              <textarea id="internal-notes" rows="3" placeholder="e.g. Government photo ID reviewed — name and photo match profile" style="width:100%;border:1px solid #d0d0d0;border-radius:6px;padding:8px;font-size:.875rem;box-sizing:border-box;resize:vertical"></textarea>
              <div style="display:flex;gap:12px;margin-top:20px;justify-content:flex-end">
                <button id="cancel-btn" style="padding:8px 18px;border:1px solid #d0d0d0;border-radius:6px;background:#fff;cursor:pointer;font-size:.9rem">Cancel</button>
                <button id="confirm-btn" style="padding:8px 18px;border:none;border-radius:6px;background:#2eab6f;color:#fff;cursor:pointer;font-size:.9rem;font-weight:600">Confirm Identity</button>
              </div>
            </div>`
          document.body.appendChild(el)
          el.querySelector('#cancel-btn').onclick = () => { document.body.removeChild(el); resolve(null) }
          el.querySelector('#confirm-btn').onclick = () => {
            const result = {
              idConfirmed: el.querySelector('#id-confirmed').checked,
              internalNotes: el.querySelector('#internal-notes').value.trim(),
            }
            document.body.removeChild(el)
            resolve(result)
          }
        })
        if (!result) return
        internalNotes = result.internalNotes
      } else {
        // Employer (agency) approval — SOS registry confirmation
        const result = await new Promise(resolve => {
          const el = document.createElement('div')
          el.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.5);z-index:9999;display:flex;align-items:center;justify-content:center'
          el.innerHTML = `
            <div style="background:#fff;border-radius:12px;padding:28px;max-width:480px;width:90%;max-height:90vh;overflow-y:auto">
              <h3 style="margin:0 0 8px;font-size:1.1rem">Approve ${name}?</h3>
              <p style="margin:0 0 16px;color:#555;font-size:.9rem">Confirm you have checked the business information against the state Secretary of State registry. The account gets full access.</p>
              <label style="display:flex;align-items:flex-start;gap:10px;margin-bottom:16px;cursor:pointer">
                <input type="checkbox" id="sos-confirmed" style="margin-top:3px">
                <span style="font-size:.9rem">I confirmed this business via the Secretary of State registry</span>
              </label>
              <label style="display:block;margin-bottom:4px;font-weight:600;font-size:.85rem">Internal notes (CIP only — never shown to employer)</label>
              <textarea id="internal-notes" rows="3" placeholder="e.g. Confirmed via Ohio SOS — registered since 2019, active status" style="width:100%;border:1px solid #d0d0d0;border-radius:6px;padding:8px;font-size:.875rem;box-sizing:border-box;resize:vertical"></textarea>
              <label style="display:block;margin:12px 0 4px;font-weight:600;font-size:.85rem">Reviewer name (optional)</label>
              <input id="reviewer-name" type="text" placeholder="Your name" style="width:100%;border:1px solid #d0d0d0;border-radius:6px;padding:8px;font-size:.875rem;box-sizing:border-box">
              <div style="display:flex;gap:12px;margin-top:20px;justify-content:flex-end">
                <button id="cancel-btn" style="padding:8px 18px;border:1px solid #d0d0d0;border-radius:6px;background:#fff;cursor:pointer;font-size:.9rem">Cancel</button>
                <button id="confirm-btn" style="padding:8px 18px;border:none;border-radius:6px;background:#2eab6f;color:#fff;cursor:pointer;font-size:.9rem;font-weight:600">Approve account</button>
              </div>
            </div>`
          document.body.appendChild(el)
          el.querySelector('#cancel-btn').onclick = () => { document.body.removeChild(el); resolve(null) }
          el.querySelector('#confirm-btn').onclick = () => {
            const result = {
              sosConfirmed: el.querySelector('#sos-confirmed').checked,
              internalNotes: el.querySelector('#internal-notes').value.trim(),
              reviewerName: el.querySelector('#reviewer-name').value.trim(),
            }
            document.body.removeChild(el)
            resolve(result)
          }
        })
        if (!result) return
        sosConfirmed = result.sosConfirmed
        internalNotes = result.internalNotes
        reviewerName = result.reviewerName
      }
    } else {
      reason = await (action === 'request-changes'
        ? askDocumentRequest({
            title: type === 'caregiver' ? 'Request documents — Professional' : 'Request documents — Employer',
            label: type === 'caregiver' ? 'What does the professional need to provide?' : 'What documents or information does the employer need to provide?',
            templates: ACCOUNT_TEMPLATES[type] || null,
          })
        : promptDialog({ title: `Reject ${name}?`, label: 'Reason (sent by email)', required: true, confirmText: 'Reject account', danger: true }))
      if (!reason) return
    }

    setBusy(row.profile._id)
    try {
      const res = await adminAccountsApi.act(type, row.profile._id, action, reason, { internalNotes, sosConfirmed, reviewerName })
      toast.success(res?.message || 'Done.')
      await load()
    } catch (err) { toast.error(err.message || 'Action failed.') } finally { setBusy(null) }
  }

  return (
    <div>
      <div className="atq-filters" role="tablist">
        {Object.keys(STATE_LABEL).map(s => (
          <button key={s} type="button" role="tab" aria-selected={state === s} className={`atq-filter${state === s ? ' is-active' : ''}`} onClick={() => setState(s)}>
            {STATE_LABEL[s]} <span className="atq-count">{data.counts?.[s] || 0}</span>
          </button>
        ))}
      </div>
      {loading ? <p className="atq-empty">Loading…</p> : data.data.length === 0 ? <p className="atq-empty">Nothing here.</p> : data.data.map(row => {
        const { profile: p, review } = row
        const canAct = ['submitted', 'pending', 'changes_requested'].includes(review.state)
        return (
          <article key={p._id} className="atq-card">
            <header className="atq-card__head">
              <div>
                <h4 className="atq-card__title">{p.fullName || p.name}{type === 'caregiver' && p.role ? ` · ${p.role}` : ''}</h4>
                <p className="atq-card__meta">
                  Registered {fmt(p.createdAt)}{review.submittedAt ? ` · submitted ${fmt(review.submittedAt)}` : ''}{review.reviewedAt ? ` · reviewed ${fmt(review.reviewedAt)}` : ''}
                </p>
                <QueueTools queue="accounts" itemId={`${type}:${p._id}`} since={review.submittedAt || p.createdAt} active={review.state === 'submitted'} />
              </div>
              <span className={`atq-pill atq-pill--${review.state === 'approved' ? 'approved' : review.state === 'rejected' ? 'declined' : 'pending'}`}>{STATE_LABEL[review.state] || review.state}</span>
            </header>
            <Details type={type} p={p} review={review} />
            <div className="aac-docs">
              <strong>Documents</strong>
              <ul className="atq-files">
                {review.documents.map(d => (
                  <li key={d._id}>
                    {d.deleted
                      ? <span className="atq-muted">{DOC_INFO[d.kind]?.label || d.kind}: deleted after review</span>
                      : <button type="button" className="atq-link" onClick={() => openDoc(d._id)}>{DOC_INFO[d.kind]?.label || d.kind}</button>}
                    {' '}<span className="atq-muted">{fmt(d.uploadedAt)}</span>
                  </li>
                ))}
                {!review.documents.length && <li className="atq-muted">No documents uploaded yet.</li>}
              </ul>
              {review.missing.length > 0 && <p className="atq-card__meta"><strong>Missing:</strong> {review.missing.map(m => m.label).join(', ')}</p>}
              {review.missingFields.includes('licenseNumber') && <p className="atq-card__meta"><strong>Missing:</strong> license / registry number</p>}
              {review.idVerifiedAt && <p className="atq-card__meta">ID confirmed on {fmt(review.idVerifiedAt)}{review.reviewerName ? ` by ${review.reviewerName}` : ''}</p>}
              {review.note && <p className="atq-card__meta"><strong>{type === 'caregiver' ? 'Last message to professional' : 'Last message to employer'}:</strong> {review.note}</p>}
              {review.internalNotes && <p className="atq-card__meta" style={{ background: '#fffbe6', padding: '8px 10px', borderRadius: 6, borderLeft: '3px solid #f0c040' }}><strong>Internal notes:</strong> {review.internalNotes}</p>}
              {type === 'agency' && review.sosConfirmed && <p className="atq-card__meta" style={{ color: '#2eab6f' }}>✓ Business confirmed via Secretary of State registry</p>}
              {review.reviewedAt && <p className="atq-card__meta">Reviewed {fmt(review.reviewedAt)} by <strong>{review.reviewerName || 'admin'}</strong></p>}
              {review.docRequestedAt && <p className="atq-card__meta">Documents requested {fmt(review.docRequestedAt)}</p>}
            </div>
            <details className="ahr-terms">
              <summary>Check against official records</summary>
              <ul className="aac-lookups">
                {LOOKUPS[type].map(([label, href]) => <li key={href}><a href={href} target="_blank" rel="noreferrer">{label}</a></li>)}
              </ul>
            </details>
            {canAct && (
              <div className="atq-actions">
                {(review.state !== 'approved') && <button type="button" className="btn btn-sm btn-green" disabled={busy === p._id} onClick={() => act(row, 'approve')}>Approve account</button>}
                {review.state !== 'changes_requested' && <button type="button" className="btn btn-sm btn-outline" disabled={busy === p._id} onClick={() => act(row, 'request-changes')}>Request documents</button>}
                <button type="button" className="btn btn-sm atq-danger" disabled={busy === p._id} onClick={() => act(row, 'reject')}>Reject</button>
              </div>
            )}
          </article>
        )
      })}
    </div>
  )
}

export default function AdminAccountApprovals() {
  const [settings, setSettings] = useState(null)
  const [saving, setSaving] = useState(false)
  const [tab, setTab] = useState('caregiver')
  useEffect(() => { adminAccountsApi.settings().then(setSettings).catch(err => toast.error(err.message || 'Could not load the account setting.')) }, [])
  const on = !!settings?.accountReviewRequired

  async function toggle() {
    const next = !on
    const ok = await confirmDialog({
      title: next ? 'Require approval for new accounts?' : 'Stop requiring approval?',
      message: next
        ? 'New professionals and agencies must upload verification documents and wait for your approval before using the platform. Existing accounts are not affected.'
        : 'New accounts will be active immediately after registration. Accounts already waiting stay in the queue until you decide.',
      confirmText: next ? 'Turn on' : 'Turn off',
    })
    if (!ok) return
    setSaving(true)
    try {
      setSettings(await adminAccountsApi.updateSettings(next))
      toast.success(`Account approval ${next ? 'on' : 'off'}.`)
    } catch (err) { toast.error(err.message || 'Could not save the setting.') } finally { setSaving(false) }
  }

  return (
    <section className="atq" aria-label="Account approvals">
      <h2 className="atq-title">Account Approvals</h2>
      <p className="atq-sub">Professionals can create a private profile without submitting ID. Identity confirmation is required to share a profile with employers. Agencies need account approval and active access to view shared profiles.</p>
      <div className="ahr-switches">
        <div className={`ahr-switch${on ? ' is-on' : ''}`}>
          <div className="ahr-switch__text">
            <span className="ahr-switch__title" id="aac-switch">Approve new accounts before they become active</span>
            <span className="ahr-switch__desc">{on
              ? 'New accounts upload their ID and documents, then wait for your approval.'
              : 'New accounts are active as soon as they register (automatic).'}</span>
          </div>
          <button type="button" role="switch" aria-checked={on} aria-labelledby="aac-switch" disabled={saving || !settings} className="ahr-toggle" onClick={toggle}>
            <span className="ahr-toggle__knob" aria-hidden="true" />
            <span className="ahr-toggle__label">{on ? 'On' : 'Off'}</span>
          </button>
        </div>
      </div>
      <div className="atq-tabs" role="tablist">
        {[['caregiver', 'Professionals'], ['agency', 'Agencies']].map(([k, label]) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} className={`atq-tab${tab === k ? ' is-active' : ''}`} onClick={() => setTab(k)}>{label}</button>
        ))}
      </div>
      <Queue key={tab} type={tab} />
    </section>
  )
}

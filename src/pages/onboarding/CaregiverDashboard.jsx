import { useState, useEffect, useCallback } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import SubNav from '../../components/SubNav'
import { homePath } from '../../lib/navTrail'
import { caregiverApi, requestApi, recognitionApi, auth, authApi, employmentVerificationApi, documentAccessApi, billingApi } from '../../lib/api'
import ProfessionalMembership from '../../components/billing/ProfessionalMembership'
import TrainingTab from '../../components/training/TrainingTab'
import trainingApi from '../../lib/trainingApi'
import ProfileAvatar from '../../components/ProfileAvatar'
import { FiMenu, FiX, FiVideo, FiCalendar, FiEdit2 } from 'react-icons/fi'
import './CaregiverDashboard.css'
import { fixMojibake } from '../../lib/fixText'
import JourneyStepper from '../../components/hiring/JourneyStepper'
import CaregiverJourneyPanel from '../../components/hiring/CaregiverJourneyPanel'
import { REQUEST_TAB_DEFS, matchesTab, needsAction } from '../../components/hiring/hiringJourney'
import { ProfileCompletionCard, WelcomeGuide } from '../../components/profileCompletion/ProfileCompletion'
import { caregiverChecklist, progress, isNewProfile, applyRules, useProfileRules } from '../../components/profileCompletion/profileChecklist'
import { CredentialModal, EmploymentModal, AddEndDateModal, ConfirmDelete, VerificationRequestModal, openCredentialDocument } from '../../components/profileRecords/RecordModals'
import { TrustBadge, EmploymentRequestStatus, DocumentRequestsPanel } from '../../components/profileRecords/TrustBadges'
import { toast, confirmDialog } from '../../components/feedback/feedback'
import AccountStatusPanel from '../../components/accountReview/AccountStatusPanel'
import ProfileVisibilityPanel from '../../components/accountReview/ProfileVisibilityPanel'
import { useFeatures } from '../../lib/features'
import AnnouncementBanner from '../../components/AnnouncementBanner'
import ReportProfile from '../../components/ReportProfile'

/* ── Helpers ──────────────────────────────────────────── */
const pad = n => String(n).padStart(2, '0')
/** Local-time value for <input type="datetime-local">. */
function localInputValue(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}
const minProposeValue = () => localInputValue(new Date(Date.now() + 60 * 60 * 1000))
const fmtDate = d => new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
const fmtDateTime = d => new Date(d).toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' })
function fmtYearMonth(ym) {
  if (!ym) return ''
  const [year, month] = ym.split('-')
  if (!year || !month) return ym
  const date = new Date(Number(year), Number(month) - 1, 1)
  return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
}

const REQUEST_TABS = REQUEST_TAB_DEFS.map(t => ({ ...t, match: r => matchesTab(t.key, r) }))

/* ── Status badge ─────────────────────────────────────── */
const STATUS_MAP = {
  pending:  { label: 'New Request',         cls: 'cgd-badge--pending'  },
  accepted: { label: 'Accepted',            cls: 'cgd-badge--accepted' },
  declined: { label: 'Declined',            cls: 'cgd-badge--declined' },
  withdrawn:{ label: 'Withdrawn',           cls: 'cgd-badge--grey'     },
  scheduled:{ label: 'Interview Scheduled', cls: 'cgd-badge--accepted' },
  completed:{ label: 'Interview Completed', cls: 'cgd-badge--accepted' },
  hired:    { label: 'Hired',               cls: 'cgd-badge--accepted' },
  offer_sent:     { label: 'Job Offer',      cls: 'cgd-badge--pending'  },
  offer_accepted: { label: 'Offer Accepted', cls: 'cgd-badge--accepted' },
  offer_declined: { label: 'Offer Declined', cls: 'cgd-badge--declined' },
  not_selected:   { label: 'Not Selected',   cls: 'cgd-badge--grey'     },
  cancelled:      { label: 'Closed',         cls: 'cgd-badge--grey'     },
  hire_pending_review: { label: 'Hire Pending Approval', cls: 'cgd-badge--pending'  },
  hire_rejected:       { label: 'Hire Not Approved',     cls: 'cgd-badge--declined' },
}
function StatusBadge({ status }) {
  const s = STATUS_MAP[status] || STATUS_MAP.pending
  return <span className={`cgd-badge ${s.cls}`}>{s.label}</span>
}

/* ── Decline dialog ───────────────────────────────────── */
function DeclineDialog({ onConfirm, onCancel }) {
  const [reason, setReason] = useState('')
  const reasons = ['Not interested', 'Not available', 'Opportunity not suitable', 'Other']
  return (
    <div className="cgd-dialog-overlay" role="dialog" aria-modal="true" aria-labelledby="decline-title">
      <div className="cgd-dialog">
        <h3 className="cgd-dialog__title" id="decline-title">Decline this request?</h3>
        <p className="cgd-dialog__body">Are you sure you want to decline this interview request?</p>
        <div className="cgd-dialog__reasons">
          <label className="cgd-dialog__reason-label">Reason (optional)</label>
          {reasons.map(r => (
            <label key={r} className="cgd-dialog__reason-option">
              <input type="radio" name="declineReason" value={r} checked={reason === r} onChange={() => setReason(r)} />
              <span>{r}</span>
            </label>
          ))}
        </div>
        <div className="cgd-dialog__actions">
          <button className="btn btn-blue-outline" onClick={onCancel}>Cancel</button>
          <button className="btn" style={{ background: '#c0392b', color: '#fff', borderColor: '#c0392b' }} onClick={() => onConfirm(reason)}>
            Decline Request
          </button>
        </div>
      </div>
    </div>
  )
}

/* ── Respond panel ────────────────────────────────────── */
function RespondPanel({ req, onDone, onRefresh }) {
  const [message, setMessage] = useState('Thank you for reaching out. I would be happy to learn more about this opportunity.')
  const [loading, setLoading] = useState(false)
  const [sent, setSent]       = useState(false)
  const [error, setError]     = useState('')

  async function handleSend() {
    if (message.trim().length < 10) {
      setError('Response message must be at least 10 characters long.')
      return
    }
    setLoading(true)
    setError('')
    try {
      await requestApi.respond(req._id, { action: 'accept', caregiverResponse: message })
      setSent(true)
      onRefresh()
    } catch (err) {
      // Display detailed validation errors if available
      if (err.errors && Array.isArray(err.errors)) {
        const errorMessages = err.errors.map(e => `${e.field}: ${e.message}`).join(', ')
        setError(errorMessages)
      } else {
        setError(err.message || 'Could not send response.')
      }
    } finally {
      setLoading(false)
    }
  }

  if (sent) return (
    <div className="cgd-respond-success">
      <div className="cgd-respond-success__icon" aria-hidden="true">✓</div>
      <p><strong>Your request has been accepted.</strong> Your response has been sent.</p>
      <button className="btn btn-blue btn-sm" onClick={onDone}>Done</button>
    </div>
  )

  return (
    <div className="cgd-respond-panel">
      <div className="cgd-respond-panel__info">
        <div className="cgd-avatar">{req.agencyId?.name?.slice(0, 2).toUpperCase() || 'AG'}</div>
        <div>
          <div className="cgd-respond-panel__agency">{req.agencyId?.name}</div>
          <div className="cgd-respond-panel__reason">{req.reason}</div>
        </div>
      </div>
      <p className="cgd-respond-panel__msg-label">
        Your response: 
        <span style={{ fontSize: '0.75rem', fontWeight: 400, color: 'var(--charcoal-light)', marginLeft: 8 }}>
          {message.length}/10 characters minimum
        </span>
      </p>
      <div className="cgd-privacy-notice" role="note" style={{ fontSize: '0.8rem', color: 'var(--charcoal-light)', background: 'var(--soft-cream)', borderRadius: 6, padding: '8px 12px', marginBottom: 10 }}>
        <strong>Before you accept:</strong> your email address will be shared with this employer so they can contact you about this opportunity. Your phone number remains private.
      </div>
      <textarea 
        className="cgd-respond-textarea" 
        rows={4} 
        value={message} 
        onChange={e => setMessage(e.target.value)}
        minLength={10}
      />
      {message.length > 0 && message.length < 10 && (
        <p style={{ color: '#c0392b', fontSize: '0.75rem', marginTop: 4 }}>Response must be at least 10 characters long</p>
      )}
      {error && <p style={{ color: '#c0392b', fontSize: '0.82rem', marginTop: 6 }}>{error}</p>}
      <div className="cgd-respond-panel__actions">
        <button className="btn btn-blue-outline btn-sm" onClick={onDone}>Cancel</button>
        <button className="btn btn-green btn-sm" disabled={message.trim().length < 10 || loading} onClick={handleSend}>
          {loading ? 'Sending…' : 'Accept & Send Response'}
        </button>
      </div>
    </div>
  )
}

/* ── Request card ─────────────────────────────────────── */
function RequestCard({ req, onRefresh, onOpenEmployment }) {
  const [expanded, setExpanded]     = useState(false)
  const [respondOpen, setRespond]   = useState(false)
  const [declineOpen, setDecline]   = useState(false)
  const [loading, setLoading]       = useState(false)
  const [error, setError]           = useState('')
  const [proposing, setProposing]   = useState(false)
  const [proposeTime, setProposeTime] = useState('')
  const [proposeNote, setProposeNote] = useState('')
  const [schedBusy, setSchedBusy]   = useState(false)
  const [schedError, setSchedError] = useState('')

  async function handleConfirmSchedule() {
    setSchedBusy(true)
    setSchedError('')
    try {
      await requestApi.confirmSchedule(req._id)
      onRefresh()
    } catch (err) {
      setSchedError(err.message || 'Could not confirm availability.')
    } finally {
      setSchedBusy(false)
    }
  }

  async function handleProposeTime() {
    const d = new Date(proposeTime)
    if (!proposeTime || isNaN(d.getTime()) || d.getTime() < Date.now() + 60 * 60 * 1000) {
      setSchedError('Please choose a time at least one hour from now.')
      return
    }
    setSchedBusy(true)
    setSchedError('')
    try {
      const body = { proposedTime: d.toISOString() }
      if (proposeNote.trim()) body.note = proposeNote.trim()
      await requestApi.proposeTime(req._id, body)
      setProposing(false)
      setProposeTime('')
      setProposeNote('')
      onRefresh()
    } catch (err) {
      setSchedError(err.message || 'Could not send your proposed time.')
    } finally {
      setSchedBusy(false)
    }
  }

  async function handleDecline(reason) {
    setLoading(true)
    setError('')
    try {
      await requestApi.respond(req._id, { action: 'decline', declineReason: reason })
      setDecline(false)
      onRefresh()
    } catch (err) {
      // Display detailed validation errors if available
      if (err.errors && Array.isArray(err.errors)) {
        const errorMessages = err.errors.map(e => `${e.field}: ${e.message}`).join(', ')
        setError(errorMessages)
      } else {
        setError(err.message || 'Could not decline request.')
      }
      setLoading(false)
    }
  }

  return (
    <>
      <div className="cgd-request-card">
        <div className="cgd-request-card__top">
          <ProfileAvatar photoUrl={req.agencyId?.logoUrl} fullName={req.agencyId?.name || 'Agency'} size="small" alt={req.agencyId?.name || 'Agency'} />
          <div className="cgd-request-card__body">
            <div className="cgd-request-card__agency">{req.agencyId?.name || 'Unknown Agency'}</div>
            <div className="cgd-request-card__meta">{req.reason} · {new Date(req.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</div>
            <p className="cgd-request-card__preview">{req.message?.slice(0, 100)}{req.message?.length > 100 ? '…' : ''}</p>
            {req.agencyId?._id && <ReportProfile targetType="agency" targetId={req.agencyId._id} requestId={req._id} name={req.agencyId.name} label="Report this employer" />}
          </div>
          <StatusBadge status={req.status} />
        </div>

        {req.caregiverResponse && (
          <div className="cgd-request-card__response">
            <span className="cgd-request-card__response-label">Your response:</span>
            <p>{req.caregiverResponse}</p>
          </div>
        )}
        {req.declineReason && (
          <div className="cgd-request-card__decline-reason">Declined · {req.declineReason}</div>
        )}
        {error && <p style={{ color: '#c0392b', fontSize: '0.8rem', marginTop: 6 }}>{error}</p>}

        {req.status === 'accepted' && req.caregiverProposedTime && (
          <div className="cgd-sched cgd-sched--waiting">
            <strong>You suggested:</strong> {fmtDateTime(req.caregiverProposedTime)}
            {req.caregiverProposedNote && <div className="cgd-sched__note">"{req.caregiverProposedNote}"</div>}
            <div className="cgd-sched__hint">Waiting for the agency to choose a time.</div>
          </div>
        )}

        <JourneyStepper req={req} />

        {req.status === 'scheduled' && !req.caregiverConfirmed && (
          <div className="cgd-sched">
            <div className="cgd-sched__head">
              <FiCalendar aria-hidden="true" />
              <span>{req.scheduledAt ? fmtDateTime(req.scheduledAt) : 'Time to be confirmed'}</span>
              {req.caregiverConfirmed && <span className="cgd-badge cgd-badge--accepted">Confirmed</span>}
            </div>

            {(
              <>
                <p className="cgd-sched__hint">The agency proposed this time. Confirm it to receive the meeting link.</p>
                {!proposing && (
                  <div className="cgd-sched__actions">
                    <button className="btn btn-green btn-sm cgd-tap" onClick={handleConfirmSchedule} disabled={schedBusy}>
                      {schedBusy ? 'Confirming…' : 'Confirm Availability'}
                    </button>
                    <button className="btn btn-blue-outline btn-sm cgd-tap" onClick={() => { setProposing(true); setSchedError('') }} disabled={schedBusy}>
                      Request Different Time
                    </button>
                  </div>
                )}
                {proposing && (
                  <div className="cgd-sched__form">
                    <label htmlFor={`propose-${req._id}`}>Suggest a different date &amp; time</label>
                    <input
                      id={`propose-${req._id}`}
                      type="datetime-local"
                      className="cgd-input"
                      value={proposeTime}
                      min={minProposeValue()}
                      onChange={e => setProposeTime(e.target.value)}
                    />
                    <label htmlFor={`propose-note-${req._id}`}>Note (optional)</label>
                    <textarea
                      id={`propose-note-${req._id}`}
                      className="cgd-respond-textarea"
                      rows={2}
                      maxLength={500}
                      value={proposeNote}
                      onChange={e => setProposeNote(e.target.value)}
                      placeholder="Let the agency know why, or when else you are free."
                    />
                    <div className="cgd-sched__actions">
                      <button className="btn btn-blue btn-sm cgd-tap" onClick={handleProposeTime} disabled={schedBusy || !proposeTime}>
                        {schedBusy ? 'Sending…' : 'Send Proposed Time'}
                      </button>
                      <button className="btn btn-blue-outline btn-sm cgd-tap" onClick={() => { setProposing(false); setSchedError('') }} disabled={schedBusy}>
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}
            {schedError && <p className="cgd-sched__error">{schedError}</p>}
          </div>
        )}
        <CaregiverJourneyPanel req={req} onUpdated={onRefresh} onOpenEmployment={onOpenEmployment} />

        <div className="cgd-request-card__actions">
          <button className="cgd-action-link" onClick={() => setExpanded(e => !e)}>
            {expanded ? 'Hide message ↑' : 'View full message ↓'}
          </button>
          {req.status === 'pending' && (
            <>
              <button className="btn btn-green btn-sm" onClick={() => setRespond(true)}>Accept & Respond</button>
              <button className="btn btn-sm" style={{ border: '1.5px solid #c0392b', color: '#c0392b', background: 'transparent' }} onClick={() => setDecline(true)}>Decline</button>
            </>
          )}
        </div>

        {expanded && (
          <div className="cgd-request-card__full-msg">
            <strong>Full message:</strong>
            <p>{req.message}</p>
          </div>
        )}
      </div>

      {respondOpen && <RespondPanel req={req} onDone={() => setRespond(false)} onRefresh={onRefresh} />}
      {declineOpen && <DeclineDialog onConfirm={handleDecline} onCancel={() => setDecline(false)} />}
    </>
  )
}

const TAB_LABELS = {
  overview: 'Overview',
  membership: 'Membership',
  requests: 'Interview Requests',
  profile: 'My Profile',
  credentials: 'Credentials & Training',
  employment: 'Employment History',
  recognition: 'Recognition',
  standards: 'Care Integrity Standards',
  training: 'Training',
}

/* ── Main dashboard ───────────────────────────────────── */
export default function CaregiverDashboard() {
  const features = useFeatures() // admin switch: recognition
  // ?tab=… opens a tab directly (e.g. back from PayPal: ?tab=membership&invoice=…).
  const [tab, setTab]               = useState(() => new URLSearchParams(window.location.search).get('tab') || 'overview')
  // Membership tab (Phase 3b): shown when a paid professional package is on sale, or the professional has one.
  const [billing, setBilling]       = useState(null)
  useEffect(() => { billingApi.me().then(setBilling).catch(() => setBilling(null)) }, [])
  const showMembership = !!billing && (billing.packages?.some(p => p.kind === 'paid') || !!billing.membership?.plan)
  const profileRules = useProfileRules() // Phase 5b: Admin → Profile Completion Rules
  // Training tab (Phase 5b): shown once at least one lesson is published.
  const [hasTraining, setHasTraining] = useState(false)
  useEffect(() => { trainingApi.getLessons().then(l => setHasTraining(Array.isArray(l) && l.length > 0)).catch(() => setHasTraining(false)) }, [])
  const navigate                    = useNavigate()
  const location                    = useLocation()
  const [profile, setProfile]       = useState(null)
  const [requests, setRequests]     = useState([])
  const [recognition, setRecognition] = useState([])
  const [loading, setLoading]       = useState(true)
  const [error, setError]           = useState('')
  const currentUser                 = auth.getUser()
  const [reqTab, setReqTab]         = useState('all')
  const [navOpen, setNavOpen]       = useState(false)
  // { type: 'credential' | 'employment' | 'delete', item, kind? } — null when closed
  const [recordModal, setRecordModal] = useState(null)
  const [recordNotice, setRecordNotice] = useState('')
  // Employment verification requests and agency document-view requests
  const [verifications, setVerifications] = useState([])
  const [docRequests, setDocRequests] = useState([])
  const [docBusy, setDocBusy] = useState(null)
  const loadTrust = useCallback(async () => {
    const [v, d] = await Promise.all([
      employmentVerificationApi.mine().catch(() => []),
      documentAccessApi.incoming().catch(() => []),
    ])
    setVerifications(v || [])
    setDocRequests(d || [])
  }, [])
  useEffect(() => { if (profile?._id) loadTrust() }, [profile?._id, loadTrust])
  const latestVerification = empId => verifications.find(v => String(v.employmentId) === String(empId))

  async function cancelVerification(req) {
    if (!req || !(await confirmDialog({ title: 'Cancel confirmation request?', message: 'The position will remain on your profile without confirmation.', confirmText: 'Cancel request', cancelText: 'Keep it', danger: true }))) return
    try {
      await employmentVerificationApi.cancel(req._id)
      setProfile(prev => ({ ...prev, employment: (prev.employment || []).map(x => (String(x._id) === String(req.employmentId) ? { ...x, status: 'caregiver_reported' } : x)) }))
      await loadTrust()
      setRecordNotice('Confirmation request cancelled.')
    } catch (err) { toast.error(err.message || 'Could not cancel the request.') }
  }
  function handleVerificationSent(saved) {
    setVerifications(list => [saved, ...list.filter(v => v._id !== saved._id)])
    setProfile(prev => ({ ...prev, employment: (prev.employment || []).map(x => (String(x._id) === String(saved.employmentId) ? { ...x, status: 'pending_verification' } : x)) }))
    setRecordModal(null)
    setRecordNotice('Sent for confirmation. We will email you with the outcome.')
  }
  async function decideDocRequest(req, action) {
    if (action === 'revoke' && !(await confirmDialog({ title: 'Revoke access?', message: `Revoke ${req.agency?.name || 'this agency'}'s access to ${req.credentialName}?`, confirmText: 'Revoke access', danger: true }))) return
    setDocBusy(req._id)
    try {
      const updated = await documentAccessApi.decide(req._id, action)
      setDocRequests(list => list.map(r => (r._id === updated._id ? updated : r)))
      setRecordNotice({ approve: 'Access approved for 30 days.', deny: 'Request declined.', revoke: 'Access revoked.' }[action])
    } catch (err) { toast.error(err.message || 'Could not update the request.') }
    finally { setDocBusy(null) }
  }

  // Lock page scroll while the mobile drawer is open
  useEffect(() => {
    document.body.style.overflow = navOpen ? 'hidden' : ''
    return () => { document.body.style.overflow = '' }
  }, [navOpen])

  const signOut = async () => {
    await authApi.logout().catch(() => {})
    auth.clearTokens()
    navigate('/caregiver/login', { replace: true })
  }

  const loadData = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      // ?? KEY FIX: Check location state for updated profile first (avoids stale cache)
      const updatedProfile = location.state?.updatedProfile
      
      if (updatedProfile) {
        // Use fresh profile from navigation state
        console.log('[CaregiverDashboard] Using updated profile from navigation state')
        setProfile(updatedProfile)
        
        // Load requests and recognition
        const reqs = await requestApi.list()
        setRequests(reqs || [])
        
        if (updatedProfile._id) {
          const rec = await recognitionApi.getByCaregiverId(updatedProfile._id)
          setRecognition(rec || [])
        }
        
        // Clear navigation state to prevent persistence
        window.history.replaceState({}, document.title)
      } else {
        // Fall back to API fetch when no navigation state
        console.log('[CaregiverDashboard] Loading profile from API')
        const [prof, reqs] = await Promise.all([
          caregiverApi.getMe(),
          requestApi.list(),
        ])
          setProfile(prof)
        setRequests(reqs || [])

        if (prof?._id) {
          const rec = await recognitionApi.getByCaregiverId(prof._id)
          setRecognition(rec || [])
        }
      }
    } catch (err) {
      // 404 = user logged in but never completed onboarding — prompt them to finish
      if (err.status === 404 || err.message?.toLowerCase().includes('not found')) {
        navigate('/caregiver/register', { replace: true })
        return
      }
      setError(err.message || 'Could not load dashboard.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { loadData() }, [loadData, location])

  const pending  = requests.filter(r => r.status === 'pending')
  const accepted = requests.filter(r => r.status === 'accepted')
  const declined = requests.filter(r => r.status === 'declined')

  /* Overview data (derived from what is already loaded) */
  const goTab = key => { setTab(key); setNavOpen(false) }
  /* Credential / employment saves update the loaded profile in place (no full reload). */
  const listKey = type => (type === 'credential' ? 'credentials' : 'employment')
  function handleRecordSaved(type, saved, editing) {
    const key = listKey(type)
    setProfile(prev => {
      const list = prev?.[key] || []
      return { ...prev, [key]: editing ? list.map(x => (x._id === saved._id ? { ...x, ...saved } : x)) : [...list, saved] }
    })
    setRecordModal(null)
    setRecordNotice(`${type === 'credential' ? 'Credential' : 'Position'} ${editing ? 'updated' : 'added'}.`)
  }
  async function handleRecordDelete(kind, item) {
    if (kind === 'credential') await caregiverApi.deleteCredential(item._id)
    else await caregiverApi.deleteEmployment(item._id)
    const key = listKey(kind)
    setProfile(prev => ({ ...prev, [key]: (prev?.[key] || []).filter(x => x._id !== item._id) }))
    setRecordModal(null)
    setRecordNotice(`${kind === 'credential' ? 'Credential' : 'Position'} deleted.`)
  }
  useEffect(() => {
    if (!recordNotice) return
    const t = setTimeout(() => setRecordNotice(''), 3500)
    return () => clearTimeout(t)
  }, [recordNotice])

  const checklist = applyRules(caregiverChecklist(profile), profileRules?.caregiver)
  const profileIncomplete = checklist.length > 0 && progress(checklist).done < progress(checklist).total
  const pcUserId = currentUser?.id || currentUser?._id || profile?._id
  const now = Date.now()
  const upcoming = requests
    .filter(r => r.status === 'scheduled' && r.scheduledAt && new Date(r.scheduledAt).getTime() > now)
    .sort((a, b) => new Date(a.scheduledAt) - new Date(b.scheduledAt))
  const nextInterview = upcoming[0]
  const openOffers = requests.filter(r => r.status === 'offer_sent')
  const recentRequests = [...requests]
    .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
    .slice(0, 3)
  const OVERVIEW_STATS = [
    { key: 'requests',    value: pending.length,                   label: 'Awaiting Your Reply', sub: 'New interview requests', color: 'var(--trust-blue)' },
    { key: 'requests',    value: upcoming.length,                  label: 'Upcoming Interviews', sub: 'Scheduled',              color: 'var(--integrity-green)' },
    { key: 'requests',    value: openOffers.length,                label: 'Job Offers',          sub: 'Waiting for your answer', color: '#d4af37' },
    { key: 'recognition', value: recognition.length,               label: 'Recognition',         sub: 'From employers',         color: '#7b5cd6' },
    { key: 'employment',  value: profile?.employment?.length || 0, label: 'Employment Records',  sub: 'On your profile',        color: '#2f8fbf' },
  ].filter(s => s.key !== 'recognition' || features.recognition)

  if (loading) return (
    <div className="cgd-page">
      <div className="cgd-topbar"><Link to={homePath()}><img src="/Main Logo.png" alt="The Care Integrity Project" style={{ height: 42 }} /></Link></div>
      <SubNav />
      <div style={{ textAlign: 'center', padding: '80px 24px', color: 'var(--charcoal-light)' }}>Loading…</div>
    </div>
  )

  if (error) return (
    <div className="cgd-page">
      <div className="cgd-topbar"><Link to={homePath()}><img src="/Main Logo.png" alt="The Care Integrity Project" style={{ height: 42 }} /></Link></div>
      <SubNav />
      <div style={{ textAlign: 'center', padding: '80px 24px', color: '#c0392b' }}>{error}</div>
    </div>
  )

  return (
    <div className="cgd-page">

      {/* Topbar */}
      <div className="cgd-topbar">
        <div className="cgd-topbar__left">
          <button
            className="cgd-hamburger"
            aria-label={navOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={navOpen}
            onClick={() => setNavOpen(o => !o)}
          >
            {navOpen ? <FiX aria-hidden="true" /> : <FiMenu aria-hidden="true" />}
          </button>
          <Link to={homePath()} className="cgd-topbar__logo"><img src="/Main Logo.png" alt="The Care Integrity Project" /></Link>
        </div>
        <div className="cgd-topbar__right cgd-topbar__desktop">
          <Link to="/caregiver/profile/edit" className="btn btn-green-outline btn-sm">Edit Profile</Link>
          <Link to="/caregiver/profile?view=caregiver" className="btn btn-blue-outline btn-sm">My Profile</Link>
          {profile?.isVisible
            ? <Link to={`/caregiver/profile?id=${profile?._id}`} className="btn btn-blue btn-sm">Employer Profile Preview</Link>
            : <span className="btn btn-blue btn-sm" style={{ opacity: 0.5, cursor: 'default' }} title="Your profile is private — make it visible to preview">Profile is Private</span>}
          <button className="btn btn-sm cgd-logout-btn" onClick={signOut}>Sign Out</button>
        </div>
      </div>

      {/* Overview is the dashboard "home": no Back there; elsewhere Back and the Dashboard crumb return to it. */}
      <SubNav
        showBack={tab !== 'overview'}
        onBack={() => goTab('overview')}
        trail={tab === 'overview'
          ? [{ label: 'Dashboard' }]
          : [{ label: 'Dashboard', onClick: () => goTab('overview') }, { label: TAB_LABELS[tab] || 'Overview' }]}
      />

      {navOpen && <div className="cgd-backdrop" onClick={() => setNavOpen(false)} aria-hidden="true" />}

      {recordModal?.type === 'credential' && (
        <CredentialModal
          credential={recordModal.item}
          onClose={() => setRecordModal(null)}
          onSaved={(saved, editing) => handleRecordSaved('credential', saved, editing)}
        />
      )}
      {recordModal?.type === 'employment' && (
        <EmploymentModal
          position={recordModal.item}
          defaultRole={profile?.role}
          onClose={() => setRecordModal(null)}
          onSaved={(saved, editing) => handleRecordSaved('employment', saved, editing)}
        />
      )}
      {recordModal?.type === 'add_end_date' && (
        <AddEndDateModal
          position={recordModal.item}
          onClose={() => setRecordModal(null)}
          onSaved={(saved) => {
            setProfile(prev => ({ ...prev, employment: (prev.employment || []).map(x => String(x._id) === String(saved._id) ? saved : x) }))
            setRecordModal(null)
            setRecordNotice('End date saved. You can now request confirmation from the employer.')
          }}
        />
      )}
      {recordModal?.type === 'verify' && (
        <VerificationRequestModal
          position={recordModal.item}
          existing={recordModal.existing}
          endDateScope={!!recordModal.endDateScope}
          onClose={() => setRecordModal(null)}
          onSaved={handleVerificationSent}
          userEmail={currentUser?.email}
        />
      )}
      {recordModal?.type === 'delete' && (
        <ConfirmDelete
          what={recordModal.kind === 'credential' ? `"${recordModal.item.name}"` : `"${recordModal.item.role} — ${recordModal.item.orgName}"`}
          onCancel={() => setRecordModal(null)}
          onConfirm={() => handleRecordDelete(recordModal.kind, recordModal.item)}
        />
      )}
      {recordNotice && <div className="cgd-toast" role="status" aria-live="polite">✓ {recordNotice}</div>}

      <WelcomeGuide
        items={checklist}
        userId={pcUserId}
        show={isNewProfile(profile)}
        onTab={goTab}
        heading={`Welcome to The Care Integrity Project${profile?.fullName ? `, ${profile.fullName.split(' ')[0]}` : ''}`}
        intro="Let's finish your profile so agencies can find you. It only takes a few minutes, and you can stop at any time."
      />

      <div className="cgd-layout">

        {/* Sidebar nav (slides in as an overlay on mobile) */}
        <nav className={`cgd-nav${navOpen ? ' cgd-nav--open' : ''}`} aria-label="Professional dashboard navigation">
          <div className="cgd-nav__greeting">
            <ProfileAvatar 
              photoUrl={profile?.photoUrl} 
              fullName={profile?.fullName} 
              size="small" 
            />
            <div>
              <div className="cgd-nav__name">{profile?.fullName || 'Caregiver'}</div>
              <div className="cgd-nav__role">{profile?.role || ''}</div>
            </div>
          </div>
          {[
            { key: 'overview',    label: 'Overview' },
            { key: 'requests',    label: 'Interview Requests', count: pending.length },
            { key: 'profile',     label: 'My Profile', dot: profileIncomplete },
            { key: 'credentials', label: 'Credentials & Training' },
            { key: 'employment',  label: 'Employment History' },
            { key: 'recognition', label: 'Recognition' },
            { key: 'training',    label: 'Training' },
            { key: 'membership',  label: 'Membership' },
          ].filter(n => (n.key !== 'recognition' || features.recognition) && (n.key !== 'membership' || showMembership) && (n.key !== 'training' || hasTraining)).map(item => (
            <button key={item.key} data-ui={`cgdash.${item.key}`} className={`cgd-nav__item${tab === item.key ? ' active' : ''}`} onClick={() => { setTab(item.key); setNavOpen(false) }}>
              {item.label}
              {item.count > 0 && <span className="cgd-nav__count">{item.count}</span>}
              {item.dot && <span className="cgd-nav__dot" aria-label="Profile incomplete" />}
            </button>
          ))}
          <div className="cgd-nav__mobile-only">
            <Link to="/caregiver/profile/edit" className="cgd-nav__item" onClick={() => setNavOpen(false)}>Edit Profile</Link>
            <Link to="/caregiver/profile?view=caregiver" className="cgd-nav__item" onClick={() => setNavOpen(false)}>My Profile (full)</Link>
            {profile?.isVisible
              ? <Link to={`/caregiver/profile?id=${profile?._id}`} className="cgd-nav__item" onClick={() => setNavOpen(false)}>Employer Profile Preview</Link>
              : <span className="cgd-nav__item" style={{ opacity: 0.5 }}>Profile is Private</span>}
            <button className="cgd-nav__item cgd-nav__item--danger" onClick={signOut}>Sign Out</button>
          </div>
        </nav>

        {/* Main content */}
        <main className="cgd-main">
          <AnnouncementBanner />

          {/* ── Overview (dashboard home) ── */}
          {tab === 'overview' && (
            <>
              <div className="cgd-ov-welcome">
                <h1 className="cgd-ov-welcome__title">Welcome, {profile?.fullName?.split(' ')[0] || 'Caregiver'}</h1>
                <p className="cgd-ov-welcome__sub">
                  {[profile?.role, fixMojibake(profile?.serviceArea), fixMojibake(profile?.yearsExp)].filter(Boolean).join(' · ')}
                </p>
              </div>

              <AccountStatusPanel type="caregiver" />
              <ProfileVisibilityPanel profile={profile} onRefresh={async () => {
                try { const prof = await caregiverApi.getMe(); setProfile(prof) } catch { /* ignore */ }
              }} />
              <ProfileCompletionCard items={checklist} userId={pcUserId} onTab={goTab} />

              <div className="cgd-ov-stats">
                {OVERVIEW_STATS.map(s => (
                  <button key={s.label} type="button" className="cgd-ov-stat" style={{ '--card-color': s.color }} onClick={() => goTab(s.key)}>
                    <span className="cgd-ov-stat__value" style={{ color: s.color }}>{s.value}</span>
                    <span className="cgd-ov-stat__label">{s.label}</span>
                    <span className="cgd-ov-stat__sub">{s.sub}</span>
                  </button>
                ))}
              </div>

              {nextInterview && (
                <div className="cgd-panel cgd-ov-next">
                  <div className="cgd-ov-next__icon" aria-hidden="true"><FiCalendar /></div>
                  <div className="cgd-ov-next__body">
                    <span className="cgd-ov-label">Next interview</span>
                    <strong className="cgd-ov-next__time">{fmtDateTime(nextInterview.scheduledAt)}</strong>
                    <span className="cgd-ov-next__agency">with {nextInterview.agencyId?.name || 'Agency'}</span>
                    {!nextInterview.caregiverConfirmed && <span className="cgd-ov-next__hint">Please confirm this time in Interview Requests.</span>}
                  </div>
                  <div className="cgd-ov-next__actions">
                    {nextInterview.caregiverConfirmed && nextInterview.meetLink
                      ? <a href={nextInterview.meetLink} target="_blank" rel="noopener noreferrer" className="btn btn-green btn-sm"><FiVideo aria-hidden="true" /> Join Meeting</a>
                      : <button type="button" className="btn btn-blue-outline btn-sm" onClick={() => goTab('requests')}>View details</button>}
                  </div>
                </div>
              )}

              <div className="cgd-panel">
                <span className="cgd-ov-label">Quick actions</span>
                <div className="cgd-ov-actions">
                  <Link to="/caregiver/profile/edit" className="cgd-ov-action cgd-ov-action--primary">Edit Profile</Link>
                  {profile?.isVisible
                    ? <Link to={`/caregiver/profile?id=${profile?._id}`} className="cgd-ov-action">Employer Profile Preview</Link>
                    : <span className="cgd-ov-action" style={{ opacity: 0.5, cursor: 'default' }} title="Profile is private">Profile is Private</span>}
                  <button type="button" className="cgd-ov-action" onClick={() => goTab('requests')}>Interview Requests</button>
                  <button type="button" className="cgd-ov-action" onClick={() => goTab('credentials')}>Credentials & Training</button>
                </div>
              </div>

              <div className="cgd-panel">
                <div className="cgd-ov-recent__head">
                  <span className="cgd-ov-label">Recent interview requests</span>
                  {requests.length > 0 && <button type="button" className="cgd-ov-viewall" onClick={() => goTab('requests')}>View all →</button>}
                </div>
                {recentRequests.length > 0 ? recentRequests.map(r => (
                  <button key={r._id} type="button" className="cgd-ov-recent__item" onClick={() => goTab('requests')}>
                    <ProfileAvatar photoUrl={r.agencyId?.logoUrl} fullName={r.agencyId?.name} size="small" />
                    <span className="cgd-ov-recent__body">
                      <span className="cgd-ov-recent__name">{r.agencyId?.name || 'Agency'}</span>
                      <span className="cgd-ov-recent__meta">{fixMojibake(r.reason)}{r.createdAt ? ` · ${fmtDate(r.createdAt)}` : ''}</span>
                    </span>
                    <StatusBadge status={r.status} />
                  </button>
                )) : (
                  <div className="cgd-empty">
                    {!profile?.isVisible
                      ? 'No interview requests yet. Your profile is private. Employers cannot see it.'
                      : profile?.accountReview?.state === 'submitted' || profile?.accountReview?.state === 'changes_requested'
                        ? 'No interview requests yet. Your profile remains private while we review your ID.'
                        : 'No interview requests yet. Approved employers with active access can now see your profile.'}
                  </div>
                )}
              </div>
            </>
          )}

          {/* ── Requests ── */}
          {tab === 'requests' && (
            <div className="cgd-panel">
              <div className="cgd-panel__header">
                <h2 className="cgd-section-title">Interview Requests</h2>
                <p className="cgd-section-sub">You control whether to respond to any request.</p>
              </div>
              <div className="cgd-tabs" role="tablist" aria-label="Interview request status">
                {REQUEST_TABS.map(t => {
                  const count = requests.filter(t.match).length
                  return (
                    <button
                      key={t.key}
                      role="tab"
                      aria-selected={reqTab === t.key}
                      className={`cgd-tabs__tab${reqTab === t.key ? ' active' : ''}`}
                      onClick={() => setReqTab(t.key)}
                    >
                      {t.label}
                      <span className="cgd-tabs__count">{count}</span>
                      {requests.some(r => t.match(r) && needsAction(r, 'caregiver')) && (
                        <span aria-label="Needs your action" style={{ width: 8, height: 8, borderRadius: '50%', background: '#c0392b', display: 'inline-block', marginLeft: 6 }} />
                      )}
                    </button>
                  )
                })}
              </div>
              {requests.filter(REQUEST_TABS.find(t => t.key === reqTab).match).map(r => (
                <RequestCard key={r._id} req={r} onRefresh={loadData} onOpenEmployment={() => setTab('employment')} />
              ))}
              {requests.length > 0 && requests.filter(REQUEST_TABS.find(t => t.key === reqTab).match).length === 0 && (
                <div className="cgd-empty">No requests in this category.</div>
              )}              {requests.length === 0 && (
                <div className="cgd-empty">
                  {!profile?.isVisible
                    ? 'No interview requests yet. Your profile is private. Employers cannot see it.'
                    : profile?.accountReview?.state === 'submitted' || profile?.accountReview?.state === 'changes_requested'
                      ? 'No interview requests yet. Your profile remains private while we review your ID.'
                      : 'No interview requests yet. Approved employers with active access can now see your profile.'}
                </div>
              )}
            </div>
          )}

          {/* ── Profile summary ── */}
          {tab === 'profile' && (
            <div className="cgd-panel">
              <div className="cgd-panel__header cgd-panel__header--row">
                <h2 className="cgd-section-title">My Profile</h2>
                <Link to="/caregiver/profile/edit" className="btn btn-green btn-sm cgd-edit-btn"><FiEdit2 aria-hidden="true" /> Edit Profile</Link>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '24px', marginBottom: '24px', padding: '20px', background: 'var(--soft-cream)', borderRadius: 'var(--radius-md)' }}>
                <ProfileAvatar 
                  photoUrl={profile?.photoUrl} 
                  fullName={profile?.fullName} 
                  size="large" 
                />
                <div>
                  <h3 style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--trust-blue)', marginBottom: '4px' }}>{profile?.fullName}</h3>
                  <p style={{ fontSize: '1rem', color: 'var(--charcoal-light)', marginBottom: '8px' }}>{profile?.role}</p>
                </div>
              </div>
              <div className="cgd-profile-summary">
                {[
                  ['Name',         profile?.fullName],
                  ['Role',         profile?.role],
                  ['Service Area', fixMojibake(profile?.serviceArea)],
                  ['Experience',   fixMojibake(profile?.yearsExp)],
                ].map(([label, val]) => val && (
                  <div key={label} className="cgd-profile-summary__row">
                    <span>{label}</span><strong>{val}</strong>
                  </div>
                ))}
              </div>
              {currentUser && (
                <div className="cgd-private-note" role="note">
                  <strong>Private:</strong> Your email and phone are never shown publicly.
                  <div className="cgd-private-fields"><span>✉ {currentUser.email}</span></div>
                </div>
              )}
              <div className="cgd-panel__actions">
                <Link to="/caregiver/profile/edit" className="btn btn-green btn-sm">Edit Profile</Link>
                <Link to="/caregiver/profile?view=caregiver" className="btn btn-blue-outline btn-sm">View Full Profile</Link>
                {profile?.isVisible
                  ? <Link to={`/caregiver/profile?id=${profile?._id}`} className="btn btn-blue btn-sm">Employer Profile Preview</Link>
                  : <span className="btn btn-blue btn-sm" style={{ opacity: 0.5, cursor: 'default' }} title="Profile is private — make it visible to preview publicly">Profile is Private</span>}
              </div>
            </div>
          )}

          {/* ── Credentials ── */}
          {tab === 'credentials' && (
            <div className="cgd-panel">
              <div className="cgd-panel__header">
                <h2 className="cgd-section-title">Credentials & Training</h2>
                <p className="cgd-section-sub">Adding a supporting document is optional. Employers can see that a document is on file. They can view the document only with your permission.</p>
              </div>
              <DocumentRequestsPanel requests={docRequests} onDecide={decideDocRequest} busyId={docBusy} />
              {profile?.credentials?.length > 0 ? profile.credentials.map(c => (
                <div key={c._id} className="cgd-entry-card cgd-entry-card--actions">
                  <div className="cgd-entry-card__left">
                    <div className="cgd-entry-card__title">{c.name}</div>
                    <div className="cgd-entry-card__sub">
                      {c.org}{c.issuedDate ? ` · Issued ${c.issuedDate}` : ''}
                      {c.expiryDate ? ` · Expires ${c.expiryDate}` : ''}
                    </div>
                    {(c.documentPath || c.documentUrl) && (
                      <button
                        type="button"
                        className="cgd-doc-link"
                        onClick={() => openCredentialDocument(c._id)}
                        style={{
                          display: 'inline-flex', alignItems: 'center', gap: '4px', marginTop: '8px', padding: 0,
                          background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'inherit',
                          fontSize: '0.85rem', color: 'var(--trust-blue)', textDecoration: 'none',
                        }}
                      >
                        📄 View Document{c.documentName ? ` (${c.documentName})` : ''}
                      </button>
                    )}
                    {c.status === 'pending_verification' && <div className="tb-status tb-status--pending"><span>Document on file.</span></div>}
                    {c.status !== 'verified' && c.reviewNote && (
                      <div className="tb-status tb-status--declined"><span><strong>Unable to Confirm Employment:</strong> {c.reviewNote} Upload a clearer or updated document to try again.</span></div>
                    )}
                    {c.status !== 'verified' && !c.documentPath && !c.documentUrl && !c.reviewNote && (
                      <div className="tb-status tb-status--pending"><span>Add a document to keep on file.</span></div>
                    )}
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6 }}>
                    <TrustBadge status={c.status} kind="credential" />
                    {c.status !== 'verified' && (
                      <div className="rec-entry-actions">
                        <button type="button" className="rec-link-btn" onClick={() => setRecordModal({ type: 'credential', item: c })}>{c.documentUrl ? 'Edit' : 'Edit / add document'}</button>
                        <button type="button" className="rec-link-btn rec-link-btn--danger" onClick={() => setRecordModal({ type: 'delete', kind: 'credential', item: c })}>Delete</button>
                      </div>
                    )}
                  </div>
                </div>
              )) : <div className="cgd-empty">No credentials added yet.</div>}
              <button type="button" className="cgd-add-btn rec-add-btn" style={{ marginTop: 12, display: 'inline-flex' }} onClick={() => setRecordModal({ type: 'credential', item: null })}>+ Add Credential</button>
            </div>
          )}

          {/* ── Employment ── */}
          {tab === 'employment' && (
            <div className="cgd-panel">
              <div className="cgd-panel__header">
                <h2 className="cgd-section-title">Employment History</h2>
                <p className="cgd-section-sub">Adding employment history is optional. Use "Request Employment Confirmation" to ask an employer to confirm a position. Confirmed positions display the "Employment Confirmed" designation.</p>
              </div>
              {profile?.employment?.length > 0 ? profile.employment.slice().sort((a, b) => { if (!a.endDate && b.endDate) return -1; if (a.endDate && !b.endDate) return 1; return new Date(b.startDate) - new Date(a.startDate); }).map(e => (
                <div key={e._id} className="cgd-entry-card">
                  <div className="cgd-entry-card__left">
                    <div className="cgd-entry-card__title">{e.role} — {e.orgName}</div>
                    <div className="cgd-entry-card__sub">{fmtYearMonth(e.startDate)} – {e.endDate ? fmtYearMonth(e.endDate) : 'Present'}{e.setting ? ` · ${e.setting}` : ''}{e.agencyId ? ' · On the platform' : ''}</div>
                    <EmploymentRequestStatus
                      request={latestVerification(e._id)}
                      onAddInfo={() => setRecordModal({ type: 'verify', item: e, existing: latestVerification(e._id) })}
                      onCancel={() => cancelVerification(latestVerification(e._id))}
                    />
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6 }}>
                    <TrustBadge status={e.status} />

                    {/* Confirmed position: show pending end date if set, otherwise offer to add one */}
                    {e.status === 'verified' && !e.endDate && (
                      e.pendingEndDate ? (
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4 }}>
                          <span style={{ fontSize: '0.78rem', color: '#d97706' }}>End date: {fmtYearMonth(e.pendingEndDate)} (self-reported)</span>
                          {!latestVerification(e._id) || ['declined', 'cancelled', 'approved'].includes(latestVerification(e._id)?.status) ? (
                            <button
                              className="btn btn-sm btn-blue-outline"
                              style={{ fontSize: '0.72rem', padding: '4px 10px' }}
                              onClick={() => setRecordModal({ type: 'verify', item: { ...e, endDate: e.pendingEndDate }, existing: null, endDateScope: true })}
                            >
                              Request End Date Confirmation
                            </button>
                          ) : (
                            <EmploymentRequestStatus
                              request={latestVerification(e._id)}
                              onCancel={() => cancelVerification(latestVerification(e._id))}
                            />
                          )}
                        </div>
                      ) : (
                        <button
                          className="btn btn-sm btn-blue-outline"
                          style={{ fontSize: '0.72rem', padding: '4px 10px' }}
                          onClick={() => setRecordModal({ type: 'add_end_date', item: e })}
                        >
                          Add End Date
                        </button>
                      )
                    )}

                    {/* Non-confirmed positions: standard confirmation request */}
                    {e.status !== 'verified' && e.status !== 'pending_verification' && (
                      <button
                        className="btn btn-sm btn-blue-outline"
                        style={{ fontSize: '0.72rem', padding: '4px 10px' }}
                        onClick={() => setRecordModal({ type: 'verify', item: e })}
                      >
                        Request Employment Confirmation
                      </button>
                    )}

                    {e.status !== 'verified' && (
                      <div className="rec-entry-actions">
                        {(!e.status || e.status === 'caregiver_reported') && (
                          <button type="button" className="rec-link-btn" onClick={() => setRecordModal({ type: 'employment', item: e })}>Edit</button>
                        )}
                        <button type="button" className="rec-link-btn rec-link-btn--danger" onClick={() => setRecordModal({ type: 'delete', kind: 'employment', item: e })}>Delete</button>
                      </div>
                    )}
                  </div>                </div>
              )) : <div className="cgd-empty">No employment history added yet.</div>}
              <button type="button" className="cgd-add-btn rec-add-btn" style={{ marginTop: 12, display: 'inline-flex' }} onClick={() => setRecordModal({ type: 'employment', item: null })}>+ Add Position</button>
            </div>
          )}

          {/* ── Recognition ── */}
          {tab === 'recognition' && features.recognition && (
            <div className="cgd-panel">
              <div className="cgd-panel__header">
                <h2 className="cgd-section-title">Professional Recognition</h2>
                <p className="cgd-section-sub">Recognition from employers becomes a permanent part of your profile.</p>
              </div>
              {recognition.length > 0 ? recognition.map((r, i) => (
                <div key={i} className="cgd-entry-card">
                  <div className="cgd-entry-card__left">
                    <div className="cgd-entry-card__title">{r.standard}</div>
                    <div className="cgd-entry-card__sub">{r.agencyId?.name} · {new Date(r.createdAt).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</div>
                  </div>
                  <span className="cgd-badge cgd-badge--accepted">Recognized</span>
                </div>
              )) : <div className="cgd-empty">No recognitions yet. Recognition from employers will appear here.</div>}
            </div>
          )}

          {/* ── Standards ── */}
          {(tab === 'training' || tab === 'standards') && <TrainingTab onOpenMembership={showMembership ? () => setTab('membership') : null} />}
          {/* ── Membership (Phase 3b) ── */}
          {tab === 'membership' && <ProfessionalMembership onStatus={setBilling} />}

        </main>
      </div>
    </div>
  )
}

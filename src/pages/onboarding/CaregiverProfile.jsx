import { useState, useEffect } from 'react'
import { FiArrowLeft } from 'react-icons/fi'
import { Link, useSearchParams, useLocation } from 'react-router-dom'
import InterviewRequestModal from './InterviewRequestModal'
import { caregiverApi, recognitionApi, auth } from '../../lib/api'
import { useFeatures } from '../../lib/features'
import trainingApi from '../../lib/trainingApi'
import { formatTravelDistance, formatWorkAreas } from '../../constants/locations'
import ProfileAvatar from '../../components/ProfileAvatar'
import SubNav from '../../components/SubNav'
import { homePath } from '../../lib/navTrail'
import './CaregiverProfile.css'
import { fixMojibake } from '../../lib/fixText'
import { categoryLabel } from '../../constants/categories'
import { TrustBadge, DocumentAccessControl } from '../../components/profileRecords/TrustBadges'
import ProBadge from '../../components/billing/ProBadge'
import { documentAccessApi } from '../../lib/api'
import ReportProfile from '../../components/ReportProfile'

/* ── Status badge map ─────────────────────────────────── */
const STATUS_MAP = {
  'verified':           { label: 'Verified',             cls: 'badge--verified' },
  'caregiver_reported': { label: 'Self-reported',   cls: 'badge--reported' },
  'employer_submitted': { label: 'Employer Submitted',   cls: 'badge--employer' },
  'pending_verification':{ label: 'Pending Verification', cls: 'badge--pending' },
  'disputed':           { label: 'Disputed',             cls: 'badge--disputed' },
  'unresolved':         { label: 'Unresolved',           cls: 'badge--disputed' },
  'corrected':          { label: 'Corrected',            cls: 'badge--verified' },
}
function Badge({ status }) {
  const s = STATUS_MAP[status] || STATUS_MAP['caregiver_reported']
  return <span className={`cp-badge ${s.cls}`}>{s.label}</span>
}

function PrivacyGuard() {
  return (
    <div className="cp-privacy-banner" role="note">
      <span className="cp-privacy-banner__lock" aria-hidden="true">🔒</span>
      <div>
        <strong>Contact information is private.</strong>
        <p>Use <em>Request an Interview</em> to connect with this professional. Personal email, phone, and address are never shared publicly.</p>
      </div>
    </div>
  )
}

export default function CaregiverProfile() {
  const features = useFeatures() // admin switch: recognition (standards come from recognition)
  const [params]          = useSearchParams()
  const location = useLocation()
  const viewMode          = params.get('view') ?? 'public'
  const isAgency          = viewMode === 'agency'
  const isCaregiver       = viewMode === 'caregiver'
  const [previewMode, setPreview] = useState(false)

  const [profile, setProfile]       = useState(null)
  // Agency view: this agency's document view requests for this caregiver
  const [accessList, setAccessList] = useState([])
  const refreshAccess = async () => { if (isAgency && profile?._id) setAccessList(await documentAccessApi.mine(profile._id).catch(() => [])) }
  useEffect(() => { refreshAccess() }, [isAgency, profile?._id]) // eslint-disable-line react-hooks/exhaustive-deps
  const accessFor = credId => accessList.find(r => String(r.credentialId) === String(credId))
  const [recognition, setRecognition] = useState([])
  const [certificates, setCertificates] = useState([])
  const [loading, setLoading]       = useState(true)
  const [error, setError]           = useState('')
  const [modalOpen, setModalOpen]   = useState(false)

  const currentUser = auth.getUser()

  useEffect(() => {
    async function load() {
      setLoading(true)
      setError('')
      try {
        let data
        if (isCaregiver) {

          // KEY FIX: Check location state for updated profile first (e.g., from onboarding)

          const updatedProfile = location.state?.updatedProfile

          

          if (updatedProfile) {

            console.log('[CaregiverProfile] Using updated profile from navigation state')

            data = updatedProfile

            // Clear navigation state to prevent persistence

            window.history.replaceState({}, document.title)

          } else {

            // Fall back to API fetch when no navigation state

            console.log('[CaregiverProfile] Loading profile from API')

            data = await caregiverApi.getMe()

          }
        } else {
          // Agency or public viewing - MUST have ID parameter
          const id = params.get('id')
          if (!id) {
            setError('No professional selected. Please browse professionals to view a profile.')
            setLoading(false)
            return
          }
          data = await caregiverApi.getById(id)
        }
        setProfile(data)

        if (data?._id) {
          const rec = await recognitionApi.getByCaregiverId(data._id)
          setRecognition(rec || [])
          
          // Load certificates if viewing own profile or as agency
          if (isCaregiver || isAgency) {
            try {
              const certs = await trainingApi.getCertificates()
              setCertificates(certs || [])
            } catch (err) {
              // Certificates might not be available for non-caregiver views
              console.log('Could not load certificates:', err.message)
            }
          }
        }
      } catch (err) {
        setError(err.message || 'Could not load profile.')
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [viewMode, params])

  // Process pending profile data from registration (credentials & employment)
  useEffect(() => {
    async function processPendingData() {
      // Only process if this is caregiver viewing their own profile AND setup=pending in URL
      if (!isCaregiver || params.get('setup') !== 'pending') return
      
      const pendingDataStr = sessionStorage.getItem('cip_pending_profile_data')
      if (!pendingDataStr) return
      
      try {
        const pendingData = JSON.parse(pendingDataStr)
        console.log('[CaregiverProfile] Processing pending registration data:', pendingData)
        
        // Process credentials
        if (pendingData.credentials && pendingData.credentials.length > 0) {
          console.log('[CaregiverProfile] Adding', pendingData.credentials.length, 'credentials...')
          for (const cred of pendingData.credentials) {
            try {
              // Upload document if exists
              let documentUrl = ''
              if (cred.doc) {
                console.log('[CaregiverProfile] Uploading credential document:', cred.name)
                const { uploadApi } = await import('../../lib/api')
                const { path } = await uploadApi.document(cred.doc)
                documentUrl = path
              }
              
              // Add credential
              await caregiverApi.addCredential({
                name: cred.name,
                org: cred.org,
                issuedDate: cred.date,
                expiryDate: cred.expiry,
                documentUrl
              })
              console.log('[CaregiverProfile] ✅ Added credential:', cred.name)
            } catch (err) {
              console.error('[CaregiverProfile] Failed to add credential:', cred.name, err.message)
            }
          }
        }
        
        // Process employment
        if (pendingData.employment && pendingData.employment.length > 0) {
          console.log('[CaregiverProfile] Adding', pendingData.employment.length, 'employment records...')
          for (const emp of pendingData.employment) {
            try {
              await caregiverApi.addEmployment({
                orgName: emp.org,
                role: emp.role,
                startDate: emp.start,
                endDate: emp.end || undefined,
                setting: emp.setting,
                responsibilities: emp.responsibilities
              })
              console.log('[CaregiverProfile] ✅ Added employment:', emp.org, emp.role)
            } catch (err) {
              console.error('[CaregiverProfile] Failed to add employment:', emp.org, err.message)
            }
          }
        }
        
        // Clear pending data and remove setup parameter from URL
        sessionStorage.removeItem('cip_pending_profile_data')
        console.log('[CaregiverProfile] ✅ Pending data processing complete')
        
        // Reload profile to show new data
        const data = await caregiverApi.getMe()
        setProfile(data)
        
        // Remove setup=pending from URL without triggering navigation
        const newParams = new URLSearchParams(params)
        newParams.delete('setup')
        window.history.replaceState({}, '', `?${newParams.toString()}`)
        
      } catch (err) {
        console.error('[CaregiverProfile] Error processing pending data:', err.message)
      }
    }
    
    // Delay processing to ensure auth tokens are ready
    const timer = setTimeout(processPendingData, 1000)
    return () => clearTimeout(timer)
  }, [isCaregiver, params])

  const dashCrumb = { label: 'Dashboard', to: homePath() }
  const baseTrail = isAgency
    ? [dashCrumb, { label: 'Browse Professionals', to: '/caregivers/browse' }, { label: 'Profile' }]
    : [dashCrumb, { label: 'My Profile' }]

  if (loading) return (
    <div className="cp-page">
      <div className="cp-topbar">
        <Link to={homePath()} className="cp-topbar__logo"><img src="/Main Logo.png" alt="The Care Integrity Project" /></Link>
      </div>
      <SubNav trail={baseTrail} />
      <div style={{ textAlign: 'center', padding: '80px 24px', color: 'var(--charcoal-light)' }}>Loading profile…</div>
    </div>
  )

  if (error || !profile) return (
    <div className="cp-page">
      <div className="cp-topbar">
        <Link to={homePath()} className="cp-topbar__logo"><img src="/Main Logo.png" alt="The Care Integrity Project" /></Link>
      </div>
      <SubNav trail={baseTrail} />
      <div style={{ textAlign: 'center', padding: '80px 24px', maxWidth: '500px', margin: '0 auto' }}>
        <div style={{ fontSize: '3rem', marginBottom: '16px' }}>🔍</div>
        <h2 style={{ color: 'var(--charcoal)', marginBottom: '12px', fontSize: '1.5rem' }}>
          {error?.includes('No professional selected') ? 'No Professional Selected' : 'Profile Not Found'}
        </h2>
        <p style={{ color: 'var(--charcoal-light)', marginBottom: '24px' }}>
          {error || 'The profile you\'re looking for doesn\'t exist or has been removed.'}
        </p>
        {isAgency && error?.includes('No professional selected') && (
          <Link to="/caregivers/browse" className="btn btn-blue">
            Browse Caregivers
          </Link>
        )}
        {isCaregiver && !profile && (
          <Link to="/caregiver/register" className="btn btn-blue">Create Your Profile</Link>
        )}
        {!isCaregiver && !isAgency && (
          <Link to="/" className="btn btn-blue">Go Home</Link>
        )}
      </div>
    </div>
  )

  const showPrivate = isCaregiver && !previewMode
  const initials    = profile.fullName?.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase() || 'CG'

  return (
    <div className="cp-page">

      {/* Topbar */}
      <div className="cp-topbar">
        <Link to={homePath()} className="cp-topbar__logo">
          <img src="/Main Logo.png" alt="The Care Integrity Project" />
        </Link>
        <div className="cp-topbar__right">
          {isCaregiver && !previewMode && (
            <>
              <Link to="/caregiver/profile/edit" className="btn btn-green-outline btn-sm">Edit Profile</Link>
              <button className="btn btn-blue-outline btn-sm" onClick={() => setPreview(true)}>Employer Profile Preview</button>
              <Link to="/caregiver/dashboard" className="btn btn-blue btn-sm">My Dashboard</Link>
            </>
          )}
          {isAgency && (
            <Link to="/agency/dashboard" className="btn btn-blue-outline btn-sm">Agency Dashboard</Link>
          )}
          {previewMode && (
            <button className="btn btn-blue btn-sm" onClick={() => setPreview(false)}><FiArrowLeft aria-hidden="true" /> Exit Preview</button>
          )}
        </div>
      </div>
      <SubNav trail={
        isAgency
          ? [dashCrumb, { label: 'Browse Professionals', to: '/caregivers/browse' }, { label: profile.fullName || 'Profile' }]
          : previewMode
            ? [dashCrumb, { label: 'My Profile' }, { label: 'Public Preview' }]
            : [dashCrumb, { label: 'My Profile' }]
      } />

      {/* Preview banner */}
      {previewMode && (
        <div className="cp-preview-banner" role="status">
          You are previewing your public profile — exactly as agencies see it.
          <button onClick={() => setPreview(false)} className="cp-preview-banner__close">Exit Preview</button>
        </div>
      )}

      <div className="cp-layout">

        {/* Sidebar */}
        <aside className="cp-sidebar">
          <div className="cp-avatar-wrap">
            <ProfileAvatar 
              photoUrl={profile.photoUrl} 
              fullName={profile.fullName} 
              size="medium"
              alt={profile.fullName}
            />
            <div className="cp-verified-ring" aria-label="Profile active" />
          </div>

          <h1 className="cp-name">{fixMojibake(profile.fullName)}</h1>
          <ProBadge badge={profile.badge} size="md" />
          <p className="cp-role">{categoryLabel(profile.role)}</p>
          <p className="cp-meta">{fixMojibake(profile.serviceArea)}{profile.yearsExp ? ` · ${fixMojibake(profile.yearsExp)}` : ''}</p>
          <p className="cp-member">Member since {profile.memberSince || new Date(profile.createdAt).getFullYear()}</p>

          {/* Action button */}
          {(isAgency || previewMode) ? (
            <>
              <button className="btn btn-green cp-interview-btn" onClick={() => setModalOpen(true)}>
                Request an Interview
              </button>
              {isAgency && !previewMode && currentUser?.role === 'agency' && profile?._id && <ReportProfile targetType="caregiver" targetId={profile._id} name={profile.fullName} />}
            </>
          ) : isCaregiver && !previewMode ? (
            <>
              <Link to="/caregiver/profile/edit" className="btn btn-green cp-interview-btn">Edit Profile</Link>
              <Link to="/caregiver/dashboard" className="btn btn-blue-outline cp-interview-btn" style={{ marginTop: 10 }}>My Dashboard</Link>
            </>
          ) : null}

          {/* Private block — caregiver only, not in preview */}
          {showPrivate && currentUser && (
            <div className="cp-private-block" aria-label="Private — only you see this">
              <div className="cp-private-block__label">Private — Only You See This</div>
              <div className="cp-private-block__row"><span>✉</span><span>{currentUser.email}</span></div>
            </div>
          )}

          {/* Standards */}
          {features.recognition && profile.standards?.length > 0 && (
            <div className="cp-sidebar-section">
              <div className="cp-sidebar-label">Standards Demonstrated</div>
              <div className="cp-standards-chips">
                {profile.standards.map(s => <span key={s} className="cp-std-chip">{s}</span>)}
              </div>
            </div>
          )}

          {/* Recognition */}
          {features.recognition && recognition.length > 0 && (
            <div className="cp-sidebar-section">
              <div className="cp-sidebar-label">Professional Recognition</div>
              {recognition.map((r, i) => (
                <div key={i} className="cp-recognition-item">
                  <span className="cp-recognition-standard">{r.standard}</span>
                  <span className="cp-recognition-from">{r.agencyId?.name} · {new Date(r.createdAt).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</span>
                </div>
              ))}
            </div>
          )}

          {/* Training Certificates Count */}
          {certificates.length > 0 && (
            <div className="cp-sidebar-section">
              <div className="cp-sidebar-label">Training Certificates</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '8px 0' }}>
                <svg style={{ width: '24px', height: '24px', color: '#764ba2' }} fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M6.267 3.455a3.066 3.066 0 001.745-.723 3.066 3.066 0 013.976 0 3.066 3.066 0 001.745.723 3.066 3.066 0 012.812 2.812c.051.643.304 1.254.723 1.745a3.066 3.066 0 010 3.976 3.066 3.066 0 00-.723 1.745 3.066 3.066 0 01-2.812 2.812 3.066 3.066 0 00-1.745.723 3.066 3.066 0 01-3.976 0 3.066 3.066 0 00-1.745-.723 3.066 3.066 0 01-2.812-2.812 3.066 3.066 0 00-.723-1.745 3.066 3.066 0 010-3.976 3.066 3.066 0 00.723-1.745 3.066 3.066 0 012.812-2.812zm7.44 5.252a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                </svg>
                <div>
                  <div style={{ fontWeight: '700', fontSize: '1.2rem', color: 'var(--charcoal)' }}>
                    {certificates.length} {certificates.length === 1 ? 'Certificate' : 'Certificates'}
                  </div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--charcoal-light)' }}>
                    Care Integrity Standards
                  </div>
                </div>
              </div>
            </div>
          )}
        </aside>

        {/* Main */}
        <main className="cp-main">

          {/* Bio */}
          <section className="cp-section" data-ui="profile.bio">
            <h2 className="cp-section-title">Professional Bio</h2>
            <p className="cp-bio">{fixMojibake(profile.bio) || 'No bio provided yet.'}</p>
            {profile.carePhilosophy && (
              <>
                <h3 className="cp-subsection-title">Care Philosophy</h3>
                <p className="cp-bio">{profile.carePhilosophy}</p>
              </>
            )}
          </section>

          {/* Experience & Skills */}
          {(profile.careExperience?.length > 0 || profile.careTypes?.length > 0 || profile.careSettings?.length > 0 || profile.skills?.length > 0 || profile.preferredEmploymentTypes?.length > 0 || profile.preferredShifts?.length > 0) && (
            <section className="cp-section" data-ui="profile.experience">
              <h2 className="cp-section-title">Experience & Skills</h2>
              {profile.careExperience?.length > 0 && (
                <div className="cp-chips-group">
                  <div className="cp-chips-label">Care Experience</div>
                  <div className="cp-chips">{profile.careExperience.map(t => <span key={t} className="cp-chip cp-chip--blue">{t}</span>)}</div>
                </div>
              )}
              {profile.careTypes?.length > 0 && (
                <div className="cp-chips-group">
                  <div className="cp-chips-label">Services Provided</div>
                  <div className="cp-chips">{profile.careTypes.map(t => <span key={t} className="cp-chip cp-chip--blue">{t}</span>)}</div>
                </div>
              )}
              {profile.careSettings?.length > 0 && (
                <div className="cp-chips-group">
                  <div className="cp-chips-label">Care Settings</div>
                  <div className="cp-chips">{profile.careSettings.map(s => <span key={s} className="cp-chip cp-chip--aqua">{s}</span>)}</div>
                </div>
              )}
              {profile.skills?.length > 0 && (
                <div className="cp-chips-group">
                  <div className="cp-chips-label">Professional Skills</div>
                  <div className="cp-chips">{profile.skills.map(s => <span key={s} className="cp-chip cp-chip--green">{s}</span>)}</div>
                </div>
              )}
              {profile.preferredEmploymentTypes?.length > 0 && (
                <div className="cp-chips-group">
                  <div className="cp-chips-label">Preferred Employment Types</div>
                  <div className="cp-chips">{profile.preferredEmploymentTypes.map(t => <span key={t} className="cp-chip cp-chip--blue">{t}</span>)}</div>
                </div>
              )}
              {profile.preferredShifts?.length > 0 && (
                <div className="cp-chips-group">
                  <div className="cp-chips-label">Preferred Shift Availability</div>
                  <div className="cp-chips">{profile.preferredShifts.map(s => <span key={s} className="cp-chip cp-chip--aqua">{s}</span>)}</div>
                </div>
              )}
            </section>
          )}

          {/* Travel Preferences */}
          {(profile.travelDistance || profile.workAreas?.length > 0) && (
            <section className="cp-section" data-ui="profile.area">
              <h2 className="cp-section-title">Service Area & Travel</h2>
              <div className="cp-travel-preferences">
                {profile.travelDistance && (
                  <div className="cp-travel-row">
                    <span className="cp-travel-label">Willing to Travel</span>
                    <span className="cp-travel-value">{formatTravelDistance(profile.travelDistance)}</span>
                  </div>
                )}
                {profile.workAreas?.length > 0 && (
                  <div className="cp-travel-row">
                    <span className="cp-travel-label">Work Areas</span>
                    <span className="cp-travel-value">{formatWorkAreas(profile.workAreas)}</span>
                  </div>
                )}
              </div>
            </section>
          )}

          {/* Credentials */}
          {profile.credentials?.length > 0 && (
            <section className="cp-section" data-ui="profile.credentials">
              <h2 className="cp-section-title">Training & Credentials</h2>
              {profile.credentials.map(c => (
                <div key={c._id} className="cp-entry-card">
                  <div className="cp-entry-card__top">
                    <div>
                      <div className="cp-entry-card__title">{c.name}</div>
                      <div className="cp-entry-card__sub">{c.org}</div>
                      <div className="cp-entry-card__dates">
                        {c.issuedDate && `Issued ${c.issuedDate}`}{c.expiryDate ? ` · Expires ${c.expiryDate}` : ''}
                      </div>
                    </div>
                    <TrustBadge status={c.status} compact />
                  </div>
                  {/* Agencies see only that a document exists; viewing needs the caregiver's consent. */}
                  {isAgency && c.hasDocument && (
                    <DocumentAccessControl caregiverId={profile._id} credential={c} request={accessFor(c._id)} onChange={refreshAccess} />
                  )}
                </div>
              ))}
              {isCaregiver && !previewMode && <Link to="/caregiver/dashboard" className="cp-add-link">+ Add Credential</Link>}
            </section>
          )}

          {/* Care Integrity Standards Certificates */}
          {certificates.length > 0 && (
            <section className="cp-section" data-ui="profile.certificates">
              <h2 className="cp-section-title">Care Integrity Standards Certificates</h2>
              <div className="cp-certificates-grid">
                {certificates.map(cert => (
                  <div key={cert._id} className="cp-certificate-badge">
                    <div className="cp-certificate-badge__icon">
                      <svg fill="currentColor" viewBox="0 0 20 20" style={{ width: '32px', height: '32px' }}>
                        <path fillRule="evenodd" d="M6.267 3.455a3.066 3.066 0 001.745-.723 3.066 3.066 0 013.976 0 3.066 3.066 0 001.745.723 3.066 3.066 0 012.812 2.812c.051.643.304 1.254.723 1.745a3.066 3.066 0 010 3.976 3.066 3.066 0 00-.723 1.745 3.066 3.066 0 01-2.812 2.812 3.066 3.066 0 00-1.745.723 3.066 3.066 0 01-3.976 0 3.066 3.066 0 00-1.745-.723 3.066 3.066 0 01-2.812-2.812 3.066 3.066 0 00-.723-1.745 3.066 3.066 0 010-3.976 3.066 3.066 0 00.723-1.745 3.066 3.066 0 012.812-2.812zm7.44 5.252a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                      </svg>
                    </div>
                    <div className="cp-certificate-badge__content">
                      <div className="cp-certificate-badge__title">{cert.title}</div>
                      <div className="cp-certificate-badge__category">{cert.category.charAt(0).toUpperCase() + cert.category.slice(1)}</div>
                      <div className="cp-certificate-badge__meta">
                        <span className="cp-certificate-badge__score">Score: {cert.score}%</span>
                        <span className="cp-certificate-badge__date">
                          {new Date(cert.issuedAt).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}
                        </span>
                      </div>
                      <div className="cp-certificate-badge__number">
                        #{cert.certificateNumber}
                      </div>
                    </div>
                    <div className="cp-certificate-badge__status">
                      <span className="cp-badge badge--verified">✓ Verified</span>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Employment */}
          {profile.employment?.length > 0 && (
            <section className="cp-section" data-ui="profile.employment">
              <h2 className="cp-section-title">Employment History</h2>
              <p className="cp-verified-summary">Employers have confirmed {profile.employment.filter(e => e.status === 'verified').length} of {profile.employment.length} position{profile.employment.length === 1 ? '' : 's'}.</p>
              {profile.employment.slice().sort((a, b) => { if (!a.endDate && b.endDate) return -1; if (a.endDate && !b.endDate) return 1; return new Date(b.startDate) - new Date(a.startDate); }).map(e => (
                <div key={e._id} className="cp-entry-card">
                  <div className="cp-entry-card__top">
                    <div>
                      <div className="cp-entry-card__title">{e.role}</div>
                      <div className="cp-entry-card__sub">{e.orgName}</div>
                      <div className="cp-entry-card__dates">{e.startDate} – {e.endDate || 'Present'}{e.setting ? ` · ${e.setting}` : ''}</div>
                    </div>
                    <TrustBadge status={e.status} compact />
                  </div>
                </div>
              ))}
              {isCaregiver && !previewMode && <Link to="/caregiver/dashboard" className="cp-add-link">+ Add Position</Link>}
            </section>
          )}

          {/* Privacy guard */}
          {(isAgency || previewMode) && <PrivacyGuard />}

        </main>
      </div>

      {/* Interview modal */}
      {modalOpen && (
        <InterviewRequestModal
          caregiverName={profile.fullName}
          caregiverId={profile._id}
          onClose={() => setModalOpen(false)}
        />
      )}
    </div>
  )
}

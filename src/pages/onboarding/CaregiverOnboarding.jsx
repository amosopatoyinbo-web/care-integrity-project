import { useState, useRef, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import BackButton from '../../components/BackButton'
import ProgressBar from '../../components/onboarding/ProgressBar'
import ChipSelect from '../../components/onboarding/ChipSelect'
import OTPVerification from '../../components/OTPVerification'
import { authApi, caregiverApi, uploadApi, auth, accountReviewApi } from '../../lib/api'
import RegistrationVerification, { attachRegistrationDocs } from '../../components/accountReview/RegistrationVerification'
import { EMPLOYMENT_STATUS_OPTIONS, US_STATES } from '../../constants/professionalCategories'
import { getCategory, groupedCategories, categoryLabel, CATEGORY_FIELDS, optionsFor, incompatibleSelections, pruneSelections } from '../../constants/categories'
import './CaregiverOnboarding.css'
import { FiLock, FiEye, FiEyeOff, FiCamera } from 'react-icons/fi'
import useEmailAvailability, { EmailStatusNote } from '../../components/onboarding/useEmailAvailability'
import SecureDocUpload from '../../components/onboarding/SecureDocUpload'
import { toast, confirmDialog } from '../../components/feedback/feedback'
import { useStandards } from '../../lib/standards'

const STEPS = ['Account', 'About You', 'Experience', 'Training', 'Commitment']
// Care setting choices for the Employment History dropdown on the Training step.
const CARE_SETTINGS = ['Private Home', 'Assisted Living', 'Memory Care Facility', 'Adult Day Program', 'Skilled Nursing', 'Hospital', 'Community-Based', 'Group Home']

/* Experience, settings, services, skills and certifications come from the selected category
   (constants/categories.js), so each professional only sees options relevant to their role. */

const STANDARDS = [
  { num: '01', name: 'Compassion',          tagline: 'See the person—not just the task.' },
  { num: '02', name: 'Dependability',        tagline: 'Be someone people can count on.' },
  { num: '03', name: 'Accountability',       tagline: 'Take responsibility for your actions.' },
  { num: '04', name: 'Safety',               tagline: 'Pay attention. Speak up. Act responsibly.' },
  { num: '05', name: 'Communication',        tagline: 'Clear. Respectful. Timely.' },
  { num: '06', name: 'Dignity & Respect',    tagline: 'Every person deserves both.' },
  { num: '07', name: 'Professionalism',      tagline: 'Treat caregiving like the profession it is.' },
  { num: '08', name: 'Integrity',            tagline: 'Do the right thing—even when no one is watching.' },
  { num: '09', name: 'Advocacy',             tagline: 'When something matters, speak up appropriately.' },
  { num: '10', name: 'Person-Centered Care', tagline: 'Put the person before the task list.' },
]

/* ── Shared form components ───────────────────────────── */

function Field({ label, id, required, hint, error, children }) {
  return (
    <div className="ob-field">
      <label className="ob-label" htmlFor={id}>
        {label}{required && <span className="ob-required" aria-hidden="true"> *</span>}
      </label>
      {hint  && <p className="ob-hint"  >{hint}</p>}
      {children}
      {error && <p className="ob-error" role="alert">{error}</p>}
    </div>
  )
}
function Input({ id, type = 'text', placeholder, value, onChange, ...rest }) {
  return <input id={id} type={type} className="ob-input" placeholder={placeholder} value={value} onChange={e => onChange(e.target.value)} {...rest} />
}
function Select({ id, options, value, onChange }) {
  return (
    <select id={id} className="ob-select" value={value} onChange={e => onChange(e.target.value)}>
      <option value="">Select…</option>
      {options.map(o => <option key={o} value={o}>{o}</option>)}
    </select>
  )
}
function Textarea({ id, placeholder, value, onChange, rows = 4 }) {
  return <textarea id={id} className="ob-textarea" placeholder={placeholder} value={value} onChange={e => onChange(e.target.value)} rows={rows} />
}

/* ── Steps ────────────────────────────────────────────── */

function Step1({ data, set, error, validationErrors, emailStatus }) {
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const passwordTooShort = data.password && data.password.length < 8
  const passwordMismatch = data.password && data.confirm && data.password !== data.confirm
  
  return (
    <div className="ob-step">
      <div className="ob-step__header">
        <h2 className="ob-step__title">Create Your Account</h2>
        <p className="ob-step__sub">Start building your professional caregiving profile.</p>
      </div>
      <div className="ob-privacy-notice" role="note">
        <FiLock aria-hidden="true" size={18} style={{ marginRight: "8px" }} />
        <p>Your phone number and email are <strong>private</strong> and will not appear on your public profile.</p>
      </div>
      {error && <p className="ob-error ob-error--banner" role="alert">{error}</p>}
      <Field label="Email Address" id="email" required error={validationErrors.email}>
        <Input id="email" type="email" placeholder="you@example.com" value={data.email} onChange={v => set('email', v)} />
        {!validationErrors.email && <EmailStatusNote status={emailStatus} loginPath="/caregiver/login" />}
      </Field>
      <Field label="Password" id="password" required hint="At least 8 characters." error={validationErrors.password || (passwordTooShort ? 'Password must be at least 8 characters' : '')}>
        <div style={{ position: 'relative' }}>
          <Input id="password" type={showPassword ? "text" : "password"} placeholder="Create a password" value={data.password} onChange={v => set('password', v)} style={{ paddingRight: '45px' }} />
          <button type="button" onClick={() => setShowPassword(!showPassword)} style={{ position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', padding: '4px', color: '#666', fontSize: '18px' }} aria-label={showPassword ? "Hide password" : "Show password"}>
            {showPassword ? <FiEye size={18} /> : <FiEyeOff size={18} />}
          </button>
        </div>
      </Field>
      <Field label="Confirm Password" id="confirm" required error={validationErrors.confirm || (passwordMismatch ? 'Passwords do not match' : '')}>
        <div style={{ position: 'relative' }}>
          <Input id="confirm" type={showConfirm ? "text" : "password"} placeholder="Repeat your password" value={data.confirm} onChange={v => set('confirm', v)} style={{ paddingRight: '45px' }} />
          <button type="button" onClick={() => setShowConfirm(!showConfirm)} style={{ position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', padding: '4px', color: '#666', fontSize: '18px' }} aria-label={showConfirm ? "Hide password" : "Show password"}>
            {showConfirm ? <FiEye size={18} /> : <FiEyeOff size={18} />}
          </button>
        </div>
      </Field>
      <Field label="Phone Number" id="phone" required error={validationErrors.phone}>
        <Input id="phone" type="tel" placeholder="+1 (555) 000-0000" value={data.phone} onChange={v => set('phone', v)} />
      </Field>
      <Field label="Country / Region" id="country" required error={validationErrors.country}>
        <Select id="country" options={['United States', 'Canada', 'United Kingdom', 'Australia', 'Other']} value={data.country} onChange={v => set('country', v)} />
      </Field>
      
      <div className="ob-legal-checkboxes">
        <label className="ob-checkbox">
          <input type="checkbox" checked={data.terms} onChange={e => set('terms', e.target.checked)} />
          <span>I confirm that I am at least 18 years old and agree to The Care Integrity Project's <Link to="/terms" className="ob-link">Terms of Service</Link>, <Link to="/privacy" className="ob-link">Privacy Policy</Link>, <Link to="/professional-agreement" className="ob-link">Professional User Agreement</Link>, and <Link to="/code-of-conduct" className="ob-link">Code of Conduct</Link>.</span>
        </label>
        {validationErrors.terms && <p className="ob-error" role="alert">{validationErrors.terms}</p>}
        
        <label className="ob-checkbox">
          <input type="checkbox" checked={data.profileConsent} onChange={e => set('profileConsent', e.target.checked)} />
          <span>I understand that my profile is private by default. I am in control of when and whether to share my profile with approved employers. I agree that if I choose to make my profile visible, it may be accessed by approved healthcare employers for legitimate recruitment purposes.</span>
        </label>
        {validationErrors.profileConsent && <p className="ob-error" role="alert">{validationErrors.profileConsent}</p>}
      </div>
    </div>
  )
}

function Step2({ data, set, validationErrors, onRoleChange }) {
  const photoRef = useRef()
  const category = getCategory(data.role)
  return (
    <div className="ob-step">
      <div className="ob-step__header">
        <h2 className="ob-step__title">About You</h2>
        <p className="ob-step__sub">Help others understand who you are as a professional.</p>
      </div>
      <div className="ob-photo-upload">
        <div className="ob-photo-upload__preview">
          {data.photoPreview ? <img src={data.photoPreview} alt="Profile preview" /> : <FiLock aria-hidden="true" size={18} style={{ marginRight: "8px" }} />}
        </div>
        <div className="ob-photo-upload__actions">
          <button type="button" className="btn btn-blue-outline btn-sm" onClick={() => photoRef.current.click()}>Upload Photo</button>
          <p className="ob-hint">JPG or PNG. Max 5 MB.</p>
          <input ref={photoRef} type="file" accept="image/*" style={{ display: 'none' }}
            onChange={e => { const f = e.target.files[0]; if (f) { set('photo', f); set('photoPreview', URL.createObjectURL(f)) } }} />
        </div>
      </div>
      <Field label="Full Name" id="fullName" required error={validationErrors.fullName}>
        <Input id="fullName" placeholder="Your full name" value={data.fullName} onChange={v => set('fullName', v)} />
      </Field>
      <Field label="Professional Category" id="role" required error={validationErrors.role} hint="The rest of the form adapts to the category you choose.">
        <select id="role" className="ob-select" value={data.role} onChange={e => onRoleChange(e.target.value)}>
          <option value="">Select…</option>
          {groupedCategories().map(g => (
            <optgroup key={g.group} label={g.group}>
              {g.items.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
            </optgroup>
          ))}
        </select>
        {category && data.role && <p className="ob-hint" style={{ marginTop: 6 }}>{category.summary}</p>}
      </Field>
      <Field label="Employment Status" id="employmentStatus" required error={validationErrors.employmentStatus}>
        <select
          id="employmentStatus"
          className="ob-select"
          value={data.employmentStatus}
          onChange={e => set('employmentStatus', e.target.value)}
        >
          {EMPLOYMENT_STATUS_OPTIONS.map(opt => (
            <option key={opt.value} value={opt.value}>{opt.label}</option>
          ))}
        </select>
      </Field>
      
      {/* License / certification question, only for categories that have one, worded for that role */}
      {data.role && category.credential && (
        <div className="ob-card-entry">
          <div className="ob-card-entry__header">{category.credential.label}</div>
          <Field label={category.credential.numberLabel} id="licenseNumber" hint={category.credential.hint} error={validationErrors.licenseNumber}>
            <Input id="licenseNumber" placeholder={category.credential.numberLabel} value={data.licenseNumber} onChange={v => set('licenseNumber', v)} />
          </Field>
          <div className="ob-row-2">
            <Field label={category.credential.kind === 'license' ? 'Licensing State' : 'Issuing State'} id="licensingState">
              <Select id="licensingState" options={['', ...US_STATES]} value={data.licensingState} onChange={v => set('licensingState', v)} />
            </Field>
            <Field label="Expiry Date" id="licenseExpiry" hint="Optional">
              <Input id="licenseExpiry" type="date" value={data.licenseExpiry} onChange={v => set('licenseExpiry', v)} />
            </Field>
          </div>
        </div>
      )}
      
      <Field label="Years of Experience" id="years" required error={validationErrors.years}>
        <Select id="years" options={['Less than 1 year', '1–2 years', '3–5 years', '6–10 years', '10+ years']} value={data.years} onChange={v => set('years', v)} />
      </Field>
      <Field label="Service Area (City and State)" id="serviceArea" required hint="Enter your city and state. This is shown on your profile and in search results." error={validationErrors.serviceArea}>
        <Input id="serviceArea" placeholder="e.g. Georgetown, KY" value={data.serviceArea} onChange={v => set('serviceArea', v)} />
      </Field>
      <Field label="ZIP Code" id="zipCode" required hint="5-digit US ZIP. Used for distance search only — never shown on your profile." error={validationErrors.zipCode}>
        <Input id="zipCode" placeholder="e.g. 40324" value={data.zipCode || ''} onChange={v => set('zipCode', v.replace(/\D/g, '').slice(0, 5))} />
      </Field>
      <Field label="Professional Bio" id="bio" hint="Appears on your public profile.">
        <Textarea id="bio" placeholder="I am a dedicated professional with a passion for..." value={data.bio} onChange={v => set('bio', v)} rows={4} />
      </Field>
      <Field label="Care Philosophy" id="philosophy" hint="Optional.">
        <Textarea id="philosophy" placeholder="My approach to care is centered on..." value={data.philosophy} onChange={v => set('philosophy', v)} rows={3} />
      </Field>
    </div>
  )
}

/* Step 3 state key for each category field */
const S3_KEY = { careExperience: 'careExp', careSettings: 'settings', careTypes: 'careTypes', skills: 'skills' }

function Step3({ data, set, role }) {
  const category = getCategory(role)
  return (
    <div className="ob-step">
      <div className="ob-step__header">
        <h2 className="ob-step__title">Experience & Skills</h2>
        <p className="ob-step__sub">
          Options shown for <strong>{category.label}</strong>. Select all that apply; these appear on your public profile.
        </p>
      </div>
      {CATEGORY_FIELDS.map(({ field, key, label, hint }) => (
        <Field key={field} label={label} id={field} hint={hint}>
          <ChipSelect
            options={optionsFor(role, key, data[S3_KEY[field]])}
            selected={data[S3_KEY[field]]}
            onChange={v => set(S3_KEY[field], v)}
          />
        </Field>
      ))}
      <div className="ob-note"><p>Certifications are added in the next step, with optional documents. We do not use star ratings or skill scores.</p></div>
    </div>
  )
}

function Step4({ data, set, onUploadBusy, role }) {
  const certSuggestions = getCategory(role).certifications
  function addCredential() { set('credentials', [...data.credentials, { name: '', org: '', date: '', expiry: '', doc: null }]) }
  function updateCred(i, key, val) { const c = [...data.credentials]; c[i] = { ...c[i], [key]: val }; set('credentials', c) }
  function addEmployment() { set('employment', [...data.employment, { org: '', role: '', start: '', end: '', current: false, setting: '', responsibilities: '' }]) }
  function updateEmp(i, key, val) { const e = [...data.employment]; e[i] = { ...e[i], [key]: val }; if (key === 'current' && val) e[i].end = 'Present'; if (key === 'current' && !val && e[i].end === 'Present') e[i].end = ''; set('employment', e) }

  return (
    <div className="ob-step">
      <div className="ob-step__header">
        <h2 className="ob-step__title">Training & Employment</h2>
        <p className="ob-step__sub">Build a verified professional record over time.</p>
      </div>
      <div className="ob-section-label">Training & Credentials</div>
      <p className="ob-hint" style={{ marginBottom: 12 }}>
        Optional. Add only the credentials you hold. Common for {getCategory(role).label}: {certSuggestions.join(', ')}.
      </p>
      <datalist id="ob-cert-suggestions">
        {certSuggestions.map(s => <option key={s} value={s} />)}
      </datalist>
      {data.credentials.map((c, i) => (
        <div key={i} className="ob-card-entry">
          <div className="ob-card-entry__header">Credential {i + 1}</div>
          <Field label="Credential Name" id={`cname-${i}`} hint={i === 0 ? 'Start typing or pick a suggestion for your role.' : undefined}>
            <Input id={`cname-${i}`} list="ob-cert-suggestions" placeholder={`e.g. ${certSuggestions[0] || 'CPR / First Aid'}`} value={c.name} onChange={v => updateCred(i, 'name', v)} autoComplete="off" />
          </Field>
          <Field label="Issuing Organization" id={`corg-${i}`}><Input id={`corg-${i}`} placeholder="e.g. State Board of Nursing" value={c.org} onChange={v => updateCred(i, 'org', v)} /></Field>
          <div className="ob-row-2">
            <Field label="Date Issued" id={`cdate-${i}`}><Input id={`cdate-${i}`} type="date" value={c.date} onChange={v => updateCred(i, 'date', v)} /></Field>
            <Field label="Expiration" id={`cexp-${i}`}><Input id={`cexp-${i}`} type="date" value={c.expiry} onChange={v => updateCred(i, 'expiry', v)} /></Field>
          </div>
          <Field label="Supporting Document" id={`cdoc-${i}`} hint="Optional. Kept private: reviewed by our team, and shared with an agency only if you approve.">
            {/* Each credential has its own upload; the file is stored the moment it is chosen. */}
            <SecureDocUpload value={c.doc} onChange={v => updateCred(i, 'doc', v)} onBusyChange={b => onUploadBusy?.(i, b)} />
          </Field>
        </div>
      ))}
      <button type="button" className="ob-add-btn" onClick={addCredential}>+ Add Credential</button>

      <div className="ob-section-label" style={{ marginTop: 36 }}>Employment History</div>
      <div className="ob-verification-note">
        <span className="ob-badge ob-badge--reported">Self-reported</span>
        <span className="ob-badge ob-badge--pending">Confirmation pending</span>
        <span className="ob-badge ob-badge--verified">Employer confirmed</span>
        <p>Adding employment history is optional. Positions are self-reported until an employer confirms the job title and dates.</p>
      </div>
      {data.employment.map((e, i) => (
        <div key={i} className="ob-card-entry">
          <div className="ob-card-entry__header">Position {i + 1}</div>
          <Field label="Organization / Employer" id={`eorg-${i}`}><Input id={`eorg-${i}`} placeholder="e.g. Sunrise Home Care" value={e.org} onChange={v => updateEmp(i, 'org', v)} /></Field>
          <Field label="Your Role" id={`erole-${i}`}><Input id={`erole-${i}`} placeholder="e.g. Home Health Aide" value={e.role} onChange={v => updateEmp(i, 'role', v)} /></Field>
          <div className="ob-row-2">
            <Field label="Start Date" id={`estart-${i}`}><Input id={`estart-${i}`} type="date" value={e.start} onChange={v => updateEmp(i, 'start', v)} /></Field>
            <Field label="End Date" id={`eend-${i}`}><Input id={`eend-${i}`} type="date" value={e.end} onChange={v => updateEmp(i, 'end', v)} /></Field>
          </div>
          <Field label="Care Setting" id={`eset-${i}`}><Select id={`eset-${i}`} options={CARE_SETTINGS} value={e.setting} onChange={v => updateEmp(i, 'setting', v)} /></Field>
          <Field label="Key Responsibilities" id={`eresp-${i}`} hint="Brief description.">
            <Textarea id={`eresp-${i}`} placeholder="Describe your responsibilities…" value={e.responsibilities} onChange={v => updateEmp(i, 'responsibilities', v)} rows={3} />
          </Field>
        </div>
      ))}
      <button type="button" className="ob-add-btn" onClick={addEmployment}>+ Add Position</button>
    </div>
  )
}

function Step5({ data, set }) {
  // Phase 5b: wording from Admin → The 10 Standards once edited; the built-in list until then.
  const live = useStandards()
  const list = live?.edited ? live.items : STANDARDS
  const commitmentText = live?.edited ? live.commitment.text : 'I understand and commit to the Care Integrity Standards as a foundation of my professional practice.'
  return (
    <div className="ob-step">
      <div className="ob-step__header">
        <h2 className="ob-step__title">Care Integrity Commitment</h2>
        <p className="ob-step__sub">Review the 10 standards that will guide your professional practice.</p>
      </div>
      <div className="ob-standards-grid">
        {list.map(s => (
          <div key={s.num} className="ob-standard-card">
            <span className="ob-standard-num">{s.num}</span>
            <div><div className="ob-standard-name">{s.name}</div><div className="ob-standard-tagline">{s.tagline}</div></div>
          </div>
        ))}
      </div>
      <div className="ob-commitment-box">
        <label className="ob-checkbox ob-checkbox--large">
          <input type="checkbox" checked={data.committed} onChange={e => set('committed', e.target.checked)} />
          <span>{commitmentText}</span>
        </label>
      </div>
      <div className="ob-final-note"><p>Your profile grows with you over time through experience, recognition, and continued commitment.</p></div>
    </div>
  )
}

/* ── Main component ───────────────────────────────────── */

export default function CaregiverOnboarding() {
  const [step, setStep]       = useState(1)
  const [loading, setLoading] = useState(false)
  const [apiError, setApiError] = useState('')
  const [validationErrors, setValidationErrors] = useState({})
  
  // OTP verification state
  const [showOTP, setShowOTP] = useState(false)
  const [otpEmail, setOtpEmail] = useState('')
  const [sessionToken, setSessionToken] = useState('')
  const [otpExpirySeconds, setOtpExpirySeconds] = useState(600)

  const [s1, setS1] = useState({ email: '', password: '', confirm: '', phone: '', country: '', terms: false, profileConsent: false })
  const [s2, setS2] = useState({ 
    photo: null, photoPreview: '', fullName: '', role: '', 
    employmentStatus: 'open_to_opportunities', 
    licenseNumber: '', licensingState: '', licenseExpiry: '', 
    years: '', serviceArea: '', zipCode: '', bio: '', philosophy: '' 
  })
  const [s3, setS3] = useState({ careExp: [], settings: [], careTypes: [], skills: [] })
  // Live email check (step 1) and in-progress document uploads (step 4)
  const emailStatus = useEmailAvailability(s1.email)
  const [uploadsBusy, setUploadsBusy] = useState({})
  const onUploadBusy = (i, busy) => setUploadsBusy(prev => ({ ...prev, [i]: busy }))
  const anyUploadBusy = Object.values(uploadsBusy).some(Boolean)

  // Account verification documents (shown only while the admin approval switch is on)
  const [policy, setPolicy] = useState(null)
  const [verify, setVerify] = useState({ docs: {}, consent: false })
  useEffect(() => { accountReviewApi.policy().then(setPolicy).catch(() => {}) }, [])
  const verifyOn = !!policy?.accountReviewRequired

  /* Changing category: drop Experience-step selections that don't apply to the new role
     (after confirming), and clear license fields if the new role has no credential question. */
  async function handleRoleChange(newRole) {
    const current = { careExperience: s3.careExp, careSettings: s3.settings, careTypes: s3.careTypes, skills: s3.skills }
    const removed = Object.values(incompatibleSelections(newRole, current)).flat()
    if (removed.length && !(await confirmDialog({
      title: `Switch to ${categoryLabel(newRole)}?`,
      message: `This will remove ${removed.length} selection${removed.length === 1 ? '' : 's'} that don't apply to this role:\n\n${removed.slice(0, 8).join(', ')}${removed.length > 8 ? ', …' : ''}`,
      confirmText: 'Switch category',
    }))) return
    if (removed.length) {
      const kept = pruneSelections(newRole, current)
      setS3({ careExp: kept.careExperience, settings: kept.careSettings, careTypes: kept.careTypes, skills: kept.skills })
    }
    setS2(prev => ({
      ...prev,
      role: newRole,
      ...(getCategory(newRole).credential ? {} : { licenseNumber: '', licensingState: '', licenseExpiry: '' }),
    }))
  }
  const [s4, setS4] = useState({ credentials: [{ name: '', org: '', date: '', expiry: '', doc: null }], employment: [{ org: '', role: '', start: '', end: '', current: false, setting: '', responsibilities: '' }] })
  const [s5, setS5] = useState({ committed: false })

  const navigate = useNavigate()

  function setter(setState) {
    return (key, val) => setState(prev => ({ ...prev, [key]: val }))
  }

  // Comprehensive validation for each step
  const validateStep = (stepNum) => {
    const errors = {}

    if (stepNum === 1) {
      if (!s1.email) {
        errors.email = 'Email is required'
      } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s1.email)) {
        errors.email = 'Please enter a valid email address'
      } else if (emailStatus === 'taken') {
        errors.email = 'This email is already registered. Sign in instead or use a different email.'
      }

      if (!s1.password) {
        errors.password = 'Password is required'
      } else if (s1.password.length < 8) {
        errors.password = 'Password must be at least 8 characters'
      }

      if (!s1.confirm) {
        errors.confirm = 'Please confirm your password'
      } else if (s1.password !== s1.confirm) {
        errors.confirm = 'Passwords do not match'
      }

      if (!s1.phone) {
        errors.phone = 'Phone number is required'
      }

      if (!s1.country) {
        errors.country = 'Please select a country/region'
      }

      if (!s1.terms) {
        errors.terms = 'You must agree to the Privacy Policy and Terms of Use'
      }

      if (!s1.profileConsent) {
        errors.profileConsent = 'You must acknowledge the profile visibility consent'
      }
    }

    if (stepNum === 2) {
      if (!s2.fullName || s2.fullName.trim().length < 2) {
        errors.fullName = 'Please enter your full name (at least 2 characters)'
      }

      if (!s2.role) {
        errors.role = 'Please select a professional role'
      }

      if (!s2.years) {
        errors.years = 'Please select your years of experience'
      }

      if (!s2.serviceArea || s2.serviceArea.trim().length === 0) {
        errors.serviceArea = 'Please enter your primary service area'
      }
      if (!/^\d{5}$/.test(String(s2.zipCode || '').trim())) {
        errors.zipCode = 'Please enter a 5-digit US ZIP code'
      }
    }

    if (stepNum === 5) {
      if (!s5.committed) {
        errors.committed = 'You must commit to the Care Integrity Standards'
      }
    }

    return errors
  }

  const canAdvance = () => {
    if (step === 1) {
      return s1.email && s1.password && s1.confirm && s1.phone && s1.country && s1.terms && s1.profileConsent
        && s1.password.length >= 8 && s1.password === s1.confirm
        && emailStatus !== 'taken' && emailStatus !== 'checking'
    }
    if (step === 2) {
      return s2.fullName && s2.role && s2.years && s2.serviceArea && /^\d{5}$/.test(String(s2.zipCode || '').trim())
    }
    if (step === 4) return !anyUploadBusy
    if (step === 5) return s5.committed
    return true
  }

  const handleNextStep = () => {
    const errors = validateStep(step)
    
    if (Object.keys(errors).length > 0) {
      setValidationErrors(errors)
      return
    }
    
    setValidationErrors({})
    setApiError('')
    setStep(s => s + 1)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  async function handleSubmit(e) {
    e.preventDefault()
    
    // Final validation of all required fields
    const allErrors = {
      ...validateStep(1),
      ...validateStep(2),
      ...validateStep(5),
    }

    if (Object.keys(allErrors).length > 0) {
      setValidationErrors(allErrors)
      setApiError('Please fix all validation errors before submitting')
      return
    }

    setLoading(true)
    setApiError('')
    setValidationErrors({})

    try {
      const response = await authApi.initiateSignup(s1.email, 'caregiver')

      if (!response || !response.sessionToken) {
        throw new Error('Invalid response from server.')
      }

      setOtpEmail(s1.email)
      setSessionToken(response.sessionToken)
      setOtpExpirySeconds(response.expiresIn || 600)
      setShowOTP(true)
      setLoading(false)
    } catch (err) {
      console.error('Caregiver signup OTP error:', err)

      if (err.status === 409) {
        setApiError('An account with this email already exists. Please log in instead.')
      } else if (err.message?.includes('network') || err.message?.includes('fetch')) {
        setApiError('Network error. Please check your internet connection.')
      } else {
        setApiError(err.message || 'Unable to send verification code. Please try again.')
      }
      setLoading(false)
    }
  }

    async function handleVerifyOTP(otp) {
    console.log('[CaregiverOnboarding] Starting OTP verification and registration')
    
    
    try {
      // Step 1: Verify OTP and get verified token
      console.log('[CaregiverOnboarding] Verifying OTP...')
      const otpResponse = await authApi.verifySignupOTP(s1.email, otp, sessionToken)
      console.log('[CaregiverOnboarding] OTP verification response:', otpResponse)

      if (!otpResponse || !otpResponse.verifiedToken) {
        throw new Error('Invalid response from server - no verified token received.')
      }

      // Step 2: Register caregiver account WITHOUT photo first
      // Photo will be uploaded after we have auth tokens
      console.log('[CaregiverOnboarding] Registering caregiver account...')
      const registrationResponse = await caregiverApi.register({
        // Auth data
        email:    s1.email,
        password: s1.password,
        phone:    s1.phone,
        verifiedToken: otpResponse.verifiedToken,
        // Profile data
        fullName:       s2.fullName,
        role:           s2.role,
        employmentStatus: s2.employmentStatus,
        licenseNumber:  s2.licenseNumber || undefined,
        licensingState: s2.licensingState || undefined,
        licenseExpiry:  s2.licenseExpiry || undefined,
        serviceArea:    s2.serviceArea,
        zipCode:        s2.zipCode,
        yearsExp:       s2.years,
        bio:            s2.bio,
        carePhilosophy: s2.philosophy,
        photoUrl:       '',  // Will upload after registration
        careExperience: s3.careExp,   // previously collected but never sent
        careTypes:      s3.careTypes,
        careSettings:   s3.settings,
        skills:         s3.skills,
        commitmentAccepted: s5.committed === true, // Phase 5b: records which commitment wording was accepted
      })
      console.log('[CaregiverOnboarding] Registration response:', registrationResponse)

      const { user, accessToken, refreshToken } = registrationResponse

      if (!accessToken || !refreshToken || !user) {
        throw new Error('Registration succeeded but tokens were not returned. Please contact support.')
      }

      // Step 3: Set authentication session and user data
      console.log('[CaregiverOnboarding] Setting auth session and user data...')
      auth.setSession(accessToken, user)
      
      console.log('[CaregiverOnboarding] Auth session set successfully')
      console.log('[CaregiverOnboarding] Registration complete!')
      
      // Step 4: Upload photo and any deferred secure documents NOW that we have auth tokens.
      let updatedProfile = null  // FIX: Declare outside if block
      
      if (s2.photo) {
        console.log('[CaregiverOnboarding] Uploading profile photo with auth token...')
        try {
          const { url } = await uploadApi.avatar(s2.photo)
          console.log('[CaregiverOnboarding] Photo uploaded:', url)
          
          // Update profile with photo URL
          await caregiverApi.updateMe({ photoUrl: url })
          console.log('[CaregiverOnboarding] Profile updated with photo')
          
          // Fetch the updated profile to pass to navigation
          updatedProfile = await caregiverApi.getMe()  // FIX: Assign to outer variable
          console.log('[CaregiverOnboarding] Fetched updated profile with photo')
        } catch (photoErr) {
          console.error('[CaregiverOnboarding] Photo upload failed (non-fatal):', photoErr.message)
          // Don't block registration if photo upload fails
        }
      }
      
      // Step 5: Save credentials and employment to the account right away.
      // Credentials may have deferred document uploads (chosen before account creation).
      // Upload any pending files now that we have auth tokens, then attach by key + claim token.
      const notSaved = []
      for (const c of s4.credentials.filter(c => c.name && c.org)) {
        try {
          let docFields = {}
          if (c.doc?._pendingFile) {
            try {
              const r = await uploadApi.secureDocument(c.doc._pendingFile)
              docFields = { documentKey: r.key, documentToken: r.token, documentName: r.filename || c.doc.filename }
            } catch { /* skip doc; credential still saves */ }
          } else if (c.doc?.key) {
            docFields = { documentKey: c.doc.key, documentToken: c.doc.token, documentName: c.doc.filename }
          }
          await caregiverApi.addCredential({
            name: c.name,
            org: c.org,
            issuedDate: c.date || undefined,
            expiryDate: c.expiry || undefined,
            ...docFields,
          })
        } catch (saveErr) {
          console.error('[CaregiverOnboarding] Credential not saved:', c.name, saveErr.message)
          notSaved.push(`credential "${c.name}"`)
        }
      }
      for (const emp of s4.employment.filter(e => e.org && e.role && e.start)) {
        try {
          await caregiverApi.addEmployment({
            orgName: emp.org,
            role: emp.role,
            startDate: emp.start,
            endDate: emp.current ? undefined : (emp.end || undefined),
            setting: emp.setting || undefined,
            responsibilities: emp.responsibilities || undefined,
          })
        } catch (saveErr) {
          console.error('[CaregiverOnboarding] Employment not saved:', emp.org, saveErr.message)
          notSaved.push(`position at ${emp.org}`)
        }
      }
      sessionStorage.removeItem('cip_pending_profile_data') // never re-add from an old session
      if (verifyOn && Object.values(verify.docs).some(Boolean)) {
        // Resolve any deferred verification document uploads.
        const resolvedVerifyDocs = {}
        for (const [kind, doc] of Object.entries(verify.docs)) {
          if (!doc) continue
          if (doc._pendingFile) {
            try {
              const r = await uploadApi.secureDocument(doc._pendingFile)
              resolvedVerifyDocs[kind] = { key: r.key, token: r.token, filename: r.filename || doc.filename, previewUrl: r.previewUrl }
            } catch { resolvedVerifyDocs[kind] = null }
          } else {
            resolvedVerifyDocs[kind] = doc
          }
        }
        if (Object.values(resolvedVerifyDocs).some(Boolean)) {
          const v = await attachRegistrationDocs(resolvedVerifyDocs)
          if (v.failed.length) toast.error(`Your account was created, but we could not attach: ${v.failed.join(', ')}. Please upload ${v.failed.length === 1 ? 'it' : 'them'} again from your dashboard.`, { duration: 15000 })
        }
      }
      if (notSaved.length) {
        // The account exists; tell the user exactly what to re-add from the dashboard.
        // Toast stays visible after the redirect to the profile page.
        toast.error(`Your account was created, but we could not save: ${notSaved.join(', ')}.\n\nPlease add ${notSaved.length === 1 ? 'it' : 'them'} again from your dashboard (Credentials & Training / Employment History).`, { duration: 15000 })
      }
      if (notSaved.length || s4.credentials.length || s4.employment.length) {
        try { updatedProfile = await caregiverApi.getMe() } catch { /* keep earlier profile */ }
      }

      // Step 7: Navigate to profile page with updated profile data (FIXED)
      console.log('[CaregiverOnboarding] Navigating to profile page...')
      
      // FIX: Use updatedProfile directly (now accessible)
      const navigationState = updatedProfile 
        ? { updatedProfile, setupPending: true }
        : { setupPending: true }
      
      navigate('/caregiver/profile?view=caregiver&setup=pending', { state: navigationState })
    } catch (err) {
      console.error('[CaregiverOnboarding] ❌❌❌ REGISTRATION ERROR ❌❌❌')
      console.error('[CaregiverOnboarding] Error message:', err.message)
      console.error('[CaregiverOnboarding] Error status:', err.status)
      console.error('[CaregiverOnboarding] Full error:', err)
      console.error('[CaregiverOnboarding] Stack trace:', err.stack)
      
      // Store error in sessionStorage so we can retrieve it after redirect
      sessionStorage.setItem('cip_registration_error', JSON.stringify({
        message: err.message,
        status: err.status,
        timestamp: Date.now()
      }))
      
      // Don't throw - let the error handler in OTPVerification deal with it
      // This prevents the component from breaking
      toast.error(`Registration failed: ${err.message || 'Unknown error'}. Please try again.`, { duration: 10000 })
      throw err
    }
  }

  async function handleResendOTP() {
    const response = await authApi.initiateSignup(s1.email, 'caregiver')
    setSessionToken(response.sessionToken)
    setOtpExpirySeconds(response.expiresIn || 600)
  }

  function handleCancelOTP() {
    setShowOTP(false)
    setSessionToken('')
    setOtpEmail('')
    setLoading(false)
  }

  if (showOTP) {
    return (
      <OTPVerification
        email={otpEmail}
        onVerify={handleVerifyOTP}
        onResend={handleResendOTP}
        onCancel={handleCancelOTP}
        title="Verify Your Email"
        subtitle="Enter the 6-digit code we sent to"
        expirySeconds={otpExpirySeconds}
      />
    )
  }

  return (
    <div className="ob-page">
      <div className="ob-page__top">
        <Link to="/" className="ob-logo-link" aria-label="Home">
          <img src="/Main Logo.png" alt="The Care Integrity Project" className="ob-logo" />
        </Link>
        <div className="ob-page__top-right">
          <p className="ob-page__tag">Professional Registration</p>
          <p className="ob-page__brand-tagline">Equipping caregivers. Elevating Care.</p>
          <p className="ob-page__signin">
            Already have an account?{' '}
            <a href="/caregiver/login" className="ob-page__signin-link">Sign in</a>
          </p>
        </div>
      </div>
      <div style={{ padding: '0 24px 8px' }}><BackButton /></div>

      <ProgressBar steps={STEPS} current={step} />

      <form className="ob-form" onSubmit={handleSubmit} noValidate>
        <div className="ob-form__body">
          {step === 1 && <Step1 data={s1} set={setter(setS1)} error={apiError} validationErrors={validationErrors} emailStatus={emailStatus} />}
          {step === 2 && <Step2 data={s2} set={setter(setS2)} validationErrors={validationErrors} onRoleChange={handleRoleChange} />}
          {step === 3 && <Step3 data={s3} set={setter(setS3)} role={s2.role} />}
          {step === 4 && <Step4 data={s4} set={setter(setS4)} onUploadBusy={onUploadBusy} role={s2.role} />}
      {step === 4 && verifyOn && (
        <RegistrationVerification type="caregiver" licensed={policy.licensedRoles?.includes(s2.role)} value={verify.docs}
          onChange={docs => setVerify(v => ({ ...v, docs }))} consent={verify.consent} onConsent={consent => setVerify(v => ({ ...v, consent }))}
          onUploadBusy={(k, b) => onUploadBusy(`verify-${k}`, b)} />
      )}
          {step === 5 && <Step5 data={s5} set={setter(setS5)} />}
        </div>

        {apiError && step === 5 && (
          <p className="ob-error ob-error--banner" role="alert" style={{ padding: '0 0 12px' }}>{apiError}</p>
        )}

        <div className="ob-form__actions">
          {step > 1 && (
            <button type="button" className="btn btn-blue-outline" onClick={() => { setValidationErrors({}); setApiError(''); setStep(s => s - 1) }}>
              ← Back
            </button>
          )}
          {step < 5 ? (
            <button type="button" className="btn btn-blue" disabled={!canAdvance()} onClick={handleNextStep}>
              Save & Continue
            </button>
          ) : (
            <button type="submit" className="btn btn-green" disabled={!canAdvance() || loading}>
              {loading ? 'Creating Profile…' : 'Create Profile'}
            </button>
          )}
        </div>
      </form>
    </div>
  )
}

import { useState, useRef, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import BackButton from '../../components/BackButton'
import ProgressBar from '../../components/onboarding/ProgressBar'
import ChipSelect from '../../components/onboarding/ChipSelect'
import { authApi, agencyApi, uploadApi, auth, accountReviewApi } from '../../lib/api'
import RegistrationVerification, { attachRegistrationDocs } from '../../components/accountReview/RegistrationVerification'
import OTPVerification from '../../components/OTPVerification'
import './AgencyOnboarding.css'
import { FiEye, FiEyeOff } from 'react-icons/fi'
import useEmailAvailability, { EmailStatusNote } from '../../components/onboarding/useEmailAvailability'
import SecureDocUpload from '../../components/onboarding/SecureDocUpload'
import { toast } from '../../components/feedback/feedback'
import { listOptions } from '../../constants/choiceLists'
import { US_STATES } from '../../constants/professionalCategories'

const STEPS = ['Account', 'Organization', 'Services', 'Verification']

/* Choice lists from Admin → Categories & Choice Lists (Phase 5c); the built-in lists until an admin edits them. */
const ORG_TYPES = () => listOptions('employer', 'orgTypes')
const CARE_TYPES = () => listOptions('employer', 'careTypes')
const SERVICE_AREAS = () => listOptions('employer', 'serviceAreas')
const SETTINGS = () => listOptions('employer', 'settings')
const FOCUS = () => listOptions('employer', 'focus')
const SIZES = () => listOptions('employer', 'sizes')

function Field({ label, id, required, hint, children }) {
  return (
    <div className="ob-field">
      <label className="ob-label" htmlFor={id}>{label}{required && <span className="ob-required" aria-hidden="true"> *</span>}</label>
      {hint && <p className="ob-hint">{hint}</p>}
      {children}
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
  const passwordTooShort = data.password && data.password.length < 8
  
  return (
    <div className="ob-step">
      <div className="ob-step__header">
        <h2 className="ob-step__title">Create Agency Account</h2>
        <p className="ob-step__sub">Set up your organization's account on the Care Integrity Project.</p>
      </div>
      {error && <p className="ob-error ob-error--banner" role="alert">{error}</p>}
      <Field label="Work Email" id="email" required error={validationErrors.email}>
        <Input id="email" type="email" placeholder="admin@yourorganization.com" value={data.email} onChange={v => set('email', v)} />
        {!validationErrors.email && <EmailStatusNote status={emailStatus} loginPath="/agency/login" />}
      </Field>
      <Field label="Password" id="password" required hint="At least 8 characters." error={validationErrors.password || (passwordTooShort ? 'Password must be at least 8 characters' : '')}>
        <div style={{ position: 'relative' }}>
          <Input id="password" type={showPassword ? "text" : "password"} placeholder="Create a password" value={data.password} onChange={v => set('password', v)} style={{ paddingRight: '45px' }} />
          <button type="button" onClick={() => setShowPassword(!showPassword)} style={{ position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', padding: '4px', color: '#666', fontSize: '18px' }} aria-label={showPassword ? "Hide password" : "Show password"}>
            {showPassword ? <FiEye size={18} /> : <FiEyeOff size={18} />}
          </button>
        </div>
      </Field>
      <Field label="Contact Person" id="contact" required hint="Primary point of contact." error={validationErrors.contact}><Input id="contact" placeholder="Full name" value={data.contact} onChange={v => set('contact', v)} /></Field>
      <Field label="Your Role / Title" id="title" required error={validationErrors.title}><Input id="title" placeholder="e.g. Director of Operations" value={data.title} onChange={v => set('title', v)} /></Field>
      <Field label="Phone Number" id="phone" required error={validationErrors.phone}><Input id="phone" type="tel" placeholder="+1 (555) 000-0000" value={data.phone} onChange={v => set('phone', v)} /></Field>
      
      <div className="ob-legal-checkboxes">
        <label className="ob-checkbox">
          <input type="checkbox" checked={data.terms} onChange={e => set('terms', e.target.checked)} />
          <span>I confirm that I am at least 18 years old and agree to The Care Integrity Project's <Link to="/terms" className="ob-link">Terms of Service</Link>, <Link to="/privacy" className="ob-link">Privacy Policy</Link>, <Link to="/professional-agreement" className="ob-link">Professional User Agreement</Link>, and <Link to="/code-of-conduct" className="ob-link">Code of Conduct</Link>.</span>
        </label>
        {validationErrors.terms && <p className="ob-error" role="alert">{validationErrors.terms}</p>}
        
        <label className="ob-checkbox">
          <input type="checkbox" checked={data.employerConsent} onChange={e => set('employerConsent', e.target.checked)} />
          <span>I understand and agree that as an employer, I will use professional information obtained through this platform only for legitimate recruitment purposes and in compliance with applicable employment and privacy laws.</span>
        </label>
        {validationErrors.employerConsent && <p className="ob-error" role="alert">{validationErrors.employerConsent}</p>}

        <label className="ob-checkbox">
          <input type="checkbox" checked={data.authorizationAccepted} onChange={e => set('authorizationAccepted', e.target.checked)} />
          <span>I certify that I am authorized to represent this organization, create and manage its account, and accept the applicable agreements on its behalf. I confirm that the information provided is accurate and complete to the best of my knowledge.</span>
        </label>
        {validationErrors.authorizationAccepted && <p className="ob-error" role="alert">{validationErrors.authorizationAccepted}</p>}
      </div>
    </div>
  )
}

function Step2({ data, set, validationErrors }) {
  const logoRef = useRef()
  return (
    <div className="ob-step">
      <div className="ob-step__header">
        <h2 className="ob-step__title">Organization Profile</h2>
        <p className="ob-step__sub">Tell professionals about your organization.</p>
      </div>
      <div className="ob-photo-upload">
        <div className="ob-photo-upload__preview ob-photo-upload__preview--square">
          {data.logoPreview ? <img src={data.logoPreview} alt="Logo preview" /> : <span aria-hidden="true">🏢</span>}
        </div>
        <div className="ob-photo-upload__actions">
          <button type="button" className="btn btn-blue-outline btn-sm" onClick={() => logoRef.current.click()}>Upload Logo</button>
          <p className="ob-hint">PNG or SVG recommended. Max 5 MB.</p>
          <input ref={logoRef} type="file" accept="image/*" style={{ display: 'none' }}
            onChange={e => { const f = e.target.files[0]; if (f) { set('logo', f); set('logoPreview', URL.createObjectURL(f)) } }} />
        </div>
      </div>
      <Field label="Organization Name" id="orgName" required error={validationErrors.orgName}><Input id="orgName" placeholder="Full organization name" value={data.orgName} onChange={v => set('orgName', v)} /></Field>
      <Field label="Organization Type" id="orgType" required error={validationErrors.orgType}><Select id="orgType" options={ORG_TYPES()} value={data.orgType} onChange={v => set('orgType', v)} /></Field>
      <Field label="Primary Location" id="location" required error={validationErrors.location}><Input id="location" placeholder="City, State" value={data.location} onChange={v => set('location', v)} /></Field>
      <Field label="ZIP Code" id="zipCode" required hint="5-digit US ZIP of your main office. Used as the centre of distance searches." error={validationErrors.zipCode}><Input id="zipCode" placeholder="e.g. 40202" value={data.zipCode || ''} onChange={v => set('zipCode', v.replace(/\D/g, '').slice(0, 5))} /></Field>
      <Field label="Service Area" id="serviceArea" hint="Geographic area where you operate."><Input id="serviceArea" placeholder="e.g. Greater Seattle area" value={data.serviceArea} onChange={v => set('serviceArea', v)} /></Field>
      <Field label="Website" id="website"><Input id="website" type="url" placeholder="https://yourorganization.com" value={data.website} onChange={v => set('website', v)} /></Field>
      <div className="ob-row-2">
        <Field label="Year Established" id="year"><Input id="year" type="number" placeholder="e.g. 2008" value={data.year} onChange={v => set('year', v)} /></Field>
        <Field label="Number of Professionals" id="size"><Select id="size" options={SIZES()} value={data.size} onChange={v => set('size', v)} /></Field>
      </div>
      <Field label="Organization Description" id="desc" hint="Describe your mission and approach.">
        <Textarea id="desc" placeholder="We are a mission-driven caregiving organization…" value={data.desc} onChange={v => set('desc', v)} rows={4} />
      </Field>
    </div>
  )
}

function Step3({ data, set }) {
  return (
    <div className="ob-step">
      <div className="ob-step__header">
        <h2 className="ob-step__title">Services & Focus</h2>
        <p className="ob-step__sub">Help professionals understand what you do.</p>
      </div>
      <Field label="Care Types Offered" id="careTypes" hint="Select all that apply.">
        <ChipSelect options={CARE_TYPES()} selected={data.careTypes} onChange={v => set('careTypes', v)} />
      </Field>
      <Field label="Service Areas" id="areas" hint="Where your organization operates.">
        <ChipSelect options={SERVICE_AREAS()} selected={data.areas} onChange={v => set('areas', v)} />
      </Field>
      <Field label="Care Settings" id="settings" hint="Where care is delivered.">
        <ChipSelect options={SETTINGS()} selected={data.settings} onChange={v => set('settings', v)} />
      </Field>
      <Field label="Professional Focus" id="focus" hint="What matters most to your organization.">
        <ChipSelect options={FOCUS()} selected={data.focus} onChange={v => set('focus', v)} />
      </Field>
    </div>
  )
}

function Step4({ data, set, onUploadBusy, children }) {
  return (
    <div className="ob-step">
      <div className="ob-step__header">
        <h2 className="ob-step__title">Business Information</h2>
        <p className="ob-step__sub">Used for verification only. Never displayed publicly. CIP administration will confirm your business registration through the appropriate Secretary of State registry.</p>
      </div>

      <div className="ob-note" style={{ marginBottom: 24 }}>
        <strong>How verification works:</strong> Our team will confirm your business registration using the information below through your state's Secretary of State business registry. No documents are required to submit your account. If we are unable to confirm registration online, we may request supporting documents before approving your account.
      </div>

      <div className="ob-section-label">Legal Business Information</div>
      <Field label="Legal Business Name" id="legalName" required hint="As registered with your state authority."><Input id="legalName" placeholder="As registered with state/federal authority" value={data.legalName} onChange={v => set('legalName', v)} /></Field>
      <Field label="DBA / Trade Name" id="dbaName" hint="Optional. Only if your organization operates under a different name."><Input id="dbaName" placeholder="e.g. Sunrise Home Care (if different from legal name)" value={data.dbaName} onChange={v => set('dbaName', v)} /></Field>
      <Field label="Organization Type" id="orgType" hint="Already selected in step 2 — confirm if different." ><Input id="orgType" placeholder="e.g. Home Health Agency, Assisted Living" value={data.orgTypeConfirm} onChange={v => set('orgTypeConfirm', v)} /></Field>

      <div className="ob-section-label" style={{ marginTop: 24 }}>Business Address</div>
      <Field label="Street Address" id="address" required><Input id="address" placeholder="123 Main Street" value={data.address} onChange={v => set('address', v)} /></Field>
      <div className="ob-row-2">
        <Field label="City" id="bizCity" required><Input id="bizCity" placeholder="City" value={data.bizCity} onChange={v => set('bizCity', v)} /></Field>
        <Field label="State" id="bizState" required><Input id="bizState" placeholder="e.g. KY" value={data.bizState} onChange={v => set('bizState', v)} /></Field>
      </div>
      <Field label="ZIP Code" id="bizZip" required><Input id="bizZip" placeholder="e.g. 40202" value={data.bizZip} onChange={v => set('bizZip', v.replace(/\D/g, '').slice(0, 5))} /></Field>
      <Field label="State of Business Registration" id="stateOfRegistration" required hint="The state where your organization is legally registered. CIP will use this to confirm your registration.">
        <Select id="stateOfRegistration" options={US_STATES} value={data.stateOfRegistration} onChange={v => set('stateOfRegistration', v)} />
      </Field>

      <div className="ob-section-label" style={{ marginTop: 24 }}>Contact &amp; Representative</div>
      <Field label="Business Phone Number" id="bizPhone" required><Input id="bizPhone" type="tel" placeholder="+1 (555) 000-0000" value={data.bizPhone} onChange={v => set('bizPhone', v)} /></Field>
      <Field label="Business Email Address" id="bizEmail" required><Input id="bizEmail" type="email" placeholder="official@organization.com" value={data.bizEmail} onChange={v => set('bizEmail', v)} /></Field>
      <Field label="Authorized Representative Full Name" id="rep" required hint="Person legally authorized to represent and act on behalf of the organization."><Input id="rep" placeholder="Full legal name" value={data.rep} onChange={v => set('rep', v)} /></Field>
      <Field label="Authorized Representative Job Title" id="repTitle" required><Input id="repTitle" placeholder="e.g. Executive Director, Owner" value={data.repTitle} onChange={v => set('repTitle', v)} /></Field>
      <Field label="EIN / Business Identifier" id="orgId" hint="Optional. EIN or state business license number."><Input id="orgId" placeholder="e.g. 12-3456789" value={data.orgId} onChange={v => set('orgId', v)} /></Field>

      <div className="ob-section-label" style={{ marginTop: 24 }}>Supporting Documents <span className="ob-hint" style={{ fontWeight: 400 }}>(all optional)</span></div>
      <p className="ob-hint" style={{ marginBottom: 16 }}>
        You are not required to upload documents now. CIP will confirm your registration through the state registry. If confirmation is not possible, we may contact you to request one of the documents below before approving your account.
      </p>

      <div className="ob-doc-upload-row">
        <div className="ob-doc-label">Business registration certificate <span className="ob-badge ob-badge--optional">Optional</span></div>
        <p className="ob-hint">Certificate of organization or good standing from the Secretary of State.</p>
        <SecureDocUpload value={data.doc} onChange={v => set('doc', v)} onBusyChange={b => onUploadBusy?.('businessReg', b)} label="Upload business registration" deferred />
      </div>
      <div className="ob-doc-upload-row" style={{ marginTop: 16 }}>
        <div className="ob-doc-label">State agency license <span className="ob-badge ob-badge--optional">Optional</span></div>
        <p className="ob-hint">For licensed agency types, e.g. a home health agency license.</p>
        <SecureDocUpload value={data.stateLicenseDoc} onChange={v => set('stateLicenseDoc', v)} onBusyChange={b => onUploadBusy?.('stateLicense', b)} label="Upload state license" deferred />
      </div>
      <div className="ob-doc-upload-row" style={{ marginTop: 16 }}>
        <div className="ob-doc-label">IRS EIN confirmation letter <span className="ob-badge ob-badge--optional">Optional</span></div>
        <p className="ob-hint">IRS letter CP 575 or 147C.</p>
        <SecureDocUpload value={data.einDoc} onChange={v => set('einDoc', v)} onBusyChange={b => onUploadBusy?.('ein', b)} label="Upload EIN letter" deferred />
      </div>

      {children}
      <div className="ag-pending-notice" style={{ marginTop: 24 }}>
        <div className="ag-pending-badge">Review Pending</div>
        <p>Every employer account is reviewed by our team before access is granted. You can complete your profile right away. Once your account is approved you will be able to search professionals and send interview requests.</p>
      </div>
    </div>
  )
}

/* ── Main ─────────────────────────────────────────────── */

export default function AgencyOnboarding() {
  const [step, setStep]         = useState(1)
  const [loading, setLoading]   = useState(false)
  const [apiError, setApiError] = useState('')
  const [validationErrors, setValidationErrors] = useState({})
  
  // OTP verification state
  const [showOTP, setShowOTP] = useState(false)
  const [sessionToken, setSessionToken] = useState('')
  const [verifiedToken, setVerifiedToken] = useState('')
  const [otpExpirySeconds, setOtpExpirySeconds] = useState(600)

  // Founding invitation: the invite link passes ?invite=<token>&email=<invited email>
  const inviteParams = new URLSearchParams(window.location.search)
  const inviteToken = inviteParams.get('invite') || (() => { try { return sessionStorage.getItem('cip_founding_invite') } catch { return null } })()
  const [s1, setS1] = useState({ email: inviteParams.get('email') || '', password: '', contact: '', title: '', phone: '', terms: false, employerConsent: false, authorizationAccepted: false })
  const [s2, setS2] = useState({ logo: null, logoPreview: '', orgName: '', orgType: '', location: '', zipCode: '', serviceArea: '', website: '', year: '', size: '', desc: '' })
  const [s3, setS3] = useState({ careTypes: [], areas: [], settings: [], focus: [] })
  const [s4, setS4] = useState({ legalName: '', dbaName: '', orgTypeConfirm: '', orgId: '', address: '', bizCity: '', bizState: '', bizZip: '', stateOfRegistration: '', bizPhone: '', rep: '', repTitle: '', bizEmail: '', doc: null, stateLicenseDoc: null, einDoc: null })
  // Account verification documents (shown only while the admin approval switch is on)
  const [policy, setPolicy] = useState(null)
  const [verify, setVerify] = useState({ docs: {}, consent: false, npi: '' })
  const [verifyBusy, setVerifyBusy] = useState({})
  useEffect(() => { accountReviewApi.policy().then(setPolicy).catch(() => {}) }, [])
  const verifyOn = !!policy?.accountReviewRequired
  const emailStatus = useEmailAvailability(s1.email)
  const [docBusy, setDocBusy] = useState({})

  const navigate = useNavigate()

  function setter(setState) { return (key, val) => setState(prev => ({ ...prev, [key]: val })) }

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

      if (!s1.contact || s1.contact.trim().length === 0) {
        errors.contact = 'Contact person name is required'
      }

      if (!s1.title || s1.title.trim().length === 0) {
        errors.title = 'Your role/title is required'
      }

      if (!s1.phone) {
        errors.phone = 'Phone number is required'
      }

      if (!s1.terms) {
        errors.terms = 'You must agree to the Privacy Policy and Terms of Use'
      }

      if (!s1.employerConsent) {
        errors.employerConsent = 'You must acknowledge the employer responsibilities'
      }

      if (!s1.authorizationAccepted) {
        errors.authorizationAccepted = 'You must check the authorization acknowledgment to register your agency'
      }
    }

    if (stepNum === 2) {
      if (!s2.orgName || s2.orgName.trim().length === 0) {
        errors.orgName = 'Organization name is required'
      }

      if (!s2.orgType) {
        errors.orgType = 'Please select an organization type'
      }

      if (!s2.location || s2.location.trim().length === 0) {
        errors.location = 'Primary location is required'
      }
      if (!/^\d{5}$/.test(String(s2.zipCode || '').trim())) {
        errors.zipCode = 'Please enter a 5-digit US ZIP code'
      }
    }

    if (stepNum === 4) {
      if (!s4.legalName || s4.legalName.trim().length === 0) {
        errors.legalName = 'Legal organization name is required'
      }
      if (!s4.address || s4.address.trim().length === 0) {
        errors.address = 'Business street address is required'
      }
      if (!s4.bizCity || s4.bizCity.trim().length === 0) {
        errors.bizCity = 'City is required'
      }
      if (!s4.bizState || s4.bizState.trim().length === 0) {
        errors.bizState = 'State is required'
      }
      if (!/^\d{5}$/.test(String(s4.bizZip || '').trim())) {
        errors.bizZip = 'Please enter a 5-digit ZIP code'
      }
      if (!s4.stateOfRegistration || s4.stateOfRegistration.trim().length === 0) {
        errors.stateOfRegistration = 'State of business registration is required'
      }
      if (!s4.bizPhone || s4.bizPhone.trim().length === 0) {
        errors.bizPhone = 'Business phone number is required'
      }
      if (!s4.rep || s4.rep.trim().length === 0) {
        errors.rep = 'Authorized representative name is required'
      }
      if (!s4.repTitle || s4.repTitle.trim().length === 0) {
        errors.repTitle = 'Authorized representative job title is required'
      }
      if (!s4.bizEmail) {
        errors.bizEmail = 'Business email is required'
      } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s4.bizEmail)) {
        errors.bizEmail = 'Please enter a valid business email'
      }
    }

    return errors
  }

  const canAdvance = () => {
    if (step === 1) {
      return s1.email && s1.password && s1.contact && s1.title && s1.phone && s1.terms && s1.employerConsent && s1.authorizationAccepted
        && s1.password.length >= 8
        && emailStatus !== 'taken' && emailStatus !== 'checking'
    }
    if (step === 2) {
      return s2.orgName && s2.orgType && s2.location && /^\d{5}$/.test(String(s2.zipCode || '').trim())
    }
    if (step === 4) {
      return s4.legalName && s4.address && s4.bizCity && s4.bizState && /^\d{5}$/.test(String(s4.bizZip || '').trim())
        && s4.stateOfRegistration && s4.bizPhone && s4.rep && s4.repTitle
        && s4.bizEmail && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s4.bizEmail)
        && !Object.values(docBusy).some(Boolean) && !Object.values(verifyBusy).some(Boolean)
    }
    return true
  }

  const handleNextStep = () => {
    const errors = validateStep(step)
    
    if (Object.keys(errors).length > 0) {
      setValidationErrors(errors)
      return
    }
    
    // For all steps, just advance
    setValidationErrors({})
    setApiError('')
    setStep(s => s + 1)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  async function handleSubmit(e) {
    e.preventDefault()
    console.log('[AgencyOnboarding] handleSubmit called')
    
    // Final validation of all required fields
    const allErrors = {
      ...validateStep(1),
      ...validateStep(2),
      ...validateStep(4),
    }

    if (Object.keys(allErrors).length > 0) {
      setValidationErrors(allErrors)
      setApiError('Please fix all validation errors before submitting')
      return
    }

    // First, send OTP for email verification
    console.log('[AgencyOnboarding] All steps validated, initiating OTP')
    setLoading(true)
    setApiError('')
    setValidationErrors({})

    try {
      console.log('[AgencyOnboarding] Calling authApi.initiateSignup...')
      const response = await authApi.initiateSignup(s1.email, 'agency')
      console.log('[AgencyOnboarding] initiateSignup response:', response)
      
      if (!response || !response.sessionToken) {
        throw new Error('Invalid response from server.')
      }
      
      console.log('[AgencyOnboarding] OTP sent, showing verification screen')
      setSessionToken(response.sessionToken)
      setOtpExpirySeconds(response.expiresIn || 600)
      setShowOTP(true)
      setLoading(false)
      
    } catch (err) {
      console.error('[AgencyOnboarding] initiateSignup error:', err)
      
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
    console.log('[AgencyOnboarding] Starting OTP verification and registration')
    
    try {
      // Step 1: Verify OTP
      console.log('[AgencyOnboarding] Verifying OTP...')
      const otpResponse = await authApi.verifySignupOTP(s1.email, otp, sessionToken)
      console.log('[AgencyOnboarding] OTP verification response:', otpResponse)
      
      if (!otpResponse || !otpResponse.verifiedToken) {
        throw new Error('Invalid response from server - no verified token received.')
      }
      
      console.log('[AgencyOnboarding] Email verified successfully')
      const token = otpResponse.verifiedToken

      // Step 2: Create agency account FIRST (without uploads)
      console.log('[AgencyOnboarding] Registering agency account...')
      const registrationResponse = await agencyApi.register({
        ...(inviteToken ? { inviteToken } : {}),
        email:    s1.email,
        password: s1.password,
        phone:    s1.phone,
        verifiedToken: token,
        name:             s2.orgName,
        orgType:          s2.orgType,
        location:         s2.location,
        zipCode:          s2.zipCode,
        serviceArea:      s2.serviceArea,
        website:          s2.website,
        yearEstablished:  s2.year,
        size:             s2.size,
        description:      s2.desc,
        logoUrl:          '',  // Empty for now
        careTypes:        s3.careTypes,
        serviceAreas:     s3.areas,
        settings:         s3.settings,
        focus:            s3.focus,
        legalName:        s4.legalName,
        dbaName:          s4.dbaName || undefined,
        orgIdentifier:    s4.orgId || undefined,
        businessAddress:  s4.address,
        businessCity:     s4.bizCity,
        businessState:    s4.bizState,
        businessZip:      s4.bizZip,
        stateOfRegistration: s4.stateOfRegistration,
        businessPhone:    s4.bizPhone,
        authorizedRep:    s4.rep,
        repTitle:         s4.repTitle,
        businessEmail:    s4.bizEmail,
        verificationDocUrl: '',
        authorizationAccepted: s1.authorizationAccepted,
      })
      console.log('[AgencyOnboarding] Registration response:', registrationResponse)

      const { user, accessToken } = registrationResponse

      if (!accessToken || !user) {
        throw new Error('Registration succeeded but tokens were not returned. Please contact support.')
      }

      // Step 3: Set authentication session IMMEDIATELY
      console.log('[AgencyOnboarding] Setting auth session and user data...')
      auth.setSession(accessToken, user)
      
      // Small delay to ensure session is established
      await new Promise(resolve => setTimeout(resolve, 100))
      
      console.log('[AgencyOnboarding] Auth session set successfully')

      // Step 4: NOW upload files with authentication (optional, non-blocking)
      let logoUrl = ''
      let verificationDocUrl = ''
      let updatedProfile = null
      
      if (s2.logo) {
        try {
          console.log('[AgencyOnboarding] Uploading logo with authentication...')
          const logoUploadResponse = await uploadApi.logo(s2.logo)
          logoUrl = logoUploadResponse.url
          console.log('[AgencyOnboarding] Logo uploaded:', logoUrl)
          
          // Update profile with logo URL
          await agencyApi.updateMe({ logoUrl })
          console.log('[AgencyOnboarding] Profile updated with logo')

          // Fetch updated profile so navigation carries the logo URL
          updatedProfile = await agencyApi.getMe()
          console.log('[AgencyOnboarding] Fetched updated profile with logo')
        } catch (logoErr) {
          console.warn('[AgencyOnboarding] Logo upload failed:', logoErr.message)
          console.warn('[AgencyOnboarding] Continuing anyway - user can upload logo later')
        }
      }

      // Upload deferred secure documents now that we have auth tokens.
      // s4.doc may be { _pendingFile, filename } if the user chose a file on the form.
      // After upload it becomes { key, token, filename, previewUrl }.
      let resolvedDoc = s4.doc
      if (s4.doc?._pendingFile) {
        try {
          console.log('[AgencyOnboarding] Uploading verification document with authentication...')
          const docRes = await uploadApi.secureDocument(s4.doc._pendingFile)
          resolvedDoc = { key: docRes.key, token: docRes.token, filename: docRes.filename || s4.doc.filename, previewUrl: docRes.previewUrl }
          console.log('[AgencyOnboarding] Verification document uploaded:', resolvedDoc.key)
        } catch (docUploadErr) {
          console.warn('[AgencyOnboarding] Verification document upload failed:', docUploadErr.message)
          resolvedDoc = null
          toast.error('Your account was created, but the verification document could not be uploaded. Please send it again from your dashboard.', { duration: 12000 })
        }
      }

      // Verification document: attach to account using the resolved key+token.
      if (resolvedDoc?.key) {
        try {
          await agencyApi.updateMe({ verificationDocKey: resolvedDoc.key, verificationDocToken: resolvedDoc.token })
        } catch (docErr) {
          console.warn('[AgencyOnboarding] Verification document not attached:', docErr.message)
          // Toast stays visible after the redirect to the dashboard.
          toast.error('Your account was created, but your verification document could not be attached. Our team will contact you, or you can send it again later.', { duration: 12000 })
        }
      }

      // Account verification: the business registration above plus the documents from the verification block.
      // Resolve any deferred uploads (files chosen before account creation) now that we have auth tokens.
      if (verifyOn) {
        const resolvedDocs = {}
        for (const [kind, doc] of Object.entries({ ...verify.docs, ...(resolvedDoc?.key ? { business_registration: resolvedDoc } : {}) })) {
          if (!doc) continue
          if (doc._pendingFile) {
            try {
              const r = await uploadApi.secureDocument(doc._pendingFile)
              resolvedDocs[kind] = { key: r.key, token: r.token, filename: r.filename || doc.filename, previewUrl: r.previewUrl }
            } catch {
              resolvedDocs[kind] = null // will be counted as failed by attachRegistrationDocs
            }
          } else {
            resolvedDocs[kind] = doc
          }
        }
        if (Object.values(resolvedDocs).some(Boolean)) {
          const v = await attachRegistrationDocs(resolvedDocs, { npi: verify.npi })
          if (v.failed.length) toast.error(`Your account was created, but we could not attach: ${v.failed.join(', ')}. Please upload ${v.failed.length === 1 ? 'it' : 'them'} again from your dashboard.`, { duration: 15000 })
        }
      }

      // Step 5: Navigate to dashboard with updated profile
      console.log('[AgencyOnboarding] Registration complete! Navigating to dashboard...')
      // Always fetch final profile if not already fetched (e.g. no logo uploaded)
      if (!updatedProfile) {
        try { updatedProfile = await agencyApi.getMe() } catch { /* navigate without state */ }
      }
      navigate('/agency/dashboard', updatedProfile ? { state: { updatedProfile, setupPending: true } } : {})
      
    } catch (err) {
      console.error('[AgencyOnboarding] Registration error:', err)
      console.error('[AgencyOnboarding] Error details:', {
        message: err.message,
        status: err.status,
        stack: err.stack
      })
      throw err
    }
  }
  
  async function handleResendOTP() {
    console.log('[AgencyOnboarding] handleResendOTP called')
    const response = await authApi.initiateSignup(s1.email, 'agency')
    setSessionToken(response.sessionToken)
    setOtpExpirySeconds(response.expiresIn || 600)
  }
  
  function handleCancelOTP() {
    console.log('[AgencyOnboarding] handleCancelOTP called')
    setShowOTP(false)
    setSessionToken('')
    setLoading(false)
  }

  // Show OTP verification screen
  if (showOTP) {
    return (
      <OTPVerification
        email={s1.email}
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
        <Link to="/" className="ob-logo-link"><img src="/Main Logo.png" alt="The Care Integrity Project" className="ob-logo" /></Link>
        <div className="ob-page__top-right">
          <p className="ob-page__tag">Agency Registration</p>
          <p className="ob-page__brand-tagline">Equipping caregivers. Elevating Care.</p>
          <p className="ob-page__signin">
            Already have an account?{' '}
            <a href="/agency/login" className="ob-page__signin-link">Sign in</a>
          </p>
        </div>
      </div>
      <div style={{ padding: '0 24px 8px' }}><BackButton /></div>

      <ProgressBar steps={STEPS} current={step} />

      <form className="ob-form" onSubmit={handleSubmit} noValidate>
        <div className="ob-form__body">
          {step === 1 && <Step1 data={s1} set={setter(setS1)} error={apiError} validationErrors={validationErrors} emailStatus={emailStatus} />}
          {step === 2 && <Step2 data={s2} set={setter(setS2)} validationErrors={validationErrors} />}
          {step === 3 && <Step3 data={s3} set={setter(setS3)} />}
          {step === 4 && (
        <Step4 data={s4} set={setter(setS4)} onUploadBusy={(key, busy) => setDocBusy(prev => ({ ...prev, [key]: busy }))} />
      )}
        </div>
        {apiError && step === 4 && (
          <p className="ob-error ob-error--banner" role="alert" style={{ padding: '0 0 12px' }}>{apiError}</p>
        )}
        <div className="ob-form__actions">
          {step > 1 && <button type="button" className="btn btn-blue-outline" onClick={() => { setValidationErrors({}); setApiError(''); setStep(s => s - 1) }}>← Back</button>}
          {step < 4
            ? <button type="button" className="btn btn-blue" disabled={!canAdvance()} onClick={handleNextStep}>Save & Continue</button>
            : <button type="submit" className="btn btn-green" disabled={!canAdvance() || loading}>
                {loading ? 'Creating Profile…' : 'Create Organization Profile'}
              </button>
          }
        </div>
      </form>
    </div>
  )
}

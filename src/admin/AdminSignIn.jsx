import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { FiShield, FiLock, FiSmartphone, FiKey, FiEye, FiEyeOff, FiCopy, FiDownload, FiCheckCircle, FiUsers, FiActivity } from 'react-icons/fi'
import { auth, authApi, adminAuthApi } from '../lib/api'
import { Steps, Alert } from './ui'
import './admin.css'

/* Admin and staff sign-in: password → (new password) → (two-factor setup) → authenticator code.
   "Trust this device for 30 days" stores a device token so the code is not asked on this browser. */
const DEVICE_KEY = 'cip_admin_device'
const passwordProblem = (pw, email) => {
  if (pw.length < 10) return 'Use at least 10 characters.'
  if (!/[a-z]/i.test(pw) || !/\d/.test(pw)) return 'Use letters and at least one number.'
  const local = (email || '').split('@')[0].toLowerCase()
  if (local.length >= 4 && pw.toLowerCase().includes(local)) return 'Do not use your email name in the password.'
  return ''
}

function Shell({ children }) {
  return (
    <div className="ad-auth">
      <aside className="ad-auth__brand">
        <img src="/Main Logo.png" alt="The Care Integrity Project" />
        <div>
          <h1>Admin workspace</h1>
          <p>Manage users, reviews, hiring, memberships and the platform, with every action recorded.</p>
          <div className="ad-auth__points">
            <span><FiShield aria-hidden="true" /> Two-factor sign-in for every admin and staff member</span>
            <span><FiUsers aria-hidden="true" /> Role-based access for your team</span>
            <span><FiActivity aria-hidden="true" /> Full audit log of admin actions</span>
          </div>
        </div>
        <p style={{ fontSize: '0.8rem' }}>Equipping caregivers. Elevating Care.</p>
      </aside>
      <main className="ad-auth__panel"><div className="ad-auth__card">{children}</div></main>
    </div>
  )
}

function PasswordInput({ id, value, onChange, autoComplete, label }) {
  const [show, setShow] = useState(false)
  return (
    <div className="ad-field">
      <label className="ad-label" htmlFor={id}>{label}</label>
      <div style={{ position: 'relative' }}>
        <input id={id} className="ad-input" type={show ? 'text' : 'password'} value={value} onChange={e => onChange(e.target.value)} autoComplete={autoComplete} required style={{ paddingRight: 44 }} />
        <button type="button" className="ad-btn ad-btn--icon" style={{ position: 'absolute', right: 4, top: 4 }} onClick={() => setShow(s => !s)} aria-label={show ? 'Hide password' : 'Show password'}>{show ? <FiEyeOff /> : <FiEye />}</button>
      </div>
    </div>
  )
}

function CodeInput({ value, onChange, autoFocus = true }) {
  return (
    <input className="ad-input ad-input--code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} pattern="\d{6}" value={value} autoFocus={autoFocus}
      onChange={e => onChange(e.target.value.replace(/\D/g, '').slice(0, 6))} aria-label="6-digit code" placeholder="000000" />
  )
}

export default function AdminSignIn() {
  const { state } = useLocation()
  const signedOutBecause = state?.reason === 'idle' ? 'You were signed out after a period without activity.' : state?.reason === 'expired' ? 'Your admin session reached its maximum length. Please sign in again.' : ''
  const navigate = useNavigate()
  const [stage, setStage] = useState('password')    // password | change_password | setup | code | backup_codes
  const [challenge, setChallenge] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [newPw, setNewPw] = useState('')
  const [newPw2, setNewPw2] = useState('')
  const [code, setCode] = useState('')
  const [backup, setBackup] = useState('')
  const [useBackup, setUseBackup] = useState(false)
  const [trust, setTrust] = useState(false)
  const [setup, setSetup] = useState(null)          // { qr, secret }
  const [setupStep, setSetupStep] = useState(0)
  const [codes, setCodes] = useState(null)
  const [pendingSession, setPendingSession] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [savedCodes, setSavedCodes] = useState(false)
  const tried = useRef(false)

  useEffect(() => {
    const u = auth.getUser()
    if (u?.role === 'admin' && auth.getAccess()) navigate('/admin/dashboard', { replace: true })
  }, [navigate])

  function finish(s) {
    auth.setTokens(s.accessToken, s.refreshToken)
    auth.setUser({ ...s.user, role: 'admin' })
    if (s.deviceToken) localStorage.setItem(DEVICE_KEY, s.deviceToken)
    navigate('/admin/dashboard', { replace: true })
  }
  function next(r) {
    setError('')
    if (r.accessToken) return finish(r)
    const tf = r.twoFactor
    if (!tf) { setError('Unexpected response. Please try again.'); return }
    setChallenge(tf.challengeToken)
    setStage(tf.stage)
    if (tf.stage === 'setup') { setSetup(null); setSetupStep(0) }
  }
  const run = async fn => { setBusy(true); setError(''); try { await fn() } catch (e) { setError(e.message || 'Something went wrong.') } finally { setBusy(false) } }

  // Trusted device: skip the code step on this browser.
  useEffect(() => {
    if (stage !== 'code' || tried.current) return
    const dt = localStorage.getItem(DEVICE_KEY)
    if (!dt) return
    tried.current = true
    setBusy(true)
    adminAuthApi.device(challenge, dt).then(finish).catch(() => localStorage.removeItem(DEVICE_KEY)).finally(() => setBusy(false))
  }, [stage, challenge]) // eslint-disable-line react-hooks/exhaustive-deps

  // Two-factor setup: load the QR code.
  useEffect(() => {
    if (stage !== 'setup' || setup) return
    adminAuthApi.setupStart(challenge).then(setSetup).catch(e => setError(e.message))
  }, [stage, challenge, setup])

  const onPassword = e => { e.preventDefault(); run(async () => {
    const r = await authApi.login(email.trim().toLowerCase(), password)
    if (r.accessToken && r.user?.role !== 'admin') { setError('This sign-in is for the admin team. Professionals and employers sign in from the main website.'); return }
    tried.current = false
    next(r)
  }) }
  const onChangePw = e => { e.preventDefault()
    const p = passwordProblem(newPw, email); if (p) { setError(p); return }
    if (newPw !== newPw2) { setError('The two passwords do not match.'); return }
    run(async () => next(await adminAuthApi.setPassword(challenge, newPw)))
  }
  const onSetupConfirm = e => { e.preventDefault(); if (code.length !== 6) { setError('Enter the 6-digit code.'); return }
    run(async () => { const r = await adminAuthApi.setupConfirm(challenge, code, trust); setCodes(r.backupCodes); setPendingSession(r); setSetupStep(2); setCode('') })
  }
  const onCode = e => { e.preventDefault()
    if (!useBackup && code.length !== 6) { setError('Enter the 6-digit code from your authenticator app.'); return }
    run(async () => { const r = await adminAuthApi.verify(challenge, useBackup ? { backupCode: backup, trustDevice: trust } : { code, trustDevice: trust }); finish(r) })
  }
  const expired = /expired|sign in again/i.test(error)
  const restart = () => { setStage('password'); setChallenge(''); setCode(''); setBackup(''); setError(''); setPassword('') }
  const codesText = codes ? `The Care Integrity Project – admin backup codes for ${email}\nEach code works once.\n\n${codes.join('\n')}\n` : ''

  return (
    <Shell>
      {stage === 'password' && (
        <form className="ad-form" onSubmit={onPassword} noValidate>
          <div><h2>Admin sign-in</h2><p style={{ color: '#667085', fontSize: '0.88rem', margin: 0 }}>For the CIP admin team and staff.</p></div>
          {signedOutBecause && !error && <Alert kind="info">{signedOutBecause}</Alert>}
          {error && <Alert kind="danger">{error}</Alert>}
          <div className="ad-field">
            <label className="ad-label" htmlFor="ad-email">Email</label>
            <input id="ad-email" className="ad-input" type="email" autoComplete="username" value={email} onChange={e => setEmail(e.target.value)} required autoFocus />
          </div>
          <PasswordInput id="ad-pw" label="Password" value={password} onChange={setPassword} autoComplete="current-password" />
          <button className="ad-btn ad-btn--primary" type="submit" disabled={busy || !email || !password}><FiLock aria-hidden="true" />{busy ? 'Signing in…' : 'Continue'}</button>
          <p className="ad-auth__foot"><Link to="/forgot-password">Forgot your password?</Link> · <Link to="/">Back to the website</Link></p>
        </form>
      )}

      {stage === 'change_password' && (
        <form className="ad-form" onSubmit={onChangePw} noValidate>
          <div><h2>Choose your password</h2><p style={{ color: '#667085', fontSize: '0.88rem', margin: 0 }}>You signed in with a temporary password. Choose your own to continue.</p></div>
          {error && <Alert kind="danger">{error}{expired && <> <button type="button" className="ad-btn ad-btn--ghost ad-btn--sm" onClick={restart}>Sign in again</button></>}</Alert>}
          <PasswordInput id="ad-np" label="New password" value={newPw} onChange={setNewPw} autoComplete="new-password" />
          <PasswordInput id="ad-np2" label="Repeat the new password" value={newPw2} onChange={setNewPw2} autoComplete="new-password" />
          <p className="ad-hint">At least 10 characters, with letters and a number.</p>
          <button className="ad-btn ad-btn--primary" type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save and continue'}</button>
        </form>
      )}

      {stage === 'setup' && (
        <div className="ad-form">
          <div><h2>Set up two-factor sign-in</h2><p style={{ color: '#667085', fontSize: '0.88rem', margin: 0 }}>Required for every admin and staff account.</p></div>
          <Steps steps={['Scan', 'Confirm', 'Backup codes']} current={setupStep} />
          {error && <Alert kind="danger">{error}{expired && <> <button type="button" className="ad-btn ad-btn--ghost ad-btn--sm" onClick={restart}>Sign in again</button></>}</Alert>}
          {setupStep === 0 && (
            <>
              <p className="ad-hint" style={{ fontSize: '0.85rem' }}><FiSmartphone aria-hidden="true" /> Open an authenticator app (Google Authenticator, Microsoft Authenticator, Authy or 1Password), add an account and scan this code.</p>
              {setup ? <div className="ad-auth__qr"><img src={setup.qr} alt="QR code for your authenticator app" /></div> : <div className="ad-skel" style={{ width: 200, height: 200, margin: '0 auto' }} />}
              {setup && <details><summary className="ad-hint" style={{ cursor: 'pointer' }}>Can't scan? Enter this key instead</summary><div className="ad-secret" style={{ marginTop: 8 }}>{setup.secret}</div></details>}
              <button type="button" className="ad-btn ad-btn--primary" disabled={!setup} onClick={() => setSetupStep(1)}>I have added it</button>
            </>
          )}
          {setupStep === 1 && (
            <form className="ad-form" onSubmit={onSetupConfirm} noValidate>
              <p className="ad-hint" style={{ fontSize: '0.85rem' }}>Enter the 6-digit code your app shows for The Care Integrity Project.</p>
              <CodeInput value={code} onChange={setCode} />
              <label className="ad-check"><input type="checkbox" checked={trust} onChange={e => setTrust(e.target.checked)} />Trust this device for 30 days</label>
              <div className="ad-actions" style={{ justifyContent: 'space-between' }}>
                <button type="button" className="ad-btn ad-btn--outline" onClick={() => setSetupStep(0)}>Back</button>
                <button type="submit" className="ad-btn ad-btn--primary" disabled={busy || code.length !== 6}>{busy ? 'Checking…' : 'Confirm'}</button>
              </div>
            </form>
          )}
          {setupStep === 2 && codes && (
            <>
              <Alert kind="success"><strong>Two-factor sign-in is on.</strong> Save these backup codes. Each works once if you lose your phone. They are shown only now.</Alert>
              <div className="ad-codes">{codes.map(c => <code key={c}>{c}</code>)}</div>
              <div className="ad-actions">
                <button type="button" className="ad-btn ad-btn--outline ad-btn--sm" onClick={() => navigator.clipboard?.writeText(codesText)}><FiCopy aria-hidden="true" />Copy</button>
                <a className="ad-btn ad-btn--outline ad-btn--sm" href={`data:text/plain;charset=utf-8,${encodeURIComponent(codesText)}`} download="cip-admin-backup-codes.txt"><FiDownload aria-hidden="true" />Download</a>
              </div>
              <label className="ad-check"><input type="checkbox" checked={savedCodes} onChange={e => setSavedCodes(e.target.checked)} />I have saved my backup codes somewhere safe</label>
              <button type="button" className="ad-btn ad-btn--primary" disabled={!savedCodes} onClick={() => finish(pendingSession)}><FiCheckCircle aria-hidden="true" />Go to the dashboard</button>
            </>
          )}
        </div>
      )}

      {stage === 'code' && (
        <form className="ad-form" onSubmit={onCode} noValidate>
          <div><h2>Two-factor sign-in</h2><p style={{ color: '#667085', fontSize: '0.88rem', margin: 0 }}>{useBackup ? 'Enter one of your backup codes.' : 'Enter the 6-digit code from your authenticator app.'}</p></div>
          {error && <Alert kind="danger">{error}{expired && <> <button type="button" className="ad-btn ad-btn--ghost ad-btn--sm" onClick={restart}>Sign in again</button></>}</Alert>}
          {useBackup
            ? <input className="ad-input ad-mono" value={backup} onChange={e => setBackup(e.target.value)} placeholder="xxxx-xxxx" aria-label="Backup code" autoFocus autoComplete="off" />
            : <CodeInput value={code} onChange={setCode} />}
          <label className="ad-check"><input type="checkbox" checked={trust} onChange={e => setTrust(e.target.checked)} />Trust this device for 30 days</label>
          <button className="ad-btn ad-btn--primary" type="submit" disabled={busy || (useBackup ? backup.length < 8 : code.length !== 6)}><FiShield aria-hidden="true" />{busy ? 'Checking…' : 'Verify and sign in'}</button>
          <button type="button" className="ad-btn ad-btn--ghost" onClick={() => { setUseBackup(b => !b); setError('') }}><FiKey aria-hidden="true" />{useBackup ? 'Use the authenticator app instead' : 'Use a backup code instead'}</button>
          <p className="ad-auth__foot">Lost your phone and your backup codes? Ask a Super Admin to reset your two-factor sign-in.</p>
        </form>
      )}
    </Shell>
  )
}

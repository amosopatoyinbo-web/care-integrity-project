import { useState } from 'react'
import { FiEyeOff, FiEye, FiShield } from 'react-icons/fi'
import { caregiverApi, accountReviewApi } from '../../lib/api'
import { toast } from '../feedback/feedback'
import './AccountReview.css'

/**
 * ProfileVisibilityPanel
 *
 * Shown on the professional dashboard overview when the profile is private (isVisible=false)
 * OR when the professional has activated visibility and it is pending identity review.
 *
 * States this panel handles:
 *   1. Profile is private, no pending review  → show "Make My Profile Visible" CTA
 *   2. Backend returns requiresIdentity: true  → identity panel (AccountStatusPanel) takes over
 *   3. Profile is visible and approved         → show "Profile is live" status with withdraw option
 *
 * Props:
 *   profile     — the professional's profile object (must have isVisible, accountReview)
 *   onRefresh   — callback to reload the profile after a visibility change
 */
export default function ProfileVisibilityPanel({ profile, onRefresh }) {
  const [busy, setBusy] = useState(false)

  if (!profile) return null

  const isVisible = !!profile.isVisible
  const reviewState = profile.accountReview?.state
  // If currently in an identity review flow, AccountStatusPanel handles it — don't double-render
  const inReview = ['pending', 'submitted', 'changes_requested'].includes(reviewState)
  if (inReview) return null

  async function activate() {
    setBusy(true)
    try {
      const res = await caregiverApi.setVisibility(true)
      if (res.requiresIdentity) {
        // Backend set state to pending — AccountStatusPanel will now render
        // Reload profile so the state change is picked up
        toast.info('Upload your government-issued photo ID to complete identity confirmation.')
        await onRefresh?.()
      } else if (res.isVisible) {
        toast.success('Your profile is now visible to approved employers.')
        await onRefresh?.()
      }
    } catch (err) {
      toast.error(err.message || 'Could not update profile visibility.')
    } finally {
      setBusy(false)
    }
  }

  async function withdraw() {
    setBusy(true)
    try {
      await caregiverApi.setVisibility(false)
      toast.success('Your profile is now private.')
      await onRefresh?.()
    } catch (err) {
      toast.error(err.message || 'Could not update profile visibility.')
    } finally {
      setBusy(false)
    }
  }

  // Profile is visible and approved
  if (isVisible && reviewState === 'approved') {
    return (
      <section className="acr-panel acr-panel--approved pv-panel" aria-label="Profile visibility">
        <div className="acr-panel__head">
          <FiEye className="acr-panel__icon" aria-hidden="true" style={{ color: 'var(--integrity-green, #2EAF8F)' }} />
          <div>
            <h2 className="acr-panel__title" style={{ color: 'var(--integrity-green, #2EAF8F)' }}>Your profile is visible to approved employers</h2>
            <p className="acr-panel__text">
              Approved employers with active network access can find your profile in search and view it directly.
              You can make it private again at any time.
            </p>
          </div>
        </div>
        <div className="acr-actions">
          <button
            type="button"
            className="btn btn-blue-outline btn-sm"
            disabled={busy}
            onClick={withdraw}
          >
            <FiEyeOff aria-hidden="true" style={{ marginRight: 6 }} />
            {busy ? 'Updating…' : 'Make my profile private'}
          </button>
        </div>
      </section>
    )
  }

  // Profile is visible but no approved state yet (identity previously approved, re-activated)
  if (isVisible) {
    return (
      <section className="acr-panel acr-panel--approved pv-panel" aria-label="Profile visibility">
        <div className="acr-panel__head">
          <FiEye className="acr-panel__icon" aria-hidden="true" style={{ color: 'var(--integrity-green, #2EAF8F)' }} />
          <div>
            <h2 className="acr-panel__title" style={{ color: 'var(--integrity-green, #2EAF8F)' }}>Your profile is visible to approved employers</h2>
            <p className="acr-panel__text">Approved employers with active network access can find and view your profile.</p>
          </div>
        </div>
        <div className="acr-actions">
          <button type="button" className="btn btn-blue-outline btn-sm" disabled={busy} onClick={withdraw}>
            <FiEyeOff aria-hidden="true" style={{ marginRight: 6 }} />
            {busy ? 'Updating…' : 'Make my profile private'}
          </button>
        </div>
      </section>
    )
  }

  // Default: profile is private, no review in progress — show the CTA
  return (
    <section className="acr-panel pv-panel" aria-label="Profile visibility">
      <div className="acr-panel__head">
        <FiShield className="acr-panel__icon" aria-hidden="true" />
        <div>
          <h2 className="acr-panel__title">Make Your Profile Visible to Employers</h2>
          <p className="acr-panel__text">
            Your profile is currently <strong>private</strong>. You can complete, edit and save your
            profile at any time. When you&apos;re ready to connect with employers, submit your
            government-issued photo ID for identity confirmation.
          </p>
          <p className="acr-panel__text" style={{ marginTop: 8 }}>
            Once your identity is confirmed and you have chosen to share your profile, it will become
            visible to approved employers with active network access.
          </p>
        </div>
      </div>
      <div className="acr-actions">
        <button
          type="button"
          className="btn btn-green"
          disabled={busy}
          onClick={activate}
        >
          {busy ? 'Please wait…' : 'Make My Profile Visible'}
        </button>
      </div>
    </section>
  )
}

import { useState, useRef, useEffect } from 'react'
import { FiChevronDown, FiChevronUp } from 'react-icons/fi'
import { caregiverApi } from '../../lib/api'
import { toast } from '../feedback/feedback'
import './AccountReview.css'

/**
 * ProfileVisibilityPanel
 *
 * Compact collapsed banner on the professional dashboard overview.
 * Shows a single-line summary with an expand toggle.
 * Expanded state shows the full description and the "Make My Profile Visible" button.
 * Clicking the button calls the backend — if identity is needed, refreshes so
 * AccountStatusPanel (ID upload) appears. If already approved, activates immediately.
 */
export default function ProfileVisibilityPanel({ profile, onRefresh }) {
  const [expanded, setExpanded] = useState(false)
  const [busy, setBusy] = useState(false)
  const mountedRef = useRef(true)

  useEffect(() => {
    mountedRef.current = true
    return () => { mountedRef.current = false }
  }, [])

  if (!profile) return null

  const isVisible = !!profile.isVisible
  const reviewState = profile.accountReview?.state
  const inReview = ['pending', 'submitted', 'changes_requested'].includes(reviewState)

  // If the account is currently in an identity review flow, AccountStatusPanel handles it
  if (inReview) return null

  async function activate() {
    setBusy(true)
    try {
      const res = await caregiverApi.setVisibility(true)
      if (res.requiresIdentity) {
        // Do NOT collapse the panel before the refresh completes — avoids a gap where
        // neither this panel nor AccountStatusPanel is visible.
        await onRefresh?.()
        // After refresh the parent re-renders: if inReview becomes true this component
        // unmounts naturally. Only show the guidance toast if we are still mounted.
        if (mountedRef.current) {
          toast.info('Please scroll up — your identity confirmation section is now ready.')
        }
      } else if (res.isVisible) {
        toast.success('Your profile is now visible to approved employers.')
        await onRefresh?.()
      }
    } catch (err) {
      toast.error(err.message || 'Could not update profile visibility.')
    } finally {
      if (mountedRef.current) setBusy(false)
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

  // ── Profile is visible ────────────────────────────────────────────────────
  if (isVisible) {
    return (
      <div className="pv-banner pv-banner--visible" role="status">
        <div className="pv-banner__row">
          <span className="pv-banner__label pv-banner__label--green">
            ● Profile is visible to approved employers
          </span>
          <div className="pv-banner__actions">
            <button type="button" className="pv-banner__link" disabled={busy} onClick={withdraw}>
              {busy ? 'Updating…' : 'Make private'}
            </button>
            <button
              type="button"
              className="pv-banner__toggle"
              aria-expanded={expanded}
              onClick={() => setExpanded(e => !e)}
            >
              {expanded ? <FiChevronUp size={14} /> : <FiChevronDown size={14} />}
            </button>
          </div>
        </div>
        {expanded && (
          <div className="pv-banner__detail">
            <p>Approved employers with active network access can find and view your profile in search and by direct link. You can make it private again at any time using the link above.</p>
          </div>
        )}
      </div>
    )
  }

  // ── Profile is private ────────────────────────────────────────────────────
  return (
    <div className="pv-banner pv-banner--private" role="status">
      <div className="pv-banner__row">
        <span className="pv-banner__label">
          ● Your profile is private
        </span>
        <div className="pv-banner__actions">
          <button
            type="button"
            className="btn btn-green btn-sm pv-banner__cta"
            disabled={busy}
            onClick={activate}
          >
            {busy ? 'Please wait…' : 'Make My Profile Visible'}
          </button>
          {busy && <span className="pv-banner__hint" style={{ fontSize: '0.8rem', color: 'var(--charcoal-light)', marginLeft: 8 }}>Setting up identity confirmation…</span>}
          <button
            type="button"
            className="pv-banner__toggle"
            aria-expanded={expanded}
            aria-label={expanded ? 'Show less' : 'Learn more'}
            onClick={() => setExpanded(e => !e)}
          >
            {expanded ? <FiChevronUp size={14} /> : <FiChevronDown size={14} />}
          </button>
        </div>
      </div>
      {expanded && (
        <div className="pv-banner__detail">
          <p>
            <strong>Make Your Profile Visible to Employers</strong>
          </p>
          <p>
            Your profile is currently private. You can complete, edit and save your profile at any time.
            When you&apos;re ready to connect with employers, click &ldquo;Make My Profile Visible&rdquo; above.
            You will be asked to submit your government-issued photo ID for identity confirmation.
            Once your identity is confirmed, your profile will become visible to approved employers with active network access.
          </p>
        </div>
      )}
    </div>
  )
}

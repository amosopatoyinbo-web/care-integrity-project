import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { agencyApi, uploadApi } from '../../lib/api'
import ProfileAvatar from '../../components/ProfileAvatar'
import SubNav from '../../components/SubNav'
import './AgencyOnboarding.css'
import '../../components/PhotoUpload.css'
import useScrollToHash from '../../components/profileCompletion/useScrollToHash'
import { listOptionsWith } from '../../constants/choiceLists'

export default function AgencyProfileEdit() {
  const navigate = useNavigate()
  const [loading, setLoading] = useState(true)
  useScrollToHash(!loading)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)

  const [profile, setProfile] = useState({
    name: '',
    orgType: '',
    location: '',
    serviceArea: '',
    website: '',
    yearEstablished: '',
    size: '',
    description: '',
    logoUrl: '',
    careTypes: [],
    serviceAreas: [],
    settings: [],
    focus: [],
  })

  const [logoFile, setLogoFile] = useState(null)
  const [logoPreview, setLogoPreview] = useState('')
  const [uploadedUrl, setUploadedUrl] = useState('')
  const [logoStatus, setLogoStatus] = useState('') // '' | 'uploading' | 'saved'
  const [websiteError, setWebsiteError] = useState('')

  // Load existing profile
  useEffect(() => {
    const loadProfile = async () => {
      try {
        const data = await agencyApi.getMe()
        setProfile(data)
        setLogoPreview(data.logoUrl || '')
        setLoading(false)
      } catch (err) {
        if (err.status === 404) {
          navigate('/agency/register', { replace: true })
        } else {
          setError('Failed to load profile. Please try again.')
          setLoading(false)
        }
      }
    }
    loadProfile()
  }, [navigate])

  /* Autosave: upload the logo and save it to the profile as soon as it is chosen. */
  async function handleLogoSelect(e) {
    const input = e.target
    const file = input.files?.[0]
    input.value = '' // allow choosing the same file again
    if (!file) return
    if (!file.type.startsWith('image/')) {
      setError('Please select an image file.')
      return
    }
    const previous = profile.logoUrl || ''
    setError('')
    setLogoStatus('uploading')
    setLogoPreview(URL.createObjectURL(file))
    try {
      const { url } = await uploadApi.logo(file)
      const updated = await agencyApi.updateMe({ logoUrl: url })
      const saved = updated?.logoUrl || url
      setProfile(prev => ({ ...prev, logoUrl: saved }))
      setLogoPreview(saved)
      setUploadedUrl(saved)
      setLogoFile(null)
      setLogoStatus('saved')
    } catch (uploadErr) {
      console.error('[AgencyProfileEdit] Logo autosave failed:', { error: uploadErr.message, status: uploadErr.status })
      let msg = 'Could not save your logo. Please try again.'
      if (uploadErr.status === 413 || /size|large/i.test(uploadErr.message || '')) msg = 'Logo file is too large. Maximum size is 10MB.'
      else if (uploadErr.status === 400 || /type|format|invalid/i.test(uploadErr.message || '')) msg = 'Invalid file type. Please upload JPG, PNG, or WEBP.'
      else if (uploadErr.status === 0 || /network|connection/i.test(uploadErr.message || '')) msg = 'Upload failed. Please check your connection and try again.'
      setError(msg)
      setLogoPreview(previous)
      setLogoStatus('')
    }
  }

  // Normalize a website value: prepend https:// if the user omitted the scheme.
  function normalizeWebsite(value) {
    const trimmed = value.trim()
    if (!trimmed) return trimmed
    if (/^https?:\/\//i.test(trimmed)) return trimmed
    return 'https://' + trimmed
  }

  // Returns an error string if the URL is invalid, or '' if it is fine.
  function validateWebsite(value) {
    if (!value) return '' // optional field
    try {
      const url = new URL(value)
      if (url.protocol !== 'https:' && url.protocol !== 'http:') {
        return 'Please enter a valid website address (e.g. https://yourwebsite.com).'
      }
      return ''
    } catch {
      return 'Please enter a valid website address (e.g. https://yourwebsite.com).'
    }
  }

  function handleWebsiteBlur() {
    const normalized = normalizeWebsite(profile.website)
    if (normalized !== profile.website) {
      setProfile(prev => ({ ...prev, website: normalized }))
    }
    setWebsiteError(validateWebsite(normalized))
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setSaving(true)
    setError('')
    setSuccess(false)

    // Normalize and validate the website before submitting
    const normalizedWebsite = normalizeWebsite(profile.website)
    const wsError = validateWebsite(normalizedWebsite)
    if (wsError) {
      setWebsiteError(wsError)
      setSaving(false)
      // Scroll the website field into view
      document.getElementById('sec-website')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      return
    }
    // Apply normalized value so the API receives a full URL
    const submittedProfile = { ...profile, website: normalizedWebsite }

    try {
      // Upload new logo if provided
      let logoUrl = profile.logoUrl
      if (logoFile) {
        try {
          const { url } = await uploadApi.logo(logoFile)
          logoUrl = url
          
          // ?? KEY FIX: Update preview with R2 URL immediately (replaces blob URL)
          setLogoPreview(url)
          setUploadedUrl(url)
        } catch (uploadErr) {
          // Classify and display user-friendly error messages based on error type
          let errorMessage = 'Failed to upload logo. Please try again.'
          
          // Check for specific error types
          if (uploadErr.status === 413 || uploadErr.message?.toLowerCase().includes('size') || uploadErr.message?.toLowerCase().includes('large')) {
            errorMessage = 'Logo file is too large. Maximum size is 10MB.'
          } else if (uploadErr.status === 400 || uploadErr.message?.toLowerCase().includes('type') || uploadErr.message?.toLowerCase().includes('format') || uploadErr.message?.toLowerCase().includes('invalid')) {
            errorMessage = 'Invalid file type. Please upload JPG, PNG, or WEBP.'
          } else if (uploadErr.message?.toLowerCase().includes('network') || uploadErr.message?.toLowerCase().includes('connection') || uploadErr.name === 'NetworkError') {
            errorMessage = 'Failed to upload logo. Please check your connection and try again.'
          }
          
          // Log error with context for debugging
          console.error('[AgencyProfileEdit] Logo upload failed:', {
            agencyId: profile._id,
            operation: 'logo_upload',
            fileName: logoFile.name,
            fileSize: logoFile.size,
            fileType: logoFile.type,
            error: uploadErr.message || uploadErr,
            status: uploadErr.status
          })
          
          setError(errorMessage)
          setSaving(false)
          return
        }
      }

      // Update profile
      const updatedProfile = await agencyApi.updateMe({
        name: submittedProfile.name,
        orgType: submittedProfile.orgType,
        location: submittedProfile.location,
        zipCode: submittedProfile.zipCode ?? undefined,
        serviceArea: submittedProfile.serviceArea,
        website: submittedProfile.website,
        yearEstablished: submittedProfile.yearEstablished,
        size: submittedProfile.size,
        description: submittedProfile.description,
        logoUrl,
        careTypes: submittedProfile.careTypes,
        serviceAreas: submittedProfile.serviceAreas,
        settings: submittedProfile.settings,
        focus: submittedProfile.focus,
      })

      // ?? KEY FIX: Update local state with server response
      setProfile(updatedProfile)

      setSuccess(true)
      setTimeout(() => navigate('/agency/dashboard', { state: { updatedProfile: updatedProfile } }), 1500)
    } catch (err) {
      console.error('[AgencyProfileEdit] Profile update failed:', {
        agencyId: profile._id,
        operation: 'profile_update',
        error: err.message || err
      })
      setError(err.message || 'Failed to update profile. Please try again.')
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="ob-page">
        <div className="ob-page__content">
          <p style={{ textAlign: 'center', padding: '40px' }}>Loading profile...</p>
        </div>
      </div>
    )
  }

  /* Phase 5c: the same lists as registration (Admin → Categories & Choice Lists). They used to differ, so
     choices made at registration were never ticked here. Values already on the profile are always shown. */
  const careTypeOptions = listOptionsWith('employer', 'careTypes', profile.careTypes)
  const areaOptions = listOptionsWith('employer', 'serviceAreas', profile.serviceAreas)
  const settingOptions = listOptionsWith('employer', 'settings', profile.settings)
  const focusOptions = listOptionsWith('employer', 'focus', profile.focus)
  const orgTypeOptions = listOptionsWith('employer', 'orgTypes', profile.orgType)
  const sizeOptions = listOptionsWith('employer', 'sizes', profile.size)
  const toggle = (field, value, on) => setProfile(p => ({ ...p, [field]: on ? [...(p[field] || []), value] : (p[field] || []).filter(v => v !== value) }))

  return (
    <div className="ob-page">
      <div className="ob-page__content">
        <header className="ob-page__header">
          <img src="/Main Logo.png" alt="The Care Integrity Project" className="ob-page__logo" />
          <SubNav />
          <h1 className="ob-page__heading">Edit Agency Profile</h1>
          <p className="ob-page__sub">Update your organization's information.</p>
        </header>

        {error && <div className="ob-page__error" role="alert">{error}</div>}
        {success && <div className="ob-page__success" role="alert">✓ Profile updated successfully! Redirecting...</div>}

        <form className="ob-page__form" onSubmit={handleSubmit}>
          
          {/* Logo */}
          <div id="sec-logo" className="ob-field">
            <label className="ob-label">Organization Logo</label>
            <div className="ob-logo-upload">
              <div className="cp-photo-circle">
                <ProfileAvatar
                  key={logoPreview || 'none'}
                  photoUrl={logoPreview}
                  fullName={profile?.name}
                  size="large"
                  alt="Agency logo preview"
                />
              </div>
              <div className="cp-photo-actions">
                <label className={`btn btn-blue-outline btn-sm cp-photo-btn${logoStatus === 'uploading' ? ' is-busy' : ''}`} aria-disabled={logoStatus === 'uploading'}>
                  {logoStatus === 'uploading' ? 'Uploading…' : profile.logoUrl ? 'Change Logo' : 'Upload Logo'}
                  <input type="file" accept="image/*" onChange={handleLogoSelect} disabled={logoStatus === 'uploading'} hidden />
                </label>
                <p className="cp-photo-hint" role="status" aria-live="polite">
                  {logoStatus === 'uploading' ? 'Uploading and saving your logo…'
                    : logoStatus === 'saved' ? '✓ Logo saved'
                    : 'JPG, PNG or WEBP. Saved automatically when you choose a logo.'}
                </p>
              </div>
            </div>
          </div>

          {/* Organization Name */}
          <div id="sec-details" className="ob-field">
            <label className="ob-label">Organization Name *</label>
            <input
              type="text"
              className="ob-input"
              value={profile.name}
              onChange={e => setProfile({ ...profile, name: e.target.value })}
              required
            />
          </div>

          {/* Organization Type */}
          <div className="ob-field">
            <label className="ob-label">Organization Type *</label>
            <select
              className="ob-input"
              value={profile.orgType}
              onChange={e => setProfile({ ...profile, orgType: e.target.value })}
              required
            >
              <option value="">Select type...</option>
              {orgTypeOptions.map(o => <option key={o} value={o}>{o}</option>)}
            </select>
          </div>

          {/* Location */}
          <div className="ob-field">
            <label className="ob-label">Primary Location *</label>
            <input
              type="text"
              className="ob-input"
              value={profile.location}
              onChange={e => setProfile({ ...profile, location: e.target.value })}
              placeholder="e.g., Seattle, WA"
              required
            />
          </div>
          {/* ZIP code (distance search centre) */}
          <div className="ob-field">
            <label className="ob-label" htmlFor="zipCode">ZIP Code</label>
            <input
              id="zipCode"
              type="text"
              inputMode="numeric"
              className="ob-input"
              value={profile.zipCode || ''}
              onChange={e => setProfile({ ...profile, zipCode: e.target.value.replace(/\D/g, '').slice(0, 5) })}
              placeholder="e.g., 40202"
            />
            <p className="ob-hint">Your main office ZIP. Used as the starting point when you search for professionals by distance.</p>
          </div>

          {/* Service Area */}
          <div className="ob-field">
            <label className="ob-label">Service Area *</label>
            <input
              type="text"
              className="ob-input"
              value={profile.serviceArea}
              onChange={e => setProfile({ ...profile, serviceArea: e.target.value })}
              placeholder="e.g., King County and surrounding areas"
              required
            />
          </div>

          {/* Website */}
          <div id="sec-website" className="ob-field">
            <label className="ob-label" htmlFor="website">Website</label>
            <input
              id="website"
              type="text"
              className={`ob-input${websiteError ? ' ob-input--error' : ''}`}
              value={profile.website}
              onChange={e => {
                setProfile({ ...profile, website: e.target.value })
                if (websiteError) setWebsiteError('')
              }}
              onBlur={handleWebsiteBlur}
              placeholder="https://yourwebsite.com"
              autoComplete="url"
              inputMode="url"
            />
            {websiteError && (
              <p className="ob-field-error" role="alert" aria-live="polite">{websiteError}</p>
            )}
          </div>

          {/* Year Established */}
          <div className="ob-field">
            <label className="ob-label">Year Established</label>
            <input
              type="text"
              className="ob-input"
              value={profile.yearEstablished}
              onChange={e => setProfile({ ...profile, yearEstablished: e.target.value })}
              placeholder="e.g., 2015"
            />
          </div>

          {/* Size */}
          <div className="ob-field">
            <label className="ob-label">Organization Size</label>
            <select
              className="ob-input"
              value={profile.size}
              onChange={e => setProfile({ ...profile, size: e.target.value })}
            >
              <option value="">Select size...</option>
              {sizeOptions.map(o => <option key={o} value={o}>{o}</option>)}
            </select>
          </div>

          {/* Description */}
          <div id="sec-description" className="ob-field">
            <label className="ob-label">Organization Description</label>
            <textarea
              className="ob-textarea"
              rows={4}
              value={profile.description}
              onChange={e => setProfile({ ...profile, description: e.target.value })}
              placeholder="Tell professionals about your organization, values, and what makes you unique..."
            />
          </div>

          {/* Care Types */}
          <div id="sec-caretypes" className="ob-field">
            <label className="ob-label">Care Types You Specialize In</label>
            <div className="ob-chips">
              {careTypeOptions.map(type => (
                <label key={type} className="ob-chip">
                  <input
                    type="checkbox"
                    checked={(profile.careTypes || []).includes(type)}
                    onChange={e => toggle('careTypes', type, e.target.checked)}
                  />
                  {type}
                </label>
              ))}
            </div>
          </div>

          {/* Service Areas (Phase 5c: chosen at registration, now editable here too) */}
          <div className="ob-field">
            <label className="ob-label">Service Areas</label>
            <div className="ob-chips">
              {areaOptions.map(area => (
                <label key={area} className="ob-chip">
                  <input
                    type="checkbox"
                    checked={(profile.serviceAreas || []).includes(area)}
                    onChange={e => toggle('serviceAreas', area, e.target.checked)}
                  />
                  {area}
                </label>
              ))}
            </div>
          </div>

          {/* Settings */}
          <div className="ob-field">
            <label className="ob-label">Care Settings</label>
            <div className="ob-chips">
              {settingOptions.map(setting => (
                <label key={setting} className="ob-chip">
                  <input
                    type="checkbox"
                    checked={(profile.settings || []).includes(setting)}
                    onChange={e => toggle('settings', setting, e.target.checked)}
                  />
                  {setting}
                </label>
              ))}
            </div>
          </div>

          {/* Professional Focus */}
          <div className="ob-field">
            <label className="ob-label">Professional Focus</label>
            <div className="ob-chips">
              {focusOptions.map(focus => (
                <label key={focus} className="ob-chip">
                  <input
                    type="checkbox"
                    checked={(profile.focus || []).includes(focus)}
                    onChange={e => toggle('focus', focus, e.target.checked)}
                  />
                  {focus}
                </label>
              ))}
            </div>
          </div>

          {/* Submit */}
          <div className="ob-actions">
            <button type="button" className="btn btn-outline" onClick={() => navigate('/agency/dashboard')}>
              Cancel
            </button>
            <button type="submit" className="btn btn-blue" disabled={saving}>
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

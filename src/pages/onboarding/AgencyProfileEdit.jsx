import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { agencyApi, uploadApi } from '../../lib/api'
import ProfileAvatar from '../../components/ProfileAvatar'
import SubNav from '../../components/SubNav'
import './AgencyOnboarding.css'
import '../../components/PhotoUpload.css'
import useScrollToHash from '../../components/profileCompletion/useScrollToHash'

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

  async function handleSubmit(e) {
    e.preventDefault()
    setSaving(true)
    setError('')
    setSuccess(false)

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
        name: profile.name,
        orgType: profile.orgType,
        location: profile.location,
        zipCode: profile.zipCode ?? undefined,
        serviceArea: profile.serviceArea,
        website: profile.website,
        yearEstablished: profile.yearEstablished,
        size: profile.size,
        description: profile.description,
        logoUrl,
        careTypes: profile.careTypes,
        serviceAreas: profile.serviceAreas,
        settings: profile.settings,
        focus: profile.focus,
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

  const careTypeOptions = [
    'Elder Care', 'Dementia/Alzheimer\'s', 'Post-Surgery', 'Chronic Illness',
    'Palliative', 'End-of-Life', 'Respite Care', 'Live-In', 'Companionship'
  ]

  const settingOptions = [
    'Private Home', 'Assisted Living', 'Memory Care', 'Nursing Home',
    'Hospital', 'Hospice', 'Adult Day Center'
  ]

  const focusOptions = [
    'Quality Over Quantity', 'Caregiver Support', 'Training & Development',
    'Fair Compensation', 'Work-Life Balance', 'Recognition Programs'
  ]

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
              <option value="Home Care Agency">Home Care Agency</option>
              <option value="Staffing Agency">Staffing Agency</option>
              <option value="Assisted Living Facility">Assisted Living Facility</option>
              <option value="Memory Care Facility">Memory Care Facility</option>
              <option value="Nursing Home">Nursing Home</option>
              <option value="Hospice">Hospice</option>
              <option value="Adult Day Center">Adult Day Center</option>
              <option value="Other">Other</option>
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
            <label className="ob-label">Website</label>
            <input
              type="url"
              className="ob-input"
              value={profile.website}
              onChange={e => setProfile({ ...profile, website: e.target.value })}
              placeholder="https://yourwebsite.com"
            />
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
              <option value="1-10">1-10 professionals</option>
              <option value="11-50">11-50 professionals</option>
              <option value="51-200">51-200 professionals</option>
              <option value="201-500">201-500 professionals</option>
              <option value="501+">501+ professionals</option>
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
                    checked={profile.careTypes.includes(type)}
                    onChange={e => {
                      if (e.target.checked) {
                        setProfile({ ...profile, careTypes: [...profile.careTypes, type] })
                      } else {
                        setProfile({ ...profile, careTypes: profile.careTypes.filter(t => t !== type) })
                      }
                    }}
                  />
                  {type}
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
                    checked={profile.settings.includes(setting)}
                    onChange={e => {
                      if (e.target.checked) {
                        setProfile({ ...profile, settings: [...profile.settings, setting] })
                      } else {
                        setProfile({ ...profile, settings: profile.settings.filter(s => s !== setting) })
                      }
                    }}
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
                    checked={profile.focus.includes(focus)}
                    onChange={e => {
                      if (e.target.checked) {
                        setProfile({ ...profile, focus: [...profile.focus, focus] })
                      } else {
                        setProfile({ ...profile, focus: profile.focus.filter(f => f !== focus) })
                      }
                    }}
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

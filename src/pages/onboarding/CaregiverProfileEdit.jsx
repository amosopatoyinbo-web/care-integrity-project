import { useState, useEffect } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { caregiverApi, uploadApi, auth } from '../../lib/api'
import { TRAVEL_DISTANCES, KENTUCKY_COUNTIES } from '../../constants/locations'
import { EMPLOYMENT_STATUS_OPTIONS, US_STATES, PREFERRED_EMPLOYMENT_TYPE_OPTIONS, PREFERRED_SHIFT_OPTIONS } from '../../constants/professionalCategories'
import { CATEGORIES, canonicalRole, getCategory, groupedCategories, categoryLabel, CATEGORY_FIELDS, optionsFor, incompatibleSelections, pruneSelections } from '../../constants/categories'
import ProfileAvatar from '../../components/ProfileAvatar'
import SubNav from '../../components/SubNav'
import { homePath } from '../../lib/navTrail'
import './CaregiverProfile.css'
import '../../components/PhotoUpload.css'
import useScrollToHash from '../../components/profileCompletion/useScrollToHash'
import { confirmDialog } from '../../components/feedback/feedback'

export default function CaregiverProfileEdit() {
  const navigate = useNavigate()
  const [loading, setLoading] = useState(true)
  useScrollToHash(!loading)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)

  const [profile, setProfile] = useState({
    fullName: '',
    role: '',
    employmentStatus: 'open_to_opportunities',
    licenseNumber: '',
    licensingState: '',
    licenseExpiry: '',
    serviceArea: '',
    yearsExp: '',
    bio: '',
    carePhilosophy: '',
    photoUrl: '',
    careTypes: [],
    careSettings: [],
    skills: [],
    careExperience: [],
    standards: [],
    preferredEmploymentTypes: [],
    preferredShifts: [],
    travelDistance: 'up-to-20',
    workAreas: [],
  })

  const [photoFile, setPhotoFile] = useState(null)
  const [photoPreview, setPhotoPreview] = useState('')
  const [uploadedUrl, setUploadedUrl] = useState('')
  const [photoStatus, setPhotoStatus] = useState('') // '' | 'uploading' | 'saved'

  // Load existing profile
  useEffect(() => {
    const loadProfile = async () => {
      try {
        const data = await caregiverApi.getMe()
        // Older role names (e.g. 'Certified Nursing Assistant (CNA)') map to today's category value.
        setProfile({ ...data, role: canonicalRole(data.role), preferredEmploymentTypes: data.preferredEmploymentTypes || [], preferredShifts: data.preferredShifts || [] })
        setPhotoPreview(data.photoUrl || '')
        setLoading(false)
      } catch (err) {
        if (err.status === 404) {
          navigate('/caregiver/register', { replace: true })
        } else {
          setError('Failed to load profile. Please try again.')
          setLoading(false)
        }
      }
    }
    loadProfile()
  }, [navigate])

  /* Autosave: upload the photo and save it to the profile as soon as it is chosen. */
  async function handlePhotoSelect(e) {
    const input = e.target
    const file = input.files?.[0]
    input.value = '' // allow choosing the same file again
    if (!file) return
    if (!file.type.startsWith('image/')) {
      setError('Please select an image file.')
      return
    }
    const previous = profile.photoUrl || ''
    setError('')
    setPhotoStatus('uploading')
    setPhotoPreview(URL.createObjectURL(file))
    try {
      const { url } = await uploadApi.avatar(file)
      const updated = await caregiverApi.updateMe({ photoUrl: url })
      const saved = updated?.photoUrl || url
      setProfile(prev => ({ ...prev, photoUrl: saved }))
      setPhotoPreview(saved)
      setUploadedUrl(saved)
      setPhotoFile(null)
      setPhotoStatus('saved')
    } catch (uploadErr) {
      console.error('[CaregiverProfileEdit] Photo autosave failed:', { error: uploadErr.message, status: uploadErr.status })
      let msg = 'Could not save your photo. Please try again.'
      if (uploadErr.status === 413 || /size|large/i.test(uploadErr.message || '')) msg = 'Image file is too large. Maximum size is 10MB.'
      else if (uploadErr.status === 400 || /type|format/i.test(uploadErr.message || '')) msg = 'Invalid file type. Please upload JPG, PNG, or WEBP.'
      else if (uploadErr.status === 0 || /network|connection/i.test(uploadErr.message || '')) msg = 'Upload failed. Please check your connection and try again.'
      setError(msg)
      setPhotoPreview(previous)
      setPhotoStatus('')
    }
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setSaving(true)
    setError('')
    setSuccess(false)

    try {
      // Upload new photo if provided
      let photoUrl = profile.photoUrl
      if (photoFile) {
        try {
          const { url } = await uploadApi.avatar(photoFile)
          photoUrl = url
          
          // 🔥 KEY FIX: Update preview with R2 URL immediately (replaces blob URL)
          setPhotoPreview(url)
          setUploadedUrl(url)
        } catch (uploadErr) {
          // Log error with context for debugging
          console.error('[CaregiverProfileEdit] Image upload failed:', {
            userId: auth.getUser()?.id,
            operation: 'avatar_upload',
            fileName: photoFile.name,
            fileSize: photoFile.size,
            fileType: photoFile.type,
            error: uploadErr.message,
            status: uploadErr.status
          })

          // Classify and display user-friendly error messages
          let errorMessage = 'Failed to upload image. Please try again.'
          
          if (uploadErr.status === 413 || uploadErr.message?.toLowerCase().includes('size') || uploadErr.message?.toLowerCase().includes('large')) {
            errorMessage = 'Image file is too large. Maximum size is 10MB.'
          } else if (uploadErr.status === 400 || uploadErr.message?.toLowerCase().includes('type') || uploadErr.message?.toLowerCase().includes('format')) {
            errorMessage = 'Invalid file type. Please upload JPG, PNG, or WEBP.'
          } else if (uploadErr.status === 0 || uploadErr.message?.toLowerCase().includes('network') || uploadErr.message?.toLowerCase().includes('connection')) {
            errorMessage = 'Failed to upload image. Please check your connection and try again.'
          } else if (uploadErr.status === 408 || uploadErr.message?.toLowerCase().includes('timeout')) {
            errorMessage = 'Upload timed out. Please try again.'
          }
          
          setError(errorMessage)
          setSaving(false)
          return
        }
      }

      // Update profile
      const updatedProfile = await caregiverApi.updateMe({
        fullName: profile.fullName,
        role: profile.role,
        employmentStatus: profile.employmentStatus,
        licenseNumber: profile.licenseNumber || undefined,
        licensingState: profile.licensingState || undefined,
        licenseExpiry: profile.licenseExpiry || undefined,
        serviceArea: profile.serviceArea,
        zipCode: profile.zipCode ?? undefined,
        yearsExp: profile.yearsExp,
        bio: profile.bio,
        carePhilosophy: profile.carePhilosophy,
        photoUrl,
        careExperience: profile.careExperience || [],
        careTypes: profile.careTypes,
        careSettings: profile.careSettings,
        skills: profile.skills,
        standards: profile.standards,
        preferredEmploymentTypes: profile.preferredEmploymentTypes || [],
        preferredShifts: profile.preferredShifts || [],
        travelDistance: profile.travelDistance,
        workAreas: profile.workAreas,
      })

      // 🔥 KEY FIX: Update local state with server response
      setProfile(updatedProfile)

      setSuccess(true)
      setTimeout(() => navigate('/caregiver/dashboard', { state: { updatedProfile: updatedProfile } }), 1500)
    } catch (err) {
      // Log profile update error with context
      console.error('[CaregiverProfileEdit] Profile update failed:', {
        userId: auth.getUser()?.id,
        operation: 'profile_update',
        error: err.message,
        status: err.status
      })
      
      setError(err.message || 'Failed to update profile. Please try again.')
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="cp-page">
        <div className="cp-container">
          <p style={{ textAlign: 'center', padding: '40px' }}>Loading profile...</p>
        </div>
      </div>
    )
  }

  /* Changing category: remove experience/settings/services/skills that don't apply (after confirming). */
  async function handleRoleChange(newRole) {
    const removed = Object.values(incompatibleSelections(newRole, profile)).flat()
    if (removed.length && !(await confirmDialog({
      title: `Switch to ${categoryLabel(newRole)}?`,
      message: `This will remove ${removed.length} selection${removed.length === 1 ? '' : 's'} that don't apply to this role:\n\n${removed.slice(0, 8).join(', ')}${removed.length > 8 ? ', …' : ''}`,
      confirmText: 'Switch category',
    }))) return
    setProfile(prev => ({
      ...prev,
      role: newRole,
      ...(removed.length ? pruneSelections(newRole, prev) : {}),
      ...(getCategory(newRole).credential ? {} : { licenseNumber: '', licensingState: '', licenseExpiry: '' }),
    }))
  }

  const standardOptions = [
    'Respect Dignity & Autonomy',
    'Person-Centered Care',
    'Clear Communication',
    'Reliable & Accountable',
    'Safety First',
    'Cultural Sensitivity',
    'Professional Boundaries',
    'Collaborate with Families',
    'Lifelong Learning',
    'Self-Care & Wellbeing'
  ]

  return (
    <div className="cp-page">
      <div className="cp-topbar">
        <Link to={homePath()} className="cp-topbar__logo"><img src="/Main Logo.png" alt="The Care Integrity Project" /></Link>
      </div>
      <SubNav />
      <div className="cp-container">
        <header className="cp-header">
          <h1 className="cp-heading">Edit Your Profile</h1>
          <p className="cp-sub">Update your information to reflect your current experience and qualifications.</p>
        </header>

        {error && <div className="cp-error" role="alert">{error}</div>}
        {success && <div className="cp-success" role="alert">✓ Profile updated successfully! Redirecting...</div>}

        <form className="cp-form" onSubmit={handleSubmit}>
          
          {/* Photo */}
          <div id="sec-photo" className="cp-field">
            <label className="cp-label">Profile Photo</label>
            <div className="cp-photo-upload">
              <div className="cp-photo-circle">
                <ProfileAvatar
                  key={photoPreview || 'none'}
                  photoUrl={photoPreview}
                  fullName={profile?.fullName}
                  size="large"
                  alt="Profile photo preview"
                />
              </div>
              <div className="cp-photo-actions">
                <label className={`btn btn-blue-outline btn-sm cp-photo-btn${photoStatus === 'uploading' ? ' is-busy' : ''}`} aria-disabled={photoStatus === 'uploading'}>
                  {photoStatus === 'uploading' ? 'Uploading…' : profile.photoUrl ? 'Change Photo' : 'Upload Photo'}
                  <input type="file" accept="image/*" onChange={handlePhotoSelect} disabled={photoStatus === 'uploading'} hidden />
                </label>
                <p className="cp-photo-hint" role="status" aria-live="polite">
                  {photoStatus === 'uploading' ? 'Uploading and saving your photo…'
                    : photoStatus === 'saved' ? '✓ Photo saved'
                    : 'JPG, PNG or WEBP. Saved automatically when you choose a photo.'}
                </p>
              </div>
            </div>
          </div>

          {/* Full Name */}
          <div className="cp-field">
            <label className="cp-label">Full Name *</label>
            <input
              type="text"
              className="cp-input"
              value={profile.fullName}
              onChange={e => setProfile({ ...profile, fullName: e.target.value })}
              required
            />
          </div>

          {/* Role */}
          <div id="sec-role" className="cp-field">
            <label className="cp-label">Professional Category *</label>
            <select
              className="cp-input"
              value={profile.role}
              onChange={e => handleRoleChange(e.target.value)}
              required
            >
              <option value="">Select...</option>
              {groupedCategories().map(g => (
                <optgroup key={g.group} label={g.group}>
                  {g.items.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
                </optgroup>
              ))}
              {/* Keep an older stored value selectable */}
              {profile.role && !CATEGORIES.some(c => c.value === profile.role) && <option value={profile.role}>{profile.role}</option>}
              {/* A category an admin has hidden stays selectable for profiles that already have it (Phase 5c) */}
              {profile.role && CATEGORIES.some(c => c.value === profile.role && c.hidden) && <option value={profile.role}>{categoryLabel(profile.role)}</option>}
            </select>
            {profile.role && <p className="cp-hint">{getCategory(profile.role).summary}</p>}
          </div>

          {/* Employment Status */}
          <div className="cp-field">
            <label className="cp-label">Employment Status *</label>
            <select
              className="cp-input"
              value={profile.employmentStatus}
              onChange={e => setProfile({ ...profile, employmentStatus: e.target.value })}
              required
            >
              {EMPLOYMENT_STATUS_OPTIONS.map(opt => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
          </div>

          {/* Preferred Employment Types (optional multi-select) */}
          <div className="cp-field">
            <label className="cp-label">Preferred Employment Types</label>
            <p className="cp-hint" style={{ marginTop: 0 }}>Optional — select all that apply</p>
            <div className="cp-chips">
              {PREFERRED_EMPLOYMENT_TYPE_OPTIONS.map(type => (
                <label key={type} className="cp-chip">
                  <input
                    type="checkbox"
                    checked={(profile.preferredEmploymentTypes || []).includes(type)}
                    onChange={e => setProfile(prev => ({
                      ...prev,
                      preferredEmploymentTypes: e.target.checked
                        ? [...(prev.preferredEmploymentTypes || []), type]
                        : (prev.preferredEmploymentTypes || []).filter(v => v !== type),
                    }))}
                  />
                  {type}
                </label>
              ))}
            </div>
          </div>

          {/* Preferred Shift Availability (optional multi-select) */}
          <div className="cp-field">
            <label className="cp-label">Preferred Shift Availability</label>
            <p className="cp-hint" style={{ marginTop: 0 }}>Optional — select all that apply</p>
            <div className="cp-chips">
              {PREFERRED_SHIFT_OPTIONS.map(shift => (
                <label key={shift} className="cp-chip">
                  <input
                    type="checkbox"
                    checked={(profile.preferredShifts || []).includes(shift)}
                    onChange={e => setProfile(prev => ({
                      ...prev,
                      preferredShifts: e.target.checked
                        ? [...(prev.preferredShifts || []), shift]
                        : (prev.preferredShifts || []).filter(v => v !== shift),
                    }))}
                  />
                  {shift}
                </label>
              ))}
            </div>
          </div>

          {/* Conditional License Fields - Show only for licensed professionals */}
          {profile.role && getCategory(profile.role).credential && (
            <>
              <div className="cp-field">
                  <label className="cp-label">{getCategory(profile.role).credential.label}: {getCategory(profile.role).credential.numberLabel}</label>
                  <input
                    type="text"
                    className="cp-input"
                    value={profile.licenseNumber || ''}
                    onChange={e => setProfile({ ...profile, licenseNumber: e.target.value })}
                    placeholder={getCategory(profile.role).credential.numberLabel}
                  />
                  <p className="cp-hint">You provide this license information. Employers are responsible for checking professional credentials.</p>
                </div>
              
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                <div className="cp-field">
                  <label className="cp-label">Licensing State <span className="cp-optional">(optional)</span></label>
                  <select
                    className="cp-input"
                    value={profile.licensingState}
                    onChange={e => setProfile({ ...profile, licensingState: e.target.value })}
                  >
                    <option value="">Select...</option>
                    {US_STATES.map(state => (
                      <option key={state} value={state}>{state}</option>
                    ))}
                  </select>
                </div>
                
                <div className="cp-field">
                  <label className="cp-label">License Expiration Date <span className="cp-optional">(optional)</span></label>
                  <input
                    type="date"
                    className="cp-input"
                    value={profile.licenseExpiry}
                    onChange={e => setProfile({ ...profile, licenseExpiry: e.target.value })}
                  />
                </div>
              </div>
            </>
          )}

          {/* Service Area */}
          <div className="cp-field">
            <label className="cp-label">Service Area (City and State) *</label>
            <input
              type="text"
              className="cp-input"
              value={profile.serviceArea}
              onChange={e => setProfile({ ...profile, serviceArea: e.target.value })}
              placeholder="e.g., Georgetown, KY"
              required
            />
            <small className="cp-hint">Enter your city and state. This is shown on your profile and in search results.</small>
          </div>
          {/* ZIP code (distance search) */}
          <div className="cp-field">
            <label className="cp-label" htmlFor="zipCode">ZIP Code</label>
            <input
              id="zipCode"
              type="text"
              inputMode="numeric"
              className="cp-input"
              value={profile.zipCode || ''}
              onChange={e => setProfile({ ...profile, zipCode: e.target.value.replace(/\D/g, '').slice(0, 5) })}
              placeholder="e.g., 40324"
            />
            <small className="cp-hint">Used for distance searches only. Your ZIP code is never shown on your profile.</small>
          </div>

          {/* Years of Experience */}
          <div className="cp-field">
            <label className="cp-label">Years of Experience</label>
            <input
              type="text"
              className="cp-input"
              value={profile.yearsExp}
              onChange={e => setProfile({ ...profile, yearsExp: e.target.value })}
              placeholder="e.g., 5 years"
            />
          </div>

          {/* Bio */}
          <div id="sec-bio" className="cp-field">
            <label className="cp-label">Professional Bio</label>
            <textarea
              className="cp-textarea"
              rows={4}
              value={profile.bio}
              onChange={e => setProfile({ ...profile, bio: e.target.value })}
              placeholder="Share a brief overview of your caregiving experience..."
            />
          </div>

          {/* Care Philosophy */}
          <div id="sec-philosophy" className="cp-field">
            <label className="cp-label">Care Philosophy</label>
            <textarea
              className="cp-textarea"
              rows={3}
              value={profile.carePhilosophy}
              onChange={e => setProfile({ ...profile, carePhilosophy: e.target.value })}
              placeholder="What guides your approach to care?"
            />
          </div>

          {/* Experience, settings, services and skills: options depend on the selected category */}
          {CATEGORY_FIELDS.map(({ field, key, label, hint }) => (
            <div key={field} id={field === 'careTypes' ? 'sec-caretypes' : undefined} className="cp-field">
              <label className="cp-label">{label}</label>
              <p className="cp-hint" style={{ marginTop: 0 }}>{hint}</p>
              <div className="cp-chips">
                {optionsFor(profile.role, key, profile[field]).map(opt => (
                  <label key={opt} className="cp-chip">
                    <input
                      type="checkbox"
                      checked={(profile[field] || []).includes(opt)}
                      onChange={e => setProfile(prev => ({
                        ...prev,
                        [field]: e.target.checked ? [...(prev[field] || []), opt] : (prev[field] || []).filter(v => v !== opt),
                      }))}
                    />
                    {opt}
                  </label>
                ))}
              </div>
            </div>
          ))}

          {/* Standards Commitment */}
          <div className="cp-field">
            <label className="cp-label">Care Values to Highlight (optional)</label>
            <p className="cp-hint" style={{ marginTop: 0 }}>Select the professional values you would like to highlight on your profile. These are separate from your Care Integrity Commitment accepted during registration.</p>
            <div className="cp-chips">
              {standardOptions.map(standard => (
                <label key={standard} className="cp-chip">
                  <input
                    type="checkbox"
                    checked={profile.standards.includes(standard)}
                    onChange={e => {
                      if (e.target.checked) {
                        setProfile({ ...profile, standards: [...profile.standards, standard] })
                      } else {
                        setProfile({ ...profile, standards: profile.standards.filter(s => s !== standard) })
                      }
                    }}
                  />
                  {standard}
                </label>
              ))}
            </div>
          </div>

          {/* Travel Distance */}
          <div id="sec-travel" className="cp-field">
            <label className="cp-label">Travel Distance</label>
            <p className="cp-field-hint">How far are you willing to travel for work?</p>
            <select
              className="cp-input"
              value={profile.travelDistance || 'up-to-20'}
              onChange={e => setProfile({ ...profile, travelDistance: e.target.value })}
            >
              {TRAVEL_DISTANCES.map(({ value, label }) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </div>

          {/* Work Areas */}
          <div className="cp-field">
            <label className="cp-label">Work Areas</label>
            <p className="cp-field-hint">
              Select the counties where you're willing to work (maximum 25)
            </p>
            {profile.workAreas && profile.workAreas.length >= 25 && (
              <div className="cp-field-warning">
                ⚠ Maximum of 25 counties reached. Unselect some to add others.
              </div>
            )}
            <div className="cp-work-areas-grid">
              {KENTUCKY_COUNTIES.map(county => {
                const isChecked = profile.workAreas && profile.workAreas.includes(county)
                const isDisabled = !isChecked && profile.workAreas && profile.workAreas.length >= 25
                return (
                  <label key={county} className="cp-chip">
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={e => {
                        if (e.target.checked) {
                          if (profile.workAreas && profile.workAreas.length >= 25) {
                            return
                          }
                          setProfile({ 
                            ...profile, 
                            workAreas: [...(profile.workAreas || []), county] 
                          })
                        } else {
                          setProfile({
                            ...profile,
                            workAreas: (profile.workAreas || []).filter(c => c !== county)
                          })
                        }
                      }}
                      disabled={isDisabled}
                    />
                    {county}
                  </label>
                )
              })}
            </div>
          </div>

          {/* Submit */}
          <div className="cp-actions">
            <button type="button" className="btn btn-outline" onClick={() => navigate('/caregiver/dashboard')}>
              Cancel
            </button>
            <button type="submit" className="btn btn-green" disabled={saving}>
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

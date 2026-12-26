import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { authApi, agencyApi, caregiverApi, auth, getCsrfToken } from '../../lib/api'
import trainingApi from '../../lib/trainingApi'
import SubNav from '../../components/SubNav'
import { homePath } from '../../lib/navTrail'
import './AgencyDashboard.css'
import AdminTrustQueues from '../../components/admin/AdminTrustQueues'
import AdminHiringApprovals from '../../components/admin/AdminHiringApprovals'
import AdminAccountApprovals from '../../components/admin/AdminAccountApprovals'
import AdminFeatureSwitches from '../../components/admin/AdminFeatureSwitches'
import { toast, confirmDialog } from '../../components/feedback/feedback'

export default function AdminDashboard() {
  const navigate = useNavigate()
  const [loading, setLoading] = useState(true)
  const [agencies, setAgencies] = useState([])
  const [caregivers, setCaregivers] = useState([])
  const [trainingStats, setTrainingStats] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    const loadData = async () => {
      try {
        const user = auth.getUser()
        if (!user || user.role !== 'admin') {
          navigate('/admin/login', { replace: true })
          return
        }

        // Load all agencies
        const agencyData = await agencyApi.list()
        setAgencies(agencyData.data || [])  // ✅ Fixed: Use .data not .agencies
        
        // Load all caregivers
        const caregiverData = await caregiverApi.list()
        setCaregivers(caregiverData.data || [])
        
        // Load training statistics
        try {
          const stats = await trainingApi.adminGetStats()
          setTrainingStats(stats)
        } catch (err) {
          console.error('Failed to load training stats:', err)
          // Don't fail the whole page if training stats fail
        }
        
        setLoading(false)
      } catch (err) {
        if (err.status === 401) {
          auth.clearTokens()
          navigate('/admin/login', { replace: true })
        } else {
          setError('Failed to load data. Please refresh.')
          setLoading(false)
        }
      }
    }
    loadData()
  }, [navigate])

  async function handleVerifyAgency(agencyId, newStatus) {
    try {
      // Call backend to update verification status
      const csrf = await getCsrfToken()
      await fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:4000/api'}/agencies/${agencyId}/verification`, {
        method: 'PATCH',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${auth.getAccess()}`,
          ...(csrf ? { 'X-CSRF-Token': csrf } : {}),
        },
        body: JSON.stringify({ status: newStatus })  // ✅ Fixed: backend expects 'status' not 'verificationStatus'
      })

      // Update local state
      setAgencies(agencies.map(a => 
        a._id === agencyId ? { ...a, verificationStatus: newStatus } : a
      ))
    } catch (err) {
      toast.error('Failed to update verification status')
    }
  }

  async function handleDeleteAgency(agencyId, agencyName) {
    const confirmed = await confirmDialog({
      title: `Delete agency "${agencyName}"?`,
      message:
        `This will permanently delete:\n` +
        `• Agency profile\n` +
        `• Associated user account\n` +
        `• All agency data\n\n` +
        `This action cannot be undone.`,
      confirmText: 'Delete agency',
      danger: true,
    })
    
    if (!confirmed) return

    try {
      await agencyApi.deleteById(agencyId)
      // Remove from local state immediately
      setAgencies(agencies.filter(a => a._id !== agencyId))
      toast.success('Agency deleted successfully')
    } catch (err) {
      toast.error(`Failed to delete agency: ${err.message || 'Unknown error'}`)
    }
  }

  async function handleDeleteCaregiver(caregiverId, caregiverName) {
    const confirmed = await confirmDialog({
      title: `Delete professional "${caregiverName}"?`,
      message:
        `This will permanently delete:\n` +
        `• Professional profile\n` +
        `• Associated user account\n` +
        `• All professional data\n` +
        `• Training progress & certificates\n\n` +
        `This action cannot be undone.`,
      confirmText: 'Delete professional',
      danger: true,
    })
    
    if (!confirmed) return

    try {
      await caregiverApi.deleteById(caregiverId)
      // Remove from local state immediately
      setCaregivers(caregivers.filter(c => c._id !== caregiverId))
      toast.success('Professional deleted successfully')
    } catch (err) {
      toast.error(`Failed to delete professional: ${err.message || 'Unknown error'}`)
    }
  }

  if (loading) {
    return (
      <div className="adb-page">
        <div className="adb-container">
          <p style={{ textAlign: 'center', padding: '40px' }}>Loading...</p>
        </div>
      </div>
    )
  }

  const pendingAgencies = agencies.filter(a => a.verificationStatus === 'pending')
  const verifiedAgencies = agencies.filter(a => a.verificationStatus === 'verified')
  const underReviewAgencies = agencies.filter(a => a.verificationStatus === 'under_review')
  const attentionAgencies = agencies.filter(a => a.verificationStatus === 'attention_required')

  return (
    <div className="adb-page">
      <div className="adb-topbar">
        <Link to={homePath()} className="adb-topbar__logo"><img src="/Main Logo.png" alt="The Care Integrity Project" /></Link>
        <div className="adb-topbar__right">
          <h2 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 600 }}>Admin Dashboard</h2>
          <button className="btn btn-sm cgd-logout-btn" onClick={async () => {
            await authApi.logout().catch(() => {})
            auth.clearTokens()
            navigate('/admin/login', { replace: true })
          }}>Sign Out</button>
        </div>
      </div>
      <SubNav />

      <div className="adb-container" style={{ padding: '40px', maxWidth: '1200px', margin: '0 auto' }}>
        
        {error && <div className="cgd-error" role="alert">{error}</div>}

        {/* Billing, memberships and Founding invitations */}
        <div className="abl-quicklinks">
          <Link to="/admin/billing" className="btn btn-blue">Billing &amp; Memberships</Link>
          <Link to="/admin/founding-invites" className="btn btn-blue-outline">Founding Invitations</Link>
          <Link to="/admin/legal" className="btn btn-blue-outline">Legal Pages</Link>
        </div>

        {/* New account approval switch and queue */}
        <AdminAccountApprovals />

        {/* Employment verification, credential reviews and document access requests */}
        <AdminTrustQueues />

        {/* Hiring approval switches and the offer/hire review queues */}
        <AdminHiringApprovals />

        {/* Recognition / accountability on-off switches */}
        <AdminFeatureSwitches />

        {/* Training Statistics */}
        {trainingStats && (
          <section style={{ marginBottom: '48px' }}>
            <h1 style={{ marginBottom: '8px' }}>Training System Overview</h1>
            <p style={{ color: 'var(--charcoal-pale)', marginBottom: '24px' }}>
              Care Integrity Standards training completion statistics
            </p>

            <div style={{ 
              display: 'grid', 
              gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', 
              gap: '20px',
              marginBottom: '32px'
            }}>
              {/* Total Lessons */}
              <div style={{
                background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                borderRadius: '12px',
                padding: '24px',
                color: 'white',
                boxShadow: '0 4px 12px rgba(0,0,0,0.1)'
              }}>
                <div style={{ fontSize: '0.85rem', opacity: 0.9, marginBottom: '8px' }}>Total Lessons</div>
                <div style={{ fontSize: '2.5rem', fontWeight: 700 }}>{trainingStats.totalLessons}</div>
                <div style={{ fontSize: '0.8rem', opacity: 0.85, marginTop: '4px' }}>
                  Available for caregivers
                </div>
              </div>

              {/* Total Certificates */}
              <div style={{
                background: 'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)',
                borderRadius: '12px',
                padding: '24px',
                color: 'white',
                boxShadow: '0 4px 12px rgba(0,0,0,0.1)'
              }}>
                <div style={{ fontSize: '0.85rem', opacity: 0.9, marginBottom: '8px' }}>Certificates Issued</div>
                <div style={{ fontSize: '2.5rem', fontWeight: 700 }}>{trainingStats.totalCertificates}</div>
                <div style={{ fontSize: '0.8rem', opacity: 0.85, marginTop: '4px' }}>
                  Active certifications
                </div>
              </div>

              {/* Completion Rate */}
              <div style={{
                background: 'linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)',
                borderRadius: '12px',
                padding: '24px',
                color: 'white',
                boxShadow: '0 4px 12px rgba(0,0,0,0.1)'
              }}>
                <div style={{ fontSize: '0.85rem', opacity: 0.9, marginBottom: '8px' }}>Completion Rate</div>
                <div style={{ fontSize: '2.5rem', fontWeight: 700 }}>
                  {trainingStats.completionRate ? Math.round(trainingStats.completionRate) : 0}%
                </div>
                <div style={{ fontSize: '0.8rem', opacity: 0.85, marginTop: '4px' }}>
                  Of started lessons
                </div>
              </div>

              {/* In Progress */}
              <div style={{
                background: 'linear-gradient(135deg, #fa709a 0%, #fee140 100%)',
                borderRadius: '12px',
                padding: '24px',
                color: 'white',
                boxShadow: '0 4px 12px rgba(0,0,0,0.1)'
              }}>
                <div style={{ fontSize: '0.85rem', opacity: 0.9, marginBottom: '8px' }}>In Progress</div>
                <div style={{ fontSize: '2.5rem', fontWeight: 700 }}>
                  {trainingStats.progressStats?.find(s => s._id === 'in_progress')?.count || 0}
                </div>
                <div style={{ fontSize: '0.8rem', opacity: 0.85, marginTop: '4px' }}>
                  Lessons being taken
                </div>
              </div>
            </div>

            {/* Progress Breakdown */}
            {trainingStats.progressStats && trainingStats.progressStats.length > 0 && (
              <div style={{
                background: 'white',
                borderRadius: '12px',
                padding: '24px',
                border: '1px solid #e0e0e0',
                boxShadow: '0 2px 8px rgba(0,0,0,0.05)'
              }}>
                <h3 style={{ fontSize: '1.1rem', marginBottom: '16px', fontWeight: 600 }}>
                  Lesson Progress Breakdown
                </h3>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '16px' }}>
                  {trainingStats.progressStats.map(stat => {
                    const statusConfig = {
                      completed: { label: 'Completed', color: '#28a745', icon: '✓' },
                      in_progress: { label: 'In Progress', color: '#ffc107', icon: '⏳' },
                      not_started: { label: 'Not Started', color: '#6c757d', icon: '○' },
                      failed: { label: 'Failed', color: '#dc3545', icon: '✗' }
                    }
                    const config = statusConfig[stat._id] || statusConfig.not_started
                    
                    return (
                      <div key={stat._id} style={{
                        padding: '16px',
                        borderRadius: '8px',
                        border: `2px solid ${config.color}20`,
                        backgroundColor: `${config.color}10`
                      }}>
                        <div style={{ 
                          display: 'flex', 
                          alignItems: 'center', 
                          gap: '8px',
                          marginBottom: '8px'
                        }}>
                          <span style={{ fontSize: '1.5rem' }}>{config.icon}</span>
                          <span style={{ 
                            fontSize: '0.85rem', 
                            fontWeight: 600,
                            color: config.color
                          }}>
                            {config.label}
                          </span>
                        </div>
                        <div style={{ fontSize: '2rem', fontWeight: 700, color: config.color }}>
                          {stat.count}
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            )}
          </section>
        )}

        <h1 style={{ marginBottom: '8px' }}>Agency Verification</h1>
        <p style={{ color: 'var(--charcoal-pale)', marginBottom: '32px' }}>
          Review and verify agency registrations.
        </p>

        {/* Pending Verification */}
        <section style={{ marginBottom: '40px' }}>
          <h2 style={{ fontSize: '1.3rem', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            Pending Verification
            {pendingAgencies.length > 0 && (
              <span style={{ 
                backgroundColor: '#ffc107', 
                color: '#000', 
                padding: '2px 8px', 
                borderRadius: '12px', 
                fontSize: '0.85rem', 
                fontWeight: 600 
              }}>
                {pendingAgencies.length}
              </span>
            )}
          </h2>
          {pendingAgencies.length > 0 ? (
            <div style={{ display: 'grid', gap: '16px' }}>
              {pendingAgencies.map(agency => (
                <AgencyCard key={agency._id} agency={agency} onVerify={handleVerifyAgency} onDelete={handleDeleteAgency} />
              ))}
            </div>
          ) : (
            <p style={{ color: 'var(--charcoal-pale)', fontStyle: 'italic' }}>No agencies pending verification.</p>
          )}
        </section>

        {/* Under Review */}
        {underReviewAgencies.length > 0 && (
          <section style={{ marginBottom: '40px' }}>
            <h2 style={{ fontSize: '1.3rem', marginBottom: '16px' }}>Under Review ({underReviewAgencies.length})</h2>
            <div style={{ display: 'grid', gap: '16px' }}>
              {underReviewAgencies.map(agency => (
                <AgencyCard key={agency._id} agency={agency} onVerify={handleVerifyAgency} onDelete={handleDeleteAgency} />
              ))}
            </div>
          </section>
        )}

        {/* Attention Required */}
        {attentionAgencies.length > 0 && (
          <section style={{ marginBottom: '40px' }}>
            <h2 style={{ fontSize: '1.3rem', marginBottom: '16px', color: '#dc3545' }}>
              Attention Required ({attentionAgencies.length})
            </h2>
            <div style={{ display: 'grid', gap: '16px' }}>
              {attentionAgencies.map(agency => (
                <AgencyCard key={agency._id} agency={agency} onVerify={handleVerifyAgency} onDelete={handleDeleteAgency} />
              ))}
            </div>
          </section>
        )}

        {/* Verified Agencies */}
        <section style={{ marginBottom: '48px' }}>
          <h2 style={{ fontSize: '1.3rem', marginBottom: '16px' }}>Verified Agencies ({verifiedAgencies.length})</h2>
          {verifiedAgencies.length > 0 ? (
            <div style={{ display: 'grid', gap: '16px' }}>
              {verifiedAgencies.map(agency => (
                <AgencyCard key={agency._id} agency={agency} onVerify={handleVerifyAgency} onDelete={handleDeleteAgency} />
              ))}
            </div>
          ) : (
            <p style={{ color: 'var(--charcoal-pale)', fontStyle: 'italic' }}>No verified agencies yet.</p>
          )}
        </section>

        {/* Registered Caregivers */}
        <section>
          <h1 style={{ marginBottom: '8px' }}>Registered Professionals</h1>
          <p style={{ color: 'var(--charcoal-pale)', marginBottom: '24px' }}>
            View all caregiver registrations on the platform.
          </p>
          
          <h2 style={{ fontSize: '1.3rem', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            All Caregivers
            {caregivers.length > 0 && (
              <span style={{ 
                backgroundColor: '#667eea', 
                color: '#fff', 
                padding: '2px 8px', 
                borderRadius: '12px', 
                fontSize: '0.85rem', 
                fontWeight: 600 
              }}>
                {caregivers.length}
              </span>
            )}
          </h2>

          {caregivers.length > 0 ? (
            <div style={{ display: 'grid', gap: '16px' }}>
              {caregivers.map(caregiver => (
                <CaregiverCard key={caregiver._id} caregiver={caregiver} onDelete={handleDeleteCaregiver} />
              ))}
            </div>
          ) : (
            <p style={{ color: 'var(--charcoal-pale)', fontStyle: 'italic' }}>No professionals registered yet.</p>
          )}
        </section>

      </div>
    </div>
  )
}

function AgencyCard({ agency, onVerify, onDelete }) {
  const statusColors = {
    pending: '#ffc107',
    under_review: '#0dcaf0',
    verified: '#28a745',
    attention_required: '#dc3545'
  }

  const statusLabels = {
    pending: 'Pending',
    under_review: 'Under Review',
    verified: 'Verified',
    attention_required: 'Attention Required'
  }

  return (
    <div style={{ 
      border: '1px solid #e0e0e0', 
      borderRadius: '8px', 
      padding: '20px',
      backgroundColor: '#fff'
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '16px' }}>
        <div style={{ flex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '8px' }}>
            {agency.logoUrl && (
              <img src={agency.logoUrl} alt={agency.name} style={{ width: '40px', height: '40px', objectFit: 'contain' }} onError={(e) => e.target.style.display='none'} />
            )}
            <div>
              <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 600 }}>{agency.name}</h3>
              <p style={{ margin: '4px 0 0', fontSize: '0.9rem', color: 'var(--charcoal-pale)' }}>{agency.orgType}</p>
            </div>
          </div>
          <p style={{ margin: '8px 0 0', fontSize: '0.9rem', color: 'var(--charcoal-pale)' }}>
            📍 {agency.location} • {agency.serviceArea}
          </p>
          {agency.website && (
            <p style={{ margin: '4px 0 0', fontSize: '0.9rem' }}>
              🌐 <a 
                href={agency.website.startsWith('http') ? agency.website : `https://${agency.website}`} 
                target="_blank" 
                rel="noopener noreferrer" 
                style={{ color: 'var(--trust-blue)' }}
              >
                {agency.website}
              </a>
            </p>
          )}
        </div>
        <div style={{ 
          padding: '4px 12px', 
          borderRadius: '12px', 
          backgroundColor: statusColors[agency.verificationStatus] + '20',
          color: statusColors[agency.verificationStatus],
          fontSize: '0.85rem',
          fontWeight: 600,
          whiteSpace: 'nowrap'
        }}>
          {statusLabels[agency.verificationStatus]}
        </div>
      </div>

      {agency.description && (
        <p style={{ fontSize: '0.9rem', color: 'var(--charcoal)', marginBottom: '16px' }}>
          {agency.description}
        </p>
      )}

      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
        {agency.verificationStatus !== 'verified' && (
          <button 
            className="btn btn-sm"
            style={{ backgroundColor: '#28a745', color: '#fff' }}
            onClick={() => onVerify(agency._id, 'verified')}
          >
            ✓ Approve Account
          </button>
        )}
        {agency.verificationStatus !== 'under_review' && (
          <button 
            className="btn btn-sm btn-outline"
            onClick={() => onVerify(agency._id, 'under_review')}
          >
            Under Review
          </button>
        )}
        {agency.verificationStatus !== 'attention_required' && (
          <button 
            className="btn btn-sm"
            style={{ backgroundColor: '#dc3545', color: '#fff' }}
            onClick={() => onVerify(agency._id, 'attention_required')}
          >
            Flag Issue
          </button>
        )}
        {agency.verificationStatus !== 'pending' && (
          <button 
            className="btn btn-sm btn-outline"
            onClick={() => onVerify(agency._id, 'pending')}
          >
            Reset to Pending
          </button>
        )}
        <button 
          className="btn btn-sm"
          style={{ 
            backgroundColor: '#dc3545', 
            color: '#fff', 
            border: 'none',
            marginLeft: '8px'
          }}
          onClick={() => onDelete(agency._id, agency.name)}
        >
          🗑️ Delete Agency
        </button>
      </div>
    </div>
  )
}

function CaregiverCard({ caregiver, onDelete }) {
  return (
    <div style={{ 
      border: '1px solid #e0e0e0', 
      borderRadius: '8px', 
      padding: '20px',
      backgroundColor: '#fff'
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '12px' }}>
        <div style={{ flex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '8px' }}>
            {caregiver.photoUrl && (
              <img 
                src={caregiver.photoUrl} 
                alt={caregiver.fullName} 
                style={{ width: '50px', height: '50px', borderRadius: '50%', objectFit: 'cover' }} 
              />
            )}
            <div>
              <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 600 }}>{caregiver.fullName}</h3>
              <p style={{ margin: '4px 0 0', fontSize: '0.9rem', color: 'var(--charcoal-pale)' }}>{caregiver.role}</p>
            </div>
          </div>
          
          <div style={{ fontSize: '0.9rem', color: 'var(--charcoal-pale)', lineHeight: 1.6 }}>
            <p style={{ margin: '4px 0' }}>📍 {caregiver.serviceArea}</p>
            {caregiver.yearsExp && (
              <p style={{ margin: '4px 0' }}>💼 {caregiver.yearsExp} years experience</p>
            )}
            {caregiver.userId?.email && (
              <p style={{ margin: '4px 0' }}>✉️ {caregiver.userId.email}</p>
            )}
            <p style={{ margin: '4px 0' }}>👥 Member since {caregiver.memberSince || 'N/A'}</p>
          </div>
        </div>

        <div style={{ 
          padding: '4px 12px', 
          borderRadius: '12px', 
          backgroundColor: '#667eea20',
          color: '#667eea',
          fontSize: '0.85rem',
          fontWeight: 600,
          whiteSpace: 'nowrap'
        }}>
          Caregiver
        </div>
      </div>

      {caregiver.bio && (
        <p style={{ fontSize: '0.9rem', color: 'var(--charcoal)', marginBottom: '12px', marginTop: '12px' }}>
          {caregiver.bio}
        </p>
      )}

      {caregiver.careTypes && caregiver.careTypes.length > 0 && (
        <div style={{ marginTop: '12px' }}>
          <p style={{ fontSize: '0.85rem', fontWeight: 600, marginBottom: '6px', color: 'var(--charcoal)' }}>Care Types:</p>
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
            {caregiver.careTypes.map((type, i) => (
              <span key={i} style={{
                padding: '3px 10px',
                borderRadius: '12px',
                backgroundColor: '#f0f0f0',
                fontSize: '0.8rem',
                color: 'var(--charcoal)'
              }}>
                {type}
              </span>
            ))}
          </div>
        </div>
      )}

      {caregiver.skills && caregiver.skills.length > 0 && (
        <div style={{ marginTop: '12px' }}>
          <p style={{ fontSize: '0.85rem', fontWeight: 600, marginBottom: '6px', color: 'var(--charcoal)' }}>Skills:</p>
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
            {caregiver.skills.map((skill, i) => (
              <span key={i} style={{
                padding: '3px 10px',
                borderRadius: '12px',
                backgroundColor: '#e8f4fd',
                fontSize: '0.8rem',
                color: '#0066cc'
              }}>
                {skill}
              </span>
            ))}
          </div>
        </div>
      )}

      {caregiver.certificateCount !== undefined && (
        <div style={{ marginTop: '12px', padding: '10px', backgroundColor: '#f8f9fa', borderRadius: '6px' }}>
          <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--charcoal-pale)' }}>
            🎓 <strong>{caregiver.certificateCount}</strong> training certificate{caregiver.certificateCount !== 1 ? 's' : ''} earned
          </p>
        </div>
      )}

      {/* Delete Button */}
      <div style={{ marginTop: '16px', paddingTop: '16px', borderTop: '1px solid #e0e0e0' }}>
        <button 
          className="btn btn-sm"
          style={{ 
            backgroundColor: '#dc3545', 
            color: '#fff', 
            border: 'none',
            width: '100%'
          }}
          onClick={() => onDelete(caregiver._id, caregiver.fullName)}
        >
          🗑️ Delete Professional Profile
        </button>
      </div>
    </div>
  )
}

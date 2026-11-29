import { useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { auth, authApi } from '../../lib/api'
import SubNav from '../SubNav'
import { homePath } from '../../lib/navTrail'
import '../../pages/onboarding/AgencyDashboard.css'
import './AdminTrustQueues.css'
import './AdminHiringApprovals.css'

/* Same top bar and breadcrumbs as the Admin Dashboard, for separate admin pages. Admins only. */
export default function AdminPageShell({ title, children }) {
  const navigate = useNavigate()
  const user = auth.getUser()
  useEffect(() => { if (!user || user.role !== 'admin') navigate('/admin/login', { replace: true }) }, [user, navigate])
  if (!user || user.role !== 'admin') return null
  return (
    <div className="adb-page">
      <div className="adb-topbar">
        <Link to={homePath()} className="adb-topbar__logo"><img src="/Main Logo.png" alt="The Care Integrity Project" /></Link>
        <div className="adb-topbar__right">
          <h2 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 600 }}>{title}</h2>
          <button className="btn btn-sm cgd-logout-btn" onClick={async () => {
            await authApi.logout().catch(() => {})
            auth.clearTokens()
            navigate('/admin/login', { replace: true })
          }}>Sign Out</button>
        </div>
      </div>
      <SubNav />
      <div className="adb-container" style={{ padding: '32px 20px 56px', maxWidth: '1200px', margin: '0 auto' }}>
        {children}
      </div>
    </div>
  )
}

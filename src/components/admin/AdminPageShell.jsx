import { PageHeader } from '../../admin/ui'
import '../../pages/onboarding/AgencyDashboard.css'
import './AdminTrustQueues.css'
import './AdminHiringApprovals.css'
import '../../admin/pages/legacy.css'

/* Existing admin pages (Billing, Founding invitations, Legal pages) now render inside the admin layout
   (src/admin/AdminLayout.jsx), which handles sign-in, two-factor, the sidebar and permissions. */
export default function AdminPageShell({ title, children, crumbs }) {
  return (
    <>
      <PageHeader title={title} crumbs={crumbs} />
      <div className="ad-legacy">{children}</div>
    </>
  )
}

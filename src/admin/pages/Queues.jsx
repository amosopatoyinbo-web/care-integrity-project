import AdminAccountApprovals from '../../components/admin/AdminAccountApprovals'
import AdminTrustQueues from '../../components/admin/AdminTrustQueues'
import AdminHiringApprovals from '../../components/admin/AdminHiringApprovals'
import AdminFeatureSwitches from '../../components/admin/AdminFeatureSwitches'
import { useAdmin, RequirePerm } from '../AdminLayout'
import { PageHeader } from '../ui'
import '../../pages/onboarding/AgencyDashboard.css'
import '../../components/admin/AdminTrustQueues.css'
import '../../components/admin/AdminHiringApprovals.css'
import './legacy.css'

/* Existing admin queues, now inside the new admin layout (same components and API as before). */
export function ApprovalsPage() {
  const { reloadOverview } = useAdmin()
  return (<><PageHeader title="Account Approvals" subtitle="New professionals and employers waiting for approval, with their documents." crumbs={[{ label: 'Review queues' }, { label: 'Account Approvals' }]} />
    <RequirePerm perm="reviews.accounts"><div className="ad-legacy" onClickCapture={() => setTimeout(reloadOverview, 1500)}><AdminAccountApprovals /></div></RequirePerm></>)
}
export function VerificationPage() {
  const { reloadOverview } = useAdmin()
  return (<><PageHeader title="Verification & Documents" subtitle="Credential documents, employment verification and document access requests." crumbs={[{ label: 'Review queues' }, { label: 'Verification & Documents' }]} />
    <RequirePerm perm={['reviews.credentials', 'reviews.employment', 'reviews.documents']}><div className="ad-legacy" onClickCapture={() => setTimeout(reloadOverview, 1500)}><AdminTrustQueues /></div></RequirePerm></>)
}
export function HiringPage() {
  const { reloadOverview } = useAdmin()
  return (<><PageHeader title="Hiring Approvals" subtitle="Offers and hires waiting for the team, and the approval switches." crumbs={[{ label: 'Review queues' }, { label: 'Hiring Approvals' }]} />
    <RequirePerm perm="reviews.hiring"><div className="ad-legacy" onClickCapture={() => setTimeout(reloadOverview, 1500)}><AdminHiringApprovals /></div></RequirePerm></>)
}
export function FeaturesPage() {
  return (<><PageHeader title="Feature Switches" subtitle="Optional platform features. Each is off until switched on." crumbs={[{ label: 'Settings' }, { label: 'Feature Switches' }]} />
    <RequirePerm perm="settings.features"><div className="ad-legacy"><AdminFeatureSwitches /></div></RequirePerm></>)
}

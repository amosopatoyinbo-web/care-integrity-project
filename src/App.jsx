import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom'
import { useState, useEffect } from 'react'
import { auth } from './lib/api'
import Navbar from './components/Navbar'
import Footer from './components/Footer'
import SubNav from './components/SubNav'
import Home from './pages/Home'
import About from './pages/About'
import ForCaregivers from './pages/ForCaregivers'
import ForAgencies from './pages/ForAgencies'
import Standards from './pages/Standards'
import HowItWorks from './pages/HowItWorks'
import FoundingAgency from './pages/FoundingAgency'
import Privacy from './pages/Privacy'
import Terms from './pages/Terms'
import LegalPage from './pages/LegalPage'
import InvoicePage from './pages/InvoicePage'
import CaregiverOnboarding from './pages/onboarding/CaregiverOnboarding'
import CaregiverProfile    from './pages/onboarding/CaregiverProfile'
import CaregiverProfileEdit from './pages/onboarding/CaregiverProfileEdit'
import CaregiverDashboard  from './pages/onboarding/CaregiverDashboard'
import CaregiverBrowse     from './pages/onboarding/CaregiverBrowse'
import CaregiverLogin      from './pages/onboarding/CaregiverLogin'
import AgencyOnboarding    from './pages/onboarding/AgencyOnboarding'
import OnboardingErrorBoundary from './components/onboarding/OnboardingErrorBoundary'
import AgencyProfileEdit   from './pages/onboarding/AgencyProfileEdit'
import AgencyDashboard     from './pages/onboarding/AgencyDashboard'
import AgencyLogin         from './pages/onboarding/AgencyLogin'
import ForgotPassword      from './pages/onboarding/ForgotPassword'
import ResetPassword       from './pages/onboarding/ResetPassword'
import VerifyEmployment    from './pages/VerifyEmployment'
import Pricing             from './pages/Pricing'
import FoundingInvite      from './pages/FoundingInvite'
import AdminBilling        from './pages/admin/AdminBilling'
import AdminFoundingInvites from './pages/admin/AdminFoundingInvites'
import AdminLegal          from './pages/admin/AdminLegal'
import AdminLayout         from './admin/AdminLayout'
import AdminSignIn         from './admin/AdminSignIn'
import AdminOverview       from './admin/pages/Overview'
import AdminInsights       from './admin/pages/Insights'
import AdminUsers          from './admin/pages/Users'
import AdminUserDetail     from './admin/pages/UserDetail'
import AdminStaff          from './admin/pages/Staff'
import AdminSecurity       from './admin/pages/Security'
import AdminAudit          from './admin/pages/Audit'
import AdminUiSettings     from './admin/pages/UiSettingsPage'
import AdminPlans          from './admin/pages/Plans'
import AdminRequests       from './admin/pages/Requests'
import AdminModeration     from './admin/pages/Moderation'
import AdminQueueOverview  from './admin/pages/QueueOverview'
import AdminAnnouncements  from './admin/pages/Announcements'
import AdminEmailLog       from './admin/pages/EmailLog'
import AdminEmailTemplates from './admin/pages/EmailTemplates'
import AdminBroadcasts     from './admin/pages/Broadcasts'
import AdminSystemHealth   from './admin/pages/SystemHealth'
import AdminTraining       from './admin/pages/Training'
import AdminStandards      from './admin/pages/StandardsEditor'
import AdminWebsitePages   from './admin/pages/WebsitePages'
import AdminChoiceLists    from './admin/pages/ChoiceLists'
import AdminProfileRules   from './admin/pages/ProfileRules'
import AdminLocationTools  from './admin/pages/LocationTools'
import AdminIntegrations   from './admin/pages/Integrations'
import AdminReportsExports from './admin/pages/ReportsExports'
import AdminConsentRecords from './admin/pages/ConsentRecords'
import AdminPlatformSettings from './admin/pages/PlatformSettings'
import AdminSecuritySettings from './admin/pages/SecuritySettings'
import Unsubscribe         from './pages/Unsubscribe'
import { ApprovalsPage, VerificationPage, HiringPage, FeaturesPage } from './admin/pages/Queues'
import { UiSettingsProvider, UiPage } from './components/ui/UiSettings'
import SiteContent from './components/cms/SiteContent'
import { ListsGate } from './constants/choiceLists'

/* Routes that render their own full-page layout — no shared Navbar/Footer */
const STANDALONE = new Set([
  '/admin',            // whole admin area has its own layout
  '/caregiver/register',
  '/caregiver/profile',
  '/caregiver/profile/edit',
  '/caregiver/dashboard',
  '/caregiver/login',
  '/caregivers/browse',
  '/agency/register',
  '/agency/profile/edit',
  '/agency/dashboard',
  '/agency/login',
  '/admin/login',
  '/admin/dashboard',
  '/admin/billing',
  '/admin/founding-invites',
  '/admin/legal',
  '/forgot-password',
  '/reset-password',
  '/verify-employment', // HR confirmation link (public)
])

function Layout({ children }) {
  const { pathname } = useLocation()

  /* Check both exact match and prefix match */
  const isStandalone = [...STANDALONE].some(p => pathname === p || pathname.startsWith(p + '?') || pathname.startsWith(p + '/'))

  if (isStandalone) {
    /* Standalone pages render their own header and place <SubNav /> directly below it. */
    return <>{children}</>
  }

  return (
    <>
      <Navbar />
      {pathname !== '/' && <SubNav crumbs={false} />}
      <main>{children}</main>
      <Footer />
      <SiteContent />{/* Phase 5b: edits from Admin → Website Pages (renders nothing for visitors) */}
    </>
  )
}

export default function App() {
  const [bootstrapped, setBootstrapped] = useState(false)

  useEffect(() => {
    auth.bootstrap().finally(() => setBootstrapped(true))
  }, [])

  if (!bootstrapped) {
    return <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh' }} aria-live="polite" aria-label="Loading…" />
  }

  return (
    <BrowserRouter>
      <UiSettingsProvider>
      <Layout>
        <Routes>
          {/* ── Marketing site ── */}
          <Route path="/"                element={<Home />} />
          <Route path="/about"           element={<UiPage k="page.about"><About /></UiPage>} />
          <Route path="/for-caregivers"  element={<UiPage k="page.forProfessionals"><ForCaregivers /></UiPage>} />
          <Route path="/for-agencies"    element={<UiPage k="page.forAgencies"><ForAgencies /></UiPage>} />
          <Route path="/standards"       element={<UiPage k="page.standards"><Standards /></UiPage>} />
          <Route path="/how-it-works"    element={<UiPage k="page.how"><HowItWorks /></UiPage>} />
          <Route path="/founding-agency" element={<UiPage k="page.founding"><FoundingAgency /></UiPage>} />
          <Route path="/pricing"         element={<UiPage k="page.pricing"><Pricing /></UiPage>} />
          <Route path="/unsubscribe"     element={<Unsubscribe />} />
          <Route path="/founding/invite/:token" element={<FoundingInvite />} />
          <Route path="/privacy"         element={<LegalPage slug="privacy" title="Privacy Policy" Fallback={Privacy} />} />
          <Route path="/terms"           element={<LegalPage slug="terms" title="Terms of Service" Fallback={Terms} />} />
          <Route path="/refund-policy"   element={<LegalPage slug="refund" title="Refund Policy" />} />
          <Route path="/legal"           element={<LegalPage slug="legal" title="Legal Notice" />} />
          <Route path="/professional-agreement" element={<LegalPage slug="professional-agreement" title="Professional User Agreement" />} />
          <Route path="/code-of-conduct"        element={<LegalPage slug="code-of-conduct" title="Code of Conduct" />} />

          {/* ── Phase 1 — Caregiver ── */}
          <Route path="/caregiver/register"  element={<UiPage k="signup.professional"><ListsGate><OnboardingErrorBoundary><CaregiverOnboarding /></OnboardingErrorBoundary></ListsGate></UiPage>} />
          <Route path="/caregiver/profile"   element={<ListsGate><CaregiverProfile /></ListsGate>} />
          <Route path="/caregiver/profile/edit" element={<ListsGate><CaregiverProfileEdit /></ListsGate>} />
          <Route path="/caregiver/dashboard" element={<ListsGate><CaregiverDashboard /></ListsGate>} />
          <Route path="/caregiver/login"     element={<CaregiverLogin />} />
          <Route path="/caregivers/browse"   element={<ListsGate><CaregiverBrowse /></ListsGate>} />

          {/* ── Phase 1 — Agency ── */}
          <Route path="/agency/register"  element={<UiPage k="signup.employer"><ListsGate><OnboardingErrorBoundary><AgencyOnboarding /></OnboardingErrorBoundary></ListsGate></UiPage>} />
          <Route path="/agency/profile/edit" element={<ListsGate><AgencyProfileEdit /></ListsGate>} />
          <Route path="/agency/dashboard" element={<ListsGate><AgencyDashboard /></ListsGate>} />
          <Route path="/agency/login"     element={<AgencyLogin />} />
          <Route path="/agency/invoices/:id" element={<InvoicePage />} />
          <Route path="/caregiver/invoices/:id" element={<InvoicePage />} />

          {/* ── Admin ── */}
          <Route path="/admin/login"      element={<AdminSignIn />} />
          <Route path="/admin" element={<AdminLayout />}>
            <Route index                  element={<AdminOverview />} />
            <Route path="dashboard"       element={<AdminOverview />} />
            <Route path="insights"        element={<AdminInsights />} />
            <Route path="users/professionals" element={<AdminUsers type="caregiver" />} />
            <Route path="users/employers" element={<AdminUsers type="agency" />} />
            <Route path="users/:userId"   element={<AdminUserDetail />} />
            <Route path="staff"           element={<AdminStaff />} />
            <Route path="approvals"       element={<ApprovalsPage />} />
            <Route path="verification"    element={<VerificationPage />} />
            <Route path="hiring"          element={<HiringPage />} />
            <Route path="billing"         element={<AdminBilling />} />
            <Route path="plans"           element={<AdminPlans />} />
            <Route path="requests"        element={<AdminRequests />} />
            <Route path="moderation"      element={<AdminModeration />} />
            <Route path="queues"          element={<AdminQueueOverview />} />
            <Route path="announcements"   element={<AdminAnnouncements />} />
            <Route path="email-log"       element={<AdminEmailLog />} />
            <Route path="email-templates" element={<AdminEmailTemplates />} />
            <Route path="broadcasts"      element={<AdminBroadcasts />} />
            <Route path="founding-invites" element={<AdminFoundingInvites />} />
            <Route path="legal"           element={<AdminLegal />} />
            <Route path="features"        element={<FeaturesPage />} />
            <Route path="ui-settings"     element={<AdminUiSettings />} />
            <Route path="audit"           element={<AdminAudit />} />
            <Route path="security"        element={<AdminSecurity />} />
            <Route path="training"        element={<AdminTraining />} />
            <Route path="standards"       element={<AdminStandards />} />
            <Route path="website-pages"   element={<AdminWebsitePages />} />
            <Route path="choice-lists"    element={<AdminChoiceLists />} />
            <Route path="profile-rules"   element={<AdminProfileRules />} />
            <Route path="location-tools"  element={<AdminLocationTools />} />
            <Route path="system-health"   element={<AdminSystemHealth />} />
            <Route path="integrations"    element={<AdminIntegrations />} />
            <Route path="reports"         element={<AdminReportsExports />} />
            <Route path="consents"        element={<AdminConsentRecords />} />
            <Route path="platform-settings" element={<AdminPlatformSettings />} />
            <Route path="security-settings" element={<AdminSecuritySettings />} />
          </Route>

          {/* ── Auth pages (standalone — no Navbar/Footer) ── */}
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password"  element={<ResetPassword />} />
          <Route path="/verify-employment/:token" element={<VerifyEmployment />} />
        </Routes>
      </Layout>
      </UiSettingsProvider>
    </BrowserRouter>
  )
}

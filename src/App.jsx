import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom'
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
import AgencyProfileEdit   from './pages/onboarding/AgencyProfileEdit'
import AgencyDashboard     from './pages/onboarding/AgencyDashboard'
import AgencyLogin         from './pages/onboarding/AgencyLogin'
import AdminLogin          from './pages/onboarding/AdminLogin'
import AdminDashboard      from './pages/onboarding/AdminDashboard'
import ForgotPassword      from './pages/onboarding/ForgotPassword'
import ResetPassword       from './pages/onboarding/ResetPassword'
import VerifyEmployment    from './pages/VerifyEmployment'
import Pricing             from './pages/Pricing'
import FoundingInvite      from './pages/FoundingInvite'
import AdminBilling        from './pages/admin/AdminBilling'
import AdminFoundingInvites from './pages/admin/AdminFoundingInvites'
import AdminLegal          from './pages/admin/AdminLegal'

/* Routes that render their own full-page layout — no shared Navbar/Footer */
const STANDALONE = new Set([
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
    </>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <Layout>
        <Routes>
          {/* ── Marketing site ── */}
          <Route path="/"                element={<Home />} />
          <Route path="/about"           element={<About />} />
          <Route path="/for-caregivers"  element={<ForCaregivers />} />
          <Route path="/for-agencies"    element={<ForAgencies />} />
          <Route path="/standards"       element={<Standards />} />
          <Route path="/how-it-works"    element={<HowItWorks />} />
          <Route path="/founding-agency" element={<FoundingAgency />} />
          <Route path="/pricing"         element={<Pricing />} />
          <Route path="/founding/invite/:token" element={<FoundingInvite />} />
          <Route path="/privacy"         element={<LegalPage slug="privacy" title="Privacy Policy" Fallback={Privacy} />} />
          <Route path="/terms"           element={<LegalPage slug="terms" title="Terms of Service" Fallback={Terms} />} />
          <Route path="/refund-policy"   element={<LegalPage slug="refund" title="Refund Policy" />} />
          <Route path="/legal"           element={<LegalPage slug="legal" title="Legal Notice" />} />

          {/* ── Phase 1 — Caregiver ── */}
          <Route path="/caregiver/register"  element={<CaregiverOnboarding />} />
          <Route path="/caregiver/profile"   element={<CaregiverProfile />} />
          <Route path="/caregiver/profile/edit" element={<CaregiverProfileEdit />} />
          <Route path="/caregiver/dashboard" element={<CaregiverDashboard />} />
          <Route path="/caregiver/login"     element={<CaregiverLogin />} />
          <Route path="/caregivers/browse"   element={<CaregiverBrowse />} />

          {/* ── Phase 1 — Agency ── */}
          <Route path="/agency/register"  element={<AgencyOnboarding />} />
          <Route path="/agency/profile/edit" element={<AgencyProfileEdit />} />
          <Route path="/agency/dashboard" element={<AgencyDashboard />} />
          <Route path="/agency/login"     element={<AgencyLogin />} />
          <Route path="/agency/invoices/:id" element={<InvoicePage />} />

          {/* ── Admin ── */}
          <Route path="/admin/login"      element={<AdminLogin />} />
          <Route path="/admin/dashboard"  element={<AdminDashboard />} />
          <Route path="/admin/billing"    element={<AdminBilling />} />
          <Route path="/admin/founding-invites" element={<AdminFoundingInvites />} />
          <Route path="/admin/legal"      element={<AdminLegal />} />

          {/* ── Auth pages (standalone — no Navbar/Footer) ── */}
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password"  element={<ResetPassword />} />
          <Route path="/verify-employment/:token" element={<VerifyEmployment />} />
        </Routes>
      </Layout>
    </BrowserRouter>
  )
}

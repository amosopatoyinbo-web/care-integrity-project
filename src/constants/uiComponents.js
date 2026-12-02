/* User-side components the admin can show or hide (Admin → UI Settings).
   Each item is hidden by a CSS selector (existing class or a data-ui="<key>" attribute) and, for pages,
   by its route (the page shows a friendly "not available" message). Anything not switched off is shown.
   Hiding never changes security or data rules: server-side features keep their own switches. */
const dataUi = key => `[data-ui="${key}"]`
const link = path => `a[href="${path}"]`

export const UI_GROUPS = [
  { key: 'home', label: 'Home page sections', description: 'Sections of the public home page, in page order.', items: [
    { key: 'home.hero', label: 'Hero banner', selector: '.h-hero', preview: '/' },
    { key: 'home.trust', label: 'Trust strip', selector: '.h-trust', preview: '/' },
    { key: 'home.why', label: 'Why Care Integrity matters', selector: '.h-why', preview: '/' },
    { key: 'home.how', label: 'How it works (5 steps)', selector: '.h-how', preview: '/' },
    { key: 'home.professionals', label: 'For healthcare professionals', selector: '.h-cg', preview: '/' },
    { key: 'home.employers', label: 'For agencies', selector: '.h-ag', preview: '/' },
    { key: 'home.standards', label: 'The 10 Standards', selector: '.h-std', preview: '/' },
    { key: 'home.equip', label: 'Equip section', selector: '.h-equip', preview: '/' },
    { key: 'home.accountability', label: 'Accountability section', selector: '.h-acct', preview: '/' },
    { key: 'home.grow', label: 'Grow section', selector: '.h-grow', preview: '/' },
    { key: 'home.settings', label: 'Care settings section', selector: '.h-settings', preview: '/' },
    { key: 'home.founding', label: 'Founding Agency section', selector: '.h-founding', preview: '/' },
    { key: 'home.final', label: 'Final call to action', selector: '.h-final', preview: '/' },
    { key: 'home.campaign', label: 'Campaign band', selector: '.h-campaign', preview: '/' },
  ] },
  { key: 'pages', label: 'Website pages', description: 'Hiding a page removes its links and shows "not available" at its address.', items: [
    { key: 'page.about', label: 'About', route: '/about', selector: link('/about'), preview: '/about' },
    { key: 'page.standards', label: 'Our 10 Standards', route: '/standards', selector: link('/standards'), preview: '/standards' },
    { key: 'page.how', label: 'How It Works', route: '/how-it-works', selector: link('/how-it-works'), preview: '/how-it-works' },
    { key: 'page.forProfessionals', label: 'For Healthcare Professionals', route: '/for-caregivers', selector: link('/for-caregivers'), preview: '/for-caregivers' },
    { key: 'page.forAgencies', label: 'For Agencies', route: '/for-agencies', selector: link('/for-agencies'), preview: '/for-agencies' },
    { key: 'page.founding', label: 'Founding Agency Program', route: '/founding-agency', selector: link('/founding-agency'), preview: '/founding-agency' },
    { key: 'page.pricing', label: 'Packages & Pricing', route: '/pricing', selector: link('/pricing'), preview: '/pricing' },
  ] },
  { key: 'signup', label: 'Registration', description: 'Pause new sign-ups. Existing users can still sign in.', items: [
    { key: 'signup.professional', label: 'Healthcare professional sign-up', route: '/caregiver/register', selector: 'a[href^="/caregiver/register"]', message: 'New professional registrations are paused for the moment. Please check back soon.' },
    { key: 'signup.employer', label: 'Employer (agency) sign-up', route: '/agency/register', selector: 'a[href^="/agency/register"]', message: 'New employer registrations are paused for the moment. Please contact us if you would like to join.' },
  ] },
  { key: 'nav', label: 'Navigation, footer and pop-ups', items: [
    { key: 'nav.professionalLogin', label: 'Professional Login buttons', selector: link('/caregiver/login') },
    { key: 'nav.agencyLogin', label: 'Agency Login buttons', selector: link('/agency/login') },
    { key: 'footer.legal', label: 'Footer legal links', selector: '.footer__legal-links' },
    { key: 'footer.mission', label: 'Footer mission line', selector: '.footer__mission' },
    { key: 'popup.profileCompletion', label: 'Profile completion pop-up', description: 'The reminder pop-up that asks users to finish their profile.', selector: '.pc-modal' },
    { key: 'card.profileCompletion', label: 'Profile completion card on dashboards', selector: '.pc-card' },
  ] },
  { key: 'cgdash', label: 'Professional dashboard tabs', description: 'Overview always stays visible.', items: [
    { key: 'cgdash.requests', label: 'Interview Requests', selector: dataUi('cgdash.requests') },
    { key: 'cgdash.profile', label: 'My Profile', selector: dataUi('cgdash.profile') },
    { key: 'cgdash.credentials', label: 'Credentials & Training', selector: dataUi('cgdash.credentials') },
    { key: 'cgdash.employment', label: 'Employment History', selector: dataUi('cgdash.employment') },
    { key: 'cgdash.recognition', label: 'Recognition', selector: dataUi('cgdash.recognition'), note: 'Also needs the Recognition feature switch.' },
    { key: 'cgdash.training', label: 'Training', selector: dataUi('cgdash.training'), note: 'Shown once at least one lesson is published.' },
  ] },
  { key: 'agdash', label: 'Employer dashboard tabs', description: 'Overview always stays visible.', items: [
    { key: 'agdash.caregivers', label: 'Professionals (search)', selector: dataUi('agdash.caregivers') },
    { key: 'agdash.requests', label: 'Interview Requests', selector: dataUi('agdash.requests') },
    { key: 'agdash.verifications', label: 'Employment Verification', selector: dataUi('agdash.verifications') },
    { key: 'agdash.recognition', label: 'Professional Recognition', selector: dataUi('agdash.recognition'), note: 'Also needs the Recognition feature switch.' },
    { key: 'agdash.accountability', label: 'Accountability Reports', selector: dataUi('agdash.accountability'), note: 'Also needs the Accountability feature switch.' },
    { key: 'agdash.membership', label: 'Membership', selector: dataUi('agdash.membership') },
    { key: 'agdash.profile', label: 'Organization Profile', selector: dataUi('agdash.profile') },
  ] },
  { key: 'profile', label: 'Professional profile sections', description: 'What employers see on a professional profile.', items: [
    { key: 'profile.bio', label: 'Professional bio', selector: dataUi('profile.bio') },
    { key: 'profile.experience', label: 'Experience & skills', selector: dataUi('profile.experience') },
    { key: 'profile.area', label: 'Service area & travel', selector: dataUi('profile.area') },
    { key: 'profile.credentials', label: 'Training & credentials', selector: dataUi('profile.credentials') },
    { key: 'profile.certificates', label: 'Care Integrity Standards certificates', selector: dataUi('profile.certificates') },
    { key: 'profile.employment', label: 'Employment history', selector: dataUi('profile.employment') },
  ] },
  { key: 'browse', label: 'Search filters', description: 'Filters on Browse Professionals.', items: [
    { key: 'browse.distance', label: 'Distance (radius) filter', selector: '.cbs-distance' },
    { key: 'browse.area', label: 'Area name filter', selector: dataUi('browse.area') },
    { key: 'browse.experience', label: 'Experience filter', selector: dataUi('browse.experience') },
    { key: 'browse.travel', label: 'Travel radius filter', selector: dataUi('browse.travel') },
    { key: 'browse.availability', label: 'Availability filter', selector: dataUi('browse.availability') },
    { key: 'browse.verification', label: 'Verification filters', selector: '.cbs-checks' },
    { key: 'browse.group.skills', label: 'Skills filter', selector: dataUi('browse.group.skills') },
    { key: 'browse.group.certifications', label: 'Certifications filter', selector: dataUi('browse.group.certifications') },
    { key: 'browse.group.services-provided', label: 'Services provided filter', selector: dataUi('browse.group.services-provided') },
    { key: 'browse.group.care-experience', label: 'Care experience filter', selector: dataUi('browse.group.care-experience') },
    { key: 'browse.group.care-settings', label: 'Care settings filter', selector: dataUi('browse.group.care-settings') },
  ] },
]
export const UI_ITEMS = UI_GROUPS.flatMap(g => g.items.map(i => ({ ...i, group: g.key })))
export const UI_BY_KEY = Object.fromEntries(UI_ITEMS.map(i => [i.key, i]))

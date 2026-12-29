/* ============================================================
   THE CARE INTEGRITY PROJECT — API Client
   Centralises all fetch calls to the backend.
   Handles in-memory session, refresh, and error normalisation.
   ============================================================ */

const BASE = import.meta.env.VITE_API_URL || 'http://localhost:4000/api'

/* -- In-memory session module ------------------------------ */

let _accessToken = null
let _user = null

export const auth = {
  setSession:   (accessToken, user) => { _accessToken = accessToken; _user = user },
  clearSession: () => { _accessToken = null; _user = null },
  getAccess:    () => _accessToken,
  getUser:      () => _user,
  isLoggedIn:   () => !!_accessToken,
  // Legacy compatibility shims so callers that use setTokens/setUser/clearTokens still work
  setTokens:    (a) => { _accessToken = a },
  setUser:      (u) => { _user = u },
  clearTokens:  () => { _accessToken = null; _user = null },
  /** Bootstrap: attempt a silent refresh on page load.
   *  Returns true if a session was established, false otherwise. */
  bootstrap: async () => {
    try {
      const res = await fetch(`${BASE}/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
      })
      if (!res.ok) return false
      const data = await res.json()
      if (data.accessToken) {
        _accessToken = data.accessToken
        if (data.user) _user = data.user
        return true
      }
      return false
    } catch { return false }
  },
}

/* -- CSRF token cache -------------------------------------- */

let _csrfToken = null
let _csrfFetchedAt = 0
const CSRF_TTL = 4 * 60 * 1000 // 4 minutes

export async function getCsrfToken(force = false) {
  const now = Date.now()
  if (!force && _csrfToken && now - _csrfFetchedAt < CSRF_TTL) return _csrfToken
  try {
    const res = await fetch(`${BASE}/auth/csrf-token`, {
      method: 'GET',
      credentials: 'include',
    })
    if (res.status === 403) {
      if (force) return null // already retried once — do not recurse further
      _csrfToken = null
      _csrfFetchedAt = 0
      return getCsrfToken(true)
    }
    if (!res.ok) return null
    const data = await res.json()
    _csrfToken = data.csrfToken || data.token || null
    _csrfFetchedAt = now
    return _csrfToken
  } catch { return null }
}

/* -- Core fetch wrapper ------------------------------------ */

const MUTATING = new Set(['POST', 'PUT', 'PATCH', 'DELETE'])

async function request(path, options = {}, retry = true, isPostRegistration = false) {
  console.log(`[API] Request: ${options.method || 'GET'} ${path}`)
  
  const token = auth.getAccess()
  const method = (options.method || 'GET').toUpperCase()

  // Attach CSRF token for all state-changing requests
  let csrfHeader = {}
  if (MUTATING.has(method)) {
    const csrf = await getCsrfToken()
    if (csrf) csrfHeader = { 'X-CSRF-Token': csrf }
  }

  const headers = {
    ...(options.body && !(options.body instanceof FormData)
      ? { 'Content-Type': 'application/json' }
      : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...csrfHeader,
    ...options.headers,
  }

  // Add timeout controller for cold start handling
  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), 30000) // 30 second timeout

  try {
    console.log(`[API] Fetching: ${BASE}${path}`)
    const res = await fetch(`${BASE}${path}`, {
      ...options,
      headers,
      credentials: 'include',
      signal: controller.signal,
      body: options.body instanceof FormData
        ? options.body
        : options.body ? JSON.stringify(options.body) : undefined,
    })

    clearTimeout(timeoutId)
    console.log(`[API] Response status: ${res.status}`)

    let data
    try { 
      data = await res.json()
    } catch { 
      data = {}
      console.warn(`[API] No JSON data in response`)
    }

    // Auto-refresh on 401 (but only for protected routes, not auth endpoints)
    if (res.status === 401 && retry && !path.includes('/auth/') && !/^\/admin-auth\/(password|setup|verify|device)/.test(path)) {
      console.log(`[API] 401 detected, attempting token refresh...`)
      
      // If this is right after registration, add a small delay to allow DB sync
      if (isPostRegistration) {
        console.log(`[API] Post-registration request, waiting 500ms for DB sync...`)
        await new Promise(resolve => setTimeout(resolve, 500))
      }
      
      const refreshed = await tryRefresh()
      if (refreshed) {
        console.log(`[API] Token refreshed, retrying request`)
        return request(path, options, false, false) // Don't retry again or add delay
      }
      
      // Token refresh failed - clear auth and throw error (let React components handle navigation)
      console.error(`[API] ? Token refresh failed`)
      console.error(`[API] Path: ${path}`)
      auth.clearSession()
      const err = new Error('Session expired. Please log in again.')
      err.status = 401
      throw err
    }

    if (!res.ok) {
      const err = new Error(data.error || (typeof data.message === 'string' && data.message) || `Request failed (${res.status})`)
      err.status = res.status
      err.code = data.code
      err.errors = data.errors
      console.error(`[API] Request failed:`, err)
      throw err
    }

    return data
  } catch (err) {
    clearTimeout(timeoutId)
    
    // Handle timeout/abort errors
    if (err.name === 'AbortError') {
      console.error(`[API] Request timeout`)
      const timeoutErr = new Error('Request timed out. The server may be waking up. Please try again.')
      timeoutErr.status = 408
      throw timeoutErr
    }
    
    // Handle network errors
    if (err.message === 'Failed to fetch' || err.message?.includes('network')) {
      console.error(`[API] Network error`)
      const networkErr = new Error('Network error. Please check your internet connection.')
      networkErr.status = 0
      throw networkErr
    }
    
    console.error(`[API] Request error:`, err)
    throw err
  }
}

async function tryRefresh() {
  try {
    const res = await fetch(`${BASE}/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
    })
    if (!res.ok) return false
    const { accessToken, user } = await res.json()
    if (!accessToken) return false
    _accessToken = accessToken
    if (user) _user = user
    return true
  } catch { return false }
}

/* -- Convenience methods ----------------------------------- */

const api = {
  get:    (path, opts)   => request(path, { method: 'GET',    ...opts }),
  post:   (path, body)   => request(path, { method: 'POST',   body }),
  put:    (path, body)   => request(path, { method: 'PUT',    body }),
  patch:  (path, body)   => request(path, { method: 'PATCH',  body }),
  delete: (path)         => request(path, { method: 'DELETE' }),
  upload: (path, form)   => request(path, { method: 'POST',   body: form }),
  // Authenticated file download (CSV exports)
  download: async (path, filename) => {
    const res = await fetch(`${BASE}${path}`, { credentials: 'include', headers: auth.getAccess() ? { Authorization: `Bearer ${auth.getAccess()}` } : {} })
    if (!res.ok) { let d = {}; try { d = await res.json() } catch { /* not json */ } throw new Error(d.error || `Download failed (${res.status})`) }
    const blob = await res.blob()
    const url = URL.createObjectURL(blob)
    const a = Object.assign(document.createElement('a'), { href: url, download: filename })
    document.body.appendChild(a); a.click(); a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 2000)
  },
  // Special method for post-registration requests with retry logic
  postRegistration: (path, body) => request(path, { method: 'POST', body }, true, true),
}

/* -- Auth endpoints ---------------------------------------- */

export const authApi = {
  /** Live sign-up check. Resolves { valid, available }. */
  checkEmail: (email) => api.post('/auth/check-email', { email }),
  register: async (data) => {
    console.log('[authApi] register called')
    return api.post('/auth/register', data)
  },
  login: async (email, password) => {
    console.log('[authApi] login called for:', email)
    return api.post('/auth/login', { email, password })
  },
  // OTP-based login (2-step process)
  initiateLogin: async (email, password) => {
    console.log('[authApi] initiateLogin called for:', email)
    return api.post('/auth-otp/initiate-login', { email, password })
  },
  verifyLoginOTP: async (email, otp, sessionToken) => {
    console.log('[authApi] verifyLoginOTP called for:', email)
    return api.post('/auth-otp/verify-login', { email, otp, sessionToken })
  },
  // OTP-based signup (2-step process)
  initiateSignup: async (email, role) => {
    console.log('[authApi] initiateSignup called for:', email, role)
    return api.post('/auth-otp/initiate-signup', { email, role })
  },
  verifySignupOTP: async (email, otp, sessionToken) => {
    console.log('[authApi] verifySignupOTP called for:', email)
    return api.post('/auth-otp/verify-signup', { email, otp, sessionToken })
  },
  logout:         ()                 => api.post('/auth/logout', {}),
  me:             ()                 => api.get('/auth/me'),
  changePassword: (cur, next)        => api.post('/auth/change-password', { currentPassword: cur, newPassword: next }),
  forgotPassword: (email)            => api.post('/auth/forgot-password', { email }),
  verifyOTP:      (email, otp)       => api.post('/auth/verify-otp', { email, otp }),
  // HIGH-2 fix: The verification token is now delivered as an HttpOnly cookie by /verify-otp.
  // The frontend never touches the token — just sends email + newPassword; the cookie is attached automatically.
  resetPassword:  (email, newPassword) => api.post('/auth/reset-password', { email, newPassword }),
}

/* -- Caregiver endpoints ----------------------------------- */

export const caregiverApi = {
  register: async (data) => {
    console.log('[caregiverApi] register called')
    return api.post('/caregivers/register', data)
  },
  /** Search/list. Accepts any server filter (q, roles, skills, services, experience, settings,
   *  certifications, license, verified, verifiedCreds, employmentStatus, employmentTypes, shifts,
   *  minYears, minTravel, location, sort, page, limit). Arrays are sent comma-separated; empty
   *  values are skipped. */
  list: (params = {}) => {
    const query = new URLSearchParams()
    for (const [k, v] of Object.entries({ page: 1, ...params })) {
      if (v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0)) continue
      query.append(k, Array.isArray(v) ? v.join(',') : String(v))
    }
    return api.get(`/caregivers?${query.toString()}`)
  },
  getById:     (id)         => api.get(`/caregivers/${id}`),
  getMe:       ()           => api.get('/caregivers/me'),
  create:      (data)       => api.post('/caregivers', data),
  updateMe:    (data)       => api.put('/caregivers/me', data),
  deleteMe:    ()           => api.delete('/caregivers/me'),
  setVisibility: (visible)  => api.patch('/caregivers/me/visibility', { visible }),

  // Credentials
  getCredentials:       ()          => api.get('/caregivers/me/credentials'),
  credentialDocument:   (id)        => api.get(`/caregivers/me/credentials/${id}/document`), // { url } short-lived
  addCredential:        (data)      => api.postRegistration('/caregivers/me/credentials', data),
  updateCredential:     (id, data)  => api.put(`/caregivers/me/credentials/${id}`, data),
  deleteCredential:     (id)        => api.delete(`/caregivers/me/credentials/${id}`),

  // Employment
  getEmployment:        ()          => api.get('/caregivers/me/employment'),
  addEmployment:        (data)      => api.postRegistration('/caregivers/me/employment', data),
  updateEmployment:     (id, data)  => api.put(`/caregivers/me/employment/${id}`, data),
  deleteEmployment:     (id)        => api.delete(`/caregivers/me/employment/${id}`),
  deleteById:           (id)        => api.delete(`/caregivers/${id}`),  // Admin only
}

/* -- Agency endpoints -------------------------------------- */

export const agencyApi = {
  /** Employer picker: agencies on the platform matching q (min 2 chars). */
  searchDirectory: (q) => api.get(`/agencies/directory/search?q=${encodeURIComponent(q)}`),
  register: async (data) => {
    console.log('[agencyApi] register called')
    return api.post('/agencies/register', data)
  },
  list:     (page = 1)  => api.get(`/agencies?page=${page}`),
  getById:  (id)        => api.get(`/agencies/${id}`),
  getMe:    ()          => api.get('/agencies/me'),
  create:   (data)      => api.post('/agencies', data),
  updateMe: (data)      => api.put('/agencies/me', data),
  deleteMe: ()          => api.delete('/agencies/me'),
  deleteById: (id)      => api.delete(`/agencies/${id}`),  // Admin only
}

/* -- Interview request endpoints --------------------------- */

export const requestApi = {
  list:     (status)      => api.get(`/requests${status ? `?status=${status}` : ''}`),
  getById:  (id)          => api.get(`/requests/${id}`),
  send:     (data)        => api.post('/requests', data),
  respond:  (id, data)    => api.patch(`/requests/${id}`, data),
  withdraw: (id)          => api.delete(`/requests/${id}`),
  schedule: (id, data)    => api.patch(`/requests/${id}/schedule`, data),
  hire:     (id)          => api.patch(`/requests/${id}/hire`),
  confirmSchedule: (id)       => api.patch(`/requests/${id}/confirm-schedule`),
  proposeTime:     (id, data) => api.patch(`/requests/${id}/propose-time`, data),
  setMeetingLink:  (id, data) => api.patch(`/requests/${id}/meeting-link`, data),
  notSelected:     (id)       => api.patch(`/requests/${id}/not-selected`),
  sendOffer:       (id, data) => api.patch(`/requests/${id}/offer`, data),
  respondOffer:    (id, data) => api.patch(`/requests/${id}/offer/respond`, data),
}

/* -- Recognition endpoints --------------------------------- */

export const recognitionApi = {
  getByCaregiverId: (caregiverId) => api.get(`/recognition?caregiverId=${caregiverId}`),
  getByAgencyId:    (agencyId)    => api.get(`/recognition?agencyId=${agencyId}`),
  give:             (data)        => api.post('/recognition', data),
  remove:           (id)          => api.delete(`/recognition/${id}`),
}

/* -- Verification endpoints -------------------------------- */

/* Employment verification (caregiver + admin) and the public HR confirmation link */
export const employmentVerificationApi = {
  mine:        ()          => api.get('/employment-verifications/mine'),
  request:     (data)      => api.post('/employment-verifications', data),   // { employmentId, hrEmail, hrName, note, evidence:[{key,token,name}] }
  update:      (id, data)  => api.patch(`/employment-verifications/${id}`, data),
  cancel:      (id)        => api.delete(`/employment-verifications/${id}`),
  evidenceUrl: (id, evId)  => api.get(`/employment-verifications/mine/${id}/evidence/${evId}`),
  // admin
  adminList:    (status)   => api.get(`/employment-verifications/admin/list${status ? `?status=${status}` : ''}`),
  adminEvidence:(id, evId) => api.get(`/employment-verifications/admin/${id}/evidence/${evId}`),
  approve:      (id, reason) => api.post(`/employment-verifications/admin/${id}/approve`, { reason }),
  decline:      (id, reason) => api.post(`/employment-verifications/admin/${id}/decline`, { reason }),
  requestInfo:  (id, reason) => api.post(`/employment-verifications/admin/${id}/request-info`, { reason }),
  resendHr:     (id)       => api.post(`/employment-verifications/admin/${id}/resend-hr`),
}
export const hrVerificationApi = {
  get:     (token)       => api.get(`/hr-verification/${encodeURIComponent(token)}`),
  respond: (token, data) => api.post(`/hr-verification/${encodeURIComponent(token)}`, data),
}

/* Consent-based access to credential documents */
export const documentAccessApi = {
  request:   (caregiverId, credentialId, message) => api.post('/document-access', { caregiverId, credentialId, message }),
  mine:      (caregiverId) => api.get(`/document-access/mine${caregiverId ? `?caregiverId=${caregiverId}` : ''}`),
  view:      (id)          => api.get(`/document-access/${id}/document`),
  withdraw:  (id)          => api.delete(`/document-access/${id}`),
  incoming:  ()            => api.get('/document-access/incoming'),
  decide:    (id, action, note) => api.patch(`/document-access/${id}`, { action, note }),
  adminList: (status)      => api.get(`/document-access/admin/list${status ? `?status=${status}` : ''}`),
  adminCancel: (id, note)  => api.patch(`/document-access/admin/${id}/cancel`, { note }),
}

/* Admin credential document review */
export const billingApi = {
  plans:    ()      => api.get('/billing/plans'),
  invite:   (token) => api.get(`/billing/invite/${encodeURIComponent(token)}`),
  me:       ()      => api.get('/billing/me'),
  claim:    (token) => api.post('/billing/founding/claim', { token }),
  activate: ()      => api.post('/billing/founding/activate', {}),
  details:  ()      => api.get('/billing/details'),
  saveDetails: (d)  => api.put('/billing/details', d),
  quote:    (planId, code) => api.get(`/billing/quote${planId || code ? `?${new URLSearchParams(Object.entries({ planId, code }).filter(([, v]) => v)).toString()}` : ''}`),
  consent:  (planId) => api.get(`/billing/consent${planId ? `?planId=${planId}` : ''}`),
  giveConsent: (documents, planId) => api.post('/billing/consent', { accepted: true, documents, ...(planId ? { planId } : {}) }),
  changePlan: (d)    => api.post('/billing/change-plan', d),              // { planId, consentId, method, code, useSavedCard }
  cancelChange: ()   => api.delete('/billing/change-plan'),
  invoicePdf: (id, number) => api.download(`/billing/invoices/${id}/pdf`, `${number || 'invoice'}.pdf`),
  checkout:  (d)       => api.post('/billing/checkout', d),                 // { method, consentId }
  invoices:  ()        => api.get('/billing/invoices'),
  invoice:   (id)      => api.get(`/billing/invoices/${id}`),
  payInvoice: (id, d)  => api.post(`/billing/invoices/${id}/pay`, d),        // { method, useSavedCard }
  confirmInvoice: (id) => api.post(`/billing/invoices/${id}/confirm`, {}),
  cancel:    ()        => api.post('/billing/cancel', {}),
  resume:    ()        => api.post('/billing/resume', {}),
  cardSetup: ()        => api.post('/billing/card/setup', {}),
  cardConfirm: (setupIntentId) => api.post('/billing/card/confirm', { setupIntentId }),
  renewalMethod: (provider)    => api.put('/billing/renewal-method', { provider }),
}
export const adminBillingApi = {
  settings:       ()           => api.get('/admin/billing/settings'),
  updateSettings: (patch)      => api.put('/admin/billing/settings', patch),
  memberships:    ()           => api.get('/admin/billing/memberships'),
  invites:        ()           => api.get('/admin/billing/invites'),
  invite:         (data)       => api.post('/admin/billing/invites', data),
  resend:         (id)         => api.post(`/admin/billing/invites/${id}/resend`, {}),
  revoke:         (id)         => api.post(`/admin/billing/invites/${id}/revoke`, {}),
  extend:         (id, days)   => api.post(`/admin/billing/invites/${id}/extend`, { days }),
  activate:       (id)         => api.post(`/admin/billing/invites/${id}/activate`, {}),
  taxRules:       ()           => api.get('/admin/billing/tax-rules'),
  createTaxRule:  (r)          => api.post('/admin/billing/tax-rules', r),
  updateTaxRule:  (id, r)      => api.put(`/admin/billing/tax-rules/${id}`, r),
  deleteTaxRule:  (id)         => api.delete(`/admin/billing/tax-rules/${id}`),
  taxPreview:     (q)          => api.post('/admin/billing/tax-preview', q),
  invoices:       (status)     => api.get(`/admin/billing/invoices${status ? `?status=${status}` : ''}`),
  refund:         (id, d)      => api.post(`/admin/billing/invoices/${id}/refund`, d),
  runRenewals:    ()           => api.post('/admin/billing/run-renewals', {}),
  markPaid:       (id, d)      => api.post(`/admin/billing/invoices/${id}/mark-paid`, d),
  voidInvoice:    (id, reason) => api.post(`/admin/billing/invoices/${id}/void`, { reason }),
  invoicePdf:     (id, number) => api.download(`/admin/billing/invoices/${id}/pdf`, `${number || 'invoice'}.pdf`),
  taxReport:      (q)          => api.get(`/admin/billing/tax-report?${new URLSearchParams(q).toString()}`),
  taxReportCsv:   (q)          => api.download(`/admin/billing/tax-report?${new URLSearchParams({ ...q, format: 'csv' }).toString()}`, `tax-report-${q.from}-to-${q.to}.csv`),
}
/* Public legal pages and the admin editor */
export const legalApi = {
  list: ()     => api.get('/legal'),
  page: (slug) => api.get(`/legal/${encodeURIComponent(slug)}`),
}
export const adminLegalApi = {
  list:        ()               => api.get('/admin/legal'),
  get:         (slug)           => api.get(`/admin/legal/${slug}`),
  version:     (slug, id)       => api.get(`/admin/legal/${slug}/versions/${id}`),
  saveDraft:   (slug, d)        => api.put(`/admin/legal/${slug}/draft`, d),
  preview:     (slug, markdown) => api.post(`/admin/legal/${slug}/preview`, { markdown }),
  importFile:  (slug, file)     => { const f = new FormData(); f.append('file', file); return api.upload(`/admin/legal/${slug}/import`, f) },
  attachPdf:   (slug, file)     => { const f = new FormData(); f.append('file', file); return api.upload(`/admin/legal/${slug}/pdf`, f) },
  removePdf:   (slug)           => api.delete(`/admin/legal/${slug}/pdf`),
  publish:     (slug)           => api.post(`/admin/legal/${slug}/publish`, {}),
  discard:     (slug)           => api.delete(`/admin/legal/${slug}/draft`),
  restore:     (slug, id)       => api.post(`/admin/legal/${slug}/restore/${id}`, {}),
}
/* ── Admin system ── */
const qs = o => { const s = new URLSearchParams(Object.entries(o || {}).filter(([, v]) => v !== undefined && v !== null && v !== '')).toString(); return s ? `?${s}` : '' }
export const adminAuthApi = {
  setPassword: (challengeToken, newPassword)  => api.post('/admin-auth/password', { challengeToken, newPassword }),
  setupStart:  (challengeToken)               => api.post('/admin-auth/setup/start', { challengeToken }),
  setupConfirm: (challengeToken, code, trustDevice) => api.post('/admin-auth/setup/confirm', { challengeToken, code, trustDevice }),
  verify:      (challengeToken, d)            => api.post('/admin-auth/verify', { challengeToken, ...d }),  // { code | backupCode, trustDevice }
  device:      (challengeToken)               => api.post('/admin-auth/device', { challengeToken }),
  me:          ()                             => api.get('/admin-auth/me'),
  updateName:  (name)                         => api.put('/admin-auth/me/profile', { name }),
  changePassword: (currentPassword, newPassword) => api.post('/admin-auth/me/password', { currentPassword, newPassword }),
  newBackupCodes: (code)                      => api.post('/admin-auth/me/backup-codes', { code }),
  removeDevice: (id)                          => api.delete(`/admin-auth/me/devices${id ? `/${id}` : ''}`),
  sessionPolicy: ()                          => api.get('/admin-auth/session-policy'),
  saveSessionPolicy: (d)                      => api.put('/admin-auth/session-policy', d),
}
export const staffApi = {
  list:     (status)   => api.get(`/admin/staff${qs({ status })}`),
  get:      (id)       => api.get(`/admin/staff/${id}`),
  create:   (d)        => api.post('/admin/staff', d),
  update:   (id, d)    => api.put(`/admin/staff/${id}`, d),
  resetPassword: (id, d) => api.post(`/admin/staff/${id}/reset-password`, d || {}),
  reset2fa: (id)       => api.post(`/admin/staff/${id}/reset-2fa`, {}),
  setTwoFactor: (id, required) => api.put(`/admin/staff/${id}/two-factor`, { required }),
  suspend:  (id, reason) => api.post(`/admin/staff/${id}/suspend`, { reason }),
  reactivate: (id)     => api.post(`/admin/staff/${id}/reactivate`, {}),
  signout:  (id)       => api.post(`/admin/staff/${id}/signout`, {}),
  remove:   (id)       => api.delete(`/admin/staff/${id}`),
}
export const rolesApi = {
  list:   ()       => api.get('/admin/roles'),
  create: (d)      => api.post('/admin/roles', d),
  update: (id, d)  => api.put(`/admin/roles/${id}`, d),
  clone:  (id)     => api.post(`/admin/roles/${id}/clone`, {}),
  remove: (id)     => api.delete(`/admin/roles/${id}`),
}
export const adminUsersApi = {
  list:     (q)        => api.get(`/admin/users${qs(q)}`),
  export:   (q)        => api.download(`/admin/users/export${qs(q)}`, `${q.type === 'agency' ? 'employers' : 'professionals'}-${new Date().toISOString().slice(0, 10)}.csv`),
  get:      (id)       => api.get(`/admin/users/${id}`),
  suspend:  (id, d)    => api.post(`/admin/users/${id}/suspend`, d),
  reactivate: (id, d)  => api.post(`/admin/users/${id}/reactivate`, d || {}),
  signout:  (id)       => api.post(`/admin/users/${id}/signout`, {}),
  passwordReset: (id)  => api.post(`/admin/users/${id}/password-reset`, {}),
  addNote:  (id, text) => api.post(`/admin/users/${id}/notes`, { text }),
  changeEmail: (id, d) => api.put(`/admin/users/${id}/email`, d),
  editProfile: (id, fields, reason) => api.put(`/admin/users/${id}/profile`, { fields, reason }),
  removePhoto: (id)    => api.post(`/admin/users/${id}/remove-photo`, {}),
  remove:   (id, d)    => request(`/admin/users/${id}`, { method: 'DELETE', body: d }),
  restore:  (id)       => api.post(`/admin/users/${id}/restore`, {}),
  verifyAgency: (agencyId, status) => api.patch(`/agencies/${agencyId}/verification`, { status }),
}
export const adminMembershipApi = {
  complimentary: (agencyId, d) => api.post(`/admin/billing/memberships/${agencyId}/complimentary`, d),
  renewalDate:   (agencyId, d) => api.post(`/admin/billing/memberships/${agencyId}/renewal-date`, d),
  retry:         (agencyId)    => api.post(`/admin/billing/memberships/${agencyId}/retry`, {}),
  paymentLink:   (agencyId)    => api.post(`/admin/billing/memberships/${agencyId}/payment-link`, {}),
  cancel:        (agencyId, d) => api.post(`/admin/billing/memberships/${agencyId}/cancel`, d),
  resume:        (agencyId)    => api.post(`/admin/billing/memberships/${agencyId}/resume`, {}),
  customPrice:   (agencyId, d) => api.post(`/admin/billing/memberships/${agencyId}/custom-price`, d),
  usage:         (agencyId)    => api.get(`/admin/billing/memberships/${agencyId}/usage`),
}
export const plansApi = {
  list:        ()          => api.get('/admin/plans'),
  create:      (d)         => api.post('/admin/plans', d),
  update:      (id, d)     => api.put(`/admin/plans/${id}`, d),
  publish:     (id)        => api.post(`/admin/plans/${id}/publish`, {}),
  archive:     (id)        => api.post(`/admin/plans/${id}/archive`, {}),
  restore:     (id)        => api.post(`/admin/plans/${id}/restore`, {}),
  remove:      (id)        => api.delete(`/admin/plans/${id}`),
  previewPrice: (id, priceCents, effectiveAt) => api.get(`/admin/plans/${id}/price-change/preview?priceCents=${priceCents}${effectiveAt ? `&effectiveAt=${effectiveAt}` : ''}`),
  changePrice: (id, d)     => api.post(`/admin/plans/${id}/price-change`, d),
  cancelChange: (id, cid)  => api.post(`/admin/plans/${id}/price-changes/${cid}/cancel`, {}),
  codes:       ()          => api.get('/admin/plans/codes'),
  createCode:  (d)         => api.post('/admin/plans/codes', d),
  updateCode:  (id, d)     => api.put(`/admin/plans/codes/${id}`, d),
  removeCode:  (id)        => api.delete(`/admin/plans/codes/${id}`),
  // Premium training lessons (Phase 3b)
  lessons:     ()          => api.get('/admin/plans/lessons'),
  setPremium:  (id, premium) => api.put(`/admin/plans/lessons/${id}/premium`, { premium }),
}
export const analyticsApi = {
  overview: ()  => api.get('/admin/analytics/overview'),
  sales:    (q) => api.get(`/admin/analytics/sales${qs(q)}`),
  users:    ()  => api.get('/admin/analytics/users'),
}
export const auditApi = {
  list:   (q) => api.get(`/admin/audit${qs(q)}`),
  facets: ()  => api.get('/admin/audit/facets'),
  export: (q) => api.download(`/admin/audit/export${qs(q)}`, `audit-log-${new Date().toISOString().slice(0, 10)}.csv`),
}
export const uiSettingsApi = {
  public: ()       => api.get('/ui-settings'),
  get:    ()       => api.get('/admin/ui-settings'),
  save:   (hidden) => api.put('/admin/ui-settings', { hidden }),
}
export const accountReviewApi = {
  policy:      ()                       => api.get('/account-review/policy'),
  me:          ()                       => api.get('/account-review/me'),
  addDocument: (kind, doc)              => api.post('/account-review/documents', { kind, key: doc.key, token: doc.token, name: doc.filename, consent: true }),
  file:        (id)                     => api.get(`/account-review/documents/${id}/file`),
  submit:      (npiNumber)              => api.post('/account-review/submit', npiNumber !== undefined ? { npiNumber } : {}),
}
export const adminAccountsApi = {
  settings:       ()                    => api.get('/admin/accounts/settings'),
  updateSettings: (accountReviewRequired) => api.put('/admin/accounts/settings', { accountReviewRequired }),
  queue:          (type, state)         => api.get(`/admin/accounts/queue?type=${type}&state=${state || 'submitted'}`),
  file:           (id)                  => api.get(`/admin/accounts/documents/${id}/file`),
  act:            (type, id, action, reason, extra = {}) => api.post(`/admin/accounts/${type}/${id}/${action}`, { ...(reason ? { reason } : {}), ...extra }),
}
export const hiringReviewApi = {
  settings:       ()                  => api.get('/admin/hiring/settings'),
  updateSettings: (patch)             => api.put('/admin/hiring/settings', patch),
  queue:          (stage, status)     => api.get(`/admin/hiring/queue?stage=${stage}&status=${status || 'pending'}`),
  act:            (id, stage, action, reason) => api.post(`/admin/hiring/${id}/${stage}/${action}`, reason ? { reason } : {}),
}
export const credentialReviewApi = {
  list:     (status)               => api.get(`/admin/credentials?status=${status || 'pending'}`),
  document: (caregiverId, credId)  => api.get(`/admin/credentials/${caregiverId}/${credId}/document`),
  approve:  (caregiverId, credId)  => api.post(`/admin/credentials/${caregiverId}/${credId}/approve`, {}),
  decline:  (caregiverId, credId, reason) => api.post(`/admin/credentials/${caregiverId}/${credId}/decline`, { reason }),
}

export const verificationApi = {
  getPending:  ()                           => api.get('/verification/pending'),
  action:      (caregiverId, empId, action) => api.patch(`/verification/${caregiverId}/${empId}`, { action }),
  claim:       (employmentId, agencyName)   => api.post('/verification/claim', { employmentId, agencyName }),
}

/* -- Accountability endpoints ------------------------------ */

export const accountabilityApi = {
  list:    ()       => api.get('/accountability'),
  create:  (data)   => api.post('/accountability', data),
  update:  (id, d)  => api.patch(`/accountability/${id}`, d),
  getById: (id)     => api.get(`/accountability/${id}`),
}

/* -- Upload endpoints -------------------------------------- */

/**
 * Validates that an image URL is from R2 storage and uses HTTPS protocol
 * @param {string} url - The image URL to validate
 * @throws {Error} If URL is invalid or not from R2 storage
 * @returns {string} The validated URL
 */
function isValidImageUrl(url) {
  if (!url || typeof url !== 'string') {
    throw new Error('Invalid image URL: URL is required')
  }

  // Check HTTPS protocol requirement
  if (!url.startsWith('https://')) {
    console.error('[Upload Validation] Non-HTTPS URL detected:', url)
    throw new Error('Invalid image URL: Must use HTTPS protocol')
  }

  // Check for R2 domain (r2.dev or r2.cloudflarestorage.com)
  if (!url.includes('r2.dev') && !url.includes('r2.cloudflarestorage.com')) {
    console.error('[Upload Validation] Non-R2 domain detected:', url)
    throw new Error('Invalid image URL: Must be from R2 storage (r2.dev)')
  }

  console.log('[Upload Validation] URL validated successfully:', url)
  return url
}

/**
 * Private document upload with progress (credentials, employment evidence). Works before an
 * account exists. Resolves { key, token, filename, size, contentType, previewUrl }.
 * onProgress receives 0–100. Pass the key + token when creating the record it belongs to.
 */
async function uploadSecureDocument(file, onProgress) {
  const csrf = await getCsrfToken().catch(() => null)
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('POST', `${BASE}/uploads/secure-document`)
    xhr.withCredentials = true
    const token = auth.getAccess()
    if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`)
    if (csrf) xhr.setRequestHeader('X-CSRF-Token', csrf)
    xhr.timeout = 120000
    xhr.upload.onprogress = e => { if (e.lengthComputable && onProgress) onProgress(Math.round((e.loaded / e.total) * 100)) }
    xhr.onload = () => {
      let body = {}
      try { body = JSON.parse(xhr.responseText || '{}') } catch { /* non-JSON error page */ }
      if (xhr.status >= 200 && xhr.status < 300) return resolve(body)
      const err = new Error(body.error || `Upload failed (${xhr.status}).`)
      err.status = xhr.status
      reject(err)
    }
    const fail = msg => () => { const err = new Error(msg); err.status = 0; reject(err) }
    xhr.onerror = fail('Upload failed. Please check your connection and try again.')
    xhr.ontimeout = fail('Upload timed out. Please try again.')
    const form = new FormData()
    form.append('file', file)
    xhr.send(form)
  })
}

export const uploadApi = {
  secureDocument: uploadSecureDocument,
  avatar: async (file) => {
    const f = new FormData()
    f.append('file', file)
    const response = await api.upload('/uploads/avatar', f)
    
    // Validate the returned URL before returning to caller
    if (response && response.url) {
      try {
        isValidImageUrl(response.url)
      } catch (error) {
        console.error('[Upload] Avatar URL validation failed:', error.message)
        throw error
      }
    }
    
    return response
  },
  
  logo: async (file) => {
    const f = new FormData()
    f.append('file', file)
    const response = await api.upload('/uploads/logo', f)
    
    // Validate the returned URL before returning to caller
    if (response && response.url) {
      try {
        isValidImageUrl(response.url)
      } catch (error) {
        console.error('[Upload] Logo URL validation failed:', error.message)
        throw error
      }
    }
    
    return response
  },
  
  document: (file) => {
    const f = new FormData()
    f.append('file', file)
    return api.upload('/uploads/document', f)
  },
}

export default api
/* ── Admin Phase 4a: operations ── */
export const adminRequestsApi = {
  list:     (q)          => api.get(`/admin/requests${qs(q)}`),
  stats:    (days)       => api.get(`/admin/requests/stats${qs({ days })}`),
  get:      (id)         => api.get(`/admin/requests/${id}`),
  cancel:   (id, reason) => api.post(`/admin/requests/${id}/cancel`, { reason }),
  setLink:  (id, meetLink) => api.put(`/admin/requests/${id}/meeting-link`, { meetLink }),
  resend:   (id)         => api.post(`/admin/requests/${id}/resend`, {}),
  googleMeet: (id)       => api.post(`/admin/requests/${id}/google-meet`, {}),
}
export const moderationApi = {
  summary:        ()             => api.get('/admin/moderation/summary'),
  reports:        (q)            => api.get(`/admin/moderation/reports${qs(q)}`),
  accountability: (q)            => api.get(`/admin/moderation/accountability${qs(q)}`),
  recognition:    (q)            => api.get(`/admin/moderation/recognition${qs(q)}`),
  hide:           (kind, id, reason) => api.post(`/admin/moderation/${kind}/${id}/hide`, { reason }),
  restore:        (kind, id, reason) => api.post(`/admin/moderation/${kind}/${id}/restore`, reason ? { reason } : {}),
  resolve:        (kind, id, body)   => api.post(`/admin/moderation/${kind}/${id}/resolve`, body),
  contact:        (kind, id, body)   => api.post(`/admin/moderation/${kind}/${id}/contact`, body),
}
export const queuesApi = {
  overview:    ()                       => api.get('/admin/queues/overview'),
  assignments: (queue)                  => api.get(`/admin/queues/assignments${qs({ queue })}`),
  staff:       (queue)                  => api.get(`/admin/queues/staff${qs({ queue })}`),
  assign:      (queue, itemId, userId)  => api.post('/admin/queues/assign', { queue, itemId, userId: userId || null }),
  settings:    ()                       => api.get('/admin/queues/settings'),
  saveSettings: (sla)                   => api.put('/admin/queues/settings', { sla }),
  runDigest:   ()                       => api.post('/admin/queues/run-digest', {}),
}
export const adminAnnouncementsApi = {
  list:   ()         => api.get('/admin/announcements'),
  create: (d)        => api.post('/admin/announcements', d),
  update: (id, d)    => api.put(`/admin/announcements/${id}`, d),
  end:    (id)       => api.post(`/admin/announcements/${id}/end`, {}),
  remove: (id)       => api.delete(`/admin/announcements/${id}`),
}
export const announcementsApi = { active: () => api.get('/announcements/active') }
export const reportsApi = {
  reasons: ()  => api.get('/reports/reasons'),
  send:    (d) => api.post('/reports', d),   // { targetType, targetId, requestId?, reason, details }
}

/* ── Admin Phase 4b: communication ── */
export const adminEmailApi = {
  log:          (q)         => api.get(`/admin/email/log${qs(q)}`),
  logEntry:     (id)        => api.get(`/admin/email/log/${id}`),
  resend:       (id)        => api.post(`/admin/email/log/${id}/resend`, {}),
  templates:    ()          => api.get('/admin/email/templates'),
  template:     (key)       => api.get(`/admin/email/templates/${key}`),
  preview:      (key, d)    => api.post(`/admin/email/templates/${key}/preview`, d),
  test:         (key, d)    => api.post(`/admin/email/templates/${key}/test`, d),
  save:         (key, d)    => api.put(`/admin/email/templates/${key}`, d),
  restore:      (key)       => api.delete(`/admin/email/templates/${key}`),
  settings:     ()          => api.get('/admin/email/settings'),
  saveSettings: (d)         => api.put('/admin/email/settings', d),
}
export const adminBroadcastsApi = {
  list:      ()       => api.get('/admin/broadcasts'),
  audiences: ()       => api.get('/admin/broadcasts/audiences'),
  audience:  (a)      => api.get(`/admin/broadcasts/audience${qs(a)}`),
  get:       (id)     => api.get(`/admin/broadcasts/${id}`),
  create:    (d)      => api.post('/admin/broadcasts', d),
  update:    (id, d)  => api.put(`/admin/broadcasts/${id}`, d),
  remove:    (id)     => api.delete(`/admin/broadcasts/${id}`),
  preview:   (id)     => api.post(`/admin/broadcasts/${id}/preview`, {}),
  test:      (id)     => api.post(`/admin/broadcasts/${id}/test`, {}),
  send:      (id, scheduledAt) => api.post(`/admin/broadcasts/${id}/send`, scheduledAt ? { scheduledAt } : {}),
  cancel:    (id)     => api.post(`/admin/broadcasts/${id}/cancel`, {}),
}
export const unsubscribeApi = {
  status: (u, t)            => api.get(`/unsubscribe${qs({ u, t })}`),
  set:    (u, t, subscribe) => api.post('/unsubscribe', { u, t, subscribe }),
}

/* ── Admin Phase 5a: system and settings ── */
export const adminSystemApi = {
  health:          ()       => api.get('/admin/system/health'),
  integrations:    ()       => api.get('/admin/system/integrations'),
  test:            (key)    => api.post(`/admin/system/integrations/${key}/test`, {}),
  platform:        ()       => api.get('/admin/system/settings/platform'),
  savePlatform:    (d)      => api.put('/admin/system/settings/platform', d),
  security:        ()       => api.get('/admin/system/settings/security'),
  saveSecurity:    (d)      => api.put('/admin/system/settings/security', d),
}
export const adminReportsApi = {
  list:           ()          => api.get('/admin/reports'),
  run:            (key, q)    => api.get(`/admin/reports/run/${key}${qs(q)}`),
  download:       (key, q)    => api.download(`/admin/reports/run/${key}${qs({ ...q, format: 'csv' })}`, `${key}-${new Date().toISOString().slice(0, 10)}.csv`),
  taxCsv:         (q)         => api.download(`/admin/billing/tax-report${qs({ ...q, format: 'csv' })}`, `tax-report-${new Date().toISOString().slice(0, 10)}.csv`),
  consents:       (q)         => api.get(`/admin/reports/consents${qs(q)}`),
  consentsCsv:    (q)         => api.download(`/admin/reports/consents/export${qs(q)}`, `consent-records-${new Date().toISOString().slice(0, 10)}.csv`),
}
export const platformApi = { public: () => api.get('/platform/public') }
/* ── Admin Phase 5b: content ── */
export const contentApi = { standards: () => api.get('/content/standards'), profileRules: () => api.get('/content/profile-rules'), pages: () => api.get('/content/pages'), lists: () => api.get('/content/lists') }
export const adminLocationApi = {
  missing:   (q)              => api.get(`/admin/location/missing${qs(q)}`),
  lookup:    (type, id)       => api.post(`/admin/location/lookup/${type}/${id}`, {}),
  lookupAll: ()               => api.post('/admin/location/lookup-all', {}),
  setZip:    (type, id, zipCode) => api.put(`/admin/location/${type}/${id}/zip`, { zipCode }),
  setPoint:  (type, id, lat, lng) => api.put(`/admin/location/${type}/${id}/point`, { lat, lng }),
  distance:  (from, to)       => api.get(`/admin/location/distance${qs({ from, to })}`),
}
export const adminProfileRulesApi = { get: () => api.get('/admin/profile-rules'), save: d => api.put('/admin/profile-rules', d) }
export const adminContentApi = {
  standards:        ()      => api.get('/admin/content/standards'),
  saveStandards:    (d)     => api.put('/admin/content/standards', d),
  restoreStandards: (v)     => api.post(`/admin/content/standards/restore/${v}`, {}),
  resetStandards:   ()      => api.post('/admin/content/standards/reset', {}),
  lists:            ()      => api.get('/admin/lists'),
  listUsage:        ()      => api.get('/admin/lists/usage'),
  publishLists:     (d)     => api.put('/admin/lists', d),
  restoreLists:     (v)     => api.post(`/admin/lists/restore/${v}`, {}),
  pages:            ()      => api.get('/admin/content/pages'),
  page:             (slug)  => api.get(`/admin/content/pages/${slug}`),
  saveDraft:        (slug, d) => api.put(`/admin/content/pages/${slug}/draft`, d),
  discardDraft:     (slug)  => api.delete(`/admin/content/pages/${slug}/draft`),
  publishPage:      (slug, d) => api.post(`/admin/content/pages/${slug}/publish`, d),
  restorePage:      (slug, v) => api.post(`/admin/content/pages/${slug}/restore/${v}`, {}),
}
export const adminTrainingApi = {
  lessons:      ()          => api.get('/admin/training/lessons'),
  lesson:       (id)        => api.get(`/admin/training/lessons/${id}`),
  create:       (d)         => api.post('/admin/training/lessons', d),
  update:       (id, d)     => api.put(`/admin/training/lessons/${id}`, d),
  visibility:   (id, isActive) => api.post(`/admin/training/lessons/${id}/visibility`, { isActive }),
  remove:       (id)        => api.delete(`/admin/training/lessons/${id}`),
  progress:     (q)         => api.get(`/admin/training/progress${qs(q)}`),
  certificates: (q)         => api.get(`/admin/training/certificates${qs(q)}`),
  revoke:       (id, reason) => api.post(`/admin/training/certificates/${id}/revoke`, { reason }),
  restore:      (id)        => api.post(`/admin/training/certificates/${id}/restore`, {}),
}

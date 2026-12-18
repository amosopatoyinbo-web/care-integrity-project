/* Account verification documents shown during registration and on the dashboards.
   The server decides what is required (GET /account-review/me); these are display texts. */
export const DOC_INFO = {
  id_front: { label: 'Government photo ID — front', hint: "Driver's licence, state ID card or passport photo page." },
  id_back: { label: 'Government photo ID — back', hint: 'Back of the same card. For a passport, upload the signature page.' },
  credential: { label: 'Licence or registry document', hint: 'Your licence, registry listing or certificate showing your name and number.' },
  business_registration: { label: 'Business registration', hint: 'Certificate of organization or good standing from the Secretary of State.' },
  state_license: { label: 'State agency licence', hint: 'For licensed agency types (for example, a home health agency licence).' },
  ein_letter: { label: 'IRS EIN letter', hint: 'If your agency type does not need a state licence: IRS letter CP 575 or 147C.' },
  rep_id_front: { label: 'Authorised representative photo ID — front', hint: 'Photo ID of the person registering this agency.' },
  rep_id_back: { label: 'Authorised representative photo ID — back', hint: 'Back of the same card.' },
}

export const CONSENT_TEXT =
  'I consent to The Care Integrity Project reviewing these documents to confirm my identity only. ' +
  'Only the platform team can see them. Photo ID images are deleted 30 days after the review decision.'

/* Documents to collect at registration (before the account exists). */
export function registrationKinds(type, { licensed } = {}) {
  if (type === 'agency') return ['rep_id_front', 'rep_id_back', 'state_license', 'ein_letter']
  return ['id_front', 'id_back', ...(licensed ? ['credential'] : [])]
}

export const STATE_TEXT = {
  pending: 'Upload your government-issued photo ID to confirm your identity. Your profile will become visible to approved employers once your identity is confirmed.',
  submitted: 'Your documents are with our team. We will email you once your identity is confirmed.',
  changes_requested: 'Our team needs a few changes before we can confirm your identity.',
  rejected: 'Your identity could not be confirmed.',
}

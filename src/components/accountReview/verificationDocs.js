/* Account verification documents shown during registration and on the dashboards.
   All documents are optional — the server never requires uploads to access any feature. */
export const DOC_INFO = {
  id_front: { label: 'Government photo ID — front', hint: "Driver's license, state ID card or passport photo page." },
  id_back: { label: 'Government photo ID — back', hint: 'Back of the same card. For a passport, upload the signature page.' },
  credential: { label: 'License or registry document', hint: 'Your license, registry listing or certificate showing your name and number.' },
  business_registration: { label: 'Business registration', hint: 'Certificate of organization or good standing from the Secretary of State.' },
  state_license: { label: 'State agency license', hint: 'For licensed agency types (for example, a home health agency license).' },
  ein_letter: { label: 'IRS EIN letter', hint: 'If your agency type does not need a state license: IRS letter CP 575 or 147C.' },
  rep_id_front: { label: 'Authorized representative photo ID — front', hint: 'Photo ID of the person registering this agency.' },
  rep_id_back: { label: 'Authorized representative photo ID — back', hint: 'Back of the same card.' },
}

export const CONSENT_TEXT =
  'I consent to The Care Integrity Project reviewing these documents to confirm my identity only. ' +
  'Only the platform team can see them. Photo ID images are deleted 30 days after the review decision.'

/* Documents shown during registration (all optional). */
export function registrationKinds(type, { licensed } = {}) {
  if (type === 'agency') return ['business_registration', 'state_license', 'ein_letter']
  return ['id_front', 'id_back', ...(licensed ? ['credential'] : [])]
}

export const STATE_TEXT = {
  submitted: 'Your documents are with our team. We will email you once your identity is confirmed. You can continue using your profile in the meantime.',
  changes_requested: 'Our team needs a few changes before we can confirm your identity.',
  rejected: 'Your identity could not be confirmed from the documents provided. Please contact support if you believe this is a mistake.',
}

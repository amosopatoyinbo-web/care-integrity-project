# DRAFT — Identity and account verification (for legal review)

> **Status: draft for the lawyer. Not published on the website.**
> Prepared from how the platform works as built. The lawyer should adapt the wording,
> confirm it fits the new privacy policy, and check the laws of every state where users live.
> When the approved text is published, update `CONSENT_VERSION` in
> `care-integrity-api/src/services/accountReview.js` so new consents record the new version.

## Proposed policy section

### Verifying new accounts

To protect clients, caregivers and agencies, we verify that every new account belongs to a real
person or organisation before it can use the platform's features.

**What we ask for**

- **Caregivers:** a government-issued photo ID (front and back). Caregivers in licensed or
  registry-listed roles (for example CNA/SRNA, LPN, RN, PT, PTA, OT, OTA, SLP) also provide
  their licence or registry document and number.
- **Agencies:** a business registration document from the Secretary of State; a state agency
  licence or, where no licence is required, an IRS EIN letter; a government-issued photo ID
  of the authorised representative; and, optionally, an NPI number.

**How we use it.** Only our verification team reviews these documents, manually, to confirm
identity and qualifications against official public records (such as state licensing boards,
the Secretary of State business search and the NPI Registry). We do not use automated facial
recognition, and we do not collect Social Security numbers for verification.

**Who can see it.** Verification documents are kept in private, access-controlled storage and
are only opened through short-lived links by our team. They are never shown to agencies,
caregivers or other users.

**How long we keep it.** Photo ID images are deleted 30 days after our review decision. We keep
a record that the ID was verified and the date. Business and licence documents are kept while
the account is active [lawyer: confirm the retention period].

**Your consent.** We ask for your consent before you upload verification documents. If you do
not consent, you can still create an account, but it cannot be approved for full use of the
platform.

**Security incidents.** If we learn of unauthorised access to this information we will notify
affected users as required by law (for example Kentucky KRS 365.732).

## Consent text currently shown at upload (version `v1-draft`)

> I consent to The Care Integrity Project reviewing these documents to verify my identity and
> qualifications. Only the platform team can see them. Photo ID images are deleted 30 days after
> the review decision.

## Points for the lawyer

1. Retention period for business/licence documents and for rejected accounts.
2. Whether additional state notices are needed for users outside Kentucky.
3. Whether the consent text should link to the full privacy policy and terms.
4. Any wording needed if an automated ID service (e.g. Stripe Identity, Persona) is added later,
   since automated face matching brings extra biometric-privacy rules in some states
   (Illinois, Texas, Colorado).
5. Whether background checks will ever be offered (they need a licensed screening company and
   Fair Credit Reporting Act disclosures).

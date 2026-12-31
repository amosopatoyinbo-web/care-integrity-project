import './Legal.css'

export default function Privacy() {
  return (
    <div className="legal">
      {/* Hero */}
      <section className="legal__hero">
        <div className="legal__hero-inner">
          <h1 className="legal__hero-title">Privacy Policy</h1>
          <p className="legal__hero-date">Effective Date: December 30, 2026</p>
        </div>
      </section>

      {/* Content */}
      <section className="legal__content section-pad">
        <div className="legal__content-inner">

          <div className="legal__section">
            <h2 className="legal__heading">1. Introduction</h2>
            <p>Ahava Home Care, LLC d/b/a The Care Integrity Project (&ldquo;CIP,&rdquo; &ldquo;we,&rdquo; &ldquo;us,&rdquo; or &ldquo;our&rdquo;) operates The Care Integrity Project online platform (the &ldquo;Platform&rdquo;). The Platform is intended to facilitate connections between healthcare professionals and healthcare employers, including professional profile creation, employer searches, interview requests, employment confirmation, and job offers.</p>
            <p>This Privacy Policy explains the categories of information CIP collects, how CIP uses and discloses that information, and the choices and requests available to users. It applies to information collected through the Platform and in connection with related communications and services.</p>
            <p>By creating or using an account, you acknowledge that you have had the opportunity to review this Privacy Policy. Where applicable law requires consent for a particular activity, CIP will request that consent separately.</p>
          </div>

          <div className="legal__section">
            <h2 className="legal__heading">2. Information We Collect</h2>

            <h3 className="legal__subheading">A. Professional account and profile information</h3>
            <p>When a healthcare professional registers, CIP may collect the professional&rsquo;s name, email address, password (stored in hashed form), private telephone number, professional role or category, email verification status, and account settings. A professional profile may include a general service area, ZIP code used for search purposes, years of experience, biography, care philosophy, photograph, skills, care types and settings, employment status, work areas, travel distance, and other information the professional elects to provide.</p>
            <p>Professionals may provide license-related information, such as a license number, issuing state, and expiration date. The initial registration process does not require a government-issued identification document or supporting license or credential documents.</p>

            <h3 className="legal__subheading">B. Employer and agency account information</h3>
            <p>When an employer or agency registers, CIP may collect the account holder&rsquo;s name, email address, telephone number, organization name and type, primary city and state, ZIP code used for distance searches, service area, website, year established, organization size, description, logo, care types, settings, and areas of focus.</p>
            <p>For account review, CIP may also collect the organization&rsquo;s legal name, business address, authorized representative&rsquo;s name and business email address, and business-registration or licensing documentation. Certain review information and documents are private and are not displayed in the public organization profile.</p>

            <h3 className="legal__subheading">C. Identity documents and credential information</h3>
            <p>A professional is not required to submit government-issued identification merely to register or maintain a private profile. If a professional elects to make a profile visible to employers, CIP requests front and back images of government-issued photo identification for the limited purpose of confirming the identity of the person seeking to make the profile visible.</p>
            <p>CIP&rsquo;s identity review is not a background check and does not verify education, training, professional qualifications, licenses, employment history, conduct, or suitability. Identity-document images are not made available to employers.</p>
            <p>A professional may separately upload credential or license documents. Such uploads are optional. A credential document is not made available to an employer unless the professional specifically approves that employer&rsquo;s access request. Approved access is limited to 30 days and may be revoked by the professional. Expiration of an employer&rsquo;s access does not necessarily delete the underlying document from CIP&rsquo;s storage.</p>

            <h3 className="legal__subheading">D. Employment confirmation, interviews, and job offers</h3>
            <p>If a professional elects to request confirmation from a current or former employer, CIP may collect the organization name, role, stated employment dates, and the name and email address of an HR contact. The employer&rsquo;s representative is asked to provide a name and to confirm or deny whether the professional worked for the organization in the stated role during the stated dates. The respondent&rsquo;s title may also be collected. The process is not designed to collect performance evaluations, disciplinary information, ratings, scores, or free-text comments.</p>
            <p>Interview and scheduling records may include the agency name and contact person, professional name, reason for the request, message, timestamps, scheduled time, and meeting link. Job-offer records may include role title, employment type, pay rate and unit, start date, optional notes and location, the professional&rsquo;s response, and related timestamps.</p>

            <h3 className="legal__subheading">E. Billing and payment information</h3>
            <p>For employer memberships, CIP may collect billing contact and address information, invoice references, amounts, taxes, payment status, and transaction records. Payments are processed through Stripe. Full payment-card numbers and security codes are handled by Stripe and do not reach CIP&rsquo;s application servers. CIP may retain Stripe customer and payment-method identifiers and limited card display information, such as card brand, last four digits, and expiration date.</p>

            <h3 className="legal__subheading">F. Technical, usage, and consent information</h3>
            <p>CIP collects the IP address used at registration and technical information associated with registration and login, which may include browser and device type, timestamps, and approximate location information used for security purposes. CIP records agreement and consent information, including the user and account associated with an acceptance, the documents and versions accepted, the purpose of the acceptance, the date and time (UTC), IP address, and browser or device information. Separate records may document consent to identity review and approval of access to credential documents.</p>
            <p>The Platform may generate operational and security records, including login history, email-delivery logs, audit logs, document-access history, and records of account or administrative actions.</p>
          </div>

          <div className="legal__section">
            <h2 className="legal__heading">3. How We Use Information</h2>
            <p>CIP uses information for purposes reasonably related to operating, maintaining, and administering the Platform, including to:</p>
            <ol className="legal__list legal__list--ordered">
              <li>create, authenticate, and maintain user and organization accounts;</li>
              <li>review employer registrations and supporting business documents;</li>
              <li>confirm the identity of professionals who choose to make profiles visible;</li>
              <li>create and display professional profiles in accordance with visibility settings and applicable access permissions;</li>
              <li>facilitate employer searches, interview requests, scheduling, employment-confirmation requests, job offers, and related notifications;</li>
              <li>administer employer memberships, recurring payments, invoices, receipts, refunds, and billing support;</li>
              <li>record agreement acceptance, consent, document access, and account activity;</li>
              <li>provide customer support and respond to inquiries and requests;</li>
              <li>maintain Platform functionality, security, and integrity, including detecting misuse and investigating suspected unauthorized activity; and</li>
              <li>comply with applicable law, enforce agreements, and protect the rights, safety, and property of CIP, users, and others.</li>
            </ol>
            <p>CIP does not sell personal information. CIP does not use personal information for targeted advertising or disclose it to advertising partners for their targeted advertising purposes.</p>
          </div>

          <div className="legal__section">
            <h2 className="legal__heading">4. Professional Profile Visibility and Access</h2>
            <p>Professional profiles are private by default. A professional may create and maintain a profile without submitting government-issued identification. A profile is not made visible to employers unless the professional affirmatively requests visibility and CIP completes the required identity review. A professional may turn profile visibility off at any time.</p>
            <p>When a professional makes a profile visible, information designated for employer viewing may be accessible to approved employer accounts with the applicable access permissions. Depending on the information supplied and the Platform&rsquo;s display settings, this may include the professional&rsquo;s name, role, general service area, biography, photograph, skills, experience, employment history, and credential names or status.</p>
            <p>A professional&rsquo;s telephone number and private contact information are not displayed to agencies through the professional profile, even when the profile is visible. ZIP codes used for search purposes and precise residential or business street addresses are not displayed as profile information. Government-issued ID images, private account-review information, and private administrative records are not shown to employers.</p>
            <p>A professional may separately approve a specific employer&rsquo;s request to view a credential document. Such access is limited to 30 days and may be revoked. Turning profile visibility off prevents future access through the Platform, but cannot retrieve information that a recipient previously viewed, copied, downloaded, or otherwise retained.</p>
            <p>Profile photographs and agency logos may be stored in a public file-storage location. A person who possesses the direct URL for such a file may be able to access or retain the image independently of the Platform&rsquo;s profile-access controls. Restricting or hiding a profile does not necessarily invalidate a previously obtained direct file URL. Users should consider this when deciding whether to upload a photograph or logo.</p>
          </div>

          <div className="legal__section">
            <h2 className="legal__heading">5. Identity Confirmation and Employment Confirmation</h2>
            <p>The designation &ldquo;Identity Confirmed&rdquo; means that CIP reviewed a government-issued photo ID for the limited purpose of confirming the identity of the person seeking to make a professional profile visible. It does not mean that CIP verified the person&rsquo;s qualifications, education, training, licenses, employment history, background, conduct, or suitability.</p>
            <p>The designation &ldquo;Employment Confirmed&rdquo; means that a current or former employer responded to a request and confirmed the stated employment and role information. The designation reflects the employer&rsquo;s response. It is not an independent investigation or endorsement by CIP. The HR respondent&rsquo;s name and title are retained internally and are not displayed on the professional&rsquo;s profile.</p>
          </div>

          <div className="legal__section">
            <h2 className="legal__heading">6. How We Share Information</h2>
            <p>CIP may disclose information in the following circumstances:</p>
            <ol className="legal__list legal__list--ordered">
              <li>With approved employers, when a professional has made a profile visible or has separately approved access to a credential document, and as permitted by the Platform&rsquo;s features and access controls;</li>
              <li>With other users as reasonably necessary to carry out interview requests, scheduling, employment confirmation, job offers, and communications initiated through the Platform;</li>
              <li>With service providers that process or store information on CIP&rsquo;s behalf to provide hosting, database, file-storage, email-delivery, payment-processing, or interview-scheduling services;</li>
              <li>When CIP reasonably believes disclosure is necessary to comply with law, legal process, or a governmental request;</li>
              <li>When reasonably necessary to investigate suspected fraud, security incidents, violations of Platform agreements, or other unlawful activity, or to protect the rights, safety, and property of CIP, users, or others;</li>
              <li>With a user&rsquo;s direction, consent, or authorization; or</li>
              <li>In connection with a merger, acquisition, financing, reorganization, sale of assets, or other corporate transaction, subject to applicable law and appropriate safeguards.</li>
            </ol>
            <p>Employers are required by their agreements with CIP to use professional information only for legitimate recruitment and related hiring purposes and may not sell, scrape, republish, redistribute, or use that information for unrelated marketing.</p>
          </div>

          <div className="legal__section">
            <h2 className="legal__heading">7. Third-Party Service Providers</h2>
            <p>CIP uses third-party providers to operate the Platform. Based on the Platform&rsquo;s current technical configuration, these providers may process the following information:</p>

            <h3 className="legal__subheading">A. MongoDB Atlas</h3>
            <p>MongoDB Atlas hosts the Platform&rsquo;s application database, including user accounts, profiles, messages, verification records, consent records, billing and invoice history, audit logs, training records, announcements, and Platform configuration.</p>

            <h3 className="legal__subheading">B. Cloudflare R2</h3>
            <p>Cloudflare R2 stores uploaded and generated files, including profile photographs, agency logos, government ID images, credential documents, employment-confirmation evidence, and business registration documents. Public profile photographs and agency logos are stored separately from private documents. Private documents are accessed through time-limited signed links. CIP has not confirmed the applicable R2 versioning and backup-retention settings.</p>

            <h3 className="legal__subheading">C. Railway</h3>
            <p>Railway hosts the Platform&rsquo;s website and backend application. Based on the current technical description, Railway does not separately maintain the Platform&rsquo;s application records beyond information processed through the connected database and file-storage services.</p>

            <h3 className="legal__subheading">D. Resend</h3>
            <p>Resend provides transactional email delivery. It receives the recipient&rsquo;s email address, display name, and contextual information needed to deliver each message, which may include invoice amounts, one-time links, interview details, or other notification content. Security-email logs do not include the content of one-time passwords or password-reset messages.</p>

            <h3 className="legal__subheading">E. Stripe</h3>
            <p>Stripe processes employer payments and maintains customer, saved payment-method, and charge records. Full card numbers and security codes are handled by Stripe and do not reach CIP&rsquo;s application servers. CIP retains limited payment identifiers and card display information as described in this Policy.</p>

            <h3 className="legal__subheading">F. Google Workspace and Google Meet</h3>
            <p>When interview scheduling uses the Google integration, CIP sends attendee email addresses, event summary, description, and meeting times to Google to create a calendar event and Meet link. The resulting event and calendar identifiers are stored with the interview record. The integration operates when the required Google authorization settings are configured. CIP does not record meetings through this integration.</p>

            <p>These providers process information under their own terms and privacy practices and may retain information as described in their policies. CIP does not control the independent privacy or security practices of third-party providers.</p>
          </div>

          <div className="legal__section">
            <h2 className="legal__heading">8. Data Retention</h2>
            <p>CIP retains information for the periods described below. Where a fixed period is not specified, information may be retained for as long as CIP considers it reasonably necessary for the purposes for which it was collected, to maintain records of Platform activity, resolve disputes, enforce agreements, protect the Platform, or comply with legal obligations.</p>

            <h3 className="legal__subheading">A. Account closure and deletion</h3>
            <p>CIP does not currently provide a self-service account-deletion function. A user may request account deletion by emailing <a href="mailto:contact@thecareintegrityproject.com" className="legal__link">contact@thecareintegrityproject.com</a>. After receiving a request, an administrator manually processes the request. The account is hidden from search and profile access, active login tokens are cleared, and the account is held in a restorable state for 30 days. After that period, the User record and the professional or agency profile record are permanently deleted from the active application database.</p>
            <p>Deletion of the User record and profile does not automatically delete all information associated with the account. Under current system settings, messages embedded in interview requests, employment confirmation records, consent records, invoices and billing history, document-access history, and identity confirmation metadata may be retained indefinitely.</p>

            <h3 className="legal__subheading">B. Specific retention periods</h3>
            <ol className="legal__list legal__list--ordered">
              <li>Login history: automatically deleted after 90 days.</li>
              <li>Email logs: automatically deleted after 90 days.</li>
              <li>Audit logs: automatically deleted after two years.</li>
              <li>CIP automatically deletes government-issued photo ID images from active platform storage 30 days after it approves or rejects the identity confirmation request. The record that an identity decision occurred, including the decision date and related metadata, is retained after the image is deleted.</li>
              <li>Pending, unreviewed government-issued ID images: no automatic expiration period is currently implemented. A pending image remains until an administrator makes a decision or the professional replaces the upload. When an upload is replaced, the prior file is scheduled for deletion through the daily cleanup process.</li>
              <li>Credential documents, employment-confirmation evidence, and business-registration documents: the current system does not have a general automatic deletion or expiration period for these uploaded documents. Expiration of an employer&rsquo;s 30-day access to a credential document does not necessarily delete the underlying document.</li>
            </ol>
            <p>CIP has not confirmed how long deleted files or database records may remain in provider-managed backups, snapshots, or versioned storage. Deletion from active Platform storage should not be understood as confirmation of immediate deletion from all backups.</p>

            <h3 className="legal__subheading">C. Retention and legal requests</h3>
            <p>CIP may retain information beyond the periods described above where reasonably necessary to comply with law, maintain financial or consent records, address security or fraud concerns, resolve disputes, or establish, exercise, or defend legal claims. Retention practices may change as the Platform&rsquo;s systems and legal requirements evolve.</p>
          </div>

          <div className="legal__section">
            <h2 className="legal__heading">9. Account Access, Correction, and Privacy Requests</h2>
            <p>Users may contact CIP to request assistance with their account, correction of information, or deletion of an account. Requests must be sent to <a href="mailto:contact@thecareintegrityproject.com" className="legal__link">contact@thecareintegrityproject.com</a>. CIP may take reasonable steps to verify the identity and authority of the person making a request before acting.</p>
            <p>Account deletion requests are processed through the manual process described in Section 8. Closing an account is separate from cancelling an employer membership. Employers must follow the cancellation procedure in the Employer Membership Agreement to stop future renewal charges.</p>
            <p>Depending on the user&rsquo;s location and applicable law, the user may have rights to request access to, correction of, deletion of, or information about certain personal information, or to object to or restrict certain processing. These rights may be subject to exceptions and limitations. Users may submit privacy requests using the contact information in Section 15.</p>
          </div>

          <div className="legal__section">
            <h2 className="legal__heading">10. Cookies and Similar Technologies</h2>
            <p>The Platform may use cookies or similar technologies in connection with account authentication, session management, security, and core Platform functionality. The types of technologies used and their operation may depend on the Platform&rsquo;s current configuration and the user&rsquo;s browser or device settings. Users can manage cookies through their browser settings; disabling certain cookies or similar technologies may affect the availability or operation of Platform features.</p>
            <p>CIP does not use personal information for targeted advertising. This statement does not mean that the Platform uses no cookies, diagnostics, or other technical tools.</p>
          </div>

          <div className="legal__section">
            <h2 className="legal__heading">11. Information Security</h2>
            <p>CIP uses administrative and technical measures intended to protect information, including password hashing, email-based one-time sign-in codes, account lockouts after repeated failed sign-in attempts, session-token controls, HTTPS encryption in transit, encryption at rest for database and file storage, role-based administrative permissions, and access controls for private documents. Private documents are made available through time-limited signed links.</p>
            <p>No method of transmission or electronic storage is completely secure, and CIP cannot guarantee absolute security. Users should protect their account credentials and promptly report suspected unauthorized access or misuse to <a href="mailto:contact@thecareintegrityproject.com" className="legal__link">contact@thecareintegrityproject.com</a>.</p>
          </div>

          <div className="legal__section">
            <h2 className="legal__heading">12. Children&rsquo;s Privacy</h2>
            <p>The Platform is intended for individuals who are at least 18 years old and is not directed to children. CIP does not knowingly seek to collect personal information from children under 18. If CIP learns that it has collected personal information from a person under 18, CIP will take reasonable steps to address the account and information in accordance with applicable law.</p>
          </div>

          <div className="legal__section">
            <h2 className="legal__heading">13. Third-Party Links and Services</h2>
            <p>The Platform may contain links to websites or services operated by third parties. This Privacy Policy does not apply to those third-party websites or services. Users should review the privacy policies and practices of the third parties before providing information to them.</p>
          </div>

          <div className="legal__section">
            <h2 className="legal__heading">14. Changes to This Privacy Policy</h2>
            <p>CIP may update this Privacy Policy from time to time. The revised Policy will be posted on the Platform with an updated effective date. CIP will provide additional notice or obtain renewed acceptance when required by applicable law or when CIP determines that a material change warrants additional notice.</p>
          </div>

          <div className="legal__section">
            <h2 className="legal__heading">15. Contact Information</h2>
            <p>Questions, privacy requests, and account-deletion requests may be sent to:</p>
            <p><strong>Ahava Home Care, LLC d/b/a The Care Integrity Project</strong></p>
            <p>P.O. Box 507<br />Georgetown, KY 40324</p>
            <p>Email: <a href="mailto:contact@thecareintegrityproject.com" className="legal__link">contact@thecareintegrityproject.com</a></p>
            <p>Website: <a href="https://www.thecareintegrityproject.com" className="legal__link">www.thecareintegrityproject.com</a></p>
          </div>

        </div>
      </section>
    </div>
  )
}

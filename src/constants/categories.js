/* ============================================================
   PROFESSIONAL CATEGORIES — single source of truth
   Drives the onboarding form, the profile edit page and the agency
   search filters. To add a category, add ONE entry to CATEGORIES
   (see docs/ADDING_A_CATEGORY.md). Nothing else needs to change.

   Each category:
     value          Stored on profile.role. Never change it once used
                    (existing profiles reference it). Change `label` instead.
     label          Shown to users.
     group          Heading in the category picker and search filter.
     summary        One line under the picker, describing the role.
     credential     The license/certification question for this role, or
                    null when the role has no such credential.
                    { kind: 'license'|'certification'|'registry',
                      label, numberLabel, hint, required }
     experience     Populations / care areas served  -> profile.careExperience
     settings       Where they work                  -> profile.careSettings
     services       Tasks and services they perform  -> profile.careTypes
     skills         Competencies                     -> profile.skills
     certifications Typical certifications; suggested when adding a credential
                    and offered as a search filter.

   Content was compiled from US federal and state training requirements
   and professional bodies (CMS 42 CFR 484.80 for home health aides, NCSBN
   for nursing, APTA/FSBPT, AOTA/NBCOT, ASHA, NADSP). It is a starting
   point for review by the project owner, not legal or clinical advice.
   ============================================================ */

/* Shared building blocks (reused, then tailored per role) */
const ADL = 'Activities of Daily Living (bathing, dressing, toileting)'
const IADL = 'Household support (meals, laundry, errands)'

const SET = {
  home: 'Private Home',
  assisted: 'Assisted Living',
  memory: 'Memory Care Facility',
  snf: 'Skilled Nursing Facility',
  hospital: 'Hospital',
  hospice: 'Hospice',
  homeHealth: 'Home Health Agency',
  adultDay: 'Adult Day Program',
  groupHome: 'Group Home',
  icf: 'ICF/IID (Intermediate Care Facility)',
  supportedLiving: 'Supported Living',
  dayProgram: 'Day / Vocational Program',
  community: 'Community-Based',
  outpatient: 'Outpatient Clinic',
  rehab: 'Inpatient Rehabilitation',
  school: 'School',
  earlyIntervention: 'Early Intervention',
  telehealth: 'Telehealth',
  ltc: 'Long-Term Care',
}

const CPR = 'CPR / First Aid'
const BLS = 'BLS (Basic Life Support)'

export const CATEGORIES = [
  /* ── Care & Support ─────────────────────────────────── */
  {
    value: 'Personal Caregiver / PCA',
    label: 'Personal Care Aide / Caregiver (PCA)',
    group: 'Care & Support',
    summary: 'Non-medical, hands-on personal care and daily living support.',
    credential: { kind: 'certification', label: 'PCA certificate', numberLabel: 'Certificate number', hint: 'Optional. Requirements vary by state.', required: false },
    experience: ['Elder care', 'Dementia / memory care', 'Physical disabilities', 'Post-hospital recovery', 'Chronic illness', 'Hospice / end-of-life support', 'Mobility limitations'],
    settings: [SET.home, SET.assisted, SET.memory, SET.adultDay, SET.community],
    services: [ADL, 'Grooming and personal hygiene', 'Toileting and incontinence care', 'Transfers and mobility assistance', 'Medication reminders', 'Meal preparation and feeding assistance', 'Light housekeeping', 'Companionship', 'Transportation and errands'],
    skills: ['Safe transfer techniques', 'Fall prevention', 'Infection control', 'Observing and reporting changes', 'Dementia communication', 'Respectful personal care', 'Time management', 'Documentation of care'],
    certifications: ['PCA certificate', CPR, 'Dementia care training', 'Food handler certificate', 'Infection control training'],
  },
  {
    value: 'Direct Care Worker (DCW)',
    label: 'Direct Care Worker (DCW)',
    group: 'Care & Support',
    summary: 'Provides hands-on daily support in homes and community programs, often through Medicaid home and community-based services.',
    credential: { kind: 'certification', label: 'State direct care worker training', numberLabel: 'Training / certificate ID', hint: 'Optional. Many states require training hours for Medicaid-funded services.', required: false },
    experience: ['Older adults', 'Physical disabilities', 'Intellectual / developmental disabilities', 'Behavioral health', 'Dementia / memory care', 'Chronic illness'],
    settings: [SET.home, SET.community, SET.assisted, SET.groupHome, SET.adultDay],
    services: [ADL, IADL, 'Transfers and mobility assistance', 'Medication reminders', 'Meal planning and preparation', 'Transportation and appointments', 'Companionship and social activities', 'Respite for family caregivers'],
    skills: ['Person-centered care', 'Safe transfer techniques', 'Infection control', 'Recognizing abuse and neglect', 'Observing and reporting changes', 'Emergency response', 'Cultural competence', 'Documentation of care'],
    certifications: ['State direct care worker training', CPR, 'Medication administration (state certified)', 'Dementia care training', 'Mandated reporter training'],
  },
  {
    value: 'Direct Support Professional (DSP)',
    label: 'Direct Support Professional (DSP)',
    group: 'Care & Support',
    summary: 'Supports people with intellectual and developmental disabilities to live, work and take part in their communities.',
    credential: { kind: 'certification', label: 'DSP credential (e.g. NADSP)', numberLabel: 'Credential ID', hint: 'Optional. Some states require specific DSP training.', required: false },
    experience: ['Intellectual / developmental disabilities', 'Autism spectrum', 'Dual diagnosis (IDD and mental health)', 'Physical disabilities', 'Behavior support needs', 'Youth / transition age', 'Adults and older adults with IDD'],
    settings: [SET.groupHome, SET.icf, SET.supportedLiving, SET.dayProgram, SET.home, SET.community],
    services: ['Person-centered plan implementation', 'Daily living skills teaching', 'Community integration and inclusion', 'Supported employment', 'Medication administration (where certified)', ADL, 'Behavior support plan implementation', 'Transportation and community outings', 'Communication support'],
    skills: ['Positive behavior support', 'Crisis prevention and de-escalation', 'Person-centered planning', 'Supporting self-advocacy', 'Recognizing abuse and neglect', 'Documentation and incident reporting', 'Safe transfer techniques', 'Teaching and skill building'],
    certifications: ['NADSP Certified DSP (DSP-I / II / III)', 'Medication administration (state certified)', 'Crisis prevention (CPI / MANDT / Safety-Care)', CPR, 'State DSP core training', 'Mandated reporter training'],
  },
  {
    value: 'Home Health Aide',
    label: 'Home Health Aide (HHA)',
    group: 'Care & Support',
    summary: 'Provides personal care and basic health-related tasks at home under the supervision of a nurse or therapist.',
    credential: { kind: 'certification', label: 'Home Health Aide certification', numberLabel: 'Certificate / registry number', hint: 'Medicare-certified agencies require a 75-hour training program (16 hours supervised practical) or a competency evaluation.', required: false },
    experience: ['Elder care', 'Post-hospital recovery', 'Chronic illness', 'Dementia / memory care', 'Hospice / end-of-life', 'Physical disabilities'],
    settings: [SET.homeHealth, SET.home, SET.hospice, SET.assisted],
    services: [ADL, 'Vital signs (temperature, pulse, respiration, blood pressure)', 'Assistance with self-administered medications', 'Range-of-motion exercises', 'Transfers and ambulation', 'Catheter and ostomy care (basic)', 'Skin care and pressure injury prevention', 'Meal preparation and special diets', 'Observing and reporting to the nurse'],
    skills: ['Vital signs', 'Infection control', 'Body mechanics and safe transfers', 'Recognizing emergencies', 'Following a plan of care', 'Communication with the care team', 'Documentation of care', 'Dementia communication'],
    certifications: ['Home Health Aide certification', CPR, BLS, 'Dementia care training', 'Hospice aide training'],
  },
  {
    value: 'Companion Caregiver',
    label: 'Companion Caregiver',
    group: 'Care & Support',
    summary: 'Non-medical companionship, supervision and help around the home.',
    credential: null,
    experience: ['Elder care', 'Dementia / memory care (early stage)', 'Social isolation', 'Respite for families', 'Low vision / hearing loss'],
    settings: [SET.home, SET.assisted, SET.community],
    services: ['Companionship and conversation', 'Supervision and safety checks', 'Activities, hobbies and outings', 'Meal preparation', 'Light housekeeping', 'Medication reminders', 'Transportation and errands', 'Appointment accompaniment'],
    skills: ['Active listening', 'Dementia communication', 'Fall prevention awareness', 'Observing and reporting changes', 'Activity planning', 'Reliability and time management'],
    certifications: [CPR, 'Dementia care training'],
  },
  {
    value: 'Live-In Caregiver',
    label: 'Live-In Caregiver',
    group: 'Care & Support',
    summary: 'Lives in the client\'s home to provide round-the-clock support.',
    credential: null,
    experience: ['Elder care', 'Dementia / memory care', 'Hospice / end-of-life', 'Physical disabilities', 'Post-hospital recovery', 'Chronic illness'],
    settings: [SET.home],
    services: ['24-hour support and overnight care', ADL, 'Medication reminders', 'Meal planning and preparation', 'Household management', 'Transfers and mobility assistance', 'Companionship', 'Coordination with family and providers'],
    skills: ['Safe transfer techniques', 'Fall prevention', 'Night-time care routines', 'Dementia communication', 'Emergency response', 'Boundary setting and self-care', 'Documentation of care'],
    certifications: [CPR, 'Home Health Aide certification', 'CNA certification', 'Dementia care training'],
  },
  {
    value: 'Memory Care Specialist',
    label: 'Memory Care Specialist',
    group: 'Care & Support',
    summary: 'Specialised care for people living with Alzheimer\'s disease and other dementias.',
    credential: { kind: 'certification', label: 'Dementia care certification (e.g. CDP)', numberLabel: 'Certification number', hint: 'Optional.', required: false },
    experience: ['Alzheimer\'s disease', 'Vascular dementia', 'Lewy body dementia', 'Frontotemporal dementia', 'Early-stage dementia', 'Late-stage dementia', 'Hospice / end-of-life'],
    settings: [SET.memory, SET.home, SET.assisted, SET.snf, SET.adultDay],
    services: [ADL, 'Structured daily routines', 'Meaningful activities (reminiscence, music, sensory)', 'Wandering prevention and safety', 'Support during sundowning', 'Mealtime and hydration support', 'Family education and support', 'Medication reminders'],
    skills: ['Validation and redirection', 'Responding to distressed behaviours', 'Non-verbal communication', 'Recognizing pain in non-verbal people', 'Dementia-friendly environments', 'Person-centered care', 'Documentation of care'],
    certifications: ['Certified Dementia Practitioner (CDP)', 'Positive Approach to Care (PAC)', 'Alzheimer\'s Association essentiALZ', CPR, 'CNA certification'],
  },

  /* ── Nursing ─────────────────────────────────────────── */
  {
    value: 'CNA / SRNA',
    label: 'Certified Nursing Assistant (CNA / SRNA)',
    group: 'Nursing',
    summary: 'Provides direct patient care under the supervision of licensed nurses; listed on the state nurse aide registry.',
    credential: { kind: 'registry', label: 'State nurse aide registry (CNA)', numberLabel: 'Registry / certification number', hint: 'Your listing on the state nurse aide registry.', required: false },
    experience: ['Long-term care residents', 'Post-acute rehabilitation', 'Dementia / memory care', 'Hospice / end-of-life', 'Acute care patients', 'Restorative care'],
    settings: [SET.snf, SET.ltc, SET.hospital, SET.assisted, SET.homeHealth, SET.hospice, SET.memory],
    services: [ADL, 'Vital signs and weights', 'Intake and output monitoring', 'Transfers, repositioning and mechanical lifts', 'Feeding assistance', 'Catheter care', 'Specimen collection', 'Restorative care and range of motion', 'Post-mortem care'],
    skills: ['Vital signs', 'Infection control and PPE', 'Mechanical lift operation', 'Pressure injury prevention', 'Fall prevention', 'Charting / EHR documentation', 'Residents\' rights', 'Reporting changes in condition'],
    certifications: ['CNA certification', BLS, 'Certified Medication Aide (CMA / CMT)', 'Restorative nursing aide', 'Dementia care training', 'Phlebotomy'],
  },
  {
    value: 'LPN',
    label: 'Licensed Practical / Vocational Nurse (LPN / LVN)',
    group: 'Nursing',
    summary: 'Licensed nurse providing medication, treatments and basic nursing care under RN or physician direction.',
    credential: { kind: 'license', label: 'LPN / LVN license', numberLabel: 'License number', hint: 'Self-reported until verified.', required: false },
    experience: ['Long-term care', 'Post-acute / sub-acute', 'Home health', 'Hospice / palliative', 'Pediatrics', 'Behavioral health', 'Wound care patients'],
    settings: [SET.snf, SET.ltc, SET.homeHealth, SET.hospice, SET.assisted, SET.outpatient, SET.hospital],
    services: ['Medication administration', 'Wound care and dressing changes', 'Tube feeding (G-tube / J-tube)', 'Tracheostomy care', 'Blood glucose monitoring and insulin', 'IV therapy (where permitted)', 'Specimen collection', 'Patient monitoring and reporting', 'Supervising nursing assistants'],
    skills: ['Medication administration', 'Wound assessment and care', 'Infection control', 'Clinical documentation / EHR', 'Recognizing deterioration', 'Patient and family education', 'Delegation and supervision'],
    certifications: ['LPN / LVN license', BLS, 'IV therapy certification', 'Wound care certification (WCC)', 'Long-term care certification (CLTC)', 'Gerontology certification'],
  },
  {
    value: 'RN',
    label: 'Registered Nurse (RN)',
    group: 'Nursing',
    summary: 'Licensed nurse responsible for assessment, care planning, treatment and coordination of care.',
    credential: { kind: 'license', label: 'RN license', numberLabel: 'License number', hint: 'Note if you hold a multistate (Nurse Licensure Compact) license.', required: false },
    experience: ['Home health', 'Hospice / palliative', 'Long-term care', 'Acute / medical-surgical', 'Critical care', 'Pediatrics', 'Behavioral health', 'Case management'],
    settings: [SET.hospital, SET.homeHealth, SET.hospice, SET.snf, SET.outpatient, SET.ltc, SET.telehealth],
    services: ['Patient assessment', 'Care planning', 'Medication administration', 'IV therapy and central line care', 'Wound care', 'Home health start-of-care / OASIS assessments', 'Case management and care coordination', 'Patient and family education', 'Supervising LPNs and aides'],
    skills: ['Clinical assessment', 'Care planning', 'IV and central line management', 'Medication management', 'Clinical documentation / EHR', 'Delegation and supervision', 'Critical thinking and triage'],
    certifications: ['RN license', BLS, 'ACLS', 'PALS', 'Wound care certification (WCC / CWOCN)', 'Hospice & palliative nurse (CHPN)', 'Gerontological nursing (GERO-BC)', 'OASIS specialist (COS-C)'],
  },

  /* ── Therapy ─────────────────────────────────────────── */
  {
    value: 'Physical Therapist (PT)',
    label: 'Physical Therapist (PT)',
    group: 'Therapy',
    summary: 'Licensed therapist who evaluates and treats movement, strength, balance and function.',
    credential: { kind: 'license', label: 'PT license', numberLabel: 'License number', hint: 'Self-reported until verified.', required: false },
    experience: ['Orthopedic / post-surgical', 'Neurological (stroke, Parkinson\'s, brain injury)', 'Geriatrics and fall risk', 'Cardiopulmonary', 'Pediatrics', 'Vestibular', 'Sports'],
    settings: [SET.homeHealth, SET.outpatient, SET.snf, SET.hospital, SET.rehab, SET.school, SET.telehealth],
    services: ['Physical therapy evaluation', 'Therapeutic exercise', 'Gait and balance training', 'Fall prevention programs', 'Manual therapy', 'Post-surgical rehabilitation', 'Durable medical equipment recommendations', 'Home safety assessment', 'Supervising PTAs'],
    skills: ['Clinical evaluation', 'Plan of care development', 'Gait analysis', 'Manual therapy techniques', 'Modalities', 'Clinical documentation / EHR', 'Patient education'],
    certifications: ['PT license', BLS, 'Geriatric Clinical Specialist (GCS)', 'Neurologic Clinical Specialist (NCS)', 'Orthopaedic Clinical Specialist (OCS)', 'LSVT BIG', 'Vestibular rehabilitation certification'],
  },
  {
    value: 'Physical Therapist Assistant (PTA)',
    label: 'Physical Therapist Assistant (PTA)',
    group: 'Therapy',
    summary: 'Provides physical therapy treatment under the direction and supervision of a physical therapist.',
    credential: { kind: 'license', label: 'PTA license / certification', numberLabel: 'License number', hint: 'Most states license PTAs. Self-reported until verified.', required: false },
    experience: ['Orthopedic / post-surgical', 'Neurological', 'Geriatrics and fall risk', 'Pediatrics', 'Cardiopulmonary'],
    settings: [SET.homeHealth, SET.outpatient, SET.snf, SET.hospital, SET.rehab, SET.school],
    services: ['Implementing the PT plan of care', 'Therapeutic exercise', 'Gait and balance training', 'Transfer training', 'Modalities', 'Patient progress data collection', 'Home exercise programs'],
    skills: ['Therapeutic exercise', 'Gait training', 'Safe transfers and body mechanics', 'Modalities', 'Clinical documentation / EHR', 'Patient education'],
    certifications: ['PTA license', BLS, 'APTA Advanced Proficiency Pathway', 'LSVT BIG'],
  },
  {
    value: 'Occupational Therapist (OT)',
    label: 'Occupational Therapist (OT)',
    group: 'Therapy',
    summary: 'Licensed therapist who helps people do everyday activities after illness, injury or disability.',
    credential: { kind: 'license', label: 'OT license (OTR/L)', numberLabel: 'License number', hint: 'Self-reported until verified.', required: false },
    experience: ['Geriatrics', 'Neurological (stroke, brain injury)', 'Orthopedic / hand therapy', 'Pediatrics and sensory processing', 'Mental health', 'Low vision', 'Dementia'],
    settings: [SET.homeHealth, SET.outpatient, SET.snf, SET.hospital, SET.rehab, SET.school, SET.earlyIntervention],
    services: ['Occupational therapy evaluation', 'ADL retraining', 'Adaptive equipment training', 'Home modification recommendations', 'Cognitive rehabilitation', 'Fine motor and hand therapy', 'Splinting', 'Caregiver training', 'Supervising OTAs'],
    skills: ['Clinical evaluation', 'Plan of care development', 'Task analysis', 'Cognitive assessment', 'Splinting and orthotics', 'Clinical documentation / EHR'],
    certifications: ['OT license (OTR/L)', 'NBCOT certification', BLS, 'Certified Aging-in-Place Specialist (CAPS)', 'Certified Hand Therapist (CHT)', 'Certified Lymphedema Therapist (CLT)', 'Low vision certification'],
  },
  {
    value: 'Occupational Therapy Assistant (OTA/COTA)',
    label: 'Occupational Therapy Assistant (OTA / COTA)',
    group: 'Therapy',
    summary: 'Provides occupational therapy treatment under the supervision of an occupational therapist.',
    credential: { kind: 'license', label: 'COTA license / certification', numberLabel: 'License number', hint: 'Self-reported until verified.', required: false },
    experience: ['Geriatrics', 'Neurological', 'Orthopedic', 'Pediatrics', 'Mental health', 'Dementia'],
    settings: [SET.homeHealth, SET.outpatient, SET.snf, SET.hospital, SET.rehab, SET.school],
    services: ['Implementing the OT plan of care', 'ADL training', 'Adaptive equipment training', 'Therapeutic activities', 'Fine motor activities', 'Caregiver training', 'Progress data collection'],
    skills: ['ADL training', 'Therapeutic activities', 'Adaptive equipment', 'Safe transfers', 'Clinical documentation / EHR', 'Patient education'],
    certifications: ['COTA license', 'NBCOT COTA certification', BLS, 'Certified Aging-in-Place Specialist (CAPS)'],
  },

  /* ── Speech & Language ───────────────────────────────── */
  {
    value: 'Speech-Language Pathologist (SLP/ST)',
    label: 'Speech-Language Pathologist (SLP / ST)',
    group: 'Speech & Language',
    summary: 'Licensed clinician who evaluates and treats communication and swallowing disorders.',
    credential: { kind: 'license', label: 'SLP license / CCC-SLP', numberLabel: 'License number', hint: 'Self-reported until verified.', required: false },
    experience: ['Swallowing disorders (dysphagia)', 'Aphasia and stroke', 'Cognitive-communication', 'Voice', 'Fluency', 'Pediatric speech and language', 'Augmentative and alternative communication (AAC)'],
    settings: [SET.homeHealth, SET.snf, SET.hospital, SET.outpatient, SET.school, SET.earlyIntervention, SET.telehealth],
    services: ['Speech-language evaluation', 'Swallowing evaluation and treatment', 'Instrumental swallow studies (VFSS / FEES)', 'Aphasia treatment', 'Cognitive-communication treatment', 'AAC assessment and training', 'Diet texture recommendations', 'Supervising SLPAs'],
    skills: ['Clinical evaluation', 'Dysphagia management', 'Treatment planning', 'AAC', 'Clinical documentation / EHR', 'Caregiver education'],
    certifications: ['SLP license', 'ASHA CCC-SLP', BLS, 'VitalStim', 'LSVT LOUD', 'Board Certified Specialist in Swallowing (BCS-S)'],
  },
  {
    value: 'Speech-Language Pathology Assistant (SLPA)',
    label: 'Speech-Language Pathology Assistant (SLPA)',
    group: 'Speech & Language',
    summary: 'Carries out speech-language treatment under the supervision of a licensed SLP. Does not evaluate or diagnose.',
    credential: { kind: 'certification', label: 'SLPA certification / registration', numberLabel: 'Certificate / registration number', hint: 'ASHA C-SLPA or your state\'s SLPA license or registration, where required.', required: false },
    experience: ['Pediatric speech and language', 'Articulation and phonology', 'Language delays', 'Autism spectrum', 'Adult neurogenic communication', 'Augmentative and alternative communication (AAC)'],
    settings: [SET.school, SET.earlyIntervention, SET.outpatient, SET.snf, SET.homeHealth, SET.telehealth],
    services: ['Implementing SLP treatment plans', 'Speech and language screenings (not evaluation)', 'Treatment data collection', 'AAC device support', 'Preparing therapy materials', 'Documentation for the supervising SLP', 'Family and caregiver carry-over activities'],
    skills: ['Following treatment plans', 'Data collection', 'Behavior management in sessions', 'AAC device operation', 'Clinical documentation', 'Working under supervision'],
    certifications: ['ASHA C-SLPA', 'State SLPA license / registration', CPR],
  },

  /* ── Other ───────────────────────────────────────────── */
  {
    value: 'Other',
    label: 'Other care professional',
    group: 'Other',
    summary: 'A care role not listed above. You can describe it in your bio.',
    credential: { kind: 'certification', label: 'License or certification', numberLabel: 'Number', hint: 'Optional.', required: false },
    experience: ['Elder care', 'Dementia / memory care', 'Physical disabilities', 'Intellectual / developmental disabilities', 'Chronic illness', 'Hospice / end-of-life', 'Pediatrics', 'Behavioral health'],
    settings: [SET.home, SET.assisted, SET.memory, SET.snf, SET.hospital, SET.homeHealth, SET.groupHome, SET.community],
    services: [ADL, IADL, 'Medication reminders', 'Transfers and mobility assistance', 'Companionship', 'Transportation and errands'],
    skills: ['Person-centered care', 'Infection control', 'Observing and reporting changes', 'Documentation of care', 'Communication'],
    certifications: [CPR, BLS],
  },
]

/* ── Helpers ─────────────────────────────────────────── */

/* Older role strings found on existing profiles, mapped to today's category value.
   Add an entry here whenever a value is renamed, instead of rewriting stored data. */
export const ROLE_ALIASES = {
  'Certified Nursing Assistant (CNA)': 'CNA / SRNA',
  'Certified Nursing Assistant (CNA) SRNA': 'CNA / SRNA',
  'CNA': 'CNA / SRNA',
  'Personal Care Aide': 'Personal Caregiver / PCA',
  'PCA': 'Personal Caregiver / PCA',
  'Home Health Aide (HHA)': 'Home Health Aide',
  'HHA': 'Home Health Aide',
  'DSP': 'Direct Support Professional (DSP)',
  'DCW': 'Direct Care Worker (DCW)',
  'SLPA': 'Speech-Language Pathology Assistant (SLPA)',
}

const BY_VALUE = new Map(CATEGORIES.map(c => [c.value, c]))
export let OTHER = BY_VALUE.get('Other')

/* ── Admin → Categories & Choice Lists (Phase 5c) ──────────
   The list above is the built-in starting data. When an admin publishes edits, applyCategoryLists()
   replaces the contents of CATEGORIES in place (same array, so every import sees it). Hidden categories
   stay in CATEGORIES (stored roles keep their label) but are left out of pickers and filters.
   Hidden options are left out of the option lists; selections already on a profile are kept. */
export const OPTION_KEYS = ['experience', 'settings', 'services', 'skills', 'certifications']
export const BUILTIN_CATEGORIES = CATEGORIES.map(c => ({ ...c, credential: c.credential ? { ...c.credential } : null, ...Object.fromEntries(OPTION_KEYS.map(k => [k, [...(c[k] || [])]])) }))
const BUILTIN_BY_VALUE = new Map(BUILTIN_CATEGORIES.map(c => [c.value, c]))
export function applyCategoryLists(list) {
  const next = (list && list.length) ? list.map(e => {
    const base = BUILTIN_BY_VALUE.get(e.value)
    const credential = base ? base.credential : { ...BUILTIN_BY_VALUE.get('Other').credential }
    return { value: e.value, label: e.label, group: e.group, summary: e.summary || '', credential, hidden: !!e.hidden, ...Object.fromEntries(OPTION_KEYS.map(k => [k, (e.fields?.[k] || []).filter(o => !o.hidden).map(o => o.label)])) }
  }) : BUILTIN_CATEGORIES.map(c => ({ ...c, ...Object.fromEntries(OPTION_KEYS.map(k => [k, [...c[k]]])) }))
  CATEGORIES.splice(0, CATEGORIES.length, ...next)
  BY_VALUE.clear()
  for (const c of CATEGORIES) BY_VALUE.set(c.value, c)
  OTHER = BY_VALUE.get('Other') || CATEGORIES[CATEGORIES.length - 1]
}

/** Today's category value for a stored role (resolves aliases; unknown values are returned unchanged). */
export function canonicalRole(role) {
  return BY_VALUE.has(role) ? role : (ROLE_ALIASES[role] || role)
}

/** Category for a stored role value; unknown values fall back to "Other". */
export function getCategory(role) {
  return BY_VALUE.get(canonicalRole(role)) || OTHER
}

/** Display label for a stored role value (keeps unknown values as-is). */
export function categoryLabel(role) {
  return BY_VALUE.get(canonicalRole(role))?.label || role || ''
}

/** All stored values that mean this category (for search queries). */
export function roleValuesFor(categoryValue) {
  return [categoryValue, ...Object.keys(ROLE_ALIASES).filter(a => ROLE_ALIASES[a] === categoryValue)]
}

/** Categories grouped for <optgroup> rendering: [{ group, items: [...] }] */
export function groupedCategories() {
  const groups = []
  for (const c of CATEGORIES) {
    if (c.hidden) continue // hidden by an admin (Phase 5c)
    let g = groups.find(x => x.group === c.group)
    if (!g) groups.push(g = { group: c.group, items: [] })
    g.items.push(c)
  }
  return groups
}

/** Profile field -> dataset key, with the label used in forms. */
export const CATEGORY_FIELDS = [
  { field: 'careExperience', key: 'experience', label: 'Care Experience', hint: 'People and conditions you have cared for.' },
  { field: 'careSettings',   key: 'settings',   label: 'Care Settings',   hint: 'Where you have worked.' },
  { field: 'careTypes',      key: 'services',   label: 'Services Provided', hint: 'Tasks and services you perform.' },
  { field: 'skills',         key: 'skills',     label: 'Professional Skills', hint: 'Competencies you bring.' },
]

/** Options for a field, keeping any already-selected legacy values so they can still be removed. */
export function optionsFor(role, key, selected = []) {
  const base = getCategory(role)[key] || []
  const extra = (selected || []).filter(v => !base.includes(v))
  return [...base, ...extra]
}

/** Selections that do not belong to the new category (to warn before switching). */
export function incompatibleSelections(newRole, values) {
  const cat = getCategory(newRole)
  const out = {}
  for (const { field, key } of CATEGORY_FIELDS) {
    const bad = (values[field] || []).filter(v => !cat[key].includes(v))
    if (bad.length) out[field] = bad
  }
  return out
}

/** Keeps only selections valid for the new category. */
export function pruneSelections(newRole, values) {
  const cat = getCategory(newRole)
  const out = {}
  for (const { field, key } of CATEGORY_FIELDS) out[field] = (values[field] || []).filter(v => cat[key].includes(v))
  return out
}

/** Union of a dataset key across all categories (for search filters when no category is chosen). */
export function allOptions(key) {
  return [...new Set(CATEGORIES.filter(c => !c.hidden).flatMap(c => c[key] || []))].sort((a, b) => a.localeCompare(b))
}

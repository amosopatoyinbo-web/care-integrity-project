# Adding a professional category

All category-specific content lives in **`src/constants/categories.js`**. Onboarding, the profile
edit page, the public profile and the agency search filters all read from it. Adding a category
means adding **one entry** to `CATEGORIES`; no form or search code changes.

## 1. Research the role first

Before writing the entry, establish for that profession (US focus; note where states differ):

| Question | Where to look |
| --- | --- |
| Is a license, certification or registry listing required? Who issues it? | State licensing boards, NCSBN (nursing), FSBPT (PT), NBCOT (OT), ASHA (speech), NADSP (DSP) |
| Minimum training (hours, supervised practice, competency exam) | Federal rules (e.g. CMS 42 CFR 484.80 for home health aides), state Medicaid / health department |
| Typical populations and conditions served | Professional associations, job descriptions from large employers |
| Typical work settings | Same as above |
| Tasks the role may and may **not** perform (scope of practice) | State practice acts; supervision rules (e.g. SLPA works under an SLP) |
| Core competencies | Training curricula, competency checklists |
| Common certifications employers ask for | Job postings, association certification lists |

Only list tasks within the role's scope. Do not suggest certifications the role cannot hold.

## 2. Add the entry

```js
{
  value: 'Respiratory Therapist (RT)',   // stored on profiles; never change after launch
  label: 'Respiratory Therapist (RT)',   // shown to users; safe to change
  group: 'Therapy',                      // existing group name, or a new one
  summary: 'One sentence describing the role.',
  credential: {                          // or null if the role has no credential question
    kind: 'license',                     // 'license' | 'certification' | 'registry'
    label: 'RT license',
    numberLabel: 'License number',
    hint: 'Self-reported until verified.',
    required: false,
  },
  experience:     ['...'],  // populations / conditions  -> profile.careExperience
  settings:       ['...'],  // where they work            -> profile.careSettings (reuse SET.* where possible)
  services:       ['...'],  // tasks within scope         -> profile.careTypes
  skills:         ['...'],  // competencies               -> profile.skills
  certifications: ['...'],  // suggested credentials + search filter
}
```

Keep each list to roughly 5–12 clear items. Reuse the shared `SET`, `ADL`, `CPR`, `BLS` values so
filters match across categories.

## 3. Renaming a value later

Never edit `value` on a category that profiles already use. Change `label` instead. If a value
truly must change, add the old string to `ROLE_ALIASES` so existing profiles keep resolving.

## 4. Check

```
node scripts/check-categories.mjs "<role values currently stored in the database>"
```

It verifies every list is filled, values are unique, aliases point at real categories and that
the stored roles you pass in still map to a category. Then run `npm run build`.

## 5. Review

Category content is clinical and regulatory. Have the project owner review new entries before
release.

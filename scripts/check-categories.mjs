/* Sanity checks for src/constants/categories.js. Run: node scripts/check-categories.mjs
   Pass existing role values as CLI args to confirm they still map to a category. */
const m = await import('../src/constants/categories.js')
let failures = 0
const fail = msg => { failures++; console.log('FAIL ', msg) }

const values = m.CATEGORIES.map(c => c.value)
if (new Set(values).size !== values.length) fail('duplicate category values')
for (const c of m.CATEGORIES) {
  for (const k of ['experience', 'settings', 'services', 'skills', 'certifications']) {
    if (!Array.isArray(c[k]) || c[k].length === 0) fail(`${c.value}: "${k}" is empty`)
    else if (new Set(c[k]).size !== c[k].length) fail(`${c.value}: duplicate entries in "${k}"`)
  }
  if (!c.label || !c.group || !c.summary) fail(`${c.value}: missing label/group/summary`)
  if (c.credential && !['license', 'certification', 'registry'].includes(c.credential.kind)) fail(`${c.value}: bad credential kind`)
}
for (const want of ['Direct Support Professional (DSP)', 'Direct Care Worker (DCW)', 'Home Health Aide', 'Speech-Language Pathology Assistant (SLPA)']) {
  if (!values.includes(want)) fail(`missing required category ${want}`)
}

// Existing stored roles must still resolve, directly or via ROLE_ALIASES (values passed in from the database)
for (const r of process.argv.slice(2)) {
  const c = m.getCategory(r)
  if (c.value === 'Other' && r !== 'Other') fail(`stored role "${r}" does not map to a category (would fall back to Other)`)
  else console.log(`ok    stored "${r}" -> ${c.label}`)
}
for (const [alias, target] of Object.entries(m.ROLE_ALIASES)) {
  if (!values.includes(target)) fail(`alias "${alias}" points to unknown category "${target}"`)
}

// Switching category prunes only what does not belong
const before = { careExperience: ['Elder care', 'Autism spectrum'], careSettings: [], careTypes: [], skills: ['Vital signs'] }
const pruned = m.pruneSelections('Direct Support Professional (DSP)', before)
if (pruned.careExperience.join() !== 'Autism spectrum' || pruned.skills.length !== 0) fail(`pruneSelections unexpected: ${JSON.stringify(pruned)}`)
const removed = Object.values(m.incompatibleSelections('Direct Support Professional (DSP)', before)).flat()
if (removed.sort().join() !== ['Elder care', 'Vital signs'].sort().join()) fail(`incompatibleSelections unexpected: ${removed}`)

// Legacy values stay visible so they can be removed
const opts = m.optionsFor('RN', 'skills', ['CPR Certified'])
if (!opts.includes('CPR Certified')) fail('legacy selection not kept in options')
if (m.getCategory('Some old role').value !== 'Other') fail('unknown role should fall back to Other')

console.log(`${m.CATEGORIES.length} categories, ${m.groupedCategories().length} groups`)
for (const g of m.groupedCategories()) console.log(`  ${g.group}: ${g.items.map(i => i.label).join(' | ')}`)
console.log(failures ? `\n${failures} FAILED` : '\nALL CHECKS PASSED')
process.exit(failures ? 1 : 0)

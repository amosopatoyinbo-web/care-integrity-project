/* ============================================================
   THE CARE INTEGRITY PROJECT — Professional Categories
   Centralized constants for professional roles and employment
   Added: November 6, 2026
   ============================================================ */

import { CATEGORIES, getCategory } from './categories'

/* Role values now come from constants/categories.js (the single source of truth).
   These exports are kept so existing imports keep working. */
export const PROFESSIONAL_ROLES = CATEGORIES.map(c => c.value)

// Roles whose credential is a professional license
export const LICENSED_ROLES = CATEGORIES.filter(c => c.credential?.kind === 'license').map(c => c.value)

export const EMPLOYMENT_STATUS_OPTIONS = [
  { value: 'actively_seeking', label: 'Actively Seeking Employment' },
  { value: 'open_to_opportunities', label: 'Open to Opportunities' },
  { value: 'not_seeking', label: 'Not Currently Seeking' }
]

export const US_STATES = [
  'Alabama', 'Alaska', 'Arizona', 'Arkansas', 'California', 'Colorado',
  'Connecticut', 'Delaware', 'Florida', 'Georgia', 'Hawaii', 'Idaho',
  'Illinois', 'Indiana', 'Iowa', 'Kansas', 'Kentucky', 'Louisiana',
  'Maine', 'Maryland', 'Massachusetts', 'Michigan', 'Minnesota',
  'Mississippi', 'Missouri', 'Montana', 'Nebraska', 'Nevada',
  'New Hampshire', 'New Jersey', 'New Mexico', 'New York',
  'North Carolina', 'North Dakota', 'Ohio', 'Oklahoma', 'Oregon',
  'Pennsylvania', 'Rhode Island', 'South Carolina', 'South Dakota',
  'Tennessee', 'Texas', 'Utah', 'Vermont', 'Virginia', 'Washington',
  'West Virginia', 'Wisconsin', 'Wyoming'
]

// Helper function to check if a role requires licensing
export const requiresLicense = (role) => {
  if (!role) return false  // Handle null/undefined
  // Any role whose category defines a license/certification question shows those fields.
  return !!getCategory(role).credential
}

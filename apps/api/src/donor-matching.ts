export const bloodGroups = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'] as const
export type BloodGroup = typeof bloodGroups[number]

export interface DonorMatchCandidate {
  bloodGroup: string
  city: string
  district: string
  available: boolean
  consent: boolean
  contactVisibility: string
}

export interface DonorMatchCriteria {
  bloodGroup: string
  city: string
  district: string
}

function normalizedLocation(value: string): string {
  return value.normalize('NFKC').trim().replace(/\s+/gu, ' ').toLocaleLowerCase('en')
}

export function isDonorMatch(candidate: DonorMatchCandidate, criteria: DonorMatchCriteria): boolean {
  if (!bloodGroups.some(group => group === criteria.bloodGroup)) return false
  const city = normalizedLocation(criteria.city)
  const district = normalizedLocation(criteria.district)
  if (!city || !district) return false

  return candidate.consent === true &&
    candidate.available === true &&
    candidate.contactVisibility === 'coordinators' &&
    candidate.bloodGroup === criteria.bloodGroup &&
    normalizedLocation(candidate.city) === city &&
    normalizedLocation(candidate.district) === district
}

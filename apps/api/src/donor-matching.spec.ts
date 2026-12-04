import { describe, expect, it } from 'vitest'
import { bloodGroups, isDonorMatch, type DonorMatchCandidate } from './donor-matching'

const candidate: DonorMatchCandidate = {
  bloodGroup: 'O+',
  city: 'Gilgit',
  district: 'Gilgit',
  available: true,
  consent: true,
  contactVisibility: 'coordinators',
}
const criteria = { bloodGroup: 'O+', city: ' gilgit ', district: 'GILGIT' }

describe('donor matching rules', () => {
  it('matches an available consenting donor with coordinator visibility and matching group and location', () => {
    expect(isDonorMatch(candidate, criteria)).toBe(true)
  })

  it.each(bloodGroups)('accepts exact blood group %s', group => {
    expect(isDonorMatch({ ...candidate, bloodGroup: group }, { ...criteria, bloodGroup: group })).toBe(true)
  })

  it.each([
    { available: false },
    { consent: false },
    { contactVisibility: 'private' },
    { contactVisibility: 'unknown' },
    { bloodGroup: 'O-' },
    { city: 'Skardu' },
    { district: 'Hunza' },
  ])('excludes an ineligible or nonmatching candidate: %j', change => {
    expect(isDonorMatch({ ...candidate, ...change }, criteria)).toBe(false)
  })

  it.each([
    { bloodGroup: 'invalid' },
    { city: ' ' },
    { district: '' },
  ])('rejects invalid criteria: %j', change => {
    expect(isDonorMatch(candidate, { ...criteria, ...change })).toBe(false)
  })
})

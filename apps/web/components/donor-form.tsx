'use client'

import { useActionState, useState } from 'react'
import { saveDonorProfile, type DonorFormState } from '@/app/donor/actions'
import type { donorProfile } from '@/lib/db/schema'

type Profile = typeof donorProfile.$inferSelect
const initialState: DonorFormState = { message: '', status: 'idle' }
const bloodGroups = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']

export function DonorForm({ profile, today }: { profile: Profile | null; today: string }) {
  const [state, action, pending] = useActionState(saveDonorProfile, initialState)
  const [values, setValues] = useState({ bloodGroup: profile?.bloodGroup ?? '', phone: profile?.phone ?? '', city: profile?.city ?? '', district: profile?.district ?? '', area: profile?.area ?? '', lastDonationDate: profile?.lastDonationDate ?? '', available: profile?.available ? 'yes' : 'no', contactVisibility: profile?.contactVisibility ?? 'private', consent: profile?.consent ?? false })
  return <form action={action} className="donor-form" onReset={event => event.preventDefault()}>
    <div className="donor-section-heading"><span>YOUR DETAILS</span><h2>Tell us a little about yourself.</h2><p>Your name and email come from your account. You can update these details any time.</p></div>
    <div className="donor-grid">
      <div className="account-field"><label htmlFor="bloodGroup">Blood group</label><select id="bloodGroup" name="bloodGroup" required value={values.bloodGroup} onChange={e => setValues({ ...values, bloodGroup: e.target.value })}><option value="" disabled>Select your blood group</option>{bloodGroups.map(group => <option value={group} key={group}>{group}</option>)}</select></div>
      <div className="account-field"><label htmlFor="phone">Phone number</label><input id="phone" name="phone" type="tel" autoComplete="tel" maxLength={25} required value={values.phone} onChange={e => setValues({ ...values, phone: e.target.value })} placeholder="e.g. 03XX XXXXXXX" /></div>
      <div className="account-field"><label htmlFor="city">City</label><input id="city" name="city" autoComplete="address-level2" maxLength={100} required value={values.city} onChange={e => setValues({ ...values, city: e.target.value })} placeholder="Your city" /></div>
      <div className="account-field"><label htmlFor="district">District</label><input id="district" name="district" maxLength={100} required value={values.district} onChange={e => setValues({ ...values, district: e.target.value })} placeholder="Your district" /></div>
      <div className="account-field"><label htmlFor="area">Area</label><input id="area" name="area" maxLength={100} required value={values.area} onChange={e => setValues({ ...values, area: e.target.value })} placeholder="Your neighbourhood or area" /></div>
      <div className="account-field"><label htmlFor="lastDonationDate">Last donation date <span>(optional)</span></label><input id="lastDonationDate" name="lastDonationDate" type="date" max={today} value={values.lastDonationDate} onChange={e => setValues({ ...values, lastDonationDate: e.target.value })} /></div>
    </div>
    <div className="donor-divider" />
    <div className="donor-section-heading"><span>YOUR PREFERENCES</span><h2>You are in control.</h2><p>Update your availability and contact preference whenever your circumstances change.</p></div>
    <div className="donor-grid">
      <div className="account-field"><label htmlFor="available">Availability</label><select id="available" name="available" value={values.available} onChange={e => setValues({ ...values, available: e.target.value })}><option value="no">Not currently available</option><option value="yes">Available to donate</option></select></div>
      <div className="account-field"><label htmlFor="contactVisibility">Contact privacy</label><select id="contactVisibility" name="contactVisibility" value={values.contactVisibility} onChange={e => setValues({ ...values, contactVisibility: e.target.value })}><option value="private">Private — only me</option><option value="coordinators">Allow authorized RKWO coordinators</option></select></div>
    </div>
    <p className="donor-note">Your details are not public. Coordinator access and donor matching are not available yet; choosing this preference does not notify anyone.</p>
    <label className="donor-consent"><input type="checkbox" name="consent" required checked={values.consent} onChange={e => setValues({ ...values, consent: e.target.checked })} /><span>I consent to RKWO storing my donor details for blood donation coordination. I understand this registration does not confirm medical eligibility.</span></label>
    {state.message && <p className={state.status === 'error' ? 'field-error' : 'donor-success'} role="status" aria-live="polite">{state.message}</p>}
    <div className="donor-actions"><button className="account-primary" disabled={pending} type="submit">{pending ? 'Saving…' : profile ? 'Save changes' : 'Complete registration'} <span aria-hidden="true">→</span></button><p>You can return to this page to update your details.</p></div>
  </form>
}

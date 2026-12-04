'use server'

import { headers } from 'next/headers'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { donorProfile } from '@/lib/db/schema'

export type DonorFormState = { status: 'idle' | 'success' | 'error'; message: string }

const schema = z.object({
  bloodGroup: z.enum(['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']),
  phone: z.string().trim().min(7).max(25).regex(/^[+\d\s()-]+$/),
  city: z.string().trim().min(1).max(100),
  district: z.string().trim().min(1).max(100),
  area: z.string().trim().min(1).max(100),
  lastDonationDate: z.string().refine(value => {
    if (!value) return true
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
    const date = new Date(`${value}T00:00:00Z`)
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value && value <= new Date().toISOString().slice(0, 10)
  }),
  available: z.enum(['yes', 'no']),
  contactVisibility: z.enum(['private', 'coordinators']),
  consent: z.literal('on'),
})

export async function saveDonorProfile(_previous: DonorFormState, formData: FormData): Promise<DonorFormState> {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) return { status: 'error', message: 'Please sign in again before saving your donor profile.' }
  const result = schema.safeParse(Object.fromEntries(formData))
  if (!result.success) return { status: 'error', message: 'Please check your details, phone number and donation date, and confirm your consent.' }
  const data = result.data
  const values = { userId: session.user.id, bloodGroup: data.bloodGroup, phone: data.phone, city: data.city, district: data.district, area: data.area, lastDonationDate: data.lastDonationDate || null, available: data.available === 'yes', contactVisibility: data.contactVisibility, consent: true, updatedAt: new Date() }
  try {
    await db.insert(donorProfile).values(values).onConflictDoUpdate({ target: donorProfile.userId, set: values })
    revalidatePath('/donor')
    revalidatePath('/dashboard')
    return { status: 'success', message: 'Your donor profile has been saved.' }
  } catch {
    return { status: 'error', message: 'We could not save your profile. Please try again.' }
  }
}

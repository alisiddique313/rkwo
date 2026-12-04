import type { Metadata } from 'next'
import Link from 'next/link'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { eq } from 'drizzle-orm'
import BloodtypeOutlinedIcon from '@mui/icons-material/BloodtypeOutlined'
import { DonorForm } from '@/components/donor-form'
import { SignOutButton } from '@/components/sign-out-button'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { donorProfile } from '@/lib/db/schema'

export const metadata: Metadata = { title: 'Blood donor registration | RKWO', description: 'Register as a blood donor with RKWO and manage your availability and privacy preferences.' }

export default async function DonorPage() {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) redirect('/sign-in')
  const [profile] = await db.select().from(donorProfile).where(eq(donorProfile.userId, session.user.id)).limit(1)
  const today = new Date().toISOString().slice(0, 10)
  return <main className="account-page"><header className="account-header"><Link href="/" className="account-brand">RKWO <span>WELFARE ORGANIZATION</span></Link><SignOutButton /></header><div className="donor-page"><Link href="/dashboard" className="donor-back">← Back to your account</Link><div className="donor-intro"><div className="eyebrow"><span /> BLOOD DONOR REGISTRATION</div><h1>{profile ? 'Your donor profile.' : 'Be there when it matters.'}</h1><p>One generous decision can make a difference. Share your details to join the RKWO blood donor community in Gilgit-Baltistan.</p><div className="donor-privacy"><strong>Your privacy matters.</strong> Your contact details are never displayed publicly, and you control your preferences.</div></div><div className="donor-card"><div className="donor-card-top"><div><span>DONOR PROFILE</span><h2>{profile ? 'Manage your registration' : 'Register to donate blood'}</h2></div><div className="donor-drop" aria-hidden="true"><BloodtypeOutlinedIcon /></div></div><DonorForm profile={profile ?? null} today={today} /></div><p className="donor-disclaimer">Donation eligibility is assessed by a qualified healthcare professional at the time of donation.</p></div></main>
}

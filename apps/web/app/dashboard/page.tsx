import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { auth } from '@/lib/auth'
import { SignOutButton } from '@/components/sign-out-button'

export default async function DashboardPage() {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) redirect('/sign-in')
  return <main className="account-page"><header className="account-header"><Link href="/" className="account-brand">RKWO <span>WELFARE ORGANIZATION</span></Link><SignOutButton /></header><div className="dashboard-content"><div className="eyebrow"><span /> MEMBER AREA</div><h1>Welcome, {session.user.name}.</h1><p className="account-intro">Thank you for being part of a community that cares for one another.</p><section className="account-panel"><h2>Your account</h2><dl><div><dt>Name</dt><dd>{session.user.name}</dd></div><div><dt>Email</dt><dd>{session.user.email}</dd></div></dl></section><section className="account-panel"><h2>Become a blood donor</h2><p>Register your blood group and location, and update your availability whenever you need to.</p><Link className="account-link" href="/donor">Manage your donor profile →</Link></section><section className="account-panel"><h2>More ways to help are coming</h2><p>Fundraising and volunteer tools are still being developed. We&apos;ll share more when they&apos;re ready.</p><Link className="account-link" href="/">Return to the homepage →</Link></section></div></main>
}

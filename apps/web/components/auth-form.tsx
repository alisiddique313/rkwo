'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { authClient } from '@/lib/auth-client'

const schema = z.object({ name: z.string(), email: z.email('Enter a valid email address'), password: z.string().min(8, 'Use at least 8 characters').max(128) })
type Values = z.infer<typeof schema>

export function AuthForm({ mode }: { mode: 'sign-in' | 'sign-up' }) {
  const isSignUp = mode === 'sign-up'
  const router = useRouter()
  const [message, setMessage] = useState('')
  const { register, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { name: '', email: '', password: '' } })
  const submit = handleSubmit(async ({ name, email, password }) => {
    setMessage('')
    if (isSignUp && !name.trim()) { setError('name', { message: 'Enter your name' }); return }
    try {
      const result = isSignUp
        ? await authClient.signUp.email({ name: name.trim(), email, password })
        : await authClient.signIn.email({ email, password })
      if (result.error) { setMessage('We could not complete your request. Please check your details and try again.'); return }
      router.push('/dashboard')
      router.refresh()
    } catch {
      setMessage('We could not complete your request. Please try again later.')
    }
  })
  return <main className="account-page"><header className="account-header"><Link href="/" className="account-brand">RKWO <span>WELFARE ORGANIZATION</span></Link><Link className="account-link" href="/">Back to home</Link></header><div className="auth-layout"><section className="auth-intro"><div className="eyebrow"><span /> PEOPLE HELPING PEOPLE</div><h1>Care starts<br /><em>with community.</em></h1><p>Join RKWO in building a more caring community in Gilgit-Baltistan.</p></section><section className="auth-card"><div className="eyebrow"><span /> MEMBER ACCOUNT</div><h2>{isSignUp ? 'Join the community' : 'Welcome back'}</h2><p>{isSignUp ? 'Create your account to stay connected with RKWO.' : 'Sign in to your RKWO account.'}</p><form onSubmit={submit} noValidate>{isSignUp && <div className="account-field"><label htmlFor="name">Full name</label><input id="name" autoComplete="name" aria-invalid={!!errors.name} aria-describedby={errors.name ? 'name-error' : undefined} {...register('name')} />{errors.name && <span id="name-error" className="field-error">{errors.name.message}</span>}</div>}<div className="account-field"><label htmlFor="email">Email address</label><input id="email" type="email" autoComplete="email" aria-invalid={!!errors.email} aria-describedby={errors.email ? 'email-error' : undefined} {...register('email')} />{errors.email && <span id="email-error" className="field-error">{errors.email.message}</span>}</div><div className="account-field"><label htmlFor="password">Password</label><input id="password" type="password" autoComplete={isSignUp ? 'new-password' : 'current-password'} aria-invalid={!!errors.password} aria-describedby={errors.password ? 'password-error' : undefined} {...register('password')} />{errors.password && <span id="password-error" className="field-error">{errors.password.message}</span>}</div>{message && <p className="field-error" role="alert">{message}</p>}<button className="account-primary" type="submit" disabled={isSubmitting}>{isSubmitting ? 'Please wait…' : isSignUp ? 'Create account' : 'Sign in'}</button></form><p className="auth-switch">{isSignUp ? 'Already have an account?' : 'New to RKWO?'} <Link className="account-link" href={isSignUp ? '/sign-in' : '/sign-up'}>{isSignUp ? 'Sign in' : 'Create an account'}</Link></p></section></div></main>
}

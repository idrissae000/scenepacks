'use client'

import { useEffect, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { signIn } from 'next-auth/react'
import { DISCORD_INVITE, loginReturnUrl } from '@/lib/discordLogin'
import { isInAppBrowser } from '@/lib/inAppBrowser'

const MESSAGES: Record<string, string> = {
  Callback: "Discord didn't finish logging you in. This usually happens when the login gets interrupted.",
  OAuthCallback: "Discord didn't finish logging you in. This usually happens when the login gets interrupted.",
  OAuthSignin: "We couldn't start the Discord login. Please try again in a moment.",
  AccessDenied: 'The Discord login was cancelled or not approved. Try again and press Authorize when Discord asks.',
  Configuration: 'Login is temporarily unavailable on our side. Please try again later, or join the Discord and let us know.',
}
const DEFAULT_MESSAGE = 'Something went wrong while logging you in. Please try again.'

export default function AuthErrorClient() {
  const code = useSearchParams().get('error') ?? ''
  const hasError = code !== ''
  const message = hasError ? (MESSAGES[code] ?? DEFAULT_MESSAGE) : 'Log in with your Discord account to continue.'
  const [inApp, setInApp] = useState(false)
  const [copied, setCopied] = useState(false)

  useEffect(() => { setInApp(isInAppBrowser()) }, [])

  const copyLink = async () => {
    const link = loginReturnUrl().startsWith('http') ? loginReturnUrl() : window.location.origin
    try { await navigator.clipboard.writeText(link); setCopied(true) } catch { /* clipboard blocked */ }
  }

  const button: React.CSSProperties = {
    width: '100%', padding: '0.875rem', borderRadius: '0.375rem', border: 'none', cursor: 'pointer',
    display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem',
    fontFamily: 'Inter, system-ui, sans-serif', fontWeight: 700, fontSize: '1rem', textDecoration: 'none',
  }

  return (
    <main style={{ minHeight: '100vh', background: 'var(--mob-bg)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '7rem 1rem 3rem' }}>
      <div style={{ background: '#0f0b08', border: '1px solid var(--mob-red)', borderRadius: '0.5rem', padding: '2rem', maxWidth: '440px', width: '100%' }}>
        <h1 style={{ fontFamily: '"Mobsters","Palatino Linotype",serif', color: 'var(--mob-cream)', fontSize: '1.9rem', lineHeight: 1.1, marginBottom: '0.75rem' }}>
          {hasError ? "Login didn't go through" : 'Log in with Discord'}
        </h1>
        <p style={{ fontFamily: '"IM Fell English", Georgia, serif', color: 'var(--mob-cream)', lineHeight: 1.6, marginBottom: '1rem' }}>
          {message}
        </p>

        {inApp && (
          <div style={{ padding: '0.75rem 1rem', borderRadius: '6px', background: 'rgba(255,255,255,0.05)', border: '1px solid var(--mob-red)', marginBottom: '1rem' }}>
            <p style={{ fontFamily: 'Inter, system-ui, sans-serif', color: 'var(--mob-cream)', fontSize: '0.9rem', lineHeight: 1.5, marginBottom: '0.6rem' }}>
              You&apos;re in an in-app browser, which often blocks Discord login. Open this page in Safari or Chrome and try again.
            </p>
            <button onClick={copyLink} style={{ ...button, background: 'transparent', border: '1px solid var(--mob-red)', color: 'var(--mob-cream)', padding: '0.6rem', fontSize: '0.9rem' }}>
              {copied ? 'Link copied' : 'Copy Link'}
            </button>
          </div>
        )}

        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
          <button onClick={() => signIn('discord', { callbackUrl: loginReturnUrl() })} style={{ ...button, background: 'var(--mob-red)', color: 'var(--mob-cream)' }}>
            {hasError ? 'Try again' : 'Log in with Discord'}
          </button>
          <a href={DISCORD_INVITE} target="_blank" rel="noopener noreferrer" style={{ ...button, background: '#5865F2', color: '#ffffff' }}>
            Join Discord
          </a>
        </div>

        <p style={{ marginTop: '1rem', textAlign: 'center' }}>
          <Link href="/" style={{ color: 'var(--mob-taupe)', fontSize: '0.85rem', fontFamily: 'Inter, system-ui, sans-serif', textDecoration: 'underline' }}>
            Back to the site
          </Link>
        </p>
      </div>
    </main>
  )
}

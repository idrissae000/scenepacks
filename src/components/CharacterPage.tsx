'use client'

import { useEffect, useCallback, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import Link from 'next/link'
import { useSession } from 'next-auth/react'
import PageAtmosphere from './PageAtmosphere'
import { formatCount } from '@/lib/analytics'
import { referrerForThisView } from '@/lib/viewReferrer'
import { DISCORD_INVITE, startDiscordLogin } from '@/lib/discordLogin'
import { isInAppBrowser } from '@/lib/inAppBrowser'

const CREDIT_WAIT_SECONDS = 5
// The "only download from Google Drive / Mega from this site" warning is kept
// here for later; flip to true to show it again in the redirect modal.
const SHOW_ONLY_DOWNLOAD_WARNING = false
// The "You're being redirected to Google Drive / Mega" instruction screen is kept
// below for later; flip to true to show it again before the pack opens.
const SHOW_REDIRECT_MODAL = false

// If the browser blocks the new tab (the click happened a moment ago, before the
// Discord check), fall back to opening the pack in this tab so nobody is stuck.
function openPack(url: string) {
  const win = window.open(url, '_blank')
  if (!win) window.location.assign(url)
}

const CREATOR_TIKTOKS: Record<string, string> = {
  '349045631656001537': '@idriss.ae on TikTok',
  '1097775170443292702': '@inko.visuals on TikTok',
  '793756836628660226': '@myers.pr on TikTok',
  '1308202740752584794': '@miggyae on TikTok',
}

interface Pack { label: string; image: string; packLink: string; resolution?: string; credit?: string; creatorId?: string }
interface Character { name: string; slug: string; image: string; description: string; packLink: string; pageImage?: string; packs?: Pack[]; driveLink?: string; creatorId?: string }

interface Theme {
  accent: string; accentLight: string; highlight?: string
  text: string; muted: string; cardText?: string
  headingFont: string; bodyFont: string; cardClass: string
  label: string; cursor?: string; lightBg?: boolean
  getPackLabel?: string; nameUpper?: boolean
  texClass?: string; atmosphere?: string[]; loadFx?: string | null
  charZones?: Record<string, { bg: string; border: string; accent: string; label: string; gradient: string }>
}

interface Parent { name: string; slug: string; theme: Theme }
interface Props { character: Character; parent: Parent; type: 'show' | 'movie' | 'game' | 'sport' }

export default function CharacterPage({ character, parent, type }: Props) {
  const isSport = type === 'sport'
  const sportShadow = isSport ? '0 2px 8px rgba(0,0,0,1)' : undefined
  const t = parent.theme
  const zone = t.charZones?.[character.slug]
  const accent = zone ? zone.accent : (t.highlight || t.accent)
  const initials = character.name.split(' ').map((w) => w[0]).join('')
  const pageImage = character.pageImage || `/character-pages/${character.slug}.png`
  const downloadUrl = character.driveLink || character.packLink

  const { data: session } = useSession()
  const analyticsSlug = `${parent.slug}__${character.slug}`
  const [views, setViews] = useState<number | null>(null)
  const [downloads, setDownloads] = useState<number | null>(null)
  const [showModal, setShowModal] = useState(false)
  const [joining, setJoining] = useState(false)
  const [joinIssue, setJoinIssue] = useState<{ kind: 'banned' | 'failed' | 'reauth'; reason?: string; url?: string; packLabel?: string } | null>(null)
  const [inAppNotice, setInAppNotice] = useState<{ url?: string; packLabel?: string } | null>(null)
  const [linkCopied, setLinkCopied] = useState(false)
  const [redirectModal, setRedirectModal] = useState<{ url: string; kind: 'drive' | 'mega' } | null>(null)
  const [creditModal, setCreditModal] = useState<{ url?: string; packLabel?: string } | null>(null)
  const [creditSeconds, setCreditSeconds] = useState(CREDIT_WAIT_SECONDS)

  useEffect(() => {
    if (!creditModal) return
    setCreditSeconds(CREDIT_WAIT_SECONDS)
    const id = setInterval(() => setCreditSeconds(sec => Math.max(0, sec - 1)), 1000)
    return () => clearInterval(id)
  }, [creditModal])

  useEffect(() => {
    fetch(`/api/analytics?slug=${encodeURIComponent(analyticsSlug)}&type=character`)
      .then(r => r.json())
      .then(d => { setViews(d.views ?? 0); setDownloads(d.downloads ?? 0) })
      .catch(() => { setViews(0); setDownloads(0) })
  }, [analyticsSlug])

  useEffect(() => {
    fetch('/api/analytics/view', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ slug: analyticsSlug, type: 'character', label: character.name, referrer: referrerForThisView() }),
    }).then(r => r.json()).then(d => { if (d.views != null) setViews(d.views) }).catch(() => {})
  }, [analyticsSlug, character.name])

  const editedBy = (character as any).editedBy as { handle: string; url: string } | undefined
  const trackDownload = useCallback((method: 'discord' | 'web' | 'unknown' = 'unknown', packLabel?: string) => {
    setDownloads(prev => (prev ?? 0) + 1)
    const discordId = (session?.user as any)?.discordId ?? null
    const username  = (session?.user as any)?.name ?? session?.user?.name ?? null
    fetch('/api/analytics/download', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        slug: analyticsSlug, type: 'character', label: character.name, method, discordId, username,
        creatorId: character.packs?.find(p => p.label === packLabel)?.creatorId ?? (character as any).creatorId ?? null,
        packLabel: packLabel ?? null,
      }),
    })
      .then(r => r.json())
      .then(d => { if (d.downloads != null) setDownloads(d.downloads) })
      .catch(() => {})
  }, [analyticsSlug, character.name, session])

  const proceedWithDownload = useCallback(async (url?: string, packLabel?: string) => {
    const target = url || downloadUrl
    setJoining(true)
    let status = 'failed'
    let reason: string | undefined
    try {
      const res = await fetch('/api/discord/join-server', { method: 'POST' })
      const data = await res.json().catch(() => ({}))
      status = data?.status ?? 'failed'
      reason = data?.reason
    } catch (_) {
      status = 'failed'
    }
    setJoining(false)

    // Only members of the Discord (already in it, or just added) get the link.
    if (status !== 'ok') {
      setJoinIssue({ kind: status === 'banned' ? 'banned' : status === 'reauth' ? 'reauth' : 'failed', reason, url, packLabel })
      return
    }

    trackDownload('web', packLabel)
    const isDrive = target.includes('drive.google.com')
    const isMega = target.includes('mega.nz') || target.includes('mega.co.nz')
    if (SHOW_REDIRECT_MODAL && (isDrive || isMega)) {
      setRedirectModal({ url: target, kind: isDrive ? 'drive' : 'mega' })
    } else {
      openPack(target)
    }
  }, [downloadUrl, trackDownload])

  const handleWebDownload = useCallback(async (url?: string, packLabel?: string) => {
    if (!session) {
      if (isInAppBrowser()) {
        setInAppNotice({ url, packLabel })
        return
      }
      setShowModal(true)
      return
    }
    // Credit modal shows before every download
    setCreditModal({ url, packLabel })
  }, [session, proceedWithDownload])

  /* ── Two-button row used in single-pack layout ── */
  const TwoButtons = () => (
    <div className="flex flex-col sm:flex-row gap-3">
      <a
        href="https://discord.com/invite/98C5YUeEz7"
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => trackDownload('discord')}
        className="flex-1 flex items-center justify-center gap-2 py-4 rounded-md tracking-wider uppercase transition-transform duration-200 hover:scale-[1.02]"
        style={{ fontFamily: t.headingFont, fontSize: '0.95rem', fontWeight: 700, background: '#5865F2', color: '#ffffff', border: '2px solid #5865F2' }}
      >
        <DiscordIcon /> Join Discord
      </a>
      <button
        onClick={() => handleWebDownload()}
        disabled={joining}
        className="flex-1 flex items-center justify-center gap-2 py-4 rounded-md tracking-wider uppercase transition-transform duration-200 hover:scale-[1.02]"
        style={{ fontFamily: t.headingFont, fontSize: '0.95rem', fontWeight: 700, background: '#0d0907', color: '#ffffff', border: '2px solid var(--mob-cream)', cursor: joining ? 'default' : 'pointer', opacity: joining ? 0.8 : 1 }}
      >
        {!session && <LockIcon />}
        {joining ? 'Joining...' : 'Web Download'}
      </button>
    </div>
  )

  return (
    <div className="relative" style={{ minHeight: '100vh', cursor: t.cursor || 'default' }}>
      <PageAtmosphere theme={t} />

      {/* Login modal */}
      <AnimatePresence>
        {showModal && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            onClick={() => setShowModal(false)}
            style={{ position: 'fixed', inset: 0, zIndex: 100, background: 'rgba(0,0,0,0.82)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }}
              transition={{ duration: 0.18 }}
              onClick={e => e.stopPropagation()}
              style={{ background: '#0f0b08', border: '1px solid var(--mob-red)', borderRadius: '0.5rem', padding: '2rem', maxWidth: '400px', width: '100%' }}
            >
              <h2 style={{ fontFamily: '"Mobsters","Palatino Linotype",serif', color: 'var(--mob-cream)', fontSize: '1.8rem', marginBottom: '0.75rem' }}>
                Get This Pack
              </h2>
              <p style={{ fontFamily: '"IM Fell English", Georgia, serif', color: 'var(--mob-cream)', marginBottom: '1.5rem', lineHeight: 1.6 }}>
                Login with Discord to access the web download for this pack.
              </p>
              <button
                onClick={() => { startDiscordLogin(); setShowModal(false) }}
                style={{ width: '100%', background: '#5865F2', color: '#ffffff', fontFamily: 'Inter, system-ui, sans-serif', fontWeight: 700, padding: '0.875rem', borderRadius: '0.375rem', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', fontSize: '1rem' }}
              >
                <DiscordIcon /> Login with Discord
              </button>
              <p style={{ marginTop: '0.75rem', color: 'var(--mob-taupe)', fontSize: '12px', textAlign: 'center' }}>
                Free forever. No spam. Just scenepacks.
              </p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* In-app browser notice — login cookies are dropped inside TikTok/Instagram/Facebook/Snapchat */}
      <AnimatePresence>
        {inAppNotice && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            onClick={() => setInAppNotice(null)}
            style={{ position: 'fixed', inset: 0, zIndex: 120, background: 'rgba(0,0,0,0.88)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }}
              transition={{ duration: 0.18 }}
              onClick={e => e.stopPropagation()}
              style={{ background: '#0f0b08', border: '1px solid var(--mob-red)', borderRadius: '0.5rem', padding: '2rem', maxWidth: '420px', width: '100%' }}
            >
              <h2 style={{ fontFamily: '"Mobsters","Palatino Linotype",serif', color: 'var(--mob-cream)', fontSize: '1.6rem', lineHeight: 1.15, marginBottom: '0.75rem' }}>
                Open this page in Safari or Chrome to log in
              </h2>
              <p style={{ fontFamily: '"IM Fell English", Georgia, serif', color: 'var(--mob-cream)', lineHeight: 1.6, marginBottom: '1.25rem' }}>
                In-app browsers like TikTok, Instagram, Facebook and Snapchat block Discord login. Copy the link and paste it into Safari or Chrome.
              </p>
              <button
                onClick={async () => {
                  try { await navigator.clipboard.writeText(window.location.href); setLinkCopied(true) } catch (_) {}
                }}
                style={{ width: '100%', background: 'var(--mob-red)', color: 'var(--mob-cream)', fontFamily: 'Inter, system-ui, sans-serif', fontWeight: 700, padding: '0.875rem', borderRadius: '0.375rem', border: 'none', cursor: 'pointer', fontSize: '1rem', marginBottom: '0.6rem' }}
              >
                {linkCopied ? 'Link copied' : 'Copy Link'}
              </button>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <button
                  onClick={() => { setInAppNotice(null); setShowModal(true) }}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--mob-taupe)', fontSize: '0.85rem', fontFamily: 'Inter, system-ui, sans-serif', textDecoration: 'underline' }}
                >
                  Try logging in here anyway
                </button>
                <button
                  onClick={() => setInAppNotice(null)}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--mob-taupe)', fontSize: '0.85rem', fontFamily: 'Inter, system-ui, sans-serif', textDecoration: 'underline' }}
                >
                  Close
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Discord membership problem — the pack link is only shown to Discord members */}
      <AnimatePresence>
        {joinIssue && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            onClick={() => setJoinIssue(null)}
            style={{ position: 'fixed', inset: 0, zIndex: 120, background: 'rgba(0,0,0,0.88)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }}
              transition={{ duration: 0.18 }}
              onClick={e => e.stopPropagation()}
              style={{ background: '#0f0b08', border: '1px solid var(--mob-red)', borderRadius: '0.5rem', padding: '2rem', maxWidth: '420px', width: '100%' }}
            >
              <h2 style={{ fontFamily: '"Mobsters","Palatino Linotype",serif', color: 'var(--mob-cream)', fontSize: '1.6rem', lineHeight: 1.15, marginBottom: '0.75rem' }}>
                {joinIssue.kind === 'reauth' ? 'Please log in again' : 'Discord membership needed'}
              </h2>
              <p style={{ fontFamily: '"IM Fell English", Georgia, serif', color: 'var(--mob-cream)', lineHeight: 1.6, marginBottom: '1.25rem' }}>
                {joinIssue.kind === 'banned'
                  ? 'You must be a member of the Idriss Scenes Discord to download packs.'
                  : joinIssue.kind === 'reauth'
                    ? 'Your Discord login has expired. Log in again to continue.'
                    : joinIssue.reason === 'server_limit'
                      ? "We couldn't add you to the Idriss Scenes Discord because your account is in the maximum number of servers. Leave one, or join with the button below, then press Try again."
                      : "We couldn't add you to the Idriss Scenes Discord automatically. Join with the button below, then press Try again."}
              </p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                {joinIssue.kind === 'reauth' && (
                  <button
                    onClick={() => { setJoinIssue(null); startDiscordLogin() }}
                    style={{ width: '100%', background: '#5865F2', color: '#ffffff', fontFamily: 'Inter, system-ui, sans-serif', fontWeight: 700, padding: '0.875rem', borderRadius: '0.375rem', border: 'none', cursor: 'pointer', fontSize: '1rem' }}
                  >
                    Log in with Discord
                  </button>
                )}
                {joinIssue.kind === 'failed' && (
                  <>
                    <a
                      href={DISCORD_INVITE} target="_blank" rel="noopener noreferrer"
                      style={{ display: 'block', textAlign: 'center', textDecoration: 'none', background: '#5865F2', color: '#ffffff', fontFamily: 'Inter, system-ui, sans-serif', fontWeight: 700, padding: '0.875rem', borderRadius: '0.375rem', fontSize: '1rem' }}
                    >
                      Join Discord
                    </a>
                    <button
                      onClick={() => { const { url, packLabel } = joinIssue; setJoinIssue(null); proceedWithDownload(url, packLabel) }}
                      style={{ width: '100%', background: 'var(--mob-red)', color: 'var(--mob-cream)', fontFamily: 'Inter, system-ui, sans-serif', fontWeight: 700, padding: '0.875rem', borderRadius: '0.375rem', border: 'none', cursor: 'pointer', fontSize: '1rem' }}
                    >
                      Try again
                    </button>
                  </>
                )}
                <button
                  onClick={() => setJoinIssue(null)}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--mob-taupe)', fontSize: '0.85rem', fontFamily: 'Inter, system-ui, sans-serif', textDecoration: 'underline', padding: '0.25rem' }}
                >
                  Close
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Credit acknowledgement modal — shown before every download, 5s wait before continuing */}
      <AnimatePresence>
        {creditModal && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            style={{ position: 'fixed', inset: 0, zIndex: 110, background: 'rgba(0,0,0,0.88)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }}
              transition={{ duration: 0.18 }}
              style={{ background: '#0f0b08', border: '1px solid var(--mob-red)', borderRadius: '0.5rem', padding: '2rem', maxWidth: '420px', width: '100%' }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '1.1rem' }}>
                <TikTokIcon size={22} color="var(--mob-cream)" />
                <h2 style={{ fontFamily: '"Mobsters","Palatino Linotype",serif', color: 'var(--mob-cream)', fontSize: '1.7rem', lineHeight: 1 }}>
                  One Quick Thing
                </h2>
              </div>
              <p style={{ fontFamily: '"IM Fell English", Georgia, serif', color: 'var(--mob-cream)', lineHeight: 1.7, marginBottom: '0.5rem' }}>
                These scenepacks are free — all we ask is that you credit the creator on TikTok when you post:
              </p>
              <div style={{ padding: '0.75rem 1rem', borderRadius: '6px', background: 'rgba(255,255,255,0.05)', border: '1px solid var(--mob-red)', marginBottom: '1.5rem', textAlign: 'center' }}>
                <span style={{ fontFamily: '"Mobsters","Palatino Linotype",serif', color: '#e8dcc4', fontSize: '1.3rem', letterSpacing: '0.04em' }}>
                  {CREATOR_TIKTOKS[(character as any).creatorId ?? ''] || '@idriss.ae on TikTok'}
                </span>
              </div>
              <button
                disabled={creditSeconds > 0}
                onClick={() => {
                  if (creditSeconds > 0) return
                  const { url, packLabel } = creditModal
                  setCreditModal(null)
                  proceedWithDownload(url, packLabel)
                }}
                style={{ width: '100%', background: 'var(--mob-red)', color: 'var(--mob-cream)', fontFamily: '"Mobsters","Palatino Linotype",serif', fontSize: '1.15rem', padding: '1rem', borderRadius: '0.375rem', border: 'none', cursor: creditSeconds > 0 ? 'not-allowed' : 'pointer', opacity: creditSeconds > 0 ? 0.55 : 1, letterSpacing: '0.04em', marginBottom: '0.5rem', transition: 'opacity 0.2s' }}
              >
                {creditSeconds > 0 ? `Please wait ${creditSeconds}s…` : 'Got it — take me to my pack →'}
              </button>
              <div style={{ textAlign: 'center' }}>
                <button
                  onClick={() => setCreditModal(null)}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--mob-taupe)', fontSize: '0.85rem', fontFamily: '"IM Fell English", Georgia, serif', textDecoration: 'underline' }}
                >
                  Cancel
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Redirect instruction modal */}
      <AnimatePresence>
        {redirectModal && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            style={{ position: 'fixed', inset: 0, zIndex: 100, background: 'rgba(0,0,0,0.85)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }}
              transition={{ duration: 0.18 }}
              style={{ background: '#0f0b08', border: '1px solid var(--mob-red)', borderRadius: '0.5rem', padding: '2rem', maxWidth: '480px', width: '100%', maxHeight: '90vh', overflowY: 'auto' }}
            >
              <h2 style={{ fontFamily: '"Mobsters","Palatino Linotype",serif', color: 'var(--mob-cream)', fontSize: '1.6rem', marginBottom: '1rem', lineHeight: 1.2 }}>
                {redirectModal.kind === 'drive' ? "You're being redirected to Google Drive" : "You're being redirected to Mega"}
              </h2>

              {redirectModal.kind === 'drive' ? (
                <>
                  <p style={{ fontFamily: '"IM Fell English", Georgia, serif', color: 'var(--mob-cream)', lineHeight: 1.7, marginBottom: SHOW_ONLY_DOWNLOAD_WARNING ? '0.75rem' : '1rem' }}>
                    Your scenepack is hosted on Google Drive. Once redirected, download all files as shown below.
                  </p>
                  {SHOW_ONLY_DOWNLOAD_WARNING && (
                    <p style={{ fontFamily: '"IM Fell English", Georgia, serif', color: '#e55c35', lineHeight: 1.6, marginBottom: '1.25rem', fontWeight: 600 }}>
                      ⚠️ Only download from Google Drive or Mega from this site.
                    </p>
                  )}
                  {/* Guide image */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/ui-guides/image_2026-08-31_103216304.png"
                    alt="Google Drive download button location"
                    style={{ width: '100%', borderRadius: '0.375rem', border: '1px solid #3a1a1a', marginBottom: '1.5rem', display: 'block' }}
                    onError={(e) => { (e.target as HTMLImageElement).style.display = 'none' }}
                  />
                </>
              ) : (
                <>
                  <p style={{ fontFamily: '"IM Fell English", Georgia, serif', color: 'var(--mob-cream)', lineHeight: 1.7, marginBottom: SHOW_ONLY_DOWNLOAD_WARNING ? '0.75rem' : '1.5rem' }}>
                    Your scenepack is hosted on Mega. Once redirected your download will begin automatically or click the download button to start it.
                  </p>
                  {SHOW_ONLY_DOWNLOAD_WARNING && (
                    <p style={{ fontFamily: '"IM Fell English", Georgia, serif', color: '#e55c35', lineHeight: 1.6, marginBottom: '1.5rem', fontWeight: 600 }}>
                      ⚠️ Only download from Google Drive or Mega links provided on this site.
                    </p>
                  )}
                </>
              )}

              <button
                onClick={() => { window.open(redirectModal.url, '_blank'); setRedirectModal(null) }}
                style={{ width: '100%', background: 'var(--mob-red)', color: 'var(--mob-cream)', fontFamily: '"Mobsters","Palatino Linotype",serif', fontSize: '1.1rem', padding: '1rem', borderRadius: '0.375rem', border: 'none', cursor: 'pointer', letterSpacing: '0.04em' }}
              >
                Take me to my pack →
              </button>
              <div style={{ textAlign: 'center', marginTop: '0.875rem' }}>
                <button
                  onClick={() => setRedirectModal(null)}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--mob-taupe)', fontSize: '0.85rem', fontFamily: '"IM Fell English", Georgia, serif', textDecoration: 'underline' }}
                >
                  Cancel
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <section className="relative pt-28 pb-16 px-4" style={{ zIndex: 1 }}>
        <div className="absolute top-20 left-0 right-0 h-px opacity-25"
          style={{ background: `linear-gradient(90deg, transparent, ${accent}, transparent)` }} />

        <div className="mx-auto max-w-5xl">
          {/* Breadcrumb */}
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.4 }}
            className="flex items-center gap-2 text-xs mb-10 flex-wrap"
            style={{ color: t.muted, fontFamily: t.bodyFont }}
          >
            <Link href="/" style={{ color: t.muted }} className="hover:opacity-80 transition-opacity">Home</Link>
            <span>/</span>
            <Link href={`/${type}s`} style={{ color: t.muted }} className="hover:opacity-80 transition-opacity capitalize">{type}s</Link>
            <span>/</span>
            <Link href={`/${type}s/${parent.slug}`} style={{ color: t.muted }} className="hover:opacity-80 transition-opacity">{parent.name}</Link>
            <span>/</span>
            <span style={{ color: accent }}>{character.name}</span>
          </motion.div>

          {character.packs ? (
            /* ── Multi-pack layout ── */
            <div className="flex flex-col gap-10">
              <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
                <div className="flex items-center gap-2 mb-4">
                  <div className="h-px w-6" style={{ background: t.accent }} />
                  <span className="mob-label" style={{ color: accent }}>{parent.name}</span>
                </div>
                <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 mb-4">
                  <h1 className="leading-[0.95]" style={{
                    fontFamily: t.headingFont, color: isSport ? '#ffffff' : t.text,
                    fontSize: 'clamp(2.5rem, 6vw, 4.5rem)', fontWeight: isSport ? 900 : 700,
                    textShadow: sportShadow,
                  }}>
                    {character.name}
                  </h1>
                  <AnalyticsBadge views={views} downloads={downloads} sportShadow={sportShadow} />
                </div>
                <div className="h-px mb-5" style={{ background: `linear-gradient(90deg, ${t.accent}, ${accent}, transparent)` }} />
                <p className="text-base leading-relaxed max-w-2xl" style={{ color: isSport ? '#ffffff' : t.muted, fontFamily: t.bodyFont, textShadow: sportShadow }}>
                  {character.description}
                </p>
                {editedBy && (
                  <a
                    href={editedBy.url} target="_blank" rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 mt-5 transition-transform duration-200 hover:scale-[1.03]"
                    style={{ padding: '0.6rem 1.1rem', borderRadius: '999px', background: 'rgba(0,0,0,0.85)', border: '2px solid #fe2c55', boxShadow: '0 4px 18px rgba(0,0,0,0.6)', textDecoration: 'none', color: '#ffffff', fontFamily: 'Inter, system-ui, sans-serif', fontWeight: 700, fontSize: '1rem' }}
                  >
                    <TikTokIcon size={18} color="#25f4ee" />
                    <span>Edited by <span style={{ color: '#fe2c55' }}>{editedBy.handle}</span></span>
                    <span aria-hidden="true" style={{ opacity: 0.7 }}>↗</span>
                  </a>
                )}
              </motion.div>

              {/* Pack cards — each with its own Pack Includes + buttons */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                {character.packs.map((pack, i) => (
                  <motion.div
                    key={pack.label}
                    initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.55, delay: 0.2 + i * 0.1 }}
                  >
                    <div className={`${t.cardClass} rounded-md overflow-hidden flex flex-col`}>
                      <div className="relative overflow-hidden" style={{ aspectRatio: '1 / 1' }}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={pack.image}
                          alt={parent.slug === 'gta-vi' ? `${character.name} GTA 6 scenepack` : pack.label}
                          className="w-full h-full object-cover object-top"
                          onError={(e) => {
                            const el = e.target as HTMLImageElement
                            el.style.display = 'none'
                            const fb = el.nextElementSibling as HTMLElement | null
                            if (fb) fb.style.display = 'flex'
                          }}
                        />
                        <div className="absolute inset-0 items-center justify-center hidden" aria-hidden="true">
                          <span className="select-none" style={{ fontFamily: t.headingFont, color: accent, opacity: 0.16, fontSize: '5rem', fontWeight: 700 }}>
                            {initials}
                          </span>
                        </div>
                        <div className="absolute inset-x-0 bottom-0 h-16 pointer-events-none"
                          style={{ background: 'linear-gradient(to top, rgba(0,0,0,0.7), transparent)' }} />
                      </div>
                      <div className="p-4 flex flex-col gap-3">
                        <div style={{ fontFamily: t.headingFont, color: t.text, fontSize: '1.15rem', fontWeight: 700 }}>
                          {pack.label}
                        </div>
                        {/* Per-pack includes */}
                        <div className="rounded-sm p-3" style={{ background: 'rgba(255,255,255,0.03)', border: `1px solid ${accent}33` }}>
                          <div className="mob-label mb-2" style={{ color: accent, fontSize: '0.6rem' }}>Pack Includes</div>
                          <ul className="space-y-1 text-xs" style={{ color: t.muted, fontFamily: t.bodyFont }}>
                            {['High-quality cinematic scene clips', 'Individual clips prioritized for aesthetic edits', pack.resolution || '1080p 24fps 16:9'].map((item) => (
                              <li key={item} className="flex items-start gap-1.5">
                                <span style={{ color: accent, marginTop: '1px' }}>—</span>
                                <span>{item}</span>
                              </li>
                            ))}
                            <li className="flex items-start gap-1.5" style={{ marginTop: '0.5rem' }}>
                              <span style={{ color: accent, marginTop: '1px' }}>—</span>
                              <span>Free to use</span>
                            </li>
                          </ul>
                        </div>
                        {/* Credit callout */}
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '0.6rem 0.85rem', borderRadius: '5px', background: 'rgba(0,0,0,0.55)', border: `1px solid ${accent}` }}>
                          <TikTokIcon size={15} color={accent} />
                          <div>
                            <div style={{ fontSize: '0.6rem', color: '#a09080', fontFamily: t.bodyFont, textTransform: 'uppercase', letterSpacing: '0.1em' }}>Credit required</div>
                            <div style={{ fontSize: '0.9rem', fontWeight: 700, color: accent, fontFamily: t.headingFont, textShadow: '0 1px 4px rgba(0,0,0,0.8)' }}>
                              {editedBy
                                ? <a href={editedBy.url} target="_blank" rel="noopener noreferrer" style={{ color: 'inherit', textDecoration: 'underline' }}>Edited by {editedBy.handle}</a>
                                : (pack.credit || CREATOR_TIKTOKS[pack.creatorId ?? ''] || '@idriss.ae on TikTok')}
                            </div>
                          </div>
                        </div>
                        <a href="https://discord.com/invite/98C5YUeEz7" target="_blank" rel="noopener noreferrer"
                          onClick={() => trackDownload('discord', pack.label)}
                          className="flex items-center justify-center gap-2 py-3 rounded-sm tracking-wider uppercase transition-transform duration-200 hover:scale-[1.02]"
                          style={{ fontFamily: t.headingFont, fontSize: '0.85rem', fontWeight: 700, background: '#5865F2', color: '#ffffff', border: '2px solid #5865F2' }}
                        >
                          <DiscordIcon /> Join Discord
                        </a>
                        <button
                          onClick={() => handleWebDownload(pack.packLink, pack.label)}
                          disabled={joining}
                          className="flex items-center justify-center gap-2 py-3 rounded-sm tracking-wider uppercase transition-transform duration-200 hover:scale-[1.02]"
                          style={{ fontFamily: t.headingFont, fontSize: '0.85rem', fontWeight: 700, background: '#0d0907', color: '#ffffff', border: '2px solid var(--mob-cream)', cursor: joining ? 'default' : 'pointer', opacity: joining ? 0.8 : 1 }}
                        >
                          {!session && <LockIcon />}
                          {joining ? 'Joining...' : 'Web Download'}
                        </button>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </div>

              <Link href={`/${type}s/${parent.slug}`} className="text-center text-xs tracking-widest uppercase opacity-60 hover:opacity-90 transition-opacity"
                style={{ color: t.muted, fontFamily: t.bodyFont }}>
                ← Back to {parent.name}
              </Link>
            </div>
          ) : (
            /* ── Single-pack layout ── */
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-start">
              {/* Portrait */}
              <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.7, delay: 0.1 }}>
                <div
                  className={`${t.cardClass} rounded-md overflow-hidden relative`}
                  style={{ aspectRatio: '1 / 1', ...(zone ? { background: zone.gradient, borderColor: `${zone.border}66` } : {}) }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={pageImage}
                    alt={parent.slug === 'gta-vi' ? `${character.name} GTA 6 scenepack` : character.name}
                    className="w-full h-full object-cover object-top"
                    onError={(e) => {
                      const el = e.target as HTMLImageElement
                      el.style.display = 'none'
                      const fb = el.nextElementSibling as HTMLElement | null
                      if (fb) fb.style.display = 'flex'
                    }}
                  />
                  <div className="absolute inset-0 items-center justify-center hidden" aria-hidden="true">
                    <span className="select-none" style={{ fontFamily: t.headingFont, color: accent, opacity: 0.16, fontSize: '7rem', fontWeight: 700 }}>
                      {initials}
                    </span>
                  </div>
                </div>
              </motion.div>

              {/* Info */}
              <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.7, delay: 0.2 }}
                className="flex flex-col gap-6">
                <div className="flex items-center gap-2">
                  <div className="h-px w-6" style={{ background: t.accent }} />
                  <span className="mob-label" style={{ color: accent }}>{zone ? zone.label : parent.name}</span>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4">
                  <h1 className="leading-[0.95]" style={{
                    fontFamily: t.headingFont, color: isSport ? '#ffffff' : t.text,
                    fontSize: 'clamp(2.5rem, 6vw, 4.5rem)', fontWeight: isSport ? 900 : 700,
                    textTransform: t.nameUpper ? 'uppercase' : undefined, letterSpacing: t.nameUpper ? '0.06em' : undefined,
                    textShadow: sportShadow,
                  }}>
                    {character.name}
                  </h1>
                  <AnalyticsBadge views={views} downloads={downloads} sportShadow={sportShadow} />
                </div>

                <div className="h-px" style={{ background: `linear-gradient(90deg, ${t.accent}, ${accent}, transparent)` }} />

                <p className="text-base leading-relaxed" style={{ color: isSport ? '#ffffff' : t.muted, fontFamily: t.bodyFont, textShadow: sportShadow }}>
                  {character.description}
                </p>

                <div className="rounded-md p-5" style={{ background: isSport ? 'rgba(0,0,0,0.5)' : t.lightBg ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,255,0.03)', border: `1px solid ${accent}33` }}>
                  <div className="mob-label mb-3" style={{ color: accent, textShadow: sportShadow }}>Pack Includes</div>
                  <ul className="space-y-2 text-sm" style={{ color: isSport ? '#ffffff' : t.muted, fontFamily: t.bodyFont }}>
                    {['High-quality cinematic scene clips', 'Individual clips prioritized for aesthetic edits', '1080p 24fps 16:9'].map((item) => (
                      <li key={item} className="flex items-start gap-2">
                        <span style={{ color: accent, marginTop: '1px', textShadow: sportShadow }}>—</span>
                        <span style={{ textShadow: sportShadow }}>{item}</span>
                      </li>
                    ))}
                    <li className="flex items-start gap-2" style={{ marginTop: '0.25rem' }}>
                      <span style={{ color: accent, marginTop: '1px', textShadow: sportShadow }}>—</span>
                      <span style={{ textShadow: sportShadow }}>Free to use</span>
                    </li>
                  </ul>
                  {/* Credit callout */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginTop: '0.75rem', padding: '0.6rem 0.85rem', borderRadius: '5px', background: 'rgba(0,0,0,0.55)', border: `1px solid ${accent}` }}>
                    <TikTokIcon size={15} color={accent} />
                    <div>
                      <div style={{ fontSize: '0.6rem', color: '#a09080', fontFamily: t.bodyFont, textTransform: 'uppercase', letterSpacing: '0.1em' }}>Credit required</div>
                      <div style={{ fontSize: '0.9rem', fontWeight: 700, color: accent, fontFamily: t.headingFont, textShadow: '0 1px 4px rgba(0,0,0,0.8)' }}>
                        {editedBy
                          ? <a href={editedBy.url} target="_blank" rel="noopener noreferrer" style={{ color: 'inherit', textDecoration: 'underline' }}>Edited by {editedBy.handle}</a>
                          : (CREATOR_TIKTOKS[(character as any).creatorId ?? ''] || '@idriss.ae on TikTok')}
                      </div>
                    </div>
                  </div>
                </div>

                <TwoButtons />

                <Link href={`/${type}s/${parent.slug}`} className="text-center text-xs tracking-widest uppercase opacity-60 hover:opacity-90 transition-opacity"
                  style={{ color: t.muted, fontFamily: t.bodyFont }}>
                  ← Back to {parent.name}
                </Link>
              </motion.div>
            </div>
          )}
        </div>
      </section>
    </div>
  )
}

function AnalyticsBadge({ views, downloads, sportShadow }: { views: number | null; downloads: number | null; sportShadow?: string }) {
  const v = views === null ? '—' : formatCount(views)
  const d = downloads === null ? '—' : formatCount(downloads)
  const shadow = sportShadow || '0 0 8px rgba(0,0,0,0.9), 0 2px 4px rgba(0,0,0,0.8)'
  return (
    <div className="flex items-center gap-4 shrink-0 flex-wrap">
      <div className="flex items-center gap-1.5">
        <span style={{ fontSize: '15px', color: '#ffffff', fontWeight: 700, textShadow: shadow }}>{v}</span>
        <span style={{ fontSize: '12px', color: '#ffffff', fontWeight: 400, textShadow: shadow }}>views</span>
      </div>
      <div className="flex items-center gap-1.5">
        <span style={{ fontSize: '15px', color: '#ffffff', fontWeight: 700, textShadow: shadow }}>{d}</span>
        <span style={{ fontSize: '12px', color: '#ffffff', fontWeight: 400, textShadow: shadow }}>Downloads</span>
      </div>
    </div>
  )
}

function TikTokIcon({ size = 12, color = 'currentColor' }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={color} style={{ flexShrink: 0 }}>
      <path d="M19.59 6.69a4.83 4.83 0 01-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 01-2.88 2.5 2.89 2.89 0 01-2.89-2.89 2.89 2.89 0 012.89-2.89c.28 0 .54.04.79.1V9.01a6.27 6.27 0 00-.79-.05 6.34 6.34 0 00-6.34 6.34 6.34 6.34 0 006.34 6.34 6.34 6.34 0 006.33-6.34V8.69a8.22 8.22 0 004.82 1.56V6.81a4.85 4.85 0 01-1.05-.12z"/>
    </svg>
  )
}

function DiscordIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" style={{ flexShrink: 0 }}>
      <path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057c.002.022.015.04.033.05a19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028 14.09 14.09 0 0 0 1.226-1.994.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z" />
    </svg>
  )
}

function LockIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
      <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
    </svg>
  )
}

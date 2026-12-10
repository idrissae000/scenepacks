import type { NextAuthOptions } from 'next-auth'
import DiscordProvider from 'next-auth/providers/discord'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

const USER_WRITE_TIMEOUT_MS = 4000

// Only the error code, a short whitelisted reason and the discord_id are ever
// logged — never tokens, secrets, emails or raw library messages.
function reasonFrom(message: unknown): string | undefined {
  if (typeof message !== 'string') return undefined
  if (/^(access_denied|invalid_request|invalid_scope|server_error|temporarily_unavailable)$/.test(message)) return message
  if (message.startsWith('state mismatch')) return 'state_mismatch'
  if (message.startsWith('State cookie was missing')) return 'state_cookie_missing'
  if (message.startsWith('PKCE code_verifier cookie was missing')) return 'pkce_cookie_missing'
  if (message.startsWith('issuer must be configured')) return 'issuer_not_configured'
  if (message.startsWith('iss mismatch')) return 'iss_mismatch'
  return undefined
}

export function logAuthError(code: string, opts: { discordId?: string | null; reason?: string } = {}) {
  console.error(JSON.stringify({
    event: 'auth_error',
    code,
    ...(opts.reason ? { reason: opts.reason } : {}),
    ...(opts.discordId ? { discordId: opts.discordId } : {}),
  }))
}

const isHttps = process.env.NEXTAUTH_URL
  ? process.env.NEXTAUTH_URL.startsWith('https://')
  : !!process.env.VERCEL

export const authOptions: NextAuthOptions = {
  providers: [
    DiscordProvider({
      clientId: process.env.DISCORD_CLIENT_ID!,
      clientSecret: process.env.DISCORD_CLIENT_SECRET!,
      authorization: { params: { scope: 'identify email guilds.join' } },
    }),
  ],
  session: { strategy: 'jwt', maxAge: 30 * 24 * 60 * 60 },
  // Secure, SameSite=Lax cookies behind HTTPS (same detection NextAuth uses by default).
  useSecureCookies: isHttps,
  // NextAuth sends OAuth/callback failures to the sign-in page and everything
  // else to the error page, so both point at the friendly page.
  pages: { signIn: '/auth/error', error: '/auth/error' },
  callbacks: {
    // Runs once per successful Discord authentication. Saving the user row is
    // best-effort: a failed or slow write is logged and login still succeeds.
    async signIn({ account, profile, user }) {
      if (account?.provider !== 'discord') return true
      const discordId = account.providerAccountId
      try {
        const p = profile as any
        const avatarUrl = p?.avatar
          ? `https://cdn.discordapp.com/avatars/${discordId}/${p.avatar}.png`
          : null
        const write = supabase.rpc('upsert_discord_user', {
          p_discord_id: discordId,
          p_username: p?.global_name ?? p?.username ?? user?.name ?? null,
          p_avatar: avatarUrl,
          p_email: p?.email ?? user?.email ?? null,
        })
        const result: any = await Promise.race([
          write,
          new Promise(resolve => setTimeout(() => resolve({ error: { code: 'timeout' } }), USER_WRITE_TIMEOUT_MS)),
        ])
        if (result?.error) logAuthError('user_upsert_failed', { discordId, reason: String(result.error.code ?? 'unknown') })
      } catch {
        logAuthError('user_upsert_exception', { discordId })
      }
      return true
    },
    async jwt({ token, account }) {
      if (account) {
        token.accessToken = account.access_token
        token.discordId = account.providerAccountId
      }
      return token
    },
    async session({ session, token }) {
      if (session.user) {
        ;(session.user as any).discordId = token.discordId
      }
      return session
    },
  },
  logger: {
    error(code, metadata: any) {
      const err = metadata?.error ?? metadata
      logAuthError(String(code), { reason: reasonFrom(err?.message) })
    },
    warn(code) {
      console.warn(`[next-auth][warn][${code}]`)
    },
    debug() {},
  },
  secret: process.env.NEXTAUTH_SECRET,
}

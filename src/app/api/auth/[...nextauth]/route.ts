import NextAuth from 'next-auth'
import { NextRequest } from 'next/server'
import { authOptions, logAuthError } from '@/lib/authOptions'

const handler = NextAuth(authOptions)

// Discord now appends an RFC 9207 `iss` parameter to the OAuth redirect. The
// OAuth client used by next-auth has no issuer configured for Discord, so it
// throws "issuer must be configured on the issuer" and every login fails.
// We validate that the issuer really is Discord, then drop the parameter;
// the state and PKCE checks still protect the flow.
function normalizeDiscordCallback(req: NextRequest): NextRequest {
  const url = req.nextUrl
  if (!url.pathname.endsWith('/callback/discord') || !url.searchParams.has('iss')) return req

  let host = ''
  try { host = new URL(url.searchParams.get('iss') ?? '').hostname } catch { /* invalid issuer */ }
  if (host !== 'discord.com' && !host.endsWith('.discord.com')) {
    logAuthError('untrusted_issuer')
    return req
  }

  const clean = new URL(url.toString())
  clean.searchParams.delete('iss')
  return new NextRequest(clean, req)
}

async function route(req: NextRequest, ctx: { params: { nextauth: string[] } }) {
  return handler(normalizeDiscordCallback(req), ctx)
}

export { route as GET, route as POST }

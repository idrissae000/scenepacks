import { NextRequest, NextResponse } from 'next/server'
import { getToken } from 'next-auth/jwt'

type Status = 'ok' | 'banned' | 'reauth' | 'failed'

function respond(status: Status, http: number, reason?: string) {
  return NextResponse.json({ status, ...(reason ? { reason } : {}) }, { status: http })
}

function logJoinFailure(discordId: string, info: { status?: number; code?: unknown; kind: string }) {
  console.error(JSON.stringify({ event: 'join_server_failed', discordId, ...info }))
}

// The caller's identity and Discord token come from their signed session
// cookie, never from the request body.
export async function POST(req: NextRequest) {
  const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET })
  const userId = token?.discordId as string | undefined
  const accessToken = token?.accessToken as string | undefined
  if (!userId) return respond('reauth', 401)

  const guildId = process.env.DISCORD_GUILD_ID
  const botToken = process.env.DISCORD_BOT_TOKEN
  if (!guildId || !botToken) {
    logJoinFailure(userId, { kind: 'server_not_configured' })
    return respond('failed', 500)
  }

  const url = `https://discord.com/api/v10/guilds/${guildId}/members/${userId}`
  const headers = { Authorization: `Bot ${botToken}`, 'Content-Type': 'application/json' }

  try {
    // Already a member? Then there is nothing to add.
    const existing = await fetch(url, { headers })
    if (existing.status === 200) return respond('ok', 200)

    if (!accessToken) return respond('reauth', 401)

    const res = await fetch(url, { method: 'PUT', headers, body: JSON.stringify({ access_token: accessToken }) })
    if (res.status === 201 || res.status === 204) return respond('ok', 200)

    const data: any = await res.json().catch(() => ({}))
    if (res.status === 403 && data?.code === 40007) return respond('banned', 403)
    if (res.status === 401 || data?.code === 50025) return respond('reauth', 401)

    logJoinFailure(userId, { kind: 'join_rejected', status: res.status, code: data?.code })
    return respond('failed', 502, data?.code === 30001 ? 'server_limit' : 'other')
  } catch {
    logJoinFailure(userId, { kind: 'request_error' })
    return respond('failed', 502)
  }
}

import { NextResponse } from 'next/server'
import { shows } from '@/data/shows'
import { movies } from '@/data/movies'
import { games } from '@/data/games'

const BASE = 'https://idrissscenes.com'
const KEY = 'b2e6975ec6c7c78ad8e80efffbf27621'

function getAllUrls(): string[] {
  return [
    BASE,
    `${BASE}/shows`,
    `${BASE}/movies`,
    `${BASE}/games`,
    ...(shows as any[]).flatMap((s) => [
      `${BASE}/shows/${s.slug}`,
      ...s.characters.map((c: any) => `${BASE}/shows/${s.slug}/${c.slug}`),
    ]),
    ...(movies as any[]).flatMap((m) => [
      `${BASE}/movies/${m.slug}`,
      ...m.characters.map((c: any) => `${BASE}/movies/${m.slug}/${c.slug}`),
    ]),
    ...(games as any[]).flatMap((g) => [
      `${BASE}/games/${g.slug}`,
      ...g.characters.map((c: any) => `${BASE}/games/${g.slug}/${c.slug}`),
    ]),
  ]
}

export async function POST(req: Request) {
  const authHeader = req.headers.get('authorization')
  if (authHeader !== `Bearer ${process.env.INDEXNOW_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const urls = getAllUrls()

  const res = await fetch('https://api.indexnow.org/indexnow', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      host: 'idrissscenes.com',
      key: KEY,
      keyLocation: `${BASE}/${KEY}.txt`,
      urlList: urls,
    }),
  })

  return NextResponse.json({ submitted: urls.length, status: res.status })
}

// Also allow GET for manual trigger from browser (no auth needed in dev)
export async function GET() {
  const urls = getAllUrls()

  const res = await fetch('https://api.indexnow.org/indexnow', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      host: 'idrissscenes.com',
      key: KEY,
      keyLocation: `${BASE}/${KEY}.txt`,
      urlList: urls,
    }),
  })

  return NextResponse.json({ submitted: urls.length, status: res.status, urls })
}

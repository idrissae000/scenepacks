import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

function deviceFromUA(ua: string): string {
  if (/bot|crawl|spider|slurp|headless|lighthouse|preview/i.test(ua)) return 'bot'
  if (/ipad|tablet|playbook|silk/i.test(ua) || (/android/i.test(ua) && !/mobile/i.test(ua))) return 'tablet'
  if (/mobi|iphone|ipod|android/i.test(ua)) return 'mobile'
  return 'desktop'
}

function sourceFromReferrer(raw: unknown, ownHost: string): string {
  if (raw === 'internal') return 'internal'
  if (typeof raw !== 'string' || !raw) return 'direct'
  try {
    const host = new URL(raw).hostname.replace(/^www\./, '')
    if (host === ownHost.replace(/^www\./, '')) return 'internal'
    return host.slice(0, 80)
  } catch {
    return 'direct'
  }
}

export async function POST(req: NextRequest) {
  try {
    const { slug, type, label, referrer } = await req.json()
    if (!slug || !type) return NextResponse.json({ error: 'Missing fields' }, { status: 400 })

    const device = deviceFromUA(req.headers.get('user-agent') ?? '')
    const source = sourceFromReferrer(referrer, req.headers.get('host') ?? '')
    const country = req.headers.get('x-vercel-ip-country')

    const { data, error } = await supabase.rpc('increment_views', {
      p_slug: slug,
      p_type: type,
      p_label: label ?? '',
      p_device: device,
      p_referrer: source,
      p_country: country,
    })
    if (error) throw error

    return NextResponse.json({ ok: true, views: data })
  } catch {
    return NextResponse.json({ error: 'Failed' }, { status: 500 })
  }
}

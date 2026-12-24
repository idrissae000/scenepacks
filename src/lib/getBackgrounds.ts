import fs from 'fs'
import path from 'path'

export function getBackgrounds(keywords: string[]): string[] {
  const dir = path.join(process.cwd(), 'public', 'backgrounds')
  let files: string[]
  try {
    files = fs.readdirSync(dir)
  } catch {
    return []
  }

  const lower = keywords.map(k => k.toLowerCase())
  const matched = files.filter(f => {
    const name = f.toLowerCase()
    return lower.some(k => name.includes(k))
  })

  if (matched.length === 0) return []
  return matched.map(f => `/backgrounds/${f}`)
}

const STOP_WORDS = new Set(['the', 'a', 'an', 'of', 'and', 'or', 'in', 'v', 'to', 'for', 'on', 'at', 'by', 'is', 'it'])

// Slugs that must only match their own specific keywords to prevent cross-contamination
const SLUG_EXACT_KEYWORDS: Record<string, string[]> = {
  'gta-v':  ['gtav', 'gta-v', 'gta_v', 'gta5', 'gta-5', 'gta_5', 'santos', 'michael', 'trevor', 'franklin'],
  'gta-vi': ['gtavi', 'gta-vi', 'gta_vi', 'gta6', 'gta-6', 'gta_6', 'leonida', 'jason', 'duval', 'lucia', 'caminos', 'raul', 'bautista', 'kordell', 'grant', 'papa', 'audacity'],
}

// Short keywords that only count as a whole word/separated token in a filename
// (kg-, _kg, kg.png), so they cannot match unrelated names.
const SLUG_TOKEN_KEYWORDS: Record<string, string[]> = {
  'gta-vi': ['kg'],
}

// GTA V keywords that are also the start of the matching GTA VI keywords
// (gtav / gtavi, gta-v / gta-vi, gta_v / gta_vi): never match the GTA VI form.
const NOT_FOLLOWED_BY_I = new Set(['gtav', 'gta-v', 'gta_v'])

function matchesKeyword(name: string, k: string): boolean {
  if (NOT_FOLLOWED_BY_I.has(k)) return new RegExp(`${k}(?!i)`).test(name)
  return name.includes(k)
}

// Generic words that must never be used as background-match keywords
const BLOCKED_GENERIC = new Set(['gta', 'grand', 'theft', 'vi', 'auto'])

export function getBackgroundsAuto(data: any[]): string[] {
  const dir = path.join(process.cwd(), 'public', 'backgrounds')
  let files: string[]
  try {
    files = fs.readdirSync(dir)
  } catch {
    return []
  }

  const keywords = new Set<string>()
  const tokenKeywords = new Set<string>()
  for (const item of data) {
    const slug: string = item.slug?.toLowerCase() ?? ''

    // Items with exact keyword overrides skip the generic slug/name extraction
    if (SLUG_EXACT_KEYWORDS[slug]) {
      for (const k of SLUG_EXACT_KEYWORDS[slug]) keywords.add(k)
      for (const k of SLUG_TOKEN_KEYWORDS[slug] ?? []) tokenKeywords.add(k)
      continue
    }

    if (item.slug) {
      for (const seg of item.slug.split('-')) {
        const s = seg.toLowerCase()
        if (s.length > 1 && !STOP_WORDS.has(s) && !BLOCKED_GENERIC.has(s)) keywords.add(s)
      }
    }
    if (item.name) {
      for (const word of item.name.split(/[^a-zA-Z0-9]+/)) {
        const s = word.toLowerCase()
        if (s.length > 1 && !STOP_WORDS.has(s) && !BLOCKED_GENERIC.has(s)) keywords.add(s)
      }
    }
  }

  const seen = new Set<string>()
  const matched: string[] = []
  for (const file of files) {
    const name = file.toLowerCase()
    const tokenHit = Array.from(tokenKeywords).some(k => new RegExp(`(^|[^a-z0-9])${k}([^a-z0-9]|$)`).test(name))
    if ((Array.from(keywords).some(k => matchesKeyword(name, k)) || tokenHit) && !seen.has(file)) {
      seen.add(file)
      matched.push(`/backgrounds/${file}`)
    }
  }
  return matched
}

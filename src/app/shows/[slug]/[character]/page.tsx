import { notFound } from 'next/navigation'
import { shows } from '@/data/shows'
import { creators } from '@/data/creators'
import CharacterPage from '@/components/CharacterPage'

interface Props { params: { slug: string; character: string } }

const BASE_URL = 'https://idrissscenes.com'

// Hand-written SEO for individual cards that need more than the generic template.
const CHAR_META: Record<string, { title: string; description: string; keywords: string }> = {
  'the-walking-dead__rick-grimes-aesthetic': {
    title: 'Rick Grimes Aesthetic Clips — The Walking Dead Scenepack | Idriss Scenes',
    description: 'Free Rick Grimes aesthetic clips scenepack from The Walking Dead. Clean, moody edit clips for video editors. Credit: @miggyae. Free Rick Grimes scenepack download.',
    keywords: 'Rick Grimes scenepack, Rick Grimes aesthetic clips, The Walking Dead scenepack, rick grimes scenepack download, free rick grimes scenepack, rick grimes 4k clips, rick grimes edit clips, the walking dead aesthetic clips, the walking dead scenepack download, free the walking dead scenepack, the walking dead 4k clips, twd scenepack, miggyae scenepack',
  },
}

export function generateStaticParams() {
  return shows.flatMap((s) =>
    s.characters.map((c) => ({ slug: s.slug, character: c.slug }))
  )
}

export function generateMetadata({ params }: Props) {
  const show = shows.find((s) => s.slug === params.slug)
  const char = show?.characters.find((c) => c.slug === params.character)
  if (!char || !show) return {}

  const custom = CHAR_META[`${show.slug}__${char.slug}`]
  if (custom) {
    const ogImage = `${BASE_URL}${(char as any).pageImage || char.image}`
    return {
      title: custom.title,
      description: custom.description,
      keywords: custom.keywords,
      alternates: { canonical: `/shows/${show.slug}/${char.slug}` },
      openGraph: {
        title: custom.title,
        description: custom.description,
        url: `/shows/${show.slug}/${char.slug}`,
        siteName: 'Idriss Scenes',
        images: [{ url: ogImage, width: 1200, height: 630, alt: `${char.name} aesthetic clips scenepack` }],
        type: 'website',
      },
      twitter: {
        card: 'summary_large_image',
        title: custom.title,
        description: custom.description,
        images: [ogImage],
      },
    }
  }

  return {
    title: `${char.name} Scenepack — ${show.name} — Idriss.ae`,
    description: `Free ${char.name} scenepack from ${show.name}. 1080p 24fps aesthetic cinematic clips. Credit: @idriss.ae`,
    alternates: { canonical: `/shows/${show.slug}/${char.slug}` },
    openGraph: {
      title: `${char.name} Scenepack — ${show.name} — Idriss.ae`,
      description: `Free ${char.name} scenepack from ${show.name}. 1080p 24fps aesthetic cinematic clips. Credit: @idriss.ae`,
      url: `/shows/${show.slug}/${char.slug}`,
      siteName: 'Idriss Scenes',
      type: 'website',
    },
  }
}

export default function ShowCharacterPage({ params }: Props) {
  const show = shows.find((s) => s.slug === params.slug)
  const char = show?.characters.find((c) => c.slug === params.character)
  if (!show || !char) notFound()

  const meta = CHAR_META[`${show.slug}__${char.slug}`]
  const creator = (creators as any[]).find(c => c.id === (char as any).creatorId)
  const jsonLd = meta ? {
    '@context': 'https://schema.org',
    '@type': 'VideoObject',
    name: meta.title.split(' | ')[0],
    description: meta.description,
    thumbnailUrl: `${BASE_URL}${(char as any).pageImage || char.image}`,
    uploadDate: (char as any).dateAdded,
    creator: creator ? { '@type': 'Person', name: `@${creator.tiktok}`, url: creator.tiktokUrl } : { '@type': 'Person', name: 'Idriss' },
    url: `${BASE_URL}/shows/${show.slug}/${char.slug}`,
  } : null

  return (
    <>
      {jsonLd && (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      )}
      <CharacterPage character={char} parent={{ name: show.name, slug: show.slug, theme: show.theme }} type="show" />
    </>
  )
}

import { notFound } from 'next/navigation'
import { games } from '@/data/games'
import CharacterPage from '@/components/CharacterPage'

interface Props { params: { slug: string; character: string } }

const BASE_URL = 'https://idrissscenes.com'

export function generateStaticParams() {
  return games.flatMap((g: any) =>
    g.characters.map((c: any) => ({ slug: g.slug, character: c.slug }))
  )
}

const CHAR_META: Record<string, { title: string; description: string; keywords: string }> = {
  'gta-vi__jason-duval': {
    title: 'Jason Duval Scenepack — GTA 6 (GTA VI) | Idriss Scenes',
    description: 'Free Jason Duval scenepack from GTA 6 (GTA VI, Grand Theft Auto 6). Aesthetic and best clips in 1080p 24fps. Free GTA6 scenepack download for video editors.',
    keywords: 'jason duval scenepack, jason duval gta 6 scenepack, gta 6 scenepack, gta6 scenepack, gta vi scenepack, grand theft auto 6 scenepack, grand theft auto vi scenepack, gta 6 edit clips, gta 6 aesthetic, free gta 6 scenepack, jason gta 6 scenepack, gta6 edit pack, 1080p gta 6 clips',
  },
  'gta-vi__lucia-caminos': {
    title: 'Lucia Caminos Scenepack — GTA 6 (GTA VI) | Idriss Scenes',
    description: 'Free Lucia Caminos scenepack from GTA 6 (GTA VI, Grand Theft Auto 6). Aesthetic and best clips in 1080p 24fps. Free GTA6 scenepack download for video editors.',
    keywords: 'lucia caminos scenepack, lucia gta 6 scenepack, gta 6 scenepack, gta6 scenepack, gta vi scenepack, grand theft auto 6 scenepack, grand theft auto vi scenepack, gta 6 edit clips, gta 6 aesthetic, free gta 6 scenepack, lucia gta vi scenepack, gta6 edit pack, 1080p gta 6 clips',
  },
  'gta-vi__raul-bautista': {
    title: 'Raul Bautista Scenepack — GTA 6 (GTA VI) | Idriss Scenes',
    description: 'Free Raul Bautista scenepack from GTA 6 (GTA VI, GTA6, Grand Theft Auto 6). Free scenepack download in 1080p 24fps with aesthetic and best edit clips for video editors.',
    keywords: 'raul bautista scenepack, raul gta 6 scenepack, raul bautista gta 6, gta 6 scenepack, gta6 scenepack, gta vi scenepack, grand theft auto 6 scenepack, gta 6 clips, gta 6 edit clips, free gta 6 scenepack',
  },  'gta-vi__kordell-grant': {
    title: 'Kordell KG Grant Scenepack: GTA 6 (GTA VI) | Idriss Scenes',
    description: 'Free Kordell "KG" Grant scenepack from GTA 6 (GTA VI, GTA6, Grand Theft Auto 6). Free scenepack download in 1080p 24fps with aesthetic and best edit clips for video editors.',
    keywords: 'kordell kg grant scenepack, kordell grant scenepack, kordell kg grant gta 6, gta 6 scenepack, gta6 scenepack, gta vi scenepack, grand theft auto 6 scenepack, gta 6 clips, gta 6 edit clips, free gta 6 scenepack, kg gta 6 scenepack, kordell grant gta 6, kg scenepack',
  },
  'gta-vi__papa-audacity': {
    title: 'Papa Audacity Scenepack: GTA 6 (GTA VI) | Idriss Scenes',
    description: 'Free Papa Audacity scenepack from GTA 6 (GTA VI, GTA6, Grand Theft Auto 6). Free scenepack download in 1080p 24fps with aesthetic and best edit clips for video editors.',
    keywords: 'papa audacity scenepack, papa audacity gta 6, gta 6 scenepack, gta6 scenepack, gta vi scenepack, grand theft auto 6 scenepack, gta 6 clips, gta 6 edit clips, free gta 6 scenepack',
  },

}

export function generateMetadata({ params }: Props) {
  const game = games.find((g: any) => g.slug === params.slug)
  const char = game?.characters.find((c: any) => c.slug === params.character)
  if (!char || !game) return {}

  const metaKey = `${game.slug}__${char.slug}`
  const custom = CHAR_META[metaKey]
  if (custom) {
    const ogImage = char.pageImage ? `${BASE_URL}${char.pageImage}` : (char.image ? `${BASE_URL}${char.image}` : undefined)
    return {
      title: custom.title,
      description: custom.description,
      keywords: custom.keywords,
      alternates: { canonical: `/games/${game.slug}/${char.slug}` },
      openGraph: {
        title: custom.title,
        description: custom.description,
        url: `/games/${game.slug}/${char.slug}`,
        siteName: 'Idriss Scenes',
        ...(ogImage ? { images: [{ url: ogImage, width: 1200, height: 630, alt: custom.title }] } : {}),
        type: 'website',
      },
      twitter: {
        card: 'summary_large_image',
        title: custom.title,
        description: custom.description,
        ...(ogImage ? { images: [ogImage] } : {}),
      },
    }
  }

  return {
    title: `${char.name} Scenepack — ${game.name} — Idriss Scenes`,
    description: `Free ${char.name} scenepack from ${game.name}. 1080p 24fps aesthetic cinematic clips.`,
    alternates: { canonical: `/games/${game.slug}/${char.slug}` },
    openGraph: {
      title: `${char.name} Scenepack — ${game.name} — Idriss Scenes`,
      description: `Free ${char.name} scenepack from ${game.name}. 1080p 24fps aesthetic cinematic clips.`,
      url: `/games/${game.slug}/${char.slug}`,
      siteName: 'Idriss Scenes',
      type: 'website',
    },
  }
}

export default function GameCharacterPage({ params }: Props) {
  const game = games.find((g: any) => g.slug === params.slug)
  const char = game?.characters.find((c: any) => c.slug === params.character)
  if (!game || !char) notFound()

  const isGtaVi = game.slug === 'gta-vi'

  const jsonLd = isGtaVi ? {
    '@context': 'https://schema.org',
    '@type': 'VideoObject',
    name: `${char.name} Scenepack — GTA 6 (GTA VI)`,
    description: `Free ${char.name} scenepack from Grand Theft Auto VI. Aesthetic and best clips, 1080p 24fps, free download.`,
    thumbnailUrl: char.pageImage ? `${BASE_URL}${char.pageImage}` : (char.image ? `${BASE_URL}${char.image}` : undefined),
    uploadDate: char.dateAdded,
    creator: { '@type': 'Person', name: 'Idriss' },
    url: `${BASE_URL}/games/gta-vi/${char.slug}`,
  } : null

  return (
    <>
      {jsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      )}
      <CharacterPage character={char} parent={{ name: game.name, slug: game.slug, theme: game.theme }} type="game" />
      {isGtaVi && (
        /* Visually hidden — present for search crawlers, invisible to users */
        <div aria-hidden="true" style={{ position: 'absolute', width: '1px', height: '1px', padding: 0, margin: '-1px', overflow: 'hidden', clip: 'rect(0,0,0,0)', whiteSpace: 'nowrap', border: 0 }}>
          <h2>About this {char.name} scenepack</h2>
          <p>
            Free {char.name} scenepack from GTA 6 (GTA VI, GTA6, Grand Theft Auto VI) with aesthetic edit clips and
            best clips in 1080p 24fps. Free download for video editors — no watermarks, no paywalls.
          </p>
        </div>
      )}
    </>
  )
}

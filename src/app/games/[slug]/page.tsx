import { notFound } from 'next/navigation'
import { games } from '@/data/games'
import ShowHero from '@/components/ShowHero'
import CharacterGrid from '@/components/CharacterGrid'
import PageAtmosphere from '@/components/PageAtmosphere'
import PageViewTracker from '@/components/PageViewTracker'

interface Props { params: { slug: string } }

export function generateStaticParams() {
  return games.map((g: any) => ({ slug: g.slug }))
}

const BASE_URL = 'https://idrissscenes.com'

const GAME_META: Record<string, {
  title: string
  description: string
  keywords: string
  ogImage?: string
}> = {
  'rdr2': {
    title: 'Red Dead Redemption 2 Scenepacks — Idriss Scenes',
    description: 'Free Red Dead Redemption 2 scenepacks. Arthur Morgan, Dutch van der Linde, Micah Bell. 1080p 24fps aesthetic cinematic clips.',
    keywords: 'rdr2 scenepack, red dead redemption 2 scenepack, arthur morgan scenepack, dutch van der linde scenepack',
  },
  'gta-vi': {
    title: 'GTA 6 Scenepacks (GTA VI) — Jason Duval & Lucia Caminos | Idriss Scenes',
    description: 'Free GTA 6 scenepacks for video editors. Jason Duval and Lucia Caminos aesthetic and best clips from Grand Theft Auto VI. 1080p 24fps. Free GTA VI scenepack download.',
    keywords: 'gta 6 scenepack, gta6 scenepack, gta vi scenepack, gta 6 scenepacks, gta6 scenepacks, grand theft auto 6 scenepack, grand theft auto vi scenepack, gta 6 clips, gta 6 edit clips, gta 6 4k clips, gta 6 gameplay clips, gta 6 cutscene clips, gta 6 aesthetic edits, gta 6 video editing clips, jason duval scenepack, lucia caminos scenepack, lucia gta 6 scenepack, jason gta 6 scenepack, gta 6 scenepack download, free gta 6 scenepack, gta 6 edit pack, vice city scenepack, gta 6 leonida clips',
    ogImage: '/characters/jason_pic.png',
  },
}

export function generateMetadata({ params }: Props) {
  const game = games.find((g: any) => g.slug === params.slug)
  if (!game) return {}
  const meta = GAME_META[game.slug]
  if (meta) {
    const ogImage = meta.ogImage ? `${BASE_URL}${meta.ogImage}` : undefined
    return {
      title: meta.title,
      description: meta.description,
      keywords: meta.keywords,
      openGraph: {
        title: meta.title,
        description: meta.description,
        url: `${BASE_URL}/games/${game.slug}`,
        siteName: 'Idriss Scenes',
        ...(ogImage ? { images: [{ url: ogImage, width: 1200, height: 630, alt: meta.title }] } : {}),
        type: 'website',
      },
      twitter: {
        card: 'summary_large_image',
        title: meta.title,
        description: meta.description,
        ...(ogImage ? { images: [ogImage] } : {}),
      },
    }
  }
  return {
    title: `${game.name} Scenepacks — Idriss Scenes`,
    description: `Free ${game.name} scenepacks. 1080p 24fps aesthetic cinematic clips.`,
  }
}

export default function GamePage({ params }: Props) {
  const game = games.find((g: any) => g.slug === params.slug)
  if (!game) notFound()

  const isGtaVi = game.slug === 'gta-vi'

  const jsonLd = isGtaVi ? {
    '@context': 'https://schema.org',
    '@type': 'VideoObject',
    name: 'GTA 6 Scenepacks — Jason Duval & Lucia Caminos',
    description: 'Free GTA 6 scenepacks for video editors. Aesthetic and best clips from Grand Theft Auto VI featuring Jason Duval and Lucia Caminos. 1080p 24fps.',
    thumbnailUrl: `${BASE_URL}/characters/jason_pic.png`,
    uploadDate: '2026-12-05',
    creator: { '@type': 'Person', name: 'Idriss' },
    url: `${BASE_URL}/games/gta-vi`,
  } : null

  return (
    <>
      {game.theme.bgImage && <link rel="preload" as="image" href={game.theme.bgImage} />}
      {jsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      )}
      <div className="relative" style={{ minHeight: '100vh', cursor: game.theme.cursor || 'default' }}>
        <PageAtmosphere theme={game.theme} />
        <PageViewTracker slug={game.slug} type="game" label={game.name} />
        <div className="relative" style={{ zIndex: 1 }}>
          <ShowHero show={game} type="game" />
          {isGtaVi && (
            <div className="mx-auto max-w-3xl px-4 pb-2 pt-1" style={{ zIndex: 2 }}>
              <section aria-label="About GTA 6 Scenepacks">
                <h2 style={{ fontFamily: '"Bebas Neue", system-ui, sans-serif', color: '#ff2d95', fontSize: '1.4rem', marginBottom: '0.4rem', letterSpacing: '0.05em' }}>
                  About These Scenepacks
                </h2>
                <p style={{ color: '#d0b0c0', fontSize: '0.9rem', lineHeight: 1.6, fontFamily: 'Inter, system-ui, sans-serif' }}>
                  These are free <strong>GTA 6</strong> scenepacks (<strong>GTA VI</strong>, <strong>GTA6</strong>, <strong>Grand Theft Auto VI</strong>) for video editors.
                  Featuring aesthetic edit clips and best-of clips from Jason Duval and Lucia Caminos in 1080p 24fps.
                  Free download — no watermarks, no paywalls.
                </p>
              </section>
            </div>
          )}
          <CharacterGrid show={game} baseHref={`/games/${game.slug}`} />
        </div>
      </div>
    </>
  )
}

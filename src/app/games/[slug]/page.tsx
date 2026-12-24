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
    title: 'GTA 6 Scenepacks (GTA VI) — Jason Duval, Lucia Caminos, Raul Bautista, KG & Papa Audacity | Idriss Scenes',
    description: 'Free GTA 6 scenepacks for video editors. Jason Duval, Lucia Caminos, Raul Bautista, Kordell "KG" Grant and Papa Audacity aesthetic and best clips from Grand Theft Auto VI. 1080p 24fps. Free GTA VI scenepack download.',
    keywords: 'gta 6 scenepack, gta6 scenepack, gta vi scenepack, gta 6 scenepacks, gta6 scenepacks, grand theft auto 6 scenepack, grand theft auto vi scenepack, gta 6 clips, gta 6 edit clips, gta 6 4k clips, gta 6 gameplay clips, gta 6 cutscene clips, gta 6 aesthetic edits, gta 6 video editing clips, jason duval scenepack, lucia caminos scenepack, raul bautista scenepack, kordell kg grant scenepack, papa audacity scenepack, kg gta 6 scenepack, lucia gta 6 scenepack, jason gta 6 scenepack, gta 6 scenepack download, free gta 6 scenepack, gta 6 edit pack, vice city scenepack, gta 6 leonida clips',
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
      alternates: { canonical: `/games/${game.slug}` },
      openGraph: {
        title: meta.title,
        description: meta.description,
        url: `/games/${game.slug}`,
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
    alternates: { canonical: `/games/${game.slug}` },
    openGraph: {
      title: `${game.name} Scenepacks — Idriss Scenes`,
      description: `Free ${game.name} scenepacks. 1080p 24fps aesthetic cinematic clips.`,
      url: `/games/${game.slug}`,
      siteName: 'Idriss Scenes',
      type: 'website',
    },
  }
}

export default function GamePage({ params }: Props) {
  const game = games.find((g: any) => g.slug === params.slug)
  if (!game) notFound()

  const isGtaVi = game.slug === 'gta-vi'

  const jsonLd = isGtaVi ? {
    '@context': 'https://schema.org',
    '@type': 'VideoObject',
    name: 'GTA 6 Scenepacks — Jason Duval, Lucia Caminos, Raul Bautista, KG & Papa Audacity',
    description: 'Free GTA 6 scenepacks for video editors. Aesthetic and best clips from Grand Theft Auto VI featuring Jason Duval, Lucia Caminos, Raul Bautista, Kordell "KG" Grant and Papa Audacity. 1080p 24fps.',
    thumbnailUrl: `${BASE_URL}/characters/jason_pic.png`,
    uploadDate: '2026-12-05',
    dateModified: '2026-12-24',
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
            /* Visually hidden — present for search crawlers, invisible to users */
            <div aria-hidden="true" style={{ position: 'absolute', width: '1px', height: '1px', padding: 0, margin: '-1px', overflow: 'hidden', clip: 'rect(0,0,0,0)', whiteSpace: 'nowrap', border: 0 }}>
              <h2>About GTA 6 Scenepacks (GTA VI)</h2>
              <p>
                Free GTA 6 scenepacks (GTA VI, GTA6, Grand Theft Auto VI) for video editors.
                Aesthetic edit clips and best-of clips from Jason Duval, Lucia Caminos, Raul Bautista, Kordell "KG" Grant and Papa Audacity in 1080p 24fps.
                Free download — no watermarks, no paywalls.
              </p>
            </div>
          )}
          <CharacterGrid show={game} baseHref={`/games/${game.slug}`} />
        </div>
      </div>
    </>
  )
}

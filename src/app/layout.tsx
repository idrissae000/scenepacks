import type { Metadata } from 'next'
import './globals.css'
import Navbar from '@/components/Navbar'
import Footer from '@/components/Footer'
import ScrollToTop from '@/components/ScrollToTop'
import SessionProviderWrapper from '@/components/SessionProviderWrapper'

export const metadata: Metadata = {
  metadataBase: new URL('https://idrissscenes.com'),
  title: 'Idriss.ae Scenepacks — Free Aesthetic Scenepacks',
  description: 'Free high quality scenepacks for aesthetic edits. Sopranos, Breaking Bad, Game of Thrones, Batman and more. 1080p 24fps cinematic clips. Credit: @idriss.ae',
  keywords: 'scenepacks, free scenepacks, aesthetic edits, sopranos scenepack, breaking bad scenepack, game of thrones scenepack, batman scenepack, cinematic clips, 1080p scenepacks, better call saul scenepack, prison break scenepack',
  openGraph: {
    title: 'Idriss.ae Scenepacks — Free Aesthetic Scenepacks',
    description: 'Free high quality scenepacks for aesthetic edits. 1080p 24fps cinematic clips.',
    url: 'https://idrissscenes.com',
    siteName: 'Idriss.ae Scenepacks',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Idriss.ae Scenepacks',
    description: 'Free aesthetic scenepacks. Sopranos, Breaking Bad, GOT and more.',
    creator: '@idriss.ae',
  },
  robots: {
    index: true,
    follow: true,
  },
  icons: {
    icon: '/favicon.svg',
    shortcut: '/favicon.svg',
    apple: '/favicon.svg',
  },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-site-theme="vice">
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':
new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],
j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src=
'https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);
})(window,document,'script','dataLayer','GTM-WWDFD6BW');`,
          }}
        />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              '@context': 'https://schema.org',
              '@type': 'WebSite',
              name: 'Idriss.ae Scenepacks',
              url: 'https://idrissscenes.com',
              description: 'Free aesthetic scenepacks for video editors. Sopranos, Breaking Bad, Game of Thrones and more.',
              author: {
                '@type': 'Person',
                name: 'Idriss.ae',
                url: 'https://www.tiktok.com/@idriss.ae',
              },
            }),
          }}
        />
      </head>
      <body className="min-h-screen bg-mob-black text-mob-text antialiased">
        <noscript>
          <iframe
            src="https://www.googletagmanager.com/ns.html?id=GTM-WWDFD6BW"
            height="0"
            width="0"
            style={{ display: 'none', visibility: 'hidden' }}
          />
        </noscript>
        <SessionProviderWrapper>
          <ScrollToTop />
          <Navbar />
          <main>{children}</main>
          <Footer />
        </SessionProviderWrapper>
      </body>
    </html>
  )
}

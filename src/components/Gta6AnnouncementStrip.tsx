'use client'

import { useState } from 'react'
import Link from 'next/link'

export default function Gta6AnnouncementStrip() {
  const [dismissed, setDismissed] = useState(false)
  if (dismissed) return null

  return (
    <div
      style={{
        // Classic: '#ff2d95'
        background: 'linear-gradient(90deg, #4263d0 0%, #a94fc4 35%, #e8579f 65%, #f5a05a 100%)',
        color: '#ffffff',
        padding: '10px 16px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '12px',
        position: 'relative',
        zIndex: 10,
      }}
    >
      <Link
        href="/games/gta-vi"
        style={{
          color: '#ffffff',
          fontWeight: 700,
          fontSize: '1.05rem',
          letterSpacing: '0.08em',
          textDecoration: 'none',
          fontFamily: '"Bebas Neue", system-ui, sans-serif',
        }}
      >
        GTA 6 scenepacks are here: Jason Duval, Lucia Caminos, Raul Bautista, KG &amp; Papa Audacity →
      </Link>
      <button
        onClick={() => setDismissed(true)}
        aria-label="Dismiss"
        style={{
          position: 'absolute',
          right: '12px',
          top: '50%',
          transform: 'translateY(-50%)',
          background: 'none',
          border: 'none',
          color: '#ffffff',
          cursor: 'pointer',
          fontSize: '1.1rem',
          lineHeight: 1,
          padding: '4px 8px',
          opacity: 0.8,
        }}
      >
        ✕
      </button>
    </div>
  )
}

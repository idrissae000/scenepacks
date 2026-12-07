'use client'

import { motion } from 'framer-motion'
import Link from 'next/link'

export default function NotFound() {
  return (
    <div
      className="min-h-screen flex items-center justify-center px-4"
      style={{ background: 'var(--mob-bg)' }}
    >
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
        className="text-center max-w-lg"
      >
        <div className="mob-label mb-4">404</div>

        <h1
          className="font-mobsters mb-4"
          style={{
            fontSize: 'clamp(2.5rem, 8vw, 5rem)',
            color: 'var(--mob-cream)',
          }}
        >
          Page Not Found
        </h1>

        <div className="mob-divider max-w-[60px] mx-auto mb-6" />

        <p
          className="text-sm leading-relaxed mb-10 font-fell italic"
          style={{ color: 'var(--mob-taupe)' }}
        >
          You&apos;re looking for something that doesn&apos;t exist. Smart move
          — or maybe not.
        </p>

        <Link
          href="/"
          className="px-8 py-3 rounded-sm text-sm font-bold tracking-wider uppercase transition-all duration-200 inline-block"
          style={{
            background: 'linear-gradient(135deg, #3d1419, var(--mob-red))',
            color: 'var(--mob-cream)',
            border: '1px solid rgba(var(--mob-red-rgb),0.4)',
            fontFamily: 'Inter, system-ui, sans-serif',
          }}
          onMouseEnter={(e) =>
            (e.currentTarget.style.borderColor = 'rgba(229,92,53,0.5)')
          }
          onMouseLeave={(e) =>
            (e.currentTarget.style.borderColor = 'rgba(var(--mob-red-rgb),0.4)')
          }
        >
          ← Back Home
        </Link>
      </motion.div>
    </div>
  )
}

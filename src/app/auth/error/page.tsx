import type { Metadata } from 'next'
import { Suspense } from 'react'
import AuthErrorClient from './AuthErrorClient'

export const metadata: Metadata = {
  title: 'Login problem — Idriss Scenes',
  robots: { index: false, follow: false },
}

export default function AuthErrorPage() {
  return (
    <Suspense fallback={null}>
      <AuthErrorClient />
    </Suspense>
  )
}

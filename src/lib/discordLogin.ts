import { signIn } from 'next-auth/react'

export const DISCORD_INVITE = 'https://discord.com/invite/98C5YUeEz7'
const RETURN_KEY = 'sp_login_return'

export function startDiscordLogin() {
  const here = window.location.href
  try { sessionStorage.setItem(RETURN_KEY, here) } catch { /* private mode */ }
  return signIn('discord', { callbackUrl: here })
}

export function loginReturnUrl(): string {
  try {
    const saved = sessionStorage.getItem(RETURN_KEY)
    if (saved && new URL(saved).origin === window.location.origin) return saved
  } catch { /* ignore */ }
  return '/'
}

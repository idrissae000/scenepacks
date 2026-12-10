// In-app browsers (TikTok, Instagram, Facebook, Snapchat) drop the cookies
// OAuth login depends on.
export function isInAppBrowser(ua?: string): boolean {
  const agent = ua ?? (typeof navigator !== 'undefined' ? navigator.userAgent : '')
  return /Instagram|FBAN|FBAV|FB_IAB|FBIOS|Snapchat|musical_ly|TikTok|BytedanceWebview|trill_/i.test(agent)
}

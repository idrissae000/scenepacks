// document.referrer only describes how the visit began, so only the first
// view in a session reports it; later in-site navigations are "internal".
export function referrerForThisView(): string {
  try {
    if (sessionStorage.getItem('sp_entry_sent') === '1') return 'internal'
    sessionStorage.setItem('sp_entry_sent', '1')
  } catch {
    return ''
  }
  return document.referrer
}

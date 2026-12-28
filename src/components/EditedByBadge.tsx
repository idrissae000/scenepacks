export interface EditedBy { handle: string; url: string }

// Overlay link used on cards. Cards are wrapped in a <Link>, so this is rendered as a
// sibling positioned over the card (never nested inside the Link).
export default function EditedByBadge({ editedBy, style }: { editedBy: EditedBy; style?: React.CSSProperties }) {
  return (
    <a
      href={editedBy.url}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Edited by ${editedBy.handle} on TikTok`}
      style={{
        position: 'absolute', zIndex: 5, display: 'inline-flex', alignItems: 'center', gap: '0.4rem',
        padding: '0.35rem 0.7rem', borderRadius: '999px', textDecoration: 'none',
        background: 'rgba(0,0,0,0.85)', border: '1px solid #fe2c55', boxShadow: '0 2px 12px rgba(0,0,0,0.65)',
        color: '#ffffff', fontFamily: 'Inter, system-ui, sans-serif', fontSize: '0.74rem', fontWeight: 700,
        letterSpacing: '0.02em', lineHeight: 1,
        ...style,
      }}
    >
      <svg width="13" height="13" viewBox="0 0 24 24" fill="#25f4ee" aria-hidden="true" style={{ flexShrink: 0 }}>
        <path d="M19.59 6.69a4.83 4.83 0 01-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 01-2.88 2.5 2.89 2.89 0 01-2.89-2.89 2.89 2.89 0 012.89-2.89c.28 0 .54.04.79.1V9.01a6.27 6.27 0 00-.79-.05 6.34 6.34 0 00-6.34 6.34 6.34 6.34 0 006.34 6.34 6.34 6.34 0 006.33-6.34V8.69a8.22 8.22 0 004.82 1.56V6.81a4.85 4.85 0 01-1.05-.12z" />
      </svg>
      <span>Edited by <span style={{ color: '#fe2c55' }}>{editedBy.handle}</span></span>
    </a>
  )
}

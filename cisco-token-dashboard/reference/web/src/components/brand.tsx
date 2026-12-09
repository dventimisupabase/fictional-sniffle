// Co-branding for a named customer demo. Renders nothing unless NEXT_PUBLIC_THEME=cisco.
// The logo files are the unmodified originals from https://brand-assets.security.cisco.com/
export function Brand() {
  if (process.env.NEXT_PUBLIC_THEME !== 'cisco') return null
  return (
    <div className="brand">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcSet="/brand/cisco/cisco-dark.svg" />
        <img src="/brand/cisco/cisco-light.svg" alt="Cisco" width={36} height={36} />
      </picture>
      <span className="brand-text">Prepared for Cisco · Built on Supabase</span>
    </div>
  )
}

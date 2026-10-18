import type { CSSProperties } from 'react'
import { asset } from '../lib/asset'

export type ClientLogo = {
  name: string
  category: string
  file: string
  tone?: string
}

type Props = {
  label: string
  logos: ClientLogo[]
  direction: 'left' | 'right'
}

export function LogoMarquee({ label, logos, direction }: Props) {
  const style = { '--marquee-duration': `${logos.length * 3.2}s` } as CSSProperties

  const renderTrack = (copy: boolean) => (
    <ul className="marquee-track" aria-hidden={copy || undefined}>
      {logos.map((logo) => (
        <li key={logo.name} className={logo.tone === 'dark' ? 'logo-tile is-dark' : 'logo-tile'}>
          <img
            src={asset(logo.file)}
            alt={copy ? '' : logo.name}
            title={logo.name}
            loading="lazy"
            decoding="async"
          />
        </li>
      ))}
    </ul>
  )

  return (
    <div className="marquee-row">
      <p className="marquee-label">{label}</p>
      <div
        className={`marquee marquee-${direction}`}
        style={style}
        role="region"
        aria-label={`${label} logos`}
      >
        <div className="marquee-inner">
          {renderTrack(false)}
          {renderTrack(true)}
        </div>
      </div>
    </div>
  )
}

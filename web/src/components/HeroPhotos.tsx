import { useEffect, useRef, useState } from 'react'
import { firm, heroImages } from '../data/content'
import { Wordmark } from './Wordmark'

/** The full-screen building photos. They only change while `playing`. */
export function PhotoSlides({ playing }: { playing: boolean }) {
  const [index, setIndex] = useState(0)
  const moved = useRef(false)

  useEffect(() => {
    if (!playing || heroImages.length < 2) return
    const id = window.setTimeout(
      () => {
        moved.current = true
        setIndex((i) => (i + 1) % heroImages.length)
      },
      moved.current ? 5500 : 3500,
    )
    return () => window.clearTimeout(id)
  }, [index, playing])

  return (
    <div className="hero-slides" aria-hidden="true">
      {heroImages.map((src, i) => (
        <div
          key={src}
          className={['hero-slide', i === index ? 'is-active' : ''].join(' ')}
          style={{ backgroundImage: `url(${src})` }}
        />
      ))}
    </div>
  )
}

/** Photo hero for visitors who prefer reduced motion or whose browser cannot show 3D. */
export function HeroPhotos({ scrolled }: { scrolled: boolean }) {
  const [playing] = useState(() => !window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  return (
    <section className="hero" aria-label="Introduction">
      <PhotoSlides playing={playing} />
      <div className="hero-bg" aria-hidden="true" />
      <div className="hero-content">
        <div
          className={['hero-brand-wrap', scrolled ? 'is-exiting' : ''].join(' ')}
          aria-hidden={scrolled}
        >
          <Wordmark variant="light" className="hero-brand" />
        </div>
        <h1>{firm.tagline}</h1>
        <p className="hero-support">{firm.support}</p>
        <div className="hero-actions">
          <a className="btn btn-primary" href="#work">
            View work
          </a>
          <a className="btn btn-ghost" href="#contact">
            Contact
          </a>
        </div>
      </div>
    </section>
  )
}

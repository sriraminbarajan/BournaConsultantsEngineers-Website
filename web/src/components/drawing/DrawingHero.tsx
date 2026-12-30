import { useRef } from 'react'
import { Wordmark } from '../Wordmark'
import { featuredProjects, firm } from '../../data/content'
import { asset } from '../../lib/asset'
import { BUILDINGS } from './geometry'
import { StructureFigure } from './StructureFigure'
import { useDrawingTimeline } from './useDrawingTimeline'

/** The project drawn in the hero. Its id also selects the building preset in geometry.ts. */
const HERO_ID = 'blue-jewel'
const subject = featuredProjects.find((p) => p.id === HERO_ID)
const building = BUILDINGS[HERO_ID]
// Detail is "Developer · area · levels" or "area · levels" (Green Valley has no developer).
const detailParts = subject?.detail.split(' · ') ?? []
const subjectArea = detailParts.length > 2 ? detailParts[1] : (detailParts[0] ?? '')
const subjectLevels = detailParts[detailParts.length - 1] ?? ''

type Props = {
  scrolled: boolean
}

/**
 * Hero: the brand and promise on the left, and the building being drawn on the right.
 * On desktop the stage is sticky while the page scrolls through the drawing.
 */
export function DrawingHero({ scrolled }: Props) {
  const rootRef = useRef<HTMLElement>(null)
  const storeys = building.levels.length - 1
  useDrawingTimeline(rootRef, storeys)

  return (
    <section className="hero" aria-label="Introduction" ref={rootRef}>
      <div className="hero-track">
        <div className="hero-stage">
          <div className="hero-copy">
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
            <p className="hero-cue">Scroll to see it built</p>
          </div>

          {subject && (
            <StructureFigure
              photo={asset(building.photo)}
              building={building}
              title={subject.name}
              location={subject.location}
              area={subjectArea}
              levels={subjectLevels}
            />
          )}
        </div>
      </div>
    </section>
  )
}

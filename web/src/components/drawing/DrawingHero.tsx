import { useRef } from 'react'
import { Wordmark } from '../Wordmark'
import { featuredProjects, firm } from '../../data/content'
import { StructureFigure } from './StructureFigure'
import { useDrawingTimeline } from './useDrawingTimeline'

const subject = featuredProjects.find((p) => p.id === 'green-valley-teynampet')

type Props = {
  scrolled: boolean
}

/**
 * Hero: the brand and promise on the left, and the building being drawn on the right.
 * On desktop the stage is sticky while the page scrolls through the drawing.
 */
export function DrawingHero({ scrolled }: Props) {
  const rootRef = useRef<HTMLElement>(null)
  useDrawingTimeline(rootRef)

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
            <p className="hero-cue">Scroll to see how the building is held up</p>
          </div>

          {subject && (
            <StructureFigure
              photo={subject.images[0]}
              title={subject.name}
              location={subject.location}
              area={subject.detail.split(' · ')[0]}
              levels={subject.detail.split(' · ')[1] ?? ''}
            />
          )}
        </div>
      </div>
    </section>
  )
}

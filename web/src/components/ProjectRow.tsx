import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ProjectCard, type ProjectItem } from './ProjectCard'

type Props = {
  projects: ProjectItem[]
  /** Changing the filter starts the row again from the first project. */
  filter: string
  onOpen: (project: ProjectItem, origin: DOMRect) => void
}

const cardsIn = (row: HTMLElement | null) => Array.from(row?.children ?? []) as HTMLElement[]

/** How far the row must scroll to bring a card to the left edge. */
const offsetOf = (card: HTMLElement, first: HTMLElement) => card.offsetLeft - first.offsetLeft

/** A grid on wide screens. On phones it is one row to swipe, with a position count and arrows. */
export function ProjectRow({ projects, filter, onOpen }: Props) {
  const row = useRef<HTMLDivElement>(null)
  const [index, setIndex] = useState(0)

  useLayoutEffect(() => {
    row.current?.scrollTo({ left: 0, behavior: 'instant' })
    setIndex(0)
  }, [filter])

  useEffect(() => {
    const el = row.current
    if (!el) return
    const onScroll = () => {
      const list = cardsIn(el)
      if (!list.length) return
      // The last card cannot reach the left edge, so the end of the row counts as the last one.
      if (el.scrollLeft >= el.scrollWidth - el.clientWidth - 4) return setIndex(list.length - 1)
      const distance = list.map((card) => Math.abs(offsetOf(card, list[0]) - el.scrollLeft))
      setIndex(distance.indexOf(Math.min(...distance)))
    }
    el.addEventListener('scroll', onScroll, { passive: true })
    return () => el.removeEventListener('scroll', onScroll)
  }, [])

  const go = (dir: -1 | 1) => {
    const list = cardsIn(row.current)
    const card = list[index + dir]
    if (card) row.current?.scrollTo({ left: offsetOf(card, list[0]), behavior: 'smooth' })
  }

  return (
    <>
      <div ref={row} className="work-grid">
        {projects.map((project) => (
          <ProjectCard key={project.id} project={project} onOpen={onOpen} />
        ))}
      </div>
      {projects.length > 1 && (
        <div className="work-pager">
          <p aria-live="polite">
            {Math.min(index + 1, projects.length)} of {projects.length}
          </p>
          <button type="button" onClick={() => go(-1)} disabled={index === 0} aria-label="Previous project">
            ‹
          </button>
          <button
            type="button"
            onClick={() => go(1)}
            disabled={index >= projects.length - 1}
            aria-label="Next project"
          >
            ›
          </button>
        </div>
      )}
    </>
  )
}

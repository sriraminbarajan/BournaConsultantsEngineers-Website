import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { gsap } from 'gsap'
import { photo } from '../lib/photo'
import type { ProjectItem } from './ProjectCard'

type Props = {
  project: ProjectItem
  onClose: () => void
  /** Where the clicked card sits on screen. The larger view opens out of it on desktop. */
  origin: DOMRect | null
}

export function ProjectLightbox({ project, onClose, origin }: Props) {
  const [index, setIndex] = useState(0)
  const images = project.images
  const rootRef = useRef<HTMLDivElement>(null)
  const swipeFrom = useRef<{ x: number; y: number } | null>(null)
  // One shape for the whole gallery, taken from its tallest photo, so nothing jumps between photos.
  const ratio = Math.min(...images.map((src) => photo(src).ratio))

  const step = (dir: -1 | 1) => setIndex((i) => (i + dir + images.length) % images.length)
  const panelRef = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const root = rootRef.current
    const panel = panelRef.current
    if (!root || !panel) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    const ctx = gsap.context(() => {
      gsap.fromTo(root, { backgroundColor: 'rgba(28, 31, 29, 0)' }, { backgroundColor: 'rgba(28, 31, 29, 0.86)', duration: 0.4 })

      const desktop = window.matchMedia('(min-width: 1024px)').matches
      if (origin && desktop) {
        const r = panel.getBoundingClientRect()
        const dx = origin.left + origin.width / 2 - (r.left + r.width / 2)
        const dy = origin.top + origin.height / 2 - (r.top + r.height / 2)
        const scale = Math.min(origin.width / r.width, origin.height / r.height)
        gsap.fromTo(
          panel,
          { x: dx, y: dy, scale, opacity: 0.6 },
          { x: 0, y: 0, scale: 1, opacity: 1, duration: 0.7, ease: 'power3.out' },
        )
      } else {
        gsap.fromTo(panel, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.4, ease: 'power2.out' })
      }
    }, root)

    return () => ctx.revert()
  }, [origin])

  // Keyboard focus moves into the dialog, stays there, and returns to the card on close.
  useEffect(() => {
    const root = rootRef.current
    if (!root) return
    const before = document.activeElement as HTMLElement | null
    root.querySelector<HTMLElement>('.lightbox-close')?.focus({ preventScroll: true })
    const onTab = (e: KeyboardEvent) => {
      if (e.key !== 'Tab') return
      const buttons = root.querySelectorAll<HTMLElement>('button')
      const first = buttons[0]
      const last = buttons[buttons.length - 1]
      const edge = e.shiftKey ? first : last
      if (document.activeElement === edge || !root.contains(document.activeElement)) {
        e.preventDefault()
        ;(e.shiftKey ? last : first).focus()
      }
    }
    window.addEventListener('keydown', onTab)
    return () => {
      window.removeEventListener('keydown', onTab)
      before?.focus({ preventScroll: true })
    }
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'ArrowRight') setIndex((i) => (i + 1) % images.length)
      if (e.key === 'ArrowLeft') setIndex((i) => (i - 1 + images.length) % images.length)
    }
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = ''
      window.removeEventListener('keydown', onKey)
    }
  }, [images.length, onClose])

  return (
    <div
      ref={rootRef}
      className="lightbox"
      role="dialog"
      aria-modal="true"
      aria-label={`${project.name} gallery`}
      onClick={onClose}
    >
      <div ref={panelRef} className="lightbox-panel" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="lightbox-close" onClick={onClose} aria-label="Close">
          ×
        </button>
        <div
          className="lightbox-media"
          style={{ '--ratio': ratio } as CSSProperties}
          onTouchStart={(e) => {
            const t = e.touches[0]
            swipeFrom.current = e.touches.length === 1 ? { x: t.clientX, y: t.clientY } : null
          }}
          onTouchEnd={(e) => {
            const from = swipeFrom.current
            swipeFrom.current = null
            if (!from || images.length < 2) return
            const dx = e.changedTouches[0].clientX - from.x
            const dy = e.changedTouches[0].clientY - from.y
            if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) step(dx < 0 ? 1 : -1)
          }}
        >
          <img src={images[index]} alt={`${project.name} — photo ${index + 1}`} />
          {images.length > 1 && (
            <>
              <button
                type="button"
                className="project-nav project-nav-prev"
                aria-label="Previous photo"
                onClick={() => step(-1)}
              >
                ‹
              </button>
              <button
                type="button"
                className="project-nav project-nav-next"
                aria-label="Next photo"
                onClick={() => step(1)}
              >
                ›
              </button>
            </>
          )}
        </div>
        <div className="lightbox-meta">
          <h3>{project.name}</h3>
          <p>
            {[project.type, project.location].filter(Boolean).join(', ')}
          </p>
          {project.detail && <p>{project.detail}</p>}
          {images.length > 1 && (
            <p className="lightbox-count">
              {index + 1} / {images.length}
            </p>
          )}
        </div>
      </div>
    </div>
  )
}

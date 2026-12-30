import { useLayoutEffect } from 'react'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

gsap.registerPlugin(ScrollTrigger)

/**
 * Motion for the sections below the hero.
 * - Stats: a dimension line runs under each figure as it enters view.
 * - Practice: the grid line draws as you scroll, and each marker fills as the line reaches it.
 * - Work: each photo opens from the middle, like the front of the hero model.
 * Reduced motion shows everything in its finished state.
 */
export function useSectionMotion() {
  useLayoutEffect(() => {
    let photos: IntersectionObserver | undefined
    const ctx = gsap.context(() => {
      const mm = gsap.matchMedia()

      mm.add('(prefers-reduced-motion: reduce)', () => {
        document.querySelectorAll('.timeline-item').forEach((el) => el.classList.add('is-reached'))
      })

      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.utils.toArray<HTMLElement>('.stat-dim').forEach((dim) => {
          gsap.fromTo(
            dim,
            { scaleX: 0, transformOrigin: '0% 50%' },
            {
              scaleX: 1,
              duration: 1.2,
              ease: 'power3.out',
              scrollTrigger: { trigger: dim, start: 'top 88%', once: true },
            },
          )
        })

        // The grid line is the list's ::before, scaled by the --rule custom property.
        const timeline = document.querySelector<HTMLElement>('.timeline')
        if (timeline) {
          const items = gsap.utils.toArray<HTMLElement>('.timeline-item')
          const across = window.matchMedia('(min-width: 861px)')
          // Only ever draws forward: scrolling back up leaves the line and markers in place.
          let drawn = 0
          gsap.set(timeline, { '--rule': 0 })
          ScrollTrigger.create({
            trigger: timeline,
            start: 'top 85%',
            end: () => (across.matches ? 'top 40%' : 'bottom 70%'),
            onUpdate: ({ progress }) => {
              if (progress <= drawn) return
              drawn = progress
              gsap.to(timeline, { '--rule': drawn, duration: 0.4, ease: 'power2.out', overwrite: true })
              items.forEach((item, i) => {
                if (drawn > i / items.length) item.classList.add('is-reached')
              })
            },
          })
        }

        // An observer, not a scroll position, so filtering can move cards without hiding any.
        // Without the observer the photos are never hidden, so they can't get stuck closed.
        if (!('IntersectionObserver' in window)) return
        const cards = document.querySelectorAll<HTMLElement>('.work-grid .project')
        photos = new IntersectionObserver(
          (entries) =>
            entries.forEach((entry) => {
              if (!entry.isIntersecting) return
              entry.target.classList.remove('is-closed')
              photos?.unobserve(entry.target)
            }),
          { rootMargin: '0px 0px -12% 0px' },
        )
        cards.forEach((card) => {
          card.classList.add('is-closed')
          photos?.observe(card)
        })
        return () => {
          photos?.disconnect()
          cards.forEach((card) => card.classList.remove('is-closed'))
        }
      })
    })

    return () => ctx.revert()
  }, [])
}

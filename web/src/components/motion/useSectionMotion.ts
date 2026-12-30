import { useLayoutEffect } from 'react'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

gsap.registerPlugin(ScrollTrigger)

/**
 * Quiet motion for the stats and the practice timeline.
 * - Stats: a dimension line runs under each figure as it enters view.
 * - Timeline: the green rule draws down as you scroll, and each year marker fills when reached.
 * Reduced motion shows everything in its finished state.
 */
export function useSectionMotion() {
  useLayoutEffect(() => {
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

        // The rule is the list's ::before, scaled by the --rule custom property.
        const timeline = document.querySelector<HTMLElement>('.timeline')
        if (timeline) {
          gsap.fromTo(
            timeline,
            { '--rule': 0 },
            {
              '--rule': 1,
              ease: 'none',
              scrollTrigger: {
                trigger: timeline,
                start: 'top 75%',
                end: 'bottom 70%',
                scrub: 0.5,
              },
            },
          )
        }

        gsap.utils.toArray<HTMLElement>('.timeline-item').forEach((item) => {
          ScrollTrigger.create({
            trigger: item,
            start: 'top 78%',
            once: true,
            onEnter: () => item.classList.add('is-reached'),
          })
        })
      })
    })

    return () => ctx.revert()
  }, [])
}

import { useLayoutEffect, type RefObject } from 'react'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

gsap.registerPlugin(ScrollTrigger)

/**
 * Six-step build sequence, in seconds on the scrubbed timeline:
 * set out (intro, plays on load), ground, basements, frame (six storeys),
 * load path, photograph revealed floor by floor, then the title block.
 */
const T = {
  ground: 0,
  basement: 0.8,
  frame: 2.2,
  storey: 0.9,
  load: 7.9,
  photo: 8.9,
  dim: 10.4,
  caption: 10.9,
} as const

const STOREYS = 6

/**
 * Drives the living structural drawing in `root`.
 * - Desktop: the timeline scrubs with the page, tied to the sticky stage.
 * - Phones: the same timeline plays once when the figure enters view.
 * - Reduced motion: no animation, the finished drawing is shown.
 * Paths use pathLength=1 and dash "1 1", so offset 1 is hidden and 0 is drawn.
 */
export function useDrawingTimeline(rootRef: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const root = rootRef.current
    if (!root) return

    const q = <E extends Element>(sel: string) => Array.from(root.querySelectorAll<E>(sel))
    const group = (name: string) => q<SVGPathElement>(`[data-group="${name}"]`)
    const members = () => q<SVGPathElement>('[data-member]')
    const labels = () => q<SVGGElement>('[data-label]')

    const ctx = gsap.context(() => {
      const mm = gsap.matchMedia()

      mm.add('(prefers-reduced-motion: reduce)', () => {
        gsap.set(members(), { opacity: 0.45 })
        gsap.set(labels(), { opacity: 1 })
      })

      const setup = (mode: 'desktop' | 'phone') => {
        const photo = root.querySelector<HTMLElement>('.sd-photo')
        const caption = root.querySelector<HTMLElement>('.sd-caption')
        const figure = root.querySelector<HTMLElement>('.sd-figure')
        const track = root.querySelector<HTMLElement>('.hero-track')
        const paths = q<SVGPathElement>('[data-draw]')

        gsap.set(paths, { strokeDashoffset: 1 })
        gsap.set(labels(), { opacity: 0 })
        if (photo) gsap.set(photo, { clipPath: 'inset(100% 0% 0% 0%)' })
        if (caption) gsap.set(caption, { opacity: 0, y: 10 })

        // Set-out intro: grid and level labels draw once on load.
        gsap.to(group('grid'), {
          strokeDashoffset: 0,
          duration: 1.5,
          stagger: 0.035,
          ease: 'power2.inOut',
          delay: 0.2,
        })
        gsap.to(labels(), { opacity: 1, duration: 0.8, stagger: 0.03, delay: 1.2 })

        const tl = gsap.timeline({ paused: true })

        tl.to(group('ground'), { strokeDashoffset: 0, duration: 0.8, ease: 'power1.inOut' }, T.ground)
          .to(group('basement'), { strokeDashoffset: 0, duration: 0.9, stagger: 0.05 }, T.basement)

        for (let k = 0; k < STOREYS; k++) {
          const t = T.frame + k * T.storey
          tl.to(group(`col-${k}`), { strokeDashoffset: 0, duration: 0.6, ease: 'power1.inOut' }, t)
            .to(group(`beam-${k}`), { strokeDashoffset: 0, duration: 0.7, ease: 'power1.inOut' }, t + 0.5)
        }

        tl.to(group('load'), { strokeDashoffset: 0, duration: 1, stagger: 0.25, ease: 'power1.inOut' }, T.load)

        if (photo) {
          tl.fromTo(
            photo,
            { clipPath: 'inset(100% 0% 0% 0%)' },
            { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.6, ease: 'steps(6)' },
            T.photo,
          )
        }

        tl.to(members(), { opacity: 0.45, duration: 0.6 }, T.dim)

        if (caption) {
          tl.fromTo(
            caption,
            { opacity: 0, y: 10 },
            { opacity: 1, y: 0, duration: 0.9, ease: 'power2.out' },
            T.caption,
          )
        }

        if (mode === 'desktop' && track) {
          ScrollTrigger.create({
            trigger: track,
            start: 'top top',
            end: 'bottom bottom',
            scrub: 0.6,
            animation: tl,
          })
        } else if (figure) {
          ScrollTrigger.create({
            trigger: figure,
            start: 'top 80%',
            once: true,
            onEnter: () => {
              tl.timeScale(2).play()
            },
          })
        }
      }

      mm.add('(prefers-reduced-motion: no-preference) and (min-width: 768px)', () => setup('desktop'))
      mm.add('(prefers-reduced-motion: no-preference) and (max-width: 767px)', () => setup('phone'))
    }, root)

    return () => ctx.revert()
  }, [rootRef])
}

import { useLayoutEffect, type RefObject } from 'react'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

gsap.registerPlugin(ScrollTrigger)

/**
 * Build sequence, in seconds on the scrubbed timeline:
 * ground, basement, frame (one storey after another, with slab edges), load path,
 * photograph revealed floor by floor, line work recedes, title block.
 * The storey step adapts to the building, so a tall tower builds at the same overall pace.
 * The set-out (centre lines and labels) fades in on load, outside the timeline.
 */
function timings(storeys: number) {
  const step = Math.min(0.85, Math.max(0.22, 4.2 / Math.max(1, storeys)))
  const frame = 2.3
  const load = frame + Math.max(0, storeys - 1) * step + 1.6
  const photo = load + 1.0
  const dim = photo + 1.5
  const title = dim + 0.5
  return { step, ground: 0, basement: 0.9, frame, load, photo, dim, title, total: title + 0.8 }
}

/** Final state for the photograph: hatching and lines recede so the photo reads. */
const FINAL_HATCH = 0.12
const FINAL_LINE = 0.34
const FINAL_SLAB = 0.22

/**
 * Drives the structural drawing inside `root`.
 * - Desktop (1024px and up): the timeline scrubs with the page through a short pin,
 *   with a gentle parallax between the copy and the sheet, so the page visibly moves.
 * - Below 1024px: the drawing itself pins under the header and the same timeline follows
 *   the finger directly, forwards and backwards.
 * - Reduced motion: no animation, the finished drawing is shown.
 * Solid lines use pathLength=1 and dash "1 1", so offset 1 is hidden and 0 is drawn.
 */
export function useDrawingTimeline(rootRef: RefObject<HTMLElement | null>, storeys: number) {
  useLayoutEffect(() => {
    const root = rootRef.current
    if (!root) return
    const T = timings(storeys)
    // Each slab grows to its own width, stored on the element.
    const slabWidth = (_: number, el: Element) => Number(el.getAttribute('data-w'))

    const q = <E extends Element>(sel: string) => Array.from(root.querySelectorAll<E>(sel))
    const grp = (name: string, kind: string) =>
      q<SVGElement>(`[data-group="${name}"][data-kind="${kind}"]`)
    const kind = (k: string) => q<SVGElement>(`[data-kind="${k}"]`)
    const labels = () => q<SVGGElement>('[data-label]')
    const solids = () => q<SVGPathElement>('[data-draw]')

    const ctx = gsap.context(() => {
      const mm = gsap.matchMedia()

      mm.add('(prefers-reduced-motion: reduce)', () => {
        const head = root.querySelector<SVGGElement>('.sd-head')
        if (head) gsap.set(head, { opacity: 0 })
        gsap.set(kind('hatch'), { opacity: FINAL_HATCH })
        gsap.set(kind('center'), { opacity: FINAL_LINE })
        gsap.set(kind('hidden'), { opacity: FINAL_LINE })
        gsap.set(kind('draw'), { opacity: FINAL_LINE })
        gsap.set(kind('rebar'), { opacity: 0.35 })
        gsap.set(kind('slab'), { opacity: FINAL_SLAB })
        gsap.set(labels(), { opacity: 1 })
      })

      const setup = (mode: 'desktop' | 'phone') => {
        const photo = root.querySelector<HTMLElement>('.sd-photo')
        const caption = root.querySelector<HTMLElement>('.sd-caption')
        const sheetTrack = root.querySelector<HTMLElement>('.sd-track')
        const sheet = root.querySelector<HTMLElement>('.sd-frame')
        const copy = root.querySelector<HTMLElement>('.hero-copy')
        const track = root.querySelector<HTMLElement>('.hero-track')
        const head = root.querySelector<SVGGElement>('.sd-head')

        // Starting state: everything hidden until the timeline draws it.
        gsap.set(solids(), { strokeDashoffset: 1 })
        gsap.set(kind('center'), { opacity: 0 })
        gsap.set(kind('hidden'), { opacity: 0 })
        gsap.set(kind('hatch'), { opacity: 0 })
        gsap.set(kind('rebar'), { opacity: 0 })
        gsap.set(kind('slab'), { attr: { width: 0 } })
        gsap.set(labels(), { opacity: 0 })
        if (photo) gsap.set(photo, { clipPath: 'inset(100% 0% 0% 0%)' })
        if (caption) gsap.set(caption, { opacity: 0, y: 10 })
        if (head) gsap.set(head, { opacity: 0 })

        // Plotter head: follows the end of the line being drawn.
        const moveHead = (targets: Element[]) => {
          if (!head) return
          let active: SVGPathElement | null = null
          let offset = 0
          for (const t of targets as SVGPathElement[]) {
            const o = Number(gsap.getProperty(t, 'strokeDashoffset'))
            if (o > 0.001 && o < 0.999) {
              active = t
              offset = o
              break
            }
          }
          if (!active) {
            head.style.opacity = '0'
            return
          }
          const drawn = (1 - offset) * active.getTotalLength()
          const p = active.getPointAtLength(drawn)
          head.setAttribute('transform', `translate(${p.x} ${p.y})`)
          head.style.opacity = '1'
        }

        // Draws solid lines on the timeline; the plotter head follows.
        const draw = (tl: gsap.core.Timeline, targets: Element[], at: number, dur: number, stagger = 0) => {
          tl.to(
            targets,
            {
              strokeDashoffset: 0,
              duration: dur,
              stagger,
              ease: 'power1.inOut',
              onUpdate: function (this: gsap.core.Tween) {
                moveHead(this.targets() as Element[])
              },
              onComplete: function (this: gsap.core.Tween) {
                moveHead(this.targets() as Element[])
              },
            },
            at,
          )
        }

        // Set-out intro: centre lines and grid labels fade in on load.
        gsap.to(kind('center'), { opacity: 1, duration: 1.2, stagger: 0.02, delay: 0.2 })
        gsap.to(labels(), { opacity: 1, duration: 0.8, stagger: 0.03, delay: 1.2 })

        const tl = gsap.timeline({ paused: true })

        // 1. Ground and soil.
        draw(tl, grp('ground', 'draw'), T.ground, 0.9)
        tl.to(grp('ground', 'hatch'), { opacity: 1, duration: 0.6 }, T.ground + 0.6)

        // 2. Basements: walls, raft, pads and columns, then slabs and rebar.
        draw(tl, grp('basement', 'draw'), T.basement, 1.0, 0.04)
        tl.to(grp('basement', 'hatch'), { opacity: 1, duration: 0.6 }, T.basement + 0.7)
        tl.to(grp('basement', 'slab'), { attr: { width: slabWidth }, duration: 0.9, stagger: 0.25 }, T.basement + 0.9)
        tl.to(grp('basement', 'rebar'), { opacity: 1, duration: 0.5, stagger: 0.01 }, T.basement + 1.4)

        // 3. Frame: each storey's columns rise, then its beams, slab edge and hatch.
        for (let k = 0; k < storeys; k++) {
          const t = T.frame + k * T.step
          draw(tl, grp(`col-${k}`, 'draw'), t, 0.6)
          tl.to(grp(`col-${k}`, 'hatch'), { opacity: 1, duration: 0.5 }, t + 0.4)
          draw(tl, grp(`beam-${k}`, 'draw'), t + 0.45, 0.5, 0.06)
          tl.to(grp(`beam-${k}`, 'hatch'), { opacity: 1, duration: 0.5 }, t + 0.7)
          tl.to(grp(`beam-${k}`, 'hidden'), { opacity: 1, duration: 0.4 }, t + 0.8)
          tl.to(grp(`slab-${k}`, 'slab'), { attr: { width: slabWidth }, duration: 0.7 }, t + 0.55)
        }

        // 4. Load path: the accent line travels from roof to raft.
        draw(tl, grp('load', 'accent'), T.load, 1.0, 0.25)

        // 5. Photograph appears floor by floor. The line work recedes around it.
        if (photo) {
          tl.fromTo(
            photo,
            { clipPath: 'inset(100% 0% 0% 0%)' },
            { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.5, ease: 'none' },
            T.photo,
          )
        }
        tl.to(kind('hatch'), { opacity: FINAL_HATCH, duration: 0.6 }, T.dim)
        tl.to(kind('draw'), { opacity: FINAL_LINE, duration: 0.6 }, T.dim)
        tl.to(kind('center'), { opacity: FINAL_LINE, duration: 0.6, overwrite: 'auto' }, T.dim)
        tl.to(kind('hidden'), { opacity: FINAL_LINE, duration: 0.6 }, T.dim)
        tl.to(kind('rebar'), { opacity: 0.35, duration: 0.6 }, T.dim)
        tl.to(kind('slab'), { opacity: FINAL_SLAB, duration: 0.6 }, T.dim)

        // 6. Title block.
        if (caption) {
          tl.fromTo(
            caption,
            { opacity: 0, y: 10 },
            { opacity: 1, y: 0, duration: 0.9, ease: 'power2.out' },
            T.title,
          )
        }

        if (mode === 'desktop') {
          // Parallax: the copy and the sheet move at different speeds, so scrolling reads.
          if (copy) tl.fromTo(copy, { y: 0 }, { y: -40, ease: 'none', duration: T.total }, 0)
          if (sheet) tl.fromTo(sheet, { y: 26 }, { y: -26, ease: 'none', duration: T.total }, 0)
          if (track) {
            ScrollTrigger.create({
              trigger: track,
              start: 'top top',
              end: 'bottom bottom',
              scrub: 0.2,
              animation: tl,
            })
          }
        } else if (sheetTrack) {
          // No smoothing here: the drawing stays locked to the finger.
          ScrollTrigger.create({
            trigger: sheetTrack,
            start: 'clamp(top 70%)',
            end: 'bottom bottom',
            scrub: true,
            animation: tl,
          })
        }
      }

      mm.add('(prefers-reduced-motion: no-preference) and (min-width: 1024px)', () => setup('desktop'))
      mm.add('(prefers-reduced-motion: no-preference) and (max-width: 1023px)', () => setup('phone'))
    }, root)

    return () => ctx.revert()
  }, [rootRef, storeys])
}

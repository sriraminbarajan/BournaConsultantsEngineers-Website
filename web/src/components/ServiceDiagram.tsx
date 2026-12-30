import { useLayoutEffect, useRef } from 'react'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

gsap.registerPlugin(ScrollTrigger)

export type DiagramKind = 'beam' | 'section' | 'plan' | 'tank'

type Props = {
  kind: DiagramKind
}

/**
 * Small line diagram for one service. Lines draw in when the diagram scrolls into view.
 * - beam: a simply supported beam under a load, with its deflected shape
 * - section: a reinforced concrete section with stirrups and bars
 * - plan: an architect's room plan gaining its structural columns
 * - tank: an overhead water tank on a staging, filling as it comes into view
 * Under reduced motion the finished diagram is shown.
 */
export function ServiceDiagram({ kind }: Props) {
  const ref = useRef<SVGSVGElement>(null)

  useLayoutEffect(() => {
    const svg = ref.current
    if (!svg) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    const ctx = gsap.context(() => {
      const draws = Array.from(svg.querySelectorAll<SVGPathElement>('[data-draw]'))
      const fades = Array.from(svg.querySelectorAll<SVGElement>('[data-fade]'))
      const water = svg.querySelector<SVGRectElement>('[data-water]')

      // Guard empty target lists: GSAP warns when given no elements.
      if (draws.length) gsap.set(draws, { strokeDashoffset: 1 })
      if (fades.length) gsap.set(fades, { opacity: 0 })
      if (water) gsap.set(water, { attr: { y: 52, height: 0 } })

      const tl = gsap.timeline({ paused: true, defaults: { ease: 'power2.inOut' } })
      if (draws.length) tl.to(draws, { strokeDashoffset: 0, duration: 1.1, stagger: 0.16 })
      if (fades.length) tl.to(fades, { opacity: 1, duration: 0.5, stagger: 0.05 }, '-=0.5')
      if (water) {
        tl.to(water, { attr: { y: 30, height: 22 }, duration: 1.4, ease: 'power1.inOut' }, '-=0.2')
      }

      ScrollTrigger.create({
        trigger: svg,
        start: 'top 85%',
        once: true,
        onEnter: () => tl.play(),
      })
    }, svg)

    return () => ctx.revert()
  }, [kind])

  return (
    <svg
      ref={ref}
      className={`service-diagram service-diagram-${kind}`}
      viewBox="0 0 160 96"
      aria-hidden="true"
      focusable="false"
    >
      {kind === 'beam' && (
        <>
          <path data-draw="" pathLength={1} strokeDasharray="1 1" d="M20 60 H140 V68 H20 Z" />
          <path data-draw="" pathLength={1} strokeDasharray="1 1" d="M20 68 L12 84 H28 Z" />
          <path data-draw="" pathLength={1} strokeDasharray="1 1" d="M140 68 L132 84 H148 Z" />
          <path data-draw="" pathLength={1} strokeDasharray="1 1" d="M6 88 H154" />
          <path
            data-draw=""
            pathLength={1}
            strokeDasharray="1 1"
            className="sd-svc-deflect"
            d="M20 60 Q80 74 140 60"
          />
          <path
            data-draw=""
            pathLength={1}
            strokeDasharray="1 1"
            className="sd-svc-load"
            d="M80 6 V46 M74 40 L80 48 L86 40"
          />
        </>
      )}

      {kind === 'section' && (
        <>
          <path data-draw="" pathLength={1} strokeDasharray="1 1" d="M30 14 H130 V82 H30 Z" />
          <path data-draw="" pathLength={1} strokeDasharray="1 1" d="M40 24 H120 V72 H40 Z" />
          {[
            [44, 28],
            [116, 28],
            [44, 68],
            [116, 68],
            [80, 28],
            [80, 68],
          ].map(([cx, cy]) => (
            <circle key={`${cx}-${cy}`} data-fade="" cx={cx} cy={cy} r={3.2} className="sd-svc-cell" />
          ))}
        </>
      )}

      {kind === 'plan' && (
        <>
          <path data-draw="" pathLength={1} strokeDasharray="1 1" d="M22 14 H138 V82 H22 Z" />
          <path className="sd-svc-center" d="M22 48 H138 M80 14 V82" />
          {[
            [22, 14],
            [138, 14],
            [22, 82],
            [138, 82],
            [80, 14],
            [80, 82],
            [22, 48],
            [138, 48],
          ].map(([cx, cy]) => (
            <rect key={`${cx}-${cy}`} data-fade="" x={cx - 4} y={cy - 4} width={8} height={8} className="sd-svc-cell" />
          ))}
        </>
      )}

      {kind === 'tank' && (
        <>
          <path data-draw="" pathLength={1} strokeDasharray="1 1" d="M52 20 V52 M108 20 V52" />
          <path data-draw="" pathLength={1} strokeDasharray="1 1" d="M52 20 A28 5 0 1 0 108 20 A28 5 0 1 0 52 20" />
          <path data-draw="" pathLength={1} strokeDasharray="1 1" d="M52 52 A28 5 0 0 0 108 52" />
          <rect data-water="" x={54} y={52} width={52} height={0} className="sd-svc-water" />
          <path data-draw="" pathLength={1} strokeDasharray="1 1" d="M60 52 L54 88 M100 52 L106 88 M80 52 V88" />
          <path data-draw="" pathLength={1} strokeDasharray="1 1" d="M36 88 H124" />
        </>
      )}
    </svg>
  )
}

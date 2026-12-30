import { useLayoutEffect, useMemo, useRef } from 'react'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { MODELS, type ModelKind, type Part, type Point } from './models'

gsap.registerPlugin(ScrollTrigger)

const COS = Math.cos(Math.PI / 6)
const project = ([x, y, z]: Point): [number, number] => [(x - z) * COS * 10, ((x + z) / 2 - y) * 10]
const path = (points: Point[], close = true) =>
  'M' + points.map((p) => project(p).map((v) => v.toFixed(1)).join(' ')).join('L') + (close ? 'Z' : '')

type Face = { d: string; side: 'top' | 'front' | 'right' | 'edge' }

/** The faces of a part that can be seen from the viewing corner. */
function faces({ x, y, z, w, h, d, sides }: Part): Face[] {
  const [x1, y1, z1] = [x + w, y + h, z + d]
  if (!sides) {
    return [
      { side: 'front', d: path([[x, y, z1], [x1, y, z1], [x1, y1, z1], [x, y1, z1]]) },
      { side: 'right', d: path([[x1, y, z1], [x1, y, z], [x1, y1, z], [x1, y1, z1]]) },
      { side: 'top', d: path([[x, y1, z], [x1, y1, z], [x1, y1, z1], [x, y1, z1]]) },
    ]
  }
  const ring = Array.from({ length: sides }, (_, i) => {
    const a = ((i + 0.5) / sides) * Math.PI * 2
    return [x + w / 2 + (Math.cos(a) * w) / 2, z + d / 2 + (Math.sin(a) * d) / 2]
  })
  const out: Face[] = []
  const seen: number[][] = []
  ring.forEach(([ax, az], i) => {
    const [bx, bz] = ring[(i + 1) % sides]
    const a = ((i + 1) / sides) * Math.PI * 2
    const [nx, nz] = [Math.cos(a), Math.sin(a)]
    if (nx + nz <= 0) return
    seen.push([ax, az], [bx, bz])
    out.push({ side: nz > nx ? 'front' : 'right', d: path([[ax, y, az], [bx, y, bz], [bx, y1, bz], [ax, y1, az]]) })
  })
  // Facets carry no outlines, so the drum's two sides and lower rim are drawn once.
  const across = ([px, pz]: number[]) => px - pz
  const rim = seen.sort((a, b) => across(a) - across(b))
  const post = ([px, pz]: number[]) => path([[px, y, pz], [px, y1, pz]], false)
  out.push({ side: 'edge', d: post(rim[0]) + post(rim[rim.length - 1]) })
  out.push({ side: 'edge', d: path(rim.map(([px, pz]) => [px, y, pz] as Point), false) })
  out.push({ side: 'top', d: path(ring.map(([px, pz]) => [px, y1, pz] as Point)) })
  return out
}

const EPS = 0.001
const behind = (a: Part, b: Part) =>
  a.x + a.w <= b.x + EPS || a.y + a.h <= b.y + EPS || a.z + a.d <= b.z + EPS

/**
 * Back-to-front order. Two boxes that are each "behind" the other on different
 * axes cannot overlap on screen, so only one-way pairs constrain the order.
 */
function sort(parts: Part[]) {
  const after = parts.map(() => [] as number[])
  const waiting = parts.map(() => 0)
  parts.forEach((a, i) =>
    parts.forEach((b, j) => {
      if (i !== j && behind(a, b) && !behind(b, a)) {
        after[i].push(j)
        waiting[j]++
      }
    }),
  )
  const queue = waiting.flatMap((n, i) => (n ? [] : [i]))
  for (let q = 0; q < queue.length; q++) {
    for (const j of after[queue[q]]) if (--waiting[j] === 0) queue.push(j)
  }
  return queue.map((i) => parts[i])
}

function build(kind: ModelKind) {
  const parts = sort(MODELS[kind]())
  const floor = Math.min(...parts.map((p) => p.y))
  const span = (lo: (p: Part) => number, hi: (p: Part) => number) =>
    [Math.min(...parts.map(lo)) - 1.3, Math.max(...parts.map(hi)) + 1.3] as const
  const [x0, x1] = span((p) => p.x, (p) => p.x + p.w)
  const [z0, z1] = span((p) => p.z, (p) => p.z + p.d)
  const ground = path([[x0, floor, z0], [x1, floor, z0], [x1, floor, z1], [x0, floor, z1]])

  const corners = parts.flatMap((p) =>
    [0, 1, 2, 3, 4, 5, 6, 7].map((n) =>
      project([p.x + (n & 1 ? p.w : 0), p.y + (n & 2 ? p.h : 0), p.z + (n & 4 ? p.d : 0)]),
    ),
  )
  corners.push(...([[x0, floor, z0], [x1, floor, z0], [x1, floor, z1], [x0, floor, z1]] as Point[]).map(project))
  const xs = corners.map((c) => c[0])
  const ys = corners.map((c) => c[1])
  const pad = 2
  const viewBox = [
    Math.min(...xs) - pad,
    Math.min(...ys) - pad,
    Math.max(...xs) - Math.min(...xs) + pad * 2,
    Math.max(...ys) - Math.min(...ys) + pad * 2,
  ].join(' ')
  return { parts, ground, viewBox }
}

/** A service drawn as a small model. It stacks up from the ground when first seen. */
export function ServiceModel({ kind }: { kind: ModelKind }) {
  const ref = useRef<SVGSVGElement>(null)
  const model = useMemo(() => build(kind), [kind])

  useLayoutEffect(() => {
    const svg = ref.current
    if (!svg) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const ctx = gsap.context(() => {
      const bottomUp = Array.from(svg.querySelectorAll<SVGGElement>('[data-level]')).sort(
        (a, b) => Number(a.dataset.level) - Number(b.dataset.level),
      )
      gsap.from(bottomUp, {
        y: -16,
        opacity: 0,
        duration: 0.55,
        ease: 'power3.out',
        stagger: { amount: 1.2 },
        scrollTrigger: { trigger: svg, start: 'top 80%', once: true },
      })
    }, svg)
    return () => ctx.revert()
  }, [model])

  return (
    <svg ref={ref} className="iso" viewBox={model.viewBox} aria-hidden="true" focusable="false">
      <path className="iso-ground" d={model.ground} />
      {model.parts.map((part, i) => (
        <g key={i} data-level={part.y} className={`iso-${part.tone}${part.sides ? ' iso-round' : ''}`}>
          {faces(part).map((face, k) => (
            <path key={k} className={`iso-${face.side}`} d={face.d} />
          ))}
          {part.inlays?.map((points, k) => <path key={k} className="iso-inlay" d={path(points)} />)}
          {part.lines?.map((points, k) => <path key={k} className="iso-line" d={path(points, false)} />)}
        </g>
      ))}
    </svg>
  )
}

/**
 * Small isometric models for the services, built from boxes like the hero model.
 * x runs down to the right, z down to the left, y up.
 */
export type Tone = 'sheet' | 'concrete' | 'frame' | 'glass'
export type Point = [number, number, number]

export type Part = {
  x: number
  y: number
  z: number
  w: number
  h: number
  d: number
  tone: Tone
  /** More than four sides makes an upright prism that fills the same box. */
  sides?: number
  /** Linework drawn on the part's surfaces. */
  lines?: Point[][]
  /** Flat panels on the part's surfaces, such as windows. */
  inlays?: Point[][]
}

export type ModelKind = 'frame' | 'plan' | 'collaboration' | 'tank'

const box = (x: number, y: number, z: number, w: number, h: number, d: number, tone: Tone): Part => ({
  x, y, z, w, h, d, tone,
})

const COLUMN = 0.55
const BEAM = 0.45
const SLAB = 0.18

/** Footing pad and pedestal under a column centred on (x, z). */
const footing = (x: number, z: number) => [
  box(x - 0.95, -0.95, z - 0.95, 1.9, 0.5, 1.9, 'concrete'),
  box(x - 0.48, -0.45, z - 0.48, 0.96, 0.45, 0.96, 'concrete'),
]

/** One storey of columns and beams. Nothing overlaps, so the drawing order stays exact. */
function storey(xs: number[], zs: number[], y: number, height: number) {
  const parts: Part[] = []
  const c = COLUMN
  xs.forEach((x, i) =>
    zs.forEach((z, j) => {
      parts.push(box(x - c / 2, y, z - c / 2, c, height - BEAM, c, 'frame'))
      parts.push(box(x - c / 2, y + height - BEAM, z - c / 2, c, BEAM, c, 'frame'))
      if (i < xs.length - 1) parts.push(box(x + c / 2, y + height - BEAM, z - 0.17, xs[i + 1] - x - c, BEAM, 0.34, 'frame'))
      if (j < zs.length - 1) parts.push(box(x - 0.17, y + height - BEAM, z + c / 2, 0.34, BEAM, zs[j + 1] - z - c, 'frame'))
    }),
  )
  return parts
}

function frame() {
  const [xs, zs, h] = [[0, 4, 8], [0, 4], 2.6]
  const parts = xs.flatMap((x) => zs.flatMap((z) => footing(x, z)))
  for (let k = 0; k < 3; k++) {
    const y = k * (h + SLAB)
    parts.push(...storey(xs, zs, y, h))
    if (k < 2) parts.push(box(-0.45, y + h, -0.45, 8.9, SLAB, 4.9, 'sheet'))
  }
  return parts
}

const circle = (cx: number, y: number, cz: number, r: number): Point[] =>
  Array.from({ length: 25 }, (_, i) => {
    const a = (i / 24) * Math.PI * 2
    return [cx + Math.cos(a) * r, y, cz + Math.sin(a) * r]
  })

const outline = (x0: number, z0: number, x1: number, z1: number, y: number): Point[] => [
  [x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], [x0, y, z0],
]

/** A drawing set: floor plan with grid lines, title block and the certifying seal. */
function plan() {
  const top = 0.52
  const [xs, zs] = [[2.2, 5.2, 8.2], [2.2, 4.6, 7]]
  const lines: Point[][] = [outline(0.35, 0.35, 12.45, 8.95, top)]
  for (const x of xs) lines.push([[x, top, 1.35], [x, top, 7.9]], circle(x, top, 1, 0.34))
  for (const z of zs) lines.push([[1.35, top, z], [9.1, top, z]], circle(1, top, z, 0.34))
  lines.push(outline(1.95, 1.95, 8.45, 7.25, top), outline(5.45, 2.45, 7.2, 4.35, top))
  lines.push([[5.45, top, 2.45], [7.2, top, 4.35]], [[7.2, top, 2.45], [5.45, top, 4.35]])
  lines.push(outline(9.7, 0.7, 12.1, 3.6, top))
  for (const z of [1.3, 1.9, 2.5]) lines.push([[9.95, top, z], [11.85, top, z]])
  lines.push(circle(10.9, top, 6.9, 1.15), circle(10.9, top, 6.9, 0.82))
  lines.push([[10.45, top, 6.95], [10.8, top, 7.3], [11.45, top, 6.45]])

  const sheets = [
    box(0.7, 0, 0.5, 12.8, 0.12, 9.3, 'sheet'),
    box(0.35, 0.2, 0.25, 12.8, 0.12, 9.3, 'sheet'),
    { ...box(0, 0.4, 0, 12.8, 0.12, 9.3, 'sheet'), lines },
  ]
  const columns = xs.flatMap((x) => zs.map((z) => box(x - 0.25, top, z - 0.25, 0.5, 0.55, 0.5, 'frame')))
  return [...sheets, ...columns]
}

/** The architect's walls going onto the engineer's frame. */
function collaboration() {
  const [bay, h] = [3.6, 2.8]
  const xs = [0, bay, bay * 2, bay * 3]
  const zs = [0, bay]
  const front = bay + COLUMN / 2
  const parts = xs.flatMap((x) => zs.flatMap((z) => footing(x, z)))

  const wall = (i: number, k: number, out: number): Part => {
    const x = xs[i] + 0.04
    const y = k * (h + SLAB) + 0.04
    const z = front + 0.04 + out
    const face = z + 0.24
    const pane = (a: number, b: number): Point[] => [
      [x + a, y + 0.8, face], [x + b, y + 0.8, face], [x + b, y + 2.3, face], [x + a, y + 2.3, face],
    ]
    return { ...box(x, y, z, bay - 0.08, h + SLAB - 0.08, 0.24, 'sheet'), inlays: [pane(0.45, 1.55), pane(1.95, 3.05)] }
  }

  for (let k = 0; k < 2; k++) {
    const y = k * (h + SLAB)
    parts.push(...storey(xs, zs, y, h))
    parts.push(box(-COLUMN / 2, y + h, -COLUMN / 2, bay * 3 + COLUMN, SLAB, bay + COLUMN, 'sheet'))
  }
  parts.push(wall(0, 0, 0), wall(0, 1, 0), wall(1, 0, 0), wall(1, 1, 2.6))
  return parts
}

/** An overhead water tank on its staging. */
function tank() {
  const [xs, zs, h] = [[0, 5.6], [0, 5.6], 3.4]
  const parts = xs.flatMap((x) => zs.flatMap((z) => footing(x, z)))
  for (let k = 0; k < 2; k++) parts.push(...storey(xs, zs, k * h, h))
  const deck = 2 * h
  parts.push(box(2.55, -0.45, 2.55, 0.5, deck + 0.45, 0.5, 'concrete'))
  const drum = (r: number, y: number, height: number): Part => ({
    ...box(2.8 - r, y, 2.8 - r, r * 2, height, r * 2, 'sheet'),
    sides: 16,
  })
  parts.push(drum(4.5, deck, 0.35), drum(4.15, deck + 0.35, 3.3), drum(4.45, deck + 3.65, 0.3), drum(1, deck + 3.95, 0.55))
  return parts
}

export const MODELS: Record<ModelKind, () => Part[]> = { frame, plan, collaboration, tank }

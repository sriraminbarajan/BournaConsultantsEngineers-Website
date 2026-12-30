// Geometry for the structural drawing, in CAD-style conventions.
//
// Each building has a preset: its photograph, column grid, floor levels, basement and
// footprint. Values share one drawing space per building; `view` is the part of it shown,
// and the photo is cropped to that same width. The photo fills the top of the viewBox. The drawing continues below it into the
// ground line, basement and foundation. Everything is illustrative and not to scale.
// No dimensions are stated.
//
// Line conventions used:
//   draw    solid object line (outline of a column, beam, wall or pad)
//   accent  load path
//   center  centre line / grid axis (dash-dot)
//   hidden  hidden line (dashed)
//   hatch   cut material (concrete diagonal hatch or soil stipple)
//   slab    solid slab edge band
//   rebar   reinforcement shown as dots in a cut

/** A floor line. Labelled lines show a datum; unlabelled lines are set-out only. */
export type Level = { y: number; text?: string }

export type Building = {
  /** Photograph under the drawing, relative to public/. */
  photo: string
  /** Photograph height in drawing units. */
  photoH: number
  /** Visible x range: left edge and width. The photo file covers exactly this width. */
  view: [number, number]
  /** Depth from the ground line to the raft. */
  raftDepth: number
  /** x of the level markers. */
  datumX: number
  /** Index into `levels` of the roof over each bay, for a stepped roofline. Default: full height. */
  bayTops?: number[]
  /** Column grid lines, left to right. Columns are lettered A, B, C ... */
  cols: number[]
  /** Floor lines bottom to top. The first is ground level; the rest are storeys and the roof. */
  levels: Level[]
  /** Basement slab lines below ground, top to bottom. */
  basement: { y: number; text: string }[]
  /** Left and right edge of the basement walls. */
  footprint: [number, number]
  /** Beam depth, column half-width and slab thickness, in viewBox units. */
  beamD: number
  colHalf: number
  slabT: number
}

/** Green Valley: IT building, Teynampet. Seven lines over four storeys. */
const GREEN_VALLEY: Building = {
  photo: 'projects/green-valley-teynampet.webp',
  photoH: 594,
  view: [0, 1024],
  raftDepth: 194,
  datumX: 936,
  cols: [155, 215, 390, 563, 680, 850],
  levels: [
    { y: 548, text: 'GL' },
    { y: 470, text: 'G' },
    { y: 380, text: '1' },
    { y: 292, text: '2' },
    { y: 205, text: '3' },
    { y: 120, text: '4' },
    { y: 40, text: 'Parapet' },
  ],
  basement: [
    { y: 608, text: 'B1' },
    { y: 668, text: 'B2' },
  ],
  footprint: [116, 912],
  beamD: 14,
  colHalf: 11,
  slabT: 4,
}

/**
 * Blue Jewel: residential tower, Muttukadu. The photo is cropped to the tower alone,
 * without the road or neighbouring buildings. The frame steps with the visible roofline. Floor lines are spaced to the balconies.
 */
const BLUE_JEWEL: Building = {
  photo: 'projects/blue-jewel-hero.webp',
  photoH: 595.7,
  view: [248, 536],
  raftDepth: 104,
  datumX: 737,
  bayTops: [11, 12, 14, 16, 16],
  cols: [276, 326, 412, 505, 645, 712],
  levels: [
    { y: 548, text: 'GL' },
    { y: 492, text: '1' },
    { y: 464, text: '2' },
    { y: 436, text: '3' },
    { y: 408, text: '4' },
    { y: 380, text: '5' },
    { y: 352, text: '6' },
    { y: 324, text: '7' },
    { y: 296, text: '8' },
    { y: 268, text: '9' },
    { y: 240, text: '10' },
    { y: 212, text: '11' },
    { y: 184, text: '12' },
    { y: 156, text: '13' },
    { y: 128, text: '14' },
    { y: 100, text: '15' },
    { y: 72, text: 'Roof' },
  ],
  basement: [{ y: 608, text: 'B' }],
  footprint: [258, 730],
  beamD: 8,
  colHalf: 6,
  slabT: 3,
}

/** Which building the hero draws, by project id. */
export const BUILDINGS: Record<string, Building> = {
  'green-valley-teynampet': GREEN_VALLEY,
  'blue-jewel': BLUE_JEWEL,
}

export type Shape =
  | { type: 'draw'; d: string; group: string }
  | { type: 'accent'; d: string; group: string }
  | { type: 'center'; d: string; group: string }
  | { type: 'hidden'; d: string; group: string }
  | { type: 'hatch'; x: number; y: number; w: number; h: number; pattern: 'concrete' | 'soil'; group: string }
  | { type: 'slab'; x: number; y: number; w: number; h: number; group: string }
  | { type: 'rebar'; cx: number; cy: number; group: string }

const rect = (x: number, y: number, w: number, h: number) => `M${x} ${y} H${x + w} V${y + h} H${x} Z`
const hline = (y: number, x1: number, x2: number) => `M${x1} ${y} H${x2}`
const vline = (x: number, y1: number, y2: number) => `M${x} ${y1} V${y2}`

/** Column outline open at the bottom, so the slab below closes it. */
const columnOutline = (x: number, bottom: number, top: number, half: number) =>
  `M${x - half} ${bottom} V${top} H${x + half} V${bottom}`

export type Datum = { y: number; text: string }

export type Drawing = {
  shapes: Shape[]
  cols: number[]
  colLabels: string[]
  datums: Datum[]
  /** Centre height of the grid bubbles, and total height of the sheet. */
  bubbleY: number
  viewH: number
}

const RAFT_T = 14
const PAD_T = 14

/** Every line, fill and marker of the drawing, in the order the timeline builds them. */
export function buildDrawing(b: Building): Drawing {
  const shapes: Shape[] = []
  const { cols, beamD, colHalf: half, slabT } = b
  const G = b.levels[0].y
  const raft = G + b.raftDepth
  const raftBottom = raft + RAFT_T
  const padBottom = raftBottom + PAD_T
  const [fl, fr] = b.footprint
  const [viewX, viewW] = b.view
  const soilL = Math.max(viewX, fl - 56)
  const soilR = Math.min(viewX + viewW, fr + 52)
  const slabL = fl + 12
  const slabW = fr - fl - 24
  const storeys = b.levels.length - 1
  const colLabels = cols.map((_, i) => String.fromCharCode(65 + i))
  const bays = cols.slice(0, -1).map((x, i) => [x, cols[i + 1]] as const)
  const minGap = Math.min(...bays.map(([a, c]) => c - a))
  const padHalf = Math.min(26, (minGap - 8) / 2)
  const gridL = Math.max(soilL, cols[0] - 60)
  const gridR = Math.min(b.datumX - 4, cols[cols.length - 1] + 60)
  // Highest level reached by each bay, and by each column (the taller of its two bays).
  const bayTops = bays.map((_, i) => b.bayTops?.[i] ?? storeys)
  const colTops = cols.map((_, i) => Math.max(bayTops[i - 1] ?? 0, bayTops[i] ?? 0))

  // 1. Set out: centre lines for the column grid and the floors.
  cols.forEach((x) => shapes.push({ type: 'center', d: vline(x, 24, padBottom - 6), group: 'grid' }))
  b.levels.forEach((l) => shapes.push({ type: 'center', d: hline(l.y, gridL, gridR), group: 'grid' }))

  // 2. Ground: ground line with soil stipple beside the basement walls.
  shapes.push({ type: 'draw', d: hline(G, soilL, soilR), group: 'ground' })
  shapes.push({ type: 'hatch', x: soilL, y: G, w: fl - soilL, h: padBottom - G, pattern: 'soil', group: 'ground' })
  shapes.push({ type: 'hatch', x: fr, y: G, w: soilR - fr, h: padBottom - G, pattern: 'soil', group: 'ground' })

  // 3. Basement: retaining walls, slabs, raft and pads, with rebar.
  shapes.push({ type: 'draw', d: rect(fl, G, slabL - fl, raft - G), group: 'basement' })
  shapes.push({ type: 'draw', d: rect(slabL + slabW, G, fr - slabL - slabW, raft - G), group: 'basement' })
  shapes.push({ type: 'hatch', x: fl, y: G, w: slabL - fl, h: raft - G, pattern: 'concrete', group: 'basement' })
  shapes.push({ type: 'hatch', x: slabL + slabW, y: G, w: fr - slabL - slabW, h: raft - G, pattern: 'concrete', group: 'basement' })
  b.basement.forEach((s) => shapes.push({ type: 'slab', x: slabL, y: s.y - slabT / 2, w: slabW, h: slabT, group: 'basement' }))
  shapes.push({ type: 'draw', d: rect(fl, raft, fr - fl, RAFT_T), group: 'basement' })
  shapes.push({ type: 'hatch', x: fl, y: raft, w: fr - fl, h: RAFT_T, pattern: 'concrete', group: 'basement' })
  for (let x = slabL + 10; x <= slabL + slabW - 10; x += 22) {
    shapes.push({ type: 'rebar', cx: x, cy: raft + 7, group: 'basement' })
  }

  cols.forEach((x) => {
    // Basement column from ground level down to the raft.
    shapes.push({ type: 'draw', d: `M${x - half} ${G} V${raft} H${x + half} V${G}`, group: 'basement' })
    shapes.push({ type: 'hatch', x: x - half, y: G, w: 2 * half, h: raft - G, pattern: 'concrete', group: 'basement' })
    // Pad footing under each column, with three rebar dots.
    shapes.push({ type: 'draw', d: rect(x - padHalf, raftBottom, 2 * padHalf, PAD_T), group: 'basement' })
    shapes.push({ type: 'hatch', x: x - padHalf, y: raftBottom, w: 2 * padHalf, h: PAD_T, pattern: 'concrete', group: 'basement' })
    ;[x - padHalf * 0.55, x, x + padHalf * 0.55].forEach((cx) =>
      shapes.push({ type: 'rebar', cx, cy: raftBottom + 7, group: 'basement' }),
    )
  })

  // 4. Frame: each storey's columns, then its beams and slab edge at the top level.
  for (let k = 0; k < storeys; k++) {
    const bottom = b.levels[k].y
    const top = b.levels[k + 1].y

    cols.forEach((x, i) => {
      if (colTops[i] <= k) return
      shapes.push({ type: 'draw', d: columnOutline(x, bottom, top, half), group: `col-${k}` })
      shapes.push({ type: 'hatch', x: x - half, y: top, w: 2 * half, h: bottom - top, pattern: 'concrete', group: `col-${k}` })
    })

    bays.forEach(([a, c], i) => {
      if (bayTops[i] <= k) return
      const x = a + half
      const w = c - a - 2 * half
      shapes.push({ type: 'draw', d: rect(x, top, w, beamD), group: `beam-${k}` })
      shapes.push({ type: 'hatch', x, y: top, w, h: beamD, pattern: 'concrete', group: `beam-${k}` })
      // Hidden line inside the beam: the bottom bar, shown dashed.
      const inset = Math.min(6, w / 4)
      shapes.push({ type: 'hidden', d: hline(top + beamD / 2, x + inset, x + w - inset), group: `beam-${k}` })
    })

    // The slab spans the bays that reach this level.
    const first = bayTops.findIndex((t) => t > k)
    const last = bayTops.length - 1 - [...bayTops].reverse().findIndex((t) => t > k)
    const x1 = first === 0 ? slabL : cols[first] - half
    const x2 = last === bays.length - 1 ? slabL + slabW : cols[last + 1] + half
    shapes.push({ type: 'slab', x: x1, y: top - slabT / 2, w: x2 - x1, h: slabT, group: `slab-${k}` })
  }

  // 5. Load path: roof load down the spine column to the raft, with tributary beams.
  const spineIndex = Math.floor(cols.length / 2) - 1
  const spine = cols[spineIndex]
  const left = cols[Math.floor(cols.length / 2) - 2]
  const right = cols[Math.floor(cols.length / 2)]
  shapes.push({ type: 'accent', d: vline(spine, b.levels[colTops[spineIndex]].y, raft), group: 'load' })
  shapes.push({ type: 'accent', d: hline(b.levels[Math.min(2, storeys - 1)].y, (left + spine) / 2, spine), group: 'load' })
  shapes.push({ type: 'accent', d: hline(b.levels[Math.min(4, storeys - 1)].y, spine, (spine + right) / 2), group: 'load' })

  const datums: Datum[] = [
    ...b.levels.filter((l) => l.text).map((l) => ({ y: l.y, text: l.text as string })),
    ...b.basement.map((s) => ({ y: s.y, text: s.text })),
    { y: raft, text: 'Fdn' },
  ]

  return { shapes, cols, colLabels, datums, bubbleY: padBottom + 12, viewH: padBottom + 30 }
}

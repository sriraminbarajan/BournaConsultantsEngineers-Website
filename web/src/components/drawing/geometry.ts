// Geometry for the structural drawing, in CAD-style conventions.
//
// Coordinates use the photograph's pixel space (1024 px wide). The photo fills the
// top 594 units of the viewBox. The drawing continues below it into the ground
// line, basements and foundation. Columns are placed on the visible corners of the
// building. Levels follow the four upper floors and the parapet. Everything is
// illustrative and not to scale. No dimensions are stated.
//
// Line conventions used:
//   draw    solid object line (outline of a column, beam, wall or pad)
//   accent  load path
//   center  centre line / grid axis (dash-dot)
//   hidden  hidden line (dashed)
//   hatch   cut material (concrete diagonal hatch or soil stipple)
//   slab    solid slab edge band
//   rebar   reinforcement shown as dots in a cut

export const VIEW_W = 1024
export const VIEW_H = 800
export const PHOTO_H = 594

/** Column grid lines, left to right (A to F). */
export const COLS = [155, 215, 390, 563, 680, 850] as const
export const COL_LABELS = ['A', 'B', 'C', 'D', 'E', 'F'] as const

const GROUND = 548
const B1 = 608
const B2 = 668
const RAFT = 742
const RAFT_BOTTOM = 756
const PAD_BOTTOM = 770

/** Upper level y-values, bottom to top: ground, G floor, floors 1-4, parapet. */
export const UPPER_LEVELS = [GROUND, 470, 380, 292, 205, 120, 40] as const

/** Half-width of a column in the elevation. */
const CW = 11
/** Depth of a beam below its level line. */
const BEAM_D = 14
/** Thickness of a slab edge band, centred on its level. */
const SLAB_T = 4
/** Width of the slab bands and the outer edges of the basement. */
const SLAB_L = 128
const SLAB_W = 772
const WALL_L = 116
const WALL_R = 912

export const LEVEL_LABELS: ReadonlyArray<{ y: number; text: string }> = [
  { y: 40, text: 'Parapet' },
  { y: 120, text: '4' },
  { y: 205, text: '3' },
  { y: 292, text: '2' },
  { y: 380, text: '1' },
  { y: 470, text: 'G' },
  { y: GROUND, text: 'GL' },
  { y: B1, text: 'B1' },
  { y: B2, text: 'B2' },
  { y: RAFT, text: 'Fdn' },
]

export type Shape =
  | { type: 'draw'; d: string; group: string }
  | { type: 'accent'; d: string; group: string }
  | { type: 'center'; d: string; group: string }
  | { type: 'hidden'; d: string; group: string }
  | { type: 'hatch'; x: number; y: number; w: number; h: number; pattern: 'concrete' | 'soil'; group: string }
  | { type: 'slab'; x: number; y: number; group: string }
  | { type: 'rebar'; cx: number; cy: number; group: string }

const rect = (x: number, y: number, w: number, h: number) => `M${x} ${y} H${x + w} V${y + h} H${x} Z`
const hline = (y: number, x1: number, x2: number) => `M${x1} ${y} H${x2}`
const vline = (x: number, y1: number, y2: number) => `M${x} ${y1} V${y2}`

/** Column outline open at the bottom, so the slab below closes it. */
const columnOutline = (x: number, bottom: number, top: number) =>
  `M${x - CW} ${bottom} V${top} H${x + CW} V${bottom}`

const BAYS = COLS.slice(0, -1).map((x, i) => [x, COLS[i + 1]] as const)

/** Every line, fill and marker of the drawing, in the order the timeline builds them. */
export function buildShapes(): Shape[] {
  const out: Shape[] = []

  // 1. Set out: centre lines for the column grid and the levels.
  COLS.forEach((x) => out.push({ type: 'center', d: vline(x, 24, 764), group: 'grid' }))
  UPPER_LEVELS.forEach((y) => out.push({ type: 'center', d: hline(y, 92, 930), group: 'grid' }))

  // 2. Ground: ground line with soil stipple beside the basement walls.
  out.push({ type: 'draw', d: hline(GROUND, 60, 964), group: 'ground' })
  out.push({ type: 'hatch', x: 60, y: GROUND, w: WALL_L - 60, h: PAD_BOTTOM - GROUND, pattern: 'soil', group: 'ground' })
  out.push({ type: 'hatch', x: WALL_R, y: GROUND, w: 964 - WALL_R, h: PAD_BOTTOM - GROUND, pattern: 'soil', group: 'ground' })

  // 3. Basement: retaining walls, slabs B1 and B2, raft and pads, with rebar.
  out.push({ type: 'draw', d: rect(WALL_L, GROUND, SLAB_L - WALL_L, RAFT - GROUND), group: 'basement' })
  out.push({ type: 'draw', d: rect(SLAB_L + SLAB_W, GROUND, WALL_R - SLAB_L - SLAB_W, RAFT - GROUND), group: 'basement' })
  out.push({ type: 'hatch', x: WALL_L, y: GROUND, w: SLAB_L - WALL_L, h: RAFT - GROUND, pattern: 'concrete', group: 'basement' })
  out.push({ type: 'hatch', x: SLAB_L + SLAB_W, y: GROUND, w: WALL_R - SLAB_L - SLAB_W, h: RAFT - GROUND, pattern: 'concrete', group: 'basement' })
  out.push({ type: 'slab', x: SLAB_L, y: B1 - SLAB_T / 2, group: 'basement' })
  out.push({ type: 'slab', x: SLAB_L, y: B2 - SLAB_T / 2, group: 'basement' })
  out.push({ type: 'draw', d: rect(WALL_L, RAFT, WALL_R - WALL_L, RAFT_BOTTOM - RAFT), group: 'basement' })
  out.push({ type: 'hatch', x: WALL_L, y: RAFT, w: WALL_R - WALL_L, h: RAFT_BOTTOM - RAFT, pattern: 'concrete', group: 'basement' })
  for (let x = SLAB_L + 10; x <= SLAB_L + SLAB_W - 10; x += 22) {
    out.push({ type: 'rebar', cx: x, cy: RAFT + 7, group: 'basement' })
  }

  COLS.forEach((x) => {
    // Basement column from ground level down to the raft.
    out.push({ type: 'draw', d: `M${x - CW} ${GROUND} V${RAFT} H${x + CW} V${GROUND}`, group: 'basement' })
    out.push({ type: 'hatch', x: x - CW, y: GROUND, w: 2 * CW, h: RAFT - GROUND, pattern: 'concrete', group: 'basement' })
    // Pad footing under each column, with three rebar dots.
    out.push({ type: 'draw', d: rect(x - 26, RAFT_BOTTOM, 52, PAD_BOTTOM - RAFT_BOTTOM), group: 'basement' })
    out.push({ type: 'hatch', x: x - 26, y: RAFT_BOTTOM, w: 52, h: PAD_BOTTOM - RAFT_BOTTOM, pattern: 'concrete', group: 'basement' })
    ;[x - 14, x, x + 14].forEach((cx) =>
      out.push({ type: 'rebar', cx, cy: RAFT_BOTTOM + 7, group: 'basement' }),
    )
  })

  // 4. Frame: each storey's columns, then its beams and slab edge at the top level.
  for (let k = 0; k < UPPER_LEVELS.length - 1; k++) {
    const bottom = UPPER_LEVELS[k]
    const top = UPPER_LEVELS[k + 1]

    COLS.forEach((x) => {
      out.push({ type: 'draw', d: columnOutline(x, bottom, top), group: `col-${k}` })
      out.push({ type: 'hatch', x: x - CW, y: top, w: 2 * CW, h: bottom - top, pattern: 'concrete', group: `col-${k}` })
    })

    BAYS.forEach(([a, b]) => {
      const x = a + CW
      const w = b - a - 2 * CW
      out.push({ type: 'draw', d: rect(x, top, w, BEAM_D), group: `beam-${k}` })
      out.push({ type: 'hatch', x, y: top, w, h: BEAM_D, pattern: 'concrete', group: `beam-${k}` })
      // Hidden line inside the beam: the bottom bar, shown dashed.
      out.push({ type: 'hidden', d: hline(top + BEAM_D / 2, x + 6, x + w - 6), group: `beam-${k}` })
    })

    out.push({ type: 'slab', x: SLAB_L, y: top - SLAB_T / 2, group: `slab-${k}` })
  }

  // 5. Load path: roof load down the spine column C to the raft, with tributary beams.
  out.push({ type: 'accent', d: vline(390, 40, RAFT), group: 'load' })
  out.push({ type: 'accent', d: hline(205, 472, 390), group: 'load' })
  out.push({ type: 'accent', d: hline(380, 302, 390), group: 'load' })

  return out
}

export const STOREY_COUNT = UPPER_LEVELS.length - 1
export const SLAB_WIDTH = SLAB_W

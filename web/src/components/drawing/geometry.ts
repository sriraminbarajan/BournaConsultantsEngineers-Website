// Geometry for the living structural drawing.
//
// Coordinates use the photograph's pixel space (1024 px wide). The photo fills
// the top 594 units of the viewBox; the drawing continues below it into the
// ground line, basements and footings. Columns are traced from the visible
// corners of the building. Levels are set to the four upper floors and the
// parapet. Everything is illustrative and not to scale.

export const VIEW_W = 1024
export const VIEW_H = 800
export const PHOTO_H = 594

/** Column grid lines, left to right (A to F). */
export const COLS = [155, 215, 390, 563, 680, 850] as const
export const COL_LABELS = ['A', 'B', 'C', 'D', 'E', 'F'] as const

const GROUND = 548
const B1 = 608
const B2 = 668
const FOOTING = 742

/** Upper level y-values, bottom to top: ground, G floor, floors 1-4, parapet. */
export const UPPER_LEVELS = [GROUND, 470, 380, 292, 205, 120, 40] as const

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
  { y: FOOTING, text: 'Fdn' },
]

export type MemberKind = 'grid' | 'member' | 'accent'

export type Member = {
  d: string
  group: string
  kind: MemberKind
}

const vline = (x: number, y1: number, y2: number) => `M${x} ${y1} V${y2}`
const hline = (y: number, x1: number, x2: number) => `M${x1} ${y} H${x2}`

const BAYS = COLS.slice(0, -1).map((x, i) => [x, COLS[i + 1]] as const)

/** Builds every line of the drawing, grouped in the order the timeline draws them. */
export function buildMembers(): Member[] {
  const out: Member[] = []

  // 1. Set out: column axes and level grid.
  COLS.forEach((x) => out.push({ d: vline(x, 24, 758), group: 'grid', kind: 'grid' }))
  UPPER_LEVELS.forEach((y) => out.push({ d: hline(y, 92, 942), group: 'grid', kind: 'grid' }))

  // 2. Below ground: ground line, hatch, basement walls, slabs and footings.
  out.push({ d: hline(GROUND, 60, 964), group: 'ground', kind: 'member' })
  let hatch = ''
  for (let x = 60; x < 964; x += 16) hatch += `M${x} ${GROUND} l12 12 `
  out.push({ d: hatch.trim(), group: 'ground', kind: 'member' })

  const basement: string[] = [
    vline(128, GROUND, FOOTING),
    vline(900, GROUND, FOOTING),
    hline(B1, 128, 900),
    hline(B2, 128, 900),
    hline(FOOTING, 128, 900),
  ]
  COLS.forEach((x) => {
    basement.push(vline(x, GROUND, B1), vline(x, B1, B2), vline(x, B2, FOOTING))
    basement.push(`M${x - 26} ${FOOTING} V${FOOTING + 12} H${x + 26} V${FOOTING}`)
  })
  out.push({ d: basement.join(' '), group: 'basement', kind: 'member' })

  // 3. Frame: each storey's columns, then the beams at its top level.
  for (let k = 0; k < UPPER_LEVELS.length - 1; k++) {
    const bottom = UPPER_LEVELS[k]
    const top = UPPER_LEVELS[k + 1]
    const cols = COLS.map((x) => vline(x, bottom, top)).join(' ')
    out.push({ d: cols, group: `col-${k}`, kind: 'member' })

    const beams = BAYS.flatMap(([a, b]) => [hline(top, a, b), hline(top + 7, a, b)]).join(' ')
    out.push({ d: beams, group: `beam-${k}`, kind: 'member' })
  }

  // 4. Load path: roof load down the spine column C to the footing, with tributary beams.
  out.push({ d: vline(390, 40, FOOTING), group: 'load', kind: 'accent' })
  out.push({ d: hline(205, 472, 390), group: 'load', kind: 'accent' })
  out.push({ d: hline(380, 302, 390), group: 'load', kind: 'accent' })

  return out
}

export const STOREY_COUNT = UPPER_LEVELS.length - 1

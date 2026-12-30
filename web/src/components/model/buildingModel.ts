import {
  BufferGeometry,
  CanvasTexture,
  Color,
  Float32BufferAttribute,
  Group,
  IcosahedronGeometry,
  LineBasicMaterial,
  LineDashedMaterial,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  PlaneGeometry,
  ShadowMaterial,
  SRGBColorSpace,
  type Material,
  type Object3D,
} from 'three'
import {
  CORES,
  CUT_STOREY,
  GRID_X,
  GRID_Z,
  LENGTH,
  STOREY,
  STOREYS,
  WIDTH,
  type Pose,
} from './pose'

const INK = 0x2a2e2b
const PLASTER = 0xfbf9f4
const SLAB = 0xf3f0e9
const GLASS = 0xb4beb8
const FRAME = 0x47806a
const CONCRETE = 0xe4dfd5
const STEEL = 0x4a4d49

/** Columns are slim along the building, so they stay inside the walls. */
const COLUMN = 0.75
const COLUMN_W = 0.45
const BEAM_W = 0.3
const BEAM_D = 0.5
const SLAB_T = 0.2

const LEFT_END = -LENGTH / 2
const RIGHT_END = LENGTH / 2
const FRONT_FACE = WIDTH / 2
const BACK_FACE = -WIDTH / 2
const LEFT = GRID_X[0]
const RIGHT = GRID_X[GRID_X.length - 1]
const BACK = GRID_Z[0]
const FRONT = GRID_Z[2]

/** Collects boxes into one solid mesh and one set of edge lines. */
class Batch {
  private pos: number[] = []
  private nor: number[] = []
  private idx: number[] = []
  private lin: number[] = []

  box(cx: number, cy: number, cz: number, sx: number, sy: number, sz: number, edges = true) {
    const x = sx / 2
    const y = sy / 2
    const z = sz / 2
    const faces: [number[], number[][]][] = [
      [[1, 0, 0], [[x, -y, z], [x, -y, -z], [x, y, -z], [x, y, z]]],
      [[-1, 0, 0], [[-x, -y, -z], [-x, -y, z], [-x, y, z], [-x, y, -z]]],
      [[0, 1, 0], [[-x, y, z], [x, y, z], [x, y, -z], [-x, y, -z]]],
      [[0, -1, 0], [[-x, -y, -z], [x, -y, -z], [x, -y, z], [-x, -y, z]]],
      [[0, 0, 1], [[-x, -y, z], [x, -y, z], [x, y, z], [-x, y, z]]],
      [[0, 0, -1], [[x, -y, -z], [-x, -y, -z], [-x, y, -z], [x, y, -z]]],
    ]
    for (const [n, corners] of faces) {
      const base = this.pos.length / 3
      for (const c of corners) {
        this.pos.push(cx + c[0], cy + c[1], cz + c[2])
        this.nor.push(n[0], n[1], n[2])
      }
      this.idx.push(base, base + 1, base + 2, base, base + 2, base + 3)
    }
    if (!edges) return this
    for (const a of [-1, 1]) {
      for (const b of [-1, 1]) {
        this.line([cx - x, cy + a * y, cz + b * z], [cx + x, cy + a * y, cz + b * z])
        this.line([cx + a * x, cy - y, cz + b * z], [cx + a * x, cy + y, cz + b * z])
        this.line([cx + a * x, cy + b * y, cz - z], [cx + a * x, cy + b * y, cz + z])
      }
    }
    return this
  }

  /** Upright round shaft from y0 up to y1. Its sides are outlined separately, see `shaftOutlines`. */
  shaft(cx: number, cz: number, r: number, y0: number, y1: number, sides = 16) {
    const base = this.pos.length / 3
    for (let k = 0; k <= sides; k++) {
      const a = (k / sides) * Math.PI * 2
      const [c, s] = [Math.cos(a), Math.sin(a)]
      this.pos.push(cx + c * r, y0, cz + s * r, cx + c * r, y1, cz + s * r)
      this.nor.push(c, 0, s, c, 0, s)
      if (k === sides) break
      const i = base + k * 2
      this.idx.push(i, i + 1, i + 3, i, i + 3, i + 2)
      const b = ((k + 1) / sides) * Math.PI * 2
      this.line([cx + c * r, y0, cz + s * r], [cx + Math.cos(b) * r, y0, cz + Math.sin(b) * r])
    }
    return this
  }

  line(a: number[], b: number[]) {
    this.lin.push(...a, ...b)
    return this
  }

  solid() {
    const g = new BufferGeometry()
    g.setAttribute('position', new Float32BufferAttribute(this.pos, 3))
    g.setAttribute('normal', new Float32BufferAttribute(this.nor, 3))
    g.setIndex(this.idx)
    return g
  }

  edges() {
    const g = new BufferGeometry()
    g.setAttribute('position', new Float32BufferAttribute(this.lin, 3))
    return g
  }
}

type Side = 'front' | 'back' | 'left' | 'right'

/**
 * Lets one facade be described flat (u along the wall, y up, `out` away from the building)
 * and placed on any side.
 */
class Wall {
  readonly solid = new Batch()
  readonly glass = new Batch()
  constructor(
    private side: Side,
    private plane: number,
  ) {}

  at(u: number, y: number, out: number): [number, number, number] {
    if (this.side === 'front') return [u, y, this.plane + out]
    if (this.side === 'back') return [u, y, this.plane - out]
    if (this.side === 'right') return [this.plane + out, y, u]
    return [this.plane - out, y, u]
  }

  /** Box from u0 to u1, y0 to y1, and `o0` to `o1` outwards. */
  add(u0: number, u1: number, y0: number, y1: number, o0: number, o1: number, edges = true, glass = false) {
    const [cx, cy, cz] = this.at((u0 + u1) / 2, (y0 + y1) / 2, (o0 + o1) / 2)
    const along = Math.abs(u1 - u0)
    const deep = Math.abs(o1 - o0)
    const turned = this.side === 'left' || this.side === 'right'
    ;(glass ? this.glass : this.solid).box(cx, cy, cz, turned ? deep : along, y1 - y0, turned ? along : deep, edges)
    return this
  }

  outline(u0: number, u1: number, y0: number, y1: number, out: number) {
    const p = [this.at(u0, y0, out), this.at(u1, y0, out), this.at(u1, y1, out), this.at(u0, y1, out)]
    p.forEach((a, i) => this.solid.line(a, p[(i + 1) % 4]))
    return this
  }
}

/** Distance from the near (right-hand) end of the building, as measured along the picture. */
const fromEnd = (u: number) => RIGHT_END - u

type Opening = { from: number; to: number; kind: 'french' | 'balcony' | 'recess' | 'window' }

/** Openings along the front of a typical floor. */
const OPENINGS: Opening[] = (
  [
    [2.6, 3.5, 'window'],
    [4.6, 6.2, 'window'],
    [7.4, 10.7, 'recess'],
    [12.4, 14.9, 'french'],
    [17, 19, 'french'],
    [24.75, 25.5, 'window'],
    [26.8, 28.2, 'window'],
    [29.3, 32.5, 'balcony'],
    [33.6, 35.8, 'french'],
    [38.1, 40.3, 'french'],
    [41.4, 43.7, 'recess'],
    [45.7, 48.5, 'french'],
    [50.9, 52.9, 'french'],
    [58.6, 59.2, 'window'],
    [60.2, 62, 'window'],
    [63.4, 67.8, 'balcony'],
    [69.05, 70.5, 'french'],
  ] as [number, number, Opening['kind']][]
).map(([a, b, kind]) => ({ from: fromEnd(b), to: fromEnd(a), kind }))

/** Lengths of the front with a projecting band at every floor. The plain strips between are the stair towers. */
const BANDS = [[2.1, 16.1], [24.4, 49.5], [58.3, 74]].map(([a, b]) => [fromEnd(b), fromEnd(a)])
const STRIPS = [[16.1, 24.4], [49.5, 58.3]].map(([a, b]) => [fromEnd(b), fromEnd(a)])

/** The long front: tall windows, balconies and small windows between projecting floor bands. */
function frontWall(w: Wall) {
  let from = LEFT_END
  const pier = (to: number) => {
    if (to - from > 0.01) w.add(from, to, 0, STOREY, -0.2, 0, false)
  }
  for (const { from: a, to: b, kind } of OPENINGS) {
    pier(a)
    from = b
    const [sill, head] = kind === 'window' ? [1.62, 2.66] : [0.1, 2.78]
    w.add(a, b, 0, sill, -0.2, 0, false)
    w.add(a, b, head, STOREY, -0.2, 0, false)
    w.outline(a, b, kind === 'window' ? sill : 0.6, head, 0)
    if (kind === 'window') {
      w.add(a, b, sill, head, -0.16, -0.1, false, true)
      continue
    }
    if (kind === 'french') {
      w.add(a, b, sill, head, -0.16, -0.1, false, true)
      const mid = (a + b) / 2
      w.add(mid - 0.05, mid + 0.05, sill, head, -0.1, -0.02)
      continue
    }
    // Set back behind the front, with a door in the back wall.
    w.add(a, b, 0.1, head, -1.5, -1.4, false)
    w.add(a, a + 0.08, 0.1, head, -1.4, -0.2, false)
    w.add(b - 0.08, b, 0.1, head, -1.4, -0.2, false)
    const door = b - (b - a) * 0.36
    w.add(door, b - 0.3, 0.1, 2.4, -1.4, -1.34, true, true)
    if (kind === 'balcony') {
      w.add(a, b, 0.6, 1.5, -0.1, -0.05, false, true)
      w.add(a, b, 1.5, 1.57, -0.12, -0.02)
    }
  }
  pier(RIGHT_END)
  for (const [a, b] of BANDS) w.add(a, b, -0.42, 0.6, -0.02, 0.26)
  for (const [a, b] of STRIPS) {
    for (const u of [a, b]) w.solid.line(w.at(u, 0, 0.01), w.at(u, STOREY, 0.01))
  }
  for (const u of [LEFT_END, RIGHT_END]) w.solid.line(w.at(u, 0, 0), w.at(u, STOREY, 0))
}

/** The short end: a balcony across the full width of every floor. */
function endWall(w: Wall) {
  const [a, b] = [BACK_FACE, FRONT_FACE]
  w.add(a, a + 0.45, 0, STOREY, -1.9, 0)
  w.add(a + 0.45, b - 0.2, 0, 1.1, -0.18, 0.04)
  w.add(a + 0.45, b - 0.2, 1.1, 2.02, -0.1, -0.05, false, true)
  w.add(a + 0.45, b - 0.2, 2.02, 2.09, -0.12, -0.02)
  w.add(a + 0.45, b - 0.2, 0, STOREY, -2, -1.9, false)
  for (const [p, q] of [[-4.2, -2.4], [-1.2, 1.2], [2, 5]]) w.add(p, q, 0.1, 2.5, -1.9, -1.84, true, true)
}

/** Plain wall with one window per bay. */
function punchedWall(w: Wall, lines: number[], a: number, b: number) {
  const [sill, head] = [1, 2.6]
  w.add(a, b, 0, sill, -0.2, 0, false)
  w.add(a, b, head, STOREY, -0.2, 0, false)
  w.outline(a, b, 0, STOREY, 0)
  let from = a
  for (let i = 0; i < lines.length - 1; i++) {
    const c = (lines[i] + lines[i + 1]) / 2
    w.add(from, c - 0.8, sill, head, -0.2, 0, false)
    w.add(c - 0.8, c + 0.8, sill, head, -0.16, -0.1, false, true)
    w.outline(c - 0.8, c + 0.8, sill, head, 0)
    from = c + 0.8
  }
  w.add(from, b, sill, head, -0.2, 0, false)
}

/** Stair towers, parapets and the open steel frame over the near end. Heights are above the roof slab. */
function roofTop() {
  const top = new Batch()
  const block = (u0: number, u1: number, y0: number, y1: number, z0: number, z1: number, edges = true) =>
    top.box(fromEnd((u0 + u1) / 2), STOREY + (y0 + y1) / 2, (z0 + z1) / 2, u1 - u0, y1 - y0, z1 - z0, edges)
  const HIGH = 6.6

  // Parapets
  block(0, 13, 0, 2.65, FRONT_FACE - 0.2, FRONT_FACE)
  block(0, 0.2, 0, 2.65, BACK_FACE, FRONT_FACE - 0.2)
  block(24.4, 49.5, 0, 0.6, FRONT_FACE - 0.2, FRONT_FACE + 0.2)
  block(58.3, 74, 0, 0.6, FRONT_FACE - 0.2, FRONT_FACE + 0.2)
  block(0.2, 74, 0, 1, BACK_FACE, BACK_FACE + 0.2)
  block(73.8, 74, 0, 0.6, BACK_FACE + 0.2, FRONT_FACE - 0.2)

  // Stair towers and the plant room
  block(13, 24.4, 0, HIGH, -2, FRONT_FACE)
  block(24.4, 37.1, 0, HIGH, -2, FRONT_FACE - 0.7)
  block(49.5, 58.3, 0, HIGH, FRONT_FACE - 1.4, FRONT_FACE)
  block(68, 73.6, 0, HIGH, 1.4, FRONT_FACE - 0.1)
  for (let k = 0; k < 8; k++) block(49.6, 58.2, 5.9, 6.2, 3.9 - k * 0.7, 4.05 - k * 0.7)

  // Steel frame
  const [zf, zb] = [FRONT_FACE - 0.1, BACK_FACE + 0.6]
  const posts = [2.2, 4.9, 7.6, 10.3, 12.9]
  for (const u of posts) {
    block(u - 0.09, u + 0.09, HIGH - 0.25, HIGH, zb, zf)
    for (const z of [zf, 0, zb]) block(u - 0.09, u + 0.09, 0, HIGH - 0.25, z - 0.09, z + 0.09)
  }
  for (let k = 0; k <= 4; k++) {
    const z = zf + ((zb - zf) * k) / 4
    block(2.2, 12.9, HIGH - 0.2, HIGH - 0.05, z - 0.07, z + 0.07)
  }
  for (const y of [3.6, 5]) {
    block(2.2, 12.9, y - 0.06, y + 0.06, zf - 0.06, zf + 0.06)
    block(2.14, 2.26, y - 0.06, y + 0.06, zb, zf)
  }
  return top
}

function buildWalls(storey: number): { side: Side | 'top'; solid: Batch; glass: Batch }[] {
  const front = new Wall('front', FRONT_FACE)
  const back = new Wall('back', BACK_FACE)
  const left = new Wall('left', LEFT_END)
  const right = new Wall('right', RIGHT_END)
  if (storey === 0) {
    // Open stilt level: only the stair lobbies and the panel at the near corner are walled.
    for (const [a, b] of STRIPS) {
      front.add(a, b, 0, STOREY, -0.2, 0)
      back.add(a, b, 0, STOREY, -0.2, 0)
    }
    front.add(fromEnd(2.1), RIGHT_END, 0, STOREY, -0.2, 0)
    right.add(FRONT_FACE - 1.4, FRONT_FACE - 0.2, 0, STOREY, -0.2, 0)
  } else {
    frontWall(front)
    punchedWall(back, GRID_X, LEFT_END, RIGHT_END)
    punchedWall(left, GRID_Z, BACK_FACE, FRONT_FACE)
    endWall(right)
  }
  const parts: { side: Side | 'top'; solid: Batch; glass: Batch }[] = [
    { side: 'front', solid: front.solid, glass: front.glass },
    { side: 'back', solid: back.solid, glass: back.glass },
    { side: 'left', solid: left.solid, glass: left.glass },
    { side: 'right', solid: right.solid, glass: right.glass },
  ]
  if (storey === STOREYS - 1) parts.push({ side: 'top', solid: roofTop(), glass: new Batch() })
  return parts
}

/** Grid lines that are walls of a lift and stair core rather than rows of columns. */
const isCoreLine = (i: number) => CORES.some((c) => i === c || i === c + 1)
const isCoreBay = (i: number) => CORES.includes(i)

/** Columns and the concrete cores around the lifts and stairs, for one storey. */
function buildColumns() {
  const b = new Batch()
  // Full storey height, so columns and cores run unbroken through every floor.
  const h = STOREY - 0.01
  GRID_X.forEach((x, i) => {
    if (!isCoreLine(i)) for (const z of GRID_Z) b.box(x, h / 2, z, COLUMN_W, h, COLUMN)
  })
  const [z0, z1] = [GRID_Z[0], GRID_Z[2]]
  for (const c of CORES) {
    const [x0, x1] = [GRID_X[c], GRID_X[c + 1]]
    const cx = (x0 + x1) / 2
    const w = x1 - x0 + 0.26
    for (const x of [x0, x1]) {
      // A corridor runs through the core.
      b.box(x, h / 2, (z0 - 1) / 2, 0.26, h, -1 - z0)
      b.box(x, h / 2, (z1 + 1) / 2, 0.26, h, z1 - 1)
    }
    b.box(cx, h / 2, z0, w, h, 0.26)
    b.box(cx, h / 2, -1.13, w - 0.52, h, 0.26)
    // The stair side has a tall window to the front.
    for (const s of [-1, 1]) b.box(cx + s * (w / 2 - 0.45), h / 2, z1, 0.9, h, 0.26)
    b.box(cx, h - 0.25, z1, w - 1.8, 0.5, 0.26)
  }
  return b
}

/** Beams run from column face to column face, directly under the slab. */
function buildBeams() {
  const b = new Batch()
  const y = STOREY - SLAB_T - BEAM_D / 2
  GRID_X.forEach((x, i) => {
    const next = GRID_X[i + 1]
    for (const z of GRID_Z) {
      if (next !== undefined && !isCoreBay(i)) b.box((x + next) / 2, y, z, next - x - COLUMN_W, BEAM_D, BEAM_W)
    }
    if (isCoreLine(i)) {
      // Over the corridor opening in the core wall.
      b.box(x, STOREY - SLAB_T - 0.3, 0, 0.26, 0.6, 2)
      return
    }
    for (let j = 0; j < 2; j++) {
      b.box(x, y, (GRID_Z[j] + GRID_Z[j + 1]) / 2, BEAM_W, BEAM_D, GRID_Z[j + 1] - GRID_Z[j] - COLUMN)
    }
  })
  return b
}

const buildSlab = () => new Batch().box(0, STOREY - SLAB_T / 2, 0, LENGTH - 0.5, SLAB_T, WIDTH - 0.5)

const PILE_R = 0.3
/** Piles stand three diameters apart. */
const PILE_GAP = PILE_R * 6
const CAP_TOP = -1.3
const CAP_BOTTOM = -2.4
const PILE_TOE = -14.4

/**
 * Bored piles under a cap at every column, one large piled cap under each core, and tie beams between them.
 * Only the front row turns see-through, so its steel is read against the solid piles behind.
 */
function buildFoundations() {
  const concrete = new Batch()
  const front = new Batch()
  const stubs = new Batch()
  const steel = new Batch()
  const piles: [number, number][] = []

  const mat = (cx: number, cz: number, size: number, y: number, step: number) => {
    const half = size / 2 - 0.12
    const n = Math.round((half * 2) / step)
    for (let k = 0; k <= n; k++) {
      const o = -half + (k * half * 2) / n
      steel.box(cx + o, y, cz, 0.045, 0.045, half * 2, false)
      steel.box(cx, y + 0.045, cz + o, half * 2, 0.045, 0.045, false)
    }
  }
  const columnCage = (cx: number, cz: number) => {
    const [ox, oz] = [COLUMN_W / 2 - 0.07, COLUMN / 2 - 0.07]
    const y0 = CAP_BOTTOM + 0.2
    for (const [dx, dz] of [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]]) {
      steel.box(cx + dx * ox, y0 / 2, cz + dz * oz, 0.05, -y0, 0.05, false)
    }
    for (let y = y0 + 0.2; y < -0.1; y += 0.24) {
      for (const s of [-1, 1]) {
        steel.box(cx, y, cz + s * oz, ox * 2, 0.025, 0.025, false)
        steel.box(cx + s * ox, y, cz, 0.025, 0.025, oz * 2, false)
      }
    }
  }
  /** Upright bars running up into the cap, wrapped in a spiral tie. */
  const pileCage = (cx: number, cz: number) => {
    const r = PILE_R - 0.08
    const y0 = PILE_TOE + 0.15
    const y1 = CAP_BOTTOM + 0.7
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2
      steel.box(cx + Math.cos(a) * r, (y0 + y1) / 2, cz + Math.sin(a) * r, 0.04, y1 - y0, 0.04, false)
    }
    const [turn, pitch] = [8, 0.4]
    const at = (k: number) => {
      const a = (k / turn) * Math.PI * 2
      return [cx + Math.cos(a) * r, y0 + (k / turn) * pitch, cz + Math.sin(a) * r]
    }
    const n = Math.floor(((CAP_BOTTOM - y0) / pitch) * turn)
    for (let k = 0; k < n; k++) steel.line(at(k), at(k + 1))
  }
  /** A cap over `nx` by `nz` piles. */
  const pileCap = (cx: number, cz: number, nx: number, nz: number, gap: number, shown = false) => {
    const size = (n: number) => (n - 1) * gap + PILE_R * 2 + 0.3
    const batch = shown ? front : concrete
    batch.box(cx, (CAP_TOP + CAP_BOTTOM) / 2, cz, size(nx), CAP_TOP - CAP_BOTTOM, size(nz))
    for (let i = 0; i < nx; i++) {
      for (let j = 0; j < nz; j++) {
        const x = cx + (i - (nx - 1) / 2) * gap
        const z = cz + (j - (nz - 1) / 2) * gap
        batch.shaft(x, z, PILE_R, PILE_TOE, CAP_BOTTOM)
        if (shown) pileCage(x, z)
        piles.push([x, z])
      }
    }
    return size(nx)
  }

  GRID_X.forEach((x, i) => {
    if (isCoreLine(i)) return
    for (const z of GRID_Z) {
      stubs.box(x, CAP_TOP / 2, z, COLUMN_W, -CAP_TOP, COLUMN)
      const shown = z === FRONT
      const size = pileCap(x, z, 2, 2, PILE_GAP, shown)
      if (!shown) continue
      columnCage(x, z)
      mat(x, z, size, CAP_BOTTOM + 0.14, 0.26)
    }
  })
  for (const c of CORES) {
    const [x0, x1] = [GRID_X[c], GRID_X[c + 1]]
    pileCap((x0 + x1) / 2, 0, 3, 6, 2)
    for (const x of [x0, x1]) stubs.box(x, CAP_TOP / 2, 0, 0.26, -CAP_TOP, FRONT - BACK)
  }

  GRID_X.forEach((x, i) => {
    const next = GRID_X[i + 1]
    for (const z of GRID_Z) {
      if (next !== undefined && !isCoreBay(i)) stubs.box((x + next) / 2, -0.35, z, next - x - COLUMN_W, 0.45, BEAM_W)
    }
    if (isCoreLine(i)) return
    for (let j = 0; j < 2; j++) {
      stubs.box(x, -0.35, (GRID_Z[j] + GRID_Z[j + 1]) / 2, BEAM_W, 0.45, GRID_Z[j + 1] - GRID_Z[j] - COLUMN)
    }
  })
  return { concrete, front, stubs, steel, piles }
}

/** The two side lines of each round pile. The shader keeps them on the outline as the camera turns. */
function shaftOutlines(piles: [number, number][], r: number, y0: number, y1: number) {
  const pos: number[] = []
  const side: number[] = []
  for (const [x, z] of piles) {
    for (const s of [-r, r]) {
      pos.push(x, y0, z, x, y1, z)
      side.push(s, s)
    }
  }
  const shape = new BufferGeometry()
  shape.setAttribute('position', new Float32BufferAttribute(pos, 3))
  shape.setAttribute('side', new Float32BufferAttribute(side, 1))
  const material = lineMaterial(0.85)
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float side;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vec2 toCamera = normalize(cameraPosition.xz - position.xz);
        transformed.xz += vec2(-toCamera.y, toCamera.x) * side;`,
      )
  }
  const lines = new LineSegments(shape, material)
  lines.frustumCulled = false
  return lines
}

/** Grid lines, hidden beam lines, stairs and lifts, drawn just above the slab. */
function buildPlanLines() {
  const beams = new Batch()
  const grid = new Batch()
  const detail = new Batch()
  const y = 0.03
  const over = 2
  for (const x of GRID_X) grid.line([x, y, BACK - over], [x, y, FRONT + over])
  for (const z of GRID_Z) grid.line([LEFT - over, y, z], [RIGHT + over, y, z])

  const o = BEAM_W / 2
  GRID_X.forEach((x, i) => {
    const next = GRID_X[i + 1]
    for (const s of [-o, o]) {
      for (const z of GRID_Z) {
        if (next !== undefined && !isCoreBay(i))
          beams.line([x + COLUMN_W / 2, y, z + s], [next - COLUMN_W / 2, y, z + s])
      }
      if (isCoreLine(i)) continue
      for (let j = 0; j < 2; j++)
        beams.line([x + s, y, GRID_Z[j] + COLUMN / 2], [x + s, y, GRID_Z[j + 1] - COLUMN / 2])
    }
  })

  for (const c of CORES) {
    const [x0, x1] = [GRID_X[c] + 0.13, GRID_X[c + 1] - 0.13]
    const mid = (x0 + x1) / 2
    // Two lifts at the back of the core, marked with the usual crosses.
    for (const [a, b] of [[x0 + 0.15, mid - 0.1], [mid + 0.1, x1 - 0.15]]) {
      const [f, g] = [-4.4, -1.6]
      detail.line([a, y, f], [b, y, g]).line([a, y, g], [b, y, f])
      detail.line([a, y, f], [b, y, f]).line([a, y, g], [b, y, g])
      detail.line([a, y, f], [a, y, g]).line([b, y, f], [b, y, g])
    }
    // Stair treads at the front, in two flights.
    for (let k = 0; k <= 9; k++) {
      const z = 1.4 + k * 0.28
      detail.line([x0 + 0.1, y, z], [mid - 0.08, y, z])
      detail.line([mid + 0.08, y, z], [x1 - 0.1, y, z])
    }
    detail.line([mid, y, 1.4], [mid, y, 3.92])
  }
  return { beams, grid, detail }
}

function bubble(text: string) {
  const size = 128
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')
  if (ctx) {
    ctx.strokeStyle = ctx.fillStyle = '#2a2e2b'
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.arc(size / 2, size / 2, size / 2 - 5, 0, Math.PI * 2)
    ctx.stroke()
    ctx.font = '600 62px Archivo, "Helvetica Neue", sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(text, size / 2, size / 2 + 4)
  }
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

const clamp = (v: number) => Math.min(1, Math.max(0, v))
const smooth = (v: number) => {
  const t = clamp(v)
  return t * t * (3 - 2 * t)
}
const settle = (v: number) => 1 - (1 - clamp(v)) ** 3

const solidMaterial = (color: number) =>
  new MeshLambertMaterial({
    color,
    transparent: true,
    // Pushes surfaces back a touch so the edge lines on them stay crisp.
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
  })
const lineMaterial = (opacity: number) => new LineBasicMaterial({ color: INK, transparent: true, opacity })

/** A mesh plus its edges, faded together. */
class Part {
  readonly group = new Group()
  private lineOpacity: number
  constructor(
    solid: BufferGeometry,
    edges: BufferGeometry | null,
    private material: MeshLambertMaterial,
    private lines: LineBasicMaterial | null,
    private shadow = true,
  ) {
    this.lineOpacity = lines?.opacity ?? 0
    const mesh = new Mesh(solid, material)
    mesh.castShadow = shadow
    mesh.receiveShadow = shadow
    this.group.add(mesh)
    if (edges && lines) this.group.add(new LineSegments(edges, lines))
  }
  fade(solid: number, line = solid) {
    this.material.opacity = solid
    this.material.depthWrite = solid > 0.6
    if (this.lines) this.lines.opacity = this.lineOpacity * line
    this.group.visible = solid > 0.004 || line > 0.004
    this.group.children[0].visible = solid > 0.004
    this.group.children[0].castShadow = this.shadow && solid > 0.5
  }
}

type StoreyParts = {
  group: Group
  upper: Group
  columns: Part
  beams: Part
  slab: Part
  walls: { side: Side | 'top'; parts: Part[]; group: Group }[]
}

export type Building = {
  root: Group
  /** Moves every layer to match the pose. `intro` runs from 0 to 1 while the building stacks up on load. */
  apply: (pose: Pose, intro: number) => void
  dispose: () => void
}

export function createBuilding(): Building {
  const root = new Group()

  // Storeys of the same kind share geometry; only their materials are separate, so each can fade alone.
  const [columnShape, beamShape, slabShape] = [buildColumns(), buildBeams(), buildSlab()].map(
    (b) => [b.solid(), b.edges()] as const,
  )
  type WallShape = { side: Side | 'top'; solid: BufferGeometry; edges: BufferGeometry; glass: BufferGeometry; hasGlass: boolean }
  const wallCache = new Map<string, WallShape[]>()
  const wallShapes = (i: number) => {
    const key = i === 0 ? 'stilt' : i === STOREYS - 1 ? 'roof' : 'typical'
    let found = wallCache.get(key)
    if (!found) {
      found = buildWalls(i)
        .map(({ side, solid, glass }) => {
          const g = glass.solid()
          return { side, solid: solid.solid(), edges: solid.edges(), glass: g, hasGlass: (g.index?.count ?? 0) > 0 }
        })
        .filter((s) => (s.solid.index?.count ?? 0) > 0)
      wallCache.set(key, found)
    }
    return found
  }

  const storeys: StoreyParts[] = Array.from({ length: STOREYS }, (_, i) => {
    const group = new Group()
    const upper = new Group()
    const columns = new Part(...columnShape, solidMaterial(FRAME), lineMaterial(0.9))
    const beams = new Part(...beamShape, solidMaterial(FRAME), lineMaterial(0.9))
    const slab = new Part(...slabShape, solidMaterial(SLAB), lineMaterial(0.9))
    upper.add(beams.group, slab.group)
    group.add(columns.group, upper)
    const walls = wallShapes(i).map((s) => {
      const wallGroup = new Group()
      const parts = [new Part(s.solid, s.edges, solidMaterial(PLASTER), lineMaterial(0.72))]
      if (s.hasGlass) parts.push(new Part(s.glass, null, solidMaterial(GLASS), null))
      parts.forEach((p) => wallGroup.add(p.group))
      group.add(wallGroup)
      return { side: s.side, parts, group: wallGroup }
    })
    root.add(group)
    return { group, upper, columns, beams, slab, walls }
  })

  // Foundations hang from ground level, so scaling them makes them grow downwards.
  const foundation = new Group()
  const f = buildFoundations()
  const concrete = new Part(f.concrete.solid(), f.concrete.edges(), solidMaterial(CONCRETE), lineMaterial(0.85))
  const front = new Part(f.front.solid(), f.front.edges(), solidMaterial(CONCRETE), lineMaterial(0.85))
  const stubs = new Part(f.stubs.solid(), f.stubs.edges(), solidMaterial(FRAME), lineMaterial(0.9))
  const steel = new Part(f.steel.solid(), f.steel.edges(), solidMaterial(STEEL), lineMaterial(0.6), false)
  // The see-through concrete is drawn last, over its steel and everything behind it.
  front.group.children.forEach((c) => (c.renderOrder = 1))
  foundation.add(steel.group, stubs.group, concrete.group, front.group, shaftOutlines(f.piles, PILE_R, PILE_TOE, CAP_BOTTOM))
  root.add(foundation)

  // Plan linework sits on the slab under the cut storey.
  const plan = new Group()
  const p = buildPlanLines()
  const gridMaterial = new LineDashedMaterial({ color: INK, transparent: true, dashSize: 0.9, gapSize: 0.22 })
  const beamMaterial = new LineDashedMaterial({ color: INK, transparent: true, dashSize: 0.28, gapSize: 0.16 })
  const detailMaterial = lineMaterial(1)
  for (const [batch, material] of [
    [p.grid, gridMaterial],
    [p.beams, beamMaterial],
    [p.detail, detailMaterial],
  ] as const) {
    const lines = new LineSegments(batch.edges(), material)
    lines.computeLineDistances()
    plan.add(lines)
  }
  const bubbles: Mesh<PlaneGeometry, MeshBasicMaterial>[] = []
  const bubbleShape = new PlaneGeometry(1.5, 1.5)
  const addBubble = (text: string, x: number, z: number) => {
    const material = new MeshBasicMaterial({ map: bubble(text), transparent: true, depthWrite: false })
    const mesh = new Mesh(bubbleShape, material)
    bubbles.push(mesh)
    mesh.rotation.x = -Math.PI / 2
    mesh.position.set(x, 0.03, z)
    plan.add(mesh)
  }
  GRID_X.forEach((x, i) => addBubble(String(i + 1), x, BACK - 2.8))
  GRID_Z.forEach((z, j) => addBubble('ABC'[j], LEFT - 2.8, z))
  storeys[CUT_STOREY].group.add(plan)

  // Ground: only a soft shadow on the page colour, a few trees and thin site lines.
  const ground = new Group()
  const shadowMaterial = new ShadowMaterial({ color: new Color(INK), transparent: true, depthWrite: false })
  const floor = new Mesh(new PlaneGeometry(320, 320), shadowMaterial)
  floor.rotation.x = -Math.PI / 2
  floor.position.y = -0.02
  floor.receiveShadow = true
  ground.add(floor)
  const site = new Batch()
  const rect = (x0: number, x1: number, z0: number, z1: number) =>
    site
      .line([x0, 0, z0], [x1, 0, z0])
      .line([x1, 0, z0], [x1, 0, z1])
      .line([x1, 0, z1], [x0, 0, z1])
      .line([x0, 0, z1], [x0, 0, z0])
  rect(-45, 47, -14, 19)
  rect(-42, 34, 9, 14)
  const siteMaterial = lineMaterial(0.35)
  ground.add(new LineSegments(site.edges(), siteMaterial))
  const treeMaterial = solidMaterial(0xe3dfd5)
  const crown = new IcosahedronGeometry(1, 2)
  const trunks = new Batch()
  for (const [x, z, s] of [
    [-41, 11.5, 1.9], [-34, 12.6, 1.6], [-27, 11.6, 2], [-18, 12.4, 1.7], [-9, 11.8, 2.1], [1, 12.6, 1.7],
    [10, 11.7, 2], [20, 12.5, 1.6], [28, 11.8, 1.8], [42.5, 5, 1.7], [43, -3, 2], [42, -10, 1.7], [-42.5, -6, 2],
  ]) {
    const mesh = new Mesh(crown, treeMaterial)
    mesh.scale.set(s, s * 1.12, s)
    mesh.position.set(x, 1.1 + s, z)
    mesh.castShadow = true
    ground.add(mesh)
    trunks.box(x, 0.7, z, 0.12, 1.4, 0.12, false)
  }
  ground.add(new Mesh(trunks.solid(), treeMaterial))
  root.add(ground)

  const SLIDE = 16
  const LIFT = 1.55

  const apply = (pose: Pose, intro: number) => {
    storeys.forEach((s, i) => {
      const local = intro >= 1 ? 1 : (intro * 1.9 - (i / STOREYS) * 1.2) / 0.7
      const shown = smooth(local * 1.4)
      const drop = (1 - settle(local)) * 7

      // Storeys above the plan level rise out of the way, top ones first.
      const away = i > CUT_STOREY ? smooth(pose.cut * 1.5 - ((STOREYS - 1 - i) / STOREYS) * 0.6) : 0
      s.group.position.y = i * (STOREY + LIFT * pose.spread) + drop + away * 14
      const cutTop = i === CUT_STOREY ? smooth(pose.cut) : 0
      s.upper.position.y = cutTop * 9

      // Storeys arrive one after another from the ground up, each settling onto the last.
      const built = pose.above >= 1 ? 1 : smooth((pose.above * (STOREYS + 2.5) - i) / 2.5)
      if (i > 0) s.group.position.y += (1 - built) * 3.2
      const keep = shown * (1 - away) * (i > 0 ? built : 1)
      const lid = i > 0 ? 1 : built

      // Walls leave from the top floor down.
      const off = clamp(pose.wall * 1.6 - ((STOREYS - 1 - i) / (STOREYS - 1)) * 0.6)
      const inside = off > 0 || i === 0 || intro < 1
      s.columns.fade(inside ? keep : 0)
      s.beams.fade(inside ? keep * lid * (1 - cutTop) : 0)
      const slab = inside ? keep * lid * (1 - cutTop) * pose.slab : 0
      s.slab.fade(slab)

      const slide = smooth(off) * SLIDE
      const wallShown = keep * (1 - smooth((off - 0.4) / 0.6))
      for (const w of s.walls) {
        w.group.position.set(
          w.side === 'left' ? -slide : w.side === 'right' ? slide : 0,
          w.side === 'top' ? slide * 0.7 : 0,
          w.side === 'back' ? -slide : w.side === 'front' ? slide : 0,
        )
        w.parts.forEach((part) => part.fade(wallShown))
      }
    })

    foundation.visible = pose.found > 0.002
    foundation.scale.y = Math.max(pose.found, 0.002)
    foundation.position.y = -2.2 * pose.spread
    concrete.fade(1)
    front.fade(1 - 0.84 * pose.xray, 1)
    stubs.fade(1)
    steel.fade(pose.xray)

    plan.visible = pose.plan > 0.004
    gridMaterial.opacity = pose.plan * 0.6
    beamMaterial.opacity = pose.plan * 0.75
    detailMaterial.opacity = pose.plan
    bubbles.forEach((b) => {
      b.material.opacity = pose.plan
      // Letters stay upright whichever way the plan is turned.
      b.rotation.z = pose.yaw
    })

    const g = pose.ground * smooth(intro * 2)
    ground.visible = g > 0.004
    shadowMaterial.opacity = 0.2 * g
    siteMaterial.opacity = 0.35 * g
    treeMaterial.opacity = g
  }

  const dispose = () => {
    root.traverse((o: Object3D) => {
      if (!(o instanceof Mesh || o instanceof LineSegments)) return
      o.geometry.dispose()
      const m = o.material as Material & { map?: CanvasTexture | null }
      m.map?.dispose()
      m.dispose()
    })
  }

  return { root, apply, dispose }
}

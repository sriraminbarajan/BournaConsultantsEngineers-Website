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
  BAY,
  CUT_STOREY,
  GRID_X,
  GRID_Z,
  STOREY,
  STOREYS,
  WING_STOREYS,
  type Pose,
} from './pose'

const INK = 0x2a2e2b
const PLASTER = 0xfbf9f4
const SLAB = 0xf3f0e9
const GLASS = 0xb4beb8
const FRAME = 0x47806a
const CONCRETE = 0xe4dfd5
const STEEL = 0x4a4d49

const COLUMN = 0.55
const BEAM_W = 0.32
const BEAM_D = 0.5
const SLAB_T = 0.2
/** Slab edge beyond the outer column line. */
const OVERHANG = 0.4

const TOWER_RIGHT = GRID_X[3]
const LEFT = GRID_X[0]
const RIGHT = GRID_X[5]
const BACK = GRID_Z[0]
const FRONT = GRID_Z[3]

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

  private at(u: number, y: number, out: number): [number, number, number] {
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

/** Glass front with slim upright fins between the column lines. */
function finWall(w: Wall, u0: number, u1: number, balconyBay: number | null) {
  w.add(u0 - 0.4, u1 + 0.4, 0, STOREY - 0.6, 0.3, 0.38, false, true)
  w.add(u0 - 0.5, u1 + 0.5, STOREY - 0.62, STOREY, 0.3, 0.58)
  const bays = Math.round((u1 - u0) / BAY)
  for (let i = 0; i <= bays; i++) {
    const u = u0 + i * BAY
    w.add(u - 0.27, u + 0.27, 0, STOREY, 0.38, 0.78)
  }
  for (let i = 0; i < bays; i++) {
    const a = u0 + i * BAY
    if (i === balconyBay) {
      w.add(a + 0.27, a + BAY - 0.27, 0, 0.16, 0.38, 2)
      w.add(a + 0.27, a + BAY - 0.27, 1.08, 1.16, 1.9, 2)
      for (let k = 0; k <= 9; k++) {
        const u = a + 0.32 + (k * (BAY - 0.64)) / 9
        w.add(u - 0.025, u + 0.025, 0.16, 1.08, 1.93, 1.98, false)
        w.solid.line(
          [u, 0.16, w['plane'] + 1.98],
          [u, 1.08, w['plane'] + 1.98],
        )
      }
      continue
    }
    for (let k = 1; k <= 3; k++) {
      const u = a + (k * BAY) / 4
      w.add(u - 0.06, u + 0.06, 0, STOREY - 0.62, 0.38, 0.68)
    }
  }
}

/** Horizontal sun blades in front of glass, used on the low wing. */
function bladeWall(w: Wall, u0: number, u1: number) {
  w.add(u0, u1 + 0.4, 0, STOREY - 0.5, 0.3, 0.38, false, true)
  w.add(u0, u1 + 0.5, STOREY - 0.5, STOREY, 0.3, 0.58)
  for (let k = 0; k < 4; k++) {
    const y = 0.42 + k * 0.62
    w.add(u0 + 0.3, u1 + 0.5, y, y + 0.08, 0.38, 0.85)
  }
}

/** Plain wall with two windows per bay. */
function punchedWall(w: Wall, u0: number, u1: number) {
  const a = u0 - 0.4
  const b = u1 + 0.4
  const [sill, head] = [0.95, 2.55]
  w.add(a, b, 0.05, STOREY - 0.05, 0.28, 0.34, false, true)
  w.add(a, b, 0, sill, 0.34, 0.56, false)
  w.add(a, b, head, STOREY, 0.34, 0.56, false)
  w.outline(a, b, 0, STOREY, 0.56)
  let from = a
  const bays = Math.round((u1 - u0) / BAY)
  for (let i = 0; i < bays; i++) {
    for (const mid of [1.45, 3.55]) {
      const c = u0 + i * BAY + mid
      w.add(from, c - 0.65, sill, head, 0.34, 0.56, false)
      w.outline(c - 0.65, c + 0.65, sill, head, 0.56)
      from = c + 0.65
    }
  }
  w.add(from, b, sill, head, 0.34, 0.56, false)
}

/** Ground floor: glass set back behind the columns. */
function lobbyWall(w: Wall, u0: number, u1: number, inset: number) {
  w.add(u0, u1, 0, STOREY - 0.5, -inset - 0.08, -inset, true, true)
  w.add(u0 - inset - 0.45, u1 + inset + 0.45, STOREY - 0.62, STOREY, 0.2, 0.58)
  const n = Math.round((u1 - u0) / 1.6)
  for (let k = 0; k <= n; k++) {
    const u = u0 + (k * (u1 - u0)) / n
    w.add(u - 0.05, u + 0.05, 0, STOREY - 0.5, -inset, -inset + 0.12)
  }
}

function buildWalls(storey: number): { side: Side | 'top'; solid: Batch; glass: Batch }[] {
  const wing = storey < WING_STOREYS
  const right = wing ? RIGHT : TOWER_RIGHT
  const front = new Wall('front', FRONT)
  const back = new Wall('back', BACK)
  const left = new Wall('left', LEFT)
  const rightWall = new Wall('right', right)

  if (storey === 0) {
    const inset = 1.4
    lobbyWall(front, LEFT + inset, RIGHT - inset, inset)
    lobbyWall(back, LEFT + inset, RIGHT - inset, inset)
    lobbyWall(left, BACK + inset, FRONT - inset, inset)
    lobbyWall(rightWall, BACK + inset, FRONT - inset, inset)
    // Entrance canopy.
    front.add(-7.2, -2.8, 2.35, 2.5, 0.58, 3.2)
  } else {
    finWall(front, LEFT, TOWER_RIGHT, 2)
    if (wing) bladeWall(front, TOWER_RIGHT, RIGHT)
    punchedWall(back, LEFT, right)
    punchedWall(left, BACK, FRONT)
    punchedWall(rightWall, BACK, FRONT)
  }

  const parts: { side: Side | 'top'; solid: Batch; glass: Batch }[] = [
    { side: 'front', solid: front.solid, glass: front.glass },
    { side: 'back', solid: back.solid, glass: back.glass },
    { side: 'left', solid: left.solid, glass: left.glass },
    { side: 'right', solid: rightWall.solid, glass: rightWall.glass },
  ]

  const top = new Batch()
  if (storey === STOREYS - 1) {
    const w = TOWER_RIGHT - LEFT + 1.1
    const cx = (TOWER_RIGHT + LEFT) / 2
    const d = FRONT - BACK + 1.1
    top.box(cx, STOREY + 0.5, FRONT + 0.45, w, 1, 0.2)
    top.box(cx, STOREY + 0.5, BACK - 0.45, w, 1, 0.2)
    top.box(LEFT - 0.45, STOREY + 0.5, 0, 0.2, 1, d - 0.4)
    top.box(TOWER_RIGHT + 0.45, STOREY + 0.5, 0, 0.2, 1, d - 0.4)
    // Lift and stair head over the core, then a light roof pergola.
    top.box(-5, STOREY + 1.6, 0, 5.6, 3.2, 5.6)
    top.box(-5, STOREY + 3.3, 0, 6.2, 0.2, 6.2)
    for (let k = 0; k <= 10; k++) top.box(-11.6 + k * 1.32, STOREY + 2.5, 5.4, 0.1, 0.2, 3.6)
    for (const z of [3.8, 7]) top.box(-5, STOREY + 2.35, z, 13.6, 0.14, 0.14)
    for (const x of [-11.5, -5, 1.5]) for (const z of [3.8, 7]) top.box(x, STOREY + 1.15, z, 0.16, 2.3, 0.16)
  }
  if (storey === WING_STOREYS - 1) {
    const w = RIGHT - TOWER_RIGHT
    const cx = (RIGHT + TOWER_RIGHT) / 2 + 0.55
    top.box(cx, STOREY + 0.45, FRONT + 0.45, w - 0.05, 0.9, 0.2)
    top.box(cx, STOREY + 0.45, BACK - 0.45, w - 0.05, 0.9, 0.2)
    top.box(RIGHT + 0.45, STOREY + 0.45, 0, 0.2, 0.9, FRONT - BACK + 0.7)
    for (const z of [-4.6, 0, 4.6]) top.box(9.6, STOREY + 0.35, z, 3.4, 0.7, 1.4)
  }
  parts.push({ side: 'top', solid: top, glass: new Batch() })
  return parts
}

const columnLines = (wing: boolean) => (wing ? GRID_X : GRID_X.slice(0, 4))
const isCoreX = (i: number) => i === 1
const isCoreZ = (j: number) => j === 1

/** Columns and the concrete core around the lifts and stairs, for one storey. */
function buildColumns(wing: boolean) {
  const b = new Batch()
  // Full storey height, so columns and core run unbroken through every floor.
  const h = STOREY - 0.01
  for (const x of columnLines(wing)) for (const z of GRID_Z) b.box(x, h / 2, z, COLUMN, h, COLUMN)
  const [x0, x1, z0, z1] = [GRID_X[1], GRID_X[2], GRID_Z[1], GRID_Z[2]]
  const clear = BAY - COLUMN
  const cx = (x0 + x1) / 2
  b.box(cx, h / 2, z0, clear, h, 0.26)
  b.box(x0, h / 2, 0, 0.26, h, clear)
  b.box(x1, h / 2, 0, 0.26, h, clear)
  // Front of the core has a doorway with a beam over it.
  b.box(cx - 1.45, h / 2, z1, clear - 2.9, h, 0.26)
  b.box(cx + 1.45, h / 2, z1, clear - 2.9, h, 0.26)
  b.box(cx, h - 0.45, z1, 1.35, 0.9, 0.26)
  // Wall between the lifts and the stairs.
  b.box(cx, h / 2, -0.2, clear, h, 0.2)
  return b
}

/** Beams run from column face to column face, directly under the slab. */
function buildBeams(wing: boolean) {
  const b = new Batch()
  const xs = columnLines(wing)
  const y = STOREY - SLAB_T - BEAM_D / 2
  const clear = BAY - COLUMN
  xs.forEach((x, i) =>
    GRID_Z.forEach((z, j) => {
      const coreRow = j === 1 || j === 2
      const coreCol = i === 1 || i === 2
      if (i < xs.length - 1 && !(isCoreX(i) && coreRow)) b.box(x + BAY / 2, y, z, clear, BEAM_D, BEAM_W)
      if (j < GRID_Z.length - 1 && !(isCoreZ(j) && coreCol)) b.box(x, y, z + BAY / 2, BEAM_W, BEAM_D, clear)
    }),
  )
  return b
}

function buildSlab(wing: boolean) {
  const right = wing ? RIGHT : TOWER_RIGHT
  const w = right - LEFT + OVERHANG * 2
  return new Batch().box((LEFT + right) / 2, STOREY - SLAB_T / 2, 0, w, SLAB_T, FRONT - BACK + OVERHANG * 2)
}

const PILE_R = 0.3
/** Piles stand three diameters apart. */
const PILE_GAP = PILE_R * 6
const CAP_TOP = -1.3
const CAP_BOTTOM = -2.4
const PILE_TOE = -14.4

/**
 * Bored piles under a cap at every column, one large piled cap under the core, and tie beams between them.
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
    const o = COLUMN / 2 - 0.07
    const y0 = CAP_BOTTOM + 0.2
    for (const [dx, dz] of [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]]) {
      steel.box(cx + dx * o, y0 / 2, cz + dz * o, 0.05, -y0, 0.05, false)
    }
    for (let y = y0 + 0.2; y < -0.1; y += 0.24) {
      for (const s of [-1, 1]) {
        steel.box(cx, y, cz + s * o, o * 2, 0.025, 0.025, false)
        steel.box(cx + s * o, y, cz, 0.025, 0.025, o * 2, false)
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
  /** A square cap over `n` by `n` piles. */
  const pileCap = (cx: number, cz: number, n: number, gap: number, shown = false) => {
    const size = (n - 1) * gap + PILE_R * 2 + 0.3
    const batch = shown ? front : concrete
    batch.box(cx, (CAP_TOP + CAP_BOTTOM) / 2, cz, size, CAP_TOP - CAP_BOTTOM, size)
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        const x = cx + (i - (n - 1) / 2) * gap
        const z = cz + (j - (n - 1) / 2) * gap
        batch.shaft(x, z, PILE_R, PILE_TOE, CAP_BOTTOM)
        if (shown) pileCage(x, z)
        piles.push([x, z])
      }
    }
    return size
  }

  GRID_X.forEach((x, i) =>
    GRID_Z.forEach((z, j) => {
      stubs.box(x, CAP_TOP / 2, z, COLUMN, -CAP_TOP, COLUMN)
      if ((i === 1 || i === 2) && (j === 1 || j === 2)) return
      const shown = z === FRONT
      const size = pileCap(x, z, 2, PILE_GAP, shown)
      if (!shown) return
      columnCage(x, z)
      mat(x, z, size, CAP_BOTTOM + 0.14, 0.26)
    }),
  )
  pileCap(-5, 0, 4, 2.2)

  const clear = BAY - COLUMN
  GRID_X.forEach((x, i) =>
    GRID_Z.forEach((z, j) => {
      if (i < GRID_X.length - 1) stubs.box(x + BAY / 2, -0.35, z, clear, 0.45, BEAM_W)
      if (j < GRID_Z.length - 1) stubs.box(x, -0.35, z + BAY / 2, BEAM_W, 0.45, clear)
    }),
  )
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
  const over = 2.6
  for (const x of GRID_X) grid.line([x, y, BACK - over], [x, y, FRONT + over])
  for (const z of GRID_Z) grid.line([LEFT - over, y, z], [RIGHT + over, y, z])

  const o = BEAM_W / 2
  const c = COLUMN / 2
  GRID_X.forEach((x, i) =>
    GRID_Z.forEach((z, j) => {
      const coreRow = j === 1 || j === 2
      const coreCol = i === 1 || i === 2
      if (i < GRID_X.length - 1 && !(isCoreX(i) && coreRow))
        for (const s of [-o, o]) beams.line([x + c, y, z + s], [x + BAY - c, y, z + s])
      if (j < GRID_Z.length - 1 && !(isCoreZ(j) && coreCol))
        for (const s of [-o, o]) beams.line([x + s, y, z + c], [x + s, y, z + BAY - c])
    }),
  )

  // Two lifts at the back of the core, marked with the usual crosses.
  for (const [a, b] of [[-7.2, -5.1], [-4.9, -2.8]]) {
    const [f, g] = [-2.2, -0.45]
    detail.line([a, y, f], [b, y, g]).line([a, y, g], [b, y, f])
    detail.line([a, y, f], [b, y, f]).line([a, y, g], [b, y, g])
    detail.line([a, y, f], [a, y, g]).line([b, y, f], [b, y, g])
  }
  // Stair treads in front of them.
  for (let k = 0; k <= 9; k++) {
    const x = -7 + k * 0.3
    detail.line([x, y, 0.05], [x, y, 1])
    detail.line([x, y, 1.1], [x, y, 2.05])
  }
  detail.line([-7, y, 1.05], [-4.3, y, 1.05])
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
  const shapes = (wing: boolean) => {
    const [columns, beams, slab] = [buildColumns(wing), buildBeams(wing), buildSlab(wing)]
    return {
      columns: [columns.solid(), columns.edges()] as const,
      beams: [beams.solid(), beams.edges()] as const,
      slab: [slab.solid(), slab.edges()] as const,
    }
  }
  const low = shapes(true)
  const high = shapes(false)
  type WallShape = { side: Side | 'top'; solid: BufferGeometry; edges: BufferGeometry; glass: BufferGeometry; hasGlass: boolean }
  const wallCache = new Map<string, WallShape[]>()
  const wallShapes = (i: number) => {
    const key = i === 0 ? 'lobby' : i === STOREYS - 1 ? 'roof' : i === WING_STOREYS - 1 ? 'terrace' : i < WING_STOREYS ? 'low' : 'high'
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
    const shape = i < WING_STOREYS ? low : high
    const group = new Group()
    const upper = new Group()
    const columns = new Part(...shape.columns, solidMaterial(FRAME), lineMaterial(0.9))
    const beams = new Part(...shape.beams, solidMaterial(FRAME), lineMaterial(0.9))
    const slab = new Part(...shape.slab, solidMaterial(SLAB), lineMaterial(0.9))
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
  GRID_X.forEach((x, i) => addBubble(String(i + 1), x, BACK - 3.35))
  GRID_Z.forEach((z, j) => addBubble('ABCD'[j], LEFT - 3.35, z))
  storeys[CUT_STOREY].group.add(plan)

  // Ground: only a soft shadow on the page colour, a few trees and thin site lines.
  const ground = new Group()
  const shadowMaterial = new ShadowMaterial({ color: new Color(INK), transparent: true, depthWrite: false })
  const floor = new Mesh(new PlaneGeometry(220, 220), shadowMaterial)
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
  rect(-20, 20, -13, 15)
  rect(-7.4, -2.6, 8.4, 15)
  const siteMaterial = lineMaterial(0.35)
  ground.add(new LineSegments(site.edges(), siteMaterial))
  const treeMaterial = solidMaterial(0xe3dfd5)
  const crown = new IcosahedronGeometry(1, 2)
  const trunks = new Batch()
  for (const [x, z, s] of [
    [-17, 11.5, 1.5], [-12.6, 12.4, 1.2], [1.6, 12.2, 1.35], [6.6, 12.6, 1.6], [11.8, 12, 1.25],
    [17, 7, 1.55], [17.4, 1.5, 1.25], [17, -5, 1.6], [-17.2, -2, 1.4], [-17, -8, 1.6],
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

  const SLIDE = 13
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

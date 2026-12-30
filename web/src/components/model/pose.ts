/**
 * Everything the scroll timeline can change about the building model, and how the
 * model lines up with the picture of the finished building.
 * Kept free of three.js so the page can use it before the 3D code has loaded.
 * Lengths are in metres, angles in radians.
 */
export type Pose = {
  /** Camera: direction, field of view (degrees) and the point it looks at. */
  yaw: number
  pitch: number
  fov: number
  tx: number
  ty: number
  tz: number
  /** The camera backs off until at least this width and height fit on screen. */
  fitW: number
  fitH: number
  /** Where the looked-at point sits on screen, 0 to 1 from the top left. */
  fx: number
  fy: number
  /** 1 = the camera stands exactly where the picture was taken from. */
  match: number
  /** 0 = walls in place, 1 = walls slid away. */
  wall: number
  /** 0 = floors stacked, 1 = floors lifted apart. */
  spread: number
  /** Ground shadow, trees and site lines. */
  ground: number
  /** 0 = foundations hidden, 1 = fully shown. */
  found: number
  /** 1 = the front row of piles and caps is see-through, showing the reinforcement. */
  xray: number
  /** 0 = only the foundations and lowest columns, 1 = built up to the top storey. */
  above: number
  /** Floor slab visibility. */
  slab: number
  /** 1 = the storeys above the plan level are lifted away. */
  cut: number
  /** Plan drawing linework: grid lines, beam lines and stairs. */
  plan: number
  /** How much the idle turn and the mouse may move the camera. */
  live: number
}

/**
 * Blue Jewel, Muttukadu. The outside is measured from the picture.
 * The column grid is our own layout, set between the windows: it is not the as-built one.
 */
export const LENGTH = 74
export const WIDTH = 12
export const STOREY = 3.2
/** Stilt level plus the floors above it. */
export const STOREYS = 15
export const ROOF = STOREY * STOREYS
export const GRID_X = [
  -36.2, -31.4, -25.7, -21.2, -17, -12.5, -7.7, -4, 0, 3.95, 8.25, 12.8, 16.5, 21, 25.5, 30.2, 36.2,
]
export const GRID_Z = [-5.4, 0, 5.4]
/** Bays, by their first grid line, that hold the lifts and stairs. */
export const CORES = [3, 12]
/** The storey that is cut through for the plan view. Its columns stand on the slab below. */
export const CUT_STOREY = 6

/** Where the picture was taken from, and its lens, in pixels of the 1800 x 1012 original. */
const CAMERA = { x: 84.38, y: 4.87, z: 64.37, yaw: 0.7208, focal: 1026, cx: 900, cy: 788.5 }
/** Distance ahead of the camera of the point the model view turns about. */
const DEPTH = 100

/** Part of the original picture that each file covers. The upright one has added sky and ground. */
const PICTURES = {
  wide: { x: 0, y: 0, w: 1800, h: 1012 },
  tall: { x: 148, y: -380, w: 1200, h: 1600 },
}
/** Middle and highest point of the building in the original picture. */
const BUILDING = { x: 748, top: 122 }
const HEADER = 92

/** Lays the picture over the whole stage, keeping the building in view. */
export function placePicture(width: number, height: number) {
  const pic = width >= height ? PICTURES.wide : PICTURES.tall
  const scale = Math.max(width / pic.w, height / pic.h)
  const within = (v: number, spare: number) => Math.min(0, Math.max(spare, v))
  const left = within(width / 2 - (BUILDING.x - pic.x) * scale, width - pic.w * scale)
  const top = within(HEADER - (BUILDING.top - pic.y) * scale, height - pic.h * scale)
  return { pic, scale, left, top, width: pic.w * scale, height: pic.h * scale }
}

export const viewHeight = (pose: Pose, aspect: number) => Math.max(pose.fitH, pose.fitW / aspect)

/** The camera for a pose at this screen size, eased towards the picture's own by `match`. */
export function viewOf(pose: Pose, width: number, height: number) {
  const { yaw, pitch, fov, tx, ty, tz, fx, fy } = pose
  const own = { yaw, pitch, fov, tx, ty, tz, fx, fy, tall: viewHeight(pose, width / height) }
  if (pose.match <= 0) return own
  const { pic, scale, left, top } = placePicture(width, height)
  const tall = (height * DEPTH) / (scale * CAMERA.focal)
  const taken: typeof own = {
    yaw: CAMERA.yaw,
    pitch: 0,
    fov: (Math.atan(tall / 2 / DEPTH) * 360) / Math.PI,
    tx: CAMERA.x - Math.sin(CAMERA.yaw) * DEPTH,
    ty: CAMERA.y,
    tz: CAMERA.z - Math.cos(CAMERA.yaw) * DEPTH,
    fx: (left + (CAMERA.cx - pic.x) * scale) / width,
    fy: (top + (CAMERA.cy - pic.y) * scale) / height,
    tall,
  }
  for (const key of Object.keys(own) as (keyof typeof own)[]) {
    own[key] += (taken[key] - own[key]) * pose.match
  }
  return own
}

/** A point of the building in the original picture. */
function inPicture(x: number, y: number, z: number) {
  const [dx, dy, dz] = [x - CAMERA.x, y - CAMERA.y, z - CAMERA.z]
  const [s, c] = [Math.sin(CAMERA.yaw), Math.cos(CAMERA.yaw)]
  const depth = -(dx * s + dz * c)
  return [
    CAMERA.cx + (CAMERA.focal * (dx * c - dz * s)) / depth,
    CAMERA.cy - (CAMERA.focal * dy) / depth,
  ]
}

/**
 * Clip shape that shows the picture up to a height on the building. The top edge
 * follows the floor lines round the corner, so the building fills in storey by storey.
 */
export function clipAtLevel(level: number, pic: (typeof PICTURES)['wide']) {
  const corner = inPicture(LENGTH / 2, level, WIDTH / 2)
  const along = (end: number[], x: number) =>
    corner[1] + ((end[1] - corner[1]) * (x - corner[0])) / (end[0] - corner[0])
  const [x0, x1, y1] = [pic.x, pic.x + pic.w, pic.y + pic.h]
  const points = [
    [x0, along(inPicture(-LENGTH / 2, level, WIDTH / 2), x0)],
    corner,
    [x1, along(inPicture(LENGTH / 2, level, -WIDTH / 2), x1)],
    [x1, y1],
    [x0, y1],
  ]
  const percent = (v: number) => `${(v * 100).toFixed(3)}%`
  return `polygon(${points
    .map(([x, y]) => `${percent((x - pic.x) / pic.w)} ${percent((y - pic.y) / pic.h)}`)
    .join(',')})`
}

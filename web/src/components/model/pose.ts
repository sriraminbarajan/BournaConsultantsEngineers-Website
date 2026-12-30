/**
 * Everything the scroll timeline can change about the building model.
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

/** Column grid: 5 x 3 bays of 5 m. The tower uses the first 3 bays, the low wing the other 2. */
export const BAY = 5
export const GRID_X = [-12.5, -7.5, -2.5, 2.5, 7.5, 12.5]
export const GRID_Z = [-7.5, -2.5, 2.5, 7.5]
export const STOREY = 3.2
export const STOREYS = 12
export const WING_STOREYS = 5
/** The storey that is cut through for the plan view. Its columns stand on the slab below. */
export const CUT_STOREY = 4

/** The tower's front face, which later opens into the photo. */
export const FACE = {
  left: -13,
  right: 3,
  bottom: 0,
  top: STOREY * STOREYS + 1,
  z: 8,
}

export const viewHeight = (pose: Pose, aspect: number) =>
  Math.max(pose.fitH, pose.fitW / aspect)

/** Screen rectangle of the front face, valid once the camera is square to it. */
export function faceRect(pose: Pose, width: number, height: number) {
  const scale = height / viewHeight(pose, width / height)
  const x = (m: number) => pose.fx * width + (m - pose.tx) * scale
  const y = (m: number) => pose.fy * height - (m - pose.ty) * scale
  return { left: x(FACE.left), right: x(FACE.right), top: y(FACE.top), bottom: y(FACE.bottom) }
}

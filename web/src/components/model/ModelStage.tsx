import { useEffect, useRef } from 'react'
import {
  DirectionalLight,
  HemisphereLight,
  PCFShadowMap,
  PerspectiveCamera,
  Scene,
  Vector3,
  WebGLRenderer,
} from 'three'
import { createBuilding } from './buildingModel'
import { viewHeight, type Pose } from './pose'

type Props = {
  /** Changed in place by the scroll timeline. */
  pose: Pose
  /** Called with a function that asks for a redraw after `pose` has changed. */
  onReady: (redraw: () => void) => void
  /** Called if the browser cannot draw the model, or stops being able to. */
  onFail: () => void
}

const INTRO_SECONDS = 1.9

export default function ModelStage({ pose, onReady, onFail }: Props) {
  const holder = useRef<HTMLDivElement>(null)
  const callbacks = useRef({ onReady, onFail })

  useEffect(() => {
    callbacks.current = { onReady, onFail }
  }, [onReady, onFail])

  useEffect(() => {
    const el = holder.current
    if (!el) return

    let renderer: WebGLRenderer
    try {
      renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' })
    } catch {
      callbacks.current.onFail()
      return
    }

    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches
    const canvas = renderer.domElement
    el.appendChild(canvas)
    renderer.setClearColor(0, 0)
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = PCFShadowMap

    const scene = new Scene()
    const building = createBuilding()
    scene.add(building.root)
    scene.add(new HemisphereLight(0xffffff, 0xd8d2c6, 2.3))
    const sun = new DirectionalLight(0xfff8ec, 1.6)
    sun.position.set(-34, 58, 46)
    sun.target.position.set(0, 14, 0)
    sun.castShadow = true
    sun.shadow.mapSize.setScalar(finePointer ? 2048 : 1024)
    sun.shadow.normalBias = 0.06
    sun.shadow.bias = -0.0004
    sun.shadow.radius = 3
    Object.assign(sun.shadow.camera, { left: -42, right: 42, top: 48, bottom: -36, near: 5, far: 160 })
    scene.add(sun, sun.target)

    const camera = new PerspectiveCamera()
    camera.rotation.order = 'YXZ'
    const back = new Vector3()

    let width = 0
    let height = 0
    let frame = 0
    let visible = true
    let dirty = true
    let started = 0
    let sway = 0
    let last = 0
    const pointer = { x: 0, y: 0 }
    const eased = { x: 0, y: 0 }

    const draw = (intro: number) => {
      const yaw = pose.yaw + pose.live * (Math.sin(sway * 0.32) * 0.22 + eased.x * 0.09)
      const pitch = pose.pitch + pose.live * eased.y * 0.035
      const tall = viewHeight(pose, width / height)
      const distance = tall / 2 / Math.tan((pose.fov * Math.PI) / 360)
      camera.fov = pose.fov
      camera.aspect = width / height
      camera.near = Math.max(0.5, distance - 90)
      camera.far = distance + 130
      // Moves the picture so the looked-at point lands at fx, fy.
      camera.setViewOffset(width, height, (0.5 - pose.fx) * width, (0.5 - pose.fy) * height, width, height)
      camera.rotation.set(-pitch, yaw, 0)
      back.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch))
      camera.position.set(pose.tx, pose.ty, pose.tz).addScaledVector(back, distance)
      building.apply(pose, intro)
      renderer.render(scene, camera)
    }

    // Draws every layer once up front, so nothing has to be prepared mid-scroll.
    const warmUp = () => {
      building.apply({ ...pose, wall: 0.4, found: 1, xray: 0.5, plan: 1, cut: 0.3 }, 1)
      renderer.render(scene, camera)
    }

    const tick = (now: number) => {
      frame = 0
      if (!visible || !width) return
      if (!started) {
        draw(0)
        warmUp()
        started = performance.now()
        now = started
      }
      const dt = Math.min(0.05, (now - (last || now)) / 1000)
      last = now
      const intro = Math.min(1, (now - started) / 1000 / INTRO_SECONDS)
      sway += dt * pose.live
      const follow = 1 - Math.exp(-dt * 4)
      eased.x += (pointer.x - eased.x) * follow
      eased.y += (pointer.y - eased.y) * follow
      const moving = intro < 1 || pose.live > 0.01
      if (dirty || moving) {
        dirty = false
        draw(intro)
      }
      // At rest nothing is drawn again until the page scrolls.
      if (moving) frame = requestAnimationFrame(tick)
      else last = 0
    }
    const redraw = () => {
      dirty = true
      if (!frame && visible) frame = requestAnimationFrame(tick)
    }

    const resize = new ResizeObserver(() => {
      width = el.clientWidth
      height = el.clientHeight
      if (!width || !height) return
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
      renderer.setSize(width, height)
      redraw()
    })
    resize.observe(el)

    const seen = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      if (visible) redraw()
    })
    seen.observe(el)

    const onPointer = (e: PointerEvent) => {
      pointer.x = (e.clientX / window.innerWidth) * 2 - 1
      pointer.y = (e.clientY / window.innerHeight) * 2 - 1
    }
    if (finePointer) window.addEventListener('pointermove', onPointer, { passive: true })

    const onLost = (e: Event) => {
      e.preventDefault()
      callbacks.current.onFail()
    }
    canvas.addEventListener('webglcontextlost', onLost)

    callbacks.current.onReady(redraw)

    return () => {
      cancelAnimationFrame(frame)
      resize.disconnect()
      seen.disconnect()
      window.removeEventListener('pointermove', onPointer)
      canvas.removeEventListener('webglcontextlost', onLost)
      building.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
      canvas.remove()
    }
  }, [pose])

  return <div ref={holder} className="hm-canvas" aria-hidden="true" />
}

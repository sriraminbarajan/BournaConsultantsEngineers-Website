import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { firm } from '../data/content'
import { ErrorBoundary } from './ErrorBoundary'
import { PhotoSlides } from './HeroPhotos'
import { CUT_STOREY, FACE, faceRect, STOREY, type Pose } from './model/pose'
import { Wordmark } from './Wordmark'

gsap.registerPlugin(ScrollTrigger)

const ModelStage = lazy(() => import('./model/ModelStage'))

const STEPS = [
  {
    title: 'Foundations',
    text: 'Piles carry the building down to firm ground. We design the piles and their caps, and detail the steel inside them.',
  },
  {
    title: 'Frame',
    text: 'Columns, beams and core. Hidden once the building is finished, and holding up all of it.',
  },
  {
    title: 'Floors',
    text: 'Each floor becomes a drawing the site can build from, certified by the Chief Consultant.',
  },
]

type Shot = Pick<Pose, 'yaw' | 'pitch' | 'fov' | 'tx' | 'ty' | 'tz' | 'fitW' | 'fitH' | 'fx' | 'fy'>
type Shots = Record<'open' | 'apart' | 'foundations' | 'frame' | 'floors' | 'front', Shot>

const faceMiddle = { tx: (FACE.left + FACE.right) / 2, ty: (FACE.top + FACE.bottom) / 2, tz: FACE.z }
const planLevel = CUT_STOREY * STOREY

/** Wide screens: text on the left, building on the right. */
const WIDE: Shots = {
  open: { yaw: 0.62, pitch: 0.2, fov: 20, tx: 0, ty: 18, tz: 0, fitW: 78, fitH: 57, fx: 0.7, fy: 0.55 },
  apart: { yaw: 0.86, pitch: 0.27, fov: 20, tx: 0, ty: 21, tz: 0, fitW: 104, fitH: 92, fx: 0.62, fy: 0.53 },
  foundations: { yaw: 0.52, pitch: 0.26, fov: 28, tx: 1, ty: -5.6, tz: 0, fitW: 59, fitH: 34, fx: 0.71, fy: 0.54 },
  frame: { yaw: 0.98, pitch: 0.06, fov: 32, tx: -1, ty: 11.5, tz: 0, fitW: 84, fitH: 71, fx: 0.7, fy: 0.53 },
  floors: { yaw: 0, pitch: Math.PI / 2, fov: 4, tx: -1.4, ty: planLevel, tz: -1.4, fitW: 56, fitH: 28, fx: 0.65, fy: 0.54 },
  front: { yaw: 0, pitch: 0, fov: 12, ...faceMiddle, fitW: 40, fitH: 53, fx: 0.5, fy: 0.56 },
}

/** Upright screens: text on top, building below it. */
const TALL: Shots = {
  open: { yaw: 0.62, pitch: 0.2, fov: 20, tx: 0.6, ty: 17, tz: 0, fitW: 34, fitH: 78, fx: 0.5, fy: 0.72 },
  apart: { yaw: 0.86, pitch: 0.27, fov: 20, tx: 0, ty: 21, tz: 0, fitW: 36, fitH: 92, fx: 0.5, fy: 0.54 },
  foundations: { yaw: 0.62, pitch: 0.3, fov: 28, tx: 3, ty: -6, tz: 1, fitW: 18, fitH: 39, fx: 0.5, fy: 0.62 },
  frame: { yaw: 1.02, pitch: 0.1, fov: 30, tx: 0, ty: 11.5, tz: 0, fitW: 35, fitH: 82, fx: 0.5, fy: 0.62 },
  // The plan is turned to stand upright, so it fills a phone.
  floors: { yaw: Math.PI / 2, pitch: Math.PI / 2, fov: 4, tx: -1.4, ty: planLevel, tz: -1.4, fitW: 23.5, fitH: 46, fx: 0.5, fy: 0.59 },
  front: { yaw: 0, pitch: 0, fov: 12, ...faceMiddle, fitW: 23, fitH: 56, fx: 0.5, fy: 0.55 },
}

const REST: Omit<Pose, keyof Shot> = {
  wall: 0, spread: 0, ground: 1, found: 0, xray: 0, above: 1, slab: 1, cut: 0, plan: 0, live: 1,
}

type Props = {
  scrolled: boolean
  /** Tells the page whether paper or a photo is behind the header. */
  onPhoto: (photo: boolean) => void
  /** Called when the 3D model cannot be shown, so the page can use the photo hero. */
  onFail: () => void
}

export function HeroModel({ scrolled, onPhoto, onFail }: Props) {
  const section = useRef<HTMLElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const photo = useRef<HTMLDivElement>(null)
  const redraw = useRef<(() => void) | null>(null)
  const [pose] = useState<Pose>(() => ({ ...WIDE.open, ...REST }))
  const [load, setLoad] = useState(false)
  const [open, setOpen] = useState(false)

  const ready = useCallback((fn: () => void) => {
    redraw.current = fn
  }, [])

  // The headline paints first; the 3D code is fetched after that.
  useEffect(() => {
    const id = window.setTimeout(() => setLoad(true), 60)
    return () => window.clearTimeout(id)
  }, [])

  useLayoutEffect(() => {
    const el = section.current
    const box = stage.current
    const picture = photo.current
    if (!el || !box || !picture) return
    const mm = gsap.matchMedia(el)

    // `drift` is how far text moves as it leaves. On phones it only fades, as it sits under the header.
    const build = (shots: Shots, drift: number) => {
      Object.assign(pose, shots.open, REST)
      const reveal = { slit: 0, grow: 0 }
      let wasPhoto = false
      let wasOpen = false

      const sync = () => {
        redraw.current?.()

        // The photo starts as a slit in the middle of the front face, opens to the
        // full face, then grows until it fills the screen.
        const w = box.clientWidth
        const h = box.clientHeight
        const face = faceRect(pose, w, h)
        const middle = (face.left + face.right) / 2
        const half = ((face.right - face.left) / 2) * reveal.slit
        const rest = 1 - reveal.grow
        const inset = [face.top, w - (middle + half), h - face.bottom, middle - half]
          .map((v) => `${Math.max(0, v * rest).toFixed(1)}px`)
          .join(' ')
        picture.style.visibility = reveal.slit > 0 ? 'visible' : 'hidden'
        picture.style.clipPath = `inset(${inset})`
        picture.style.setProperty('--zoom', String(1 + 0.16 * rest))

        const isPhoto = reveal.grow > 0.8
        const isOpen = reveal.grow > 0.995
        if (isPhoto !== wasPhoto) onPhoto((wasPhoto = isPhoto))
        if (isOpen !== wasOpen) setOpen((wasOpen = isOpen))
      }

      const tl = gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: {
          trigger: el,
          start: 'top top',
          end: () => `+=${el.offsetHeight - box.offsetHeight}`,
          // Touch follows the finger exactly; a mouse wheel gets a trace of smoothing.
          scrub: window.matchMedia('(pointer: coarse)').matches ? true : 0.25,
        },
        onUpdate: sync,
      })

      const move = (shot: Shot, at: number, duration: number) =>
        tl.to(pose, { ...shot, duration, ease: 'sine.inOut' }, at)
      const set = (vars: Partial<Pose>, at: number, duration: number) => tl.to(pose, { ...vars, duration }, at)
      const steps = gsap.utils.toArray<HTMLElement>('.hm-step', el)
      const step = (i: number, at: number, until: number) => {
        tl.fromTo(steps[i], { opacity: 0, y: 28 }, { opacity: 1, y: 0, duration: 0.035 }, at)
        tl.to(steps[i], { opacity: 0, y: -drift, duration: 0.03 }, until)
      }

      // 1. Comes apart
      tl.to('.hm-cue', { autoAlpha: 0, duration: 0.03 }, 0)
      tl.to('.hm-intro', { opacity: 0, y: -drift, duration: 0.09 }, 0.03)
      // The text stays available to screen readers; the hidden buttons must not take clicks or focus.
      tl.set('.hm-intro .hero-actions', { visibility: 'hidden' }, 0.115)
      set({ live: 0 }, 0, 0.12)
      move(shots.apart, 0, 0.2)
      set({ wall: 1 }, 0.005, 0.2)
      set({ spread: 1 }, 0.05, 0.14)
      set({ found: 1 }, 0.06, 0.1)
      set({ ground: 0 }, 0.08, 0.09)

      // 2. Foundations
      move(shots.foundations, 0.2, 0.15)
      set({ spread: 0 }, 0.21, 0.11)
      set({ above: 0 }, 0.2, 0.1)
      set({ xray: 1 }, 0.27, 0.07)
      step(0, 0.29, 0.385)

      // 3. Frame
      move(shots.frame, 0.36, 0.15)
      set({ xray: 0 }, 0.38, 0.06)
      set({ slab: 0 }, 0.34, 0.02)
      set({ above: 1 }, 0.375, 0.115)
      step(1, 0.45, 0.545)

      // 4. Floors: the camera swings overhead and the upper storeys lift away
      move(shots.floors, 0.52, 0.16)
      set({ slab: 1 }, 0.53, 0.06)
      set({ found: 0 }, 0.55, 0.05)
      set({ cut: 1 }, 0.53, 0.11)
      set({ plan: 1 }, 0.62, 0.05)
      step(2, 0.635, 0.72)

      // 5. Comes together, square to the front
      move(shots.front, 0.7, 0.15)
      set({ plan: 0 }, 0.7, 0.04)
      set({ cut: 0 }, 0.71, 0.09)
      set({ wall: 0 }, 0.745, 0.115)
      set({ ground: 1 }, 0.79, 0.06)

      // 6. The front opens into the photo
      tl.to(reveal, { slit: 1, duration: 0.045, ease: 'power1.inOut' }, 0.865)
      tl.to(reveal, { grow: 1, duration: 0.075, ease: 'power1.in' }, 0.905)
      tl.fromTo('.hm-place', { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: 0.02 }, 0.98)

      sync()
      const watch = new ResizeObserver(sync)
      watch.observe(box)
      return () => {
        watch.disconnect()
        onPhoto(false)
        setOpen(false)
      }
    }

    mm.add('(min-aspect-ratio: 1/1)', () => build(WIDE, 32))
    mm.add('not all and (min-aspect-ratio: 1/1)', () => build(TALL, 0))
    return () => mm.revert()
  }, [pose, onPhoto])

  return (
    <section ref={section} className="hero-model" aria-label="Introduction">
      <div ref={stage} className="hm-stage">
        {load && (
          <ErrorBoundary onError={onFail}>
            <Suspense fallback={null}>
              <ModelStage pose={pose} onReady={ready} onFail={onFail} />
            </Suspense>
          </ErrorBoundary>
        )}

        <div ref={photo} className="hm-photo">
          <PhotoSlides playing={open} />
          <div className="hm-photo-shade" aria-hidden="true" />
        </div>

        <div className="hm-screen">
          <div className="hm-intro">
            <div
              className={['hero-brand-wrap', scrolled ? 'is-exiting' : ''].join(' ')}
              aria-hidden={scrolled}
            >
              <Wordmark variant="dark" className="hero-brand" />
            </div>
            <h1>{firm.tagline}</h1>
            <p className="hero-support">{firm.support}</p>
            <div className="hero-actions">
              <a className="btn btn-solid" href="#work">
                View work
              </a>
              <a className="btn btn-outline" href="#contact">
                Contact
              </a>
            </div>
          </div>
          <p className="hm-cue" aria-hidden="true">
            Scroll to look inside
          </p>
          <ol className="hm-steps">
            {STEPS.map((item) => (
              <li key={item.title} className="hm-step">
                <h2>{item.title}</h2>
                <p>{item.text}</p>
              </li>
            ))}
          </ol>
          <p className="hm-place">Built on our structural design.</p>
        </div>
      </div>
    </section>
  )
}

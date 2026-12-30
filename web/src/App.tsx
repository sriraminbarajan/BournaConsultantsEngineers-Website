import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { gsap } from 'gsap'
import { Flip } from 'gsap/Flip'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import type { ProjectItem } from './components/ProjectCard'
import { ProjectRow } from './components/ProjectRow'
import { ProjectLightbox } from './components/ProjectLightbox'
import { Careers } from './components/Careers'
import { LogoMarquee, type ClientLogo } from './components/LogoMarquee'
import { Wordmark } from './components/Wordmark'
import { HeroModel } from './components/HeroModel'
import { HeroPhotos } from './components/HeroPhotos'
import { ServiceModel } from './components/iso/ServiceModel'
import type { ModelKind } from './components/iso/models'
import { useSectionMotion } from './components/motion/useSectionMotion'
import clientLogos from './data/clientLogos.json'
import {
  architectClients,
  builderClients,
  featuredProjects,
  firm,
  nav,
  principal,
  services,
  timeline,
  workFilters,
} from './data/content'
import './index.css'

type ClientTab = 'Architects' | 'Builders'

/** Names listed before "Show all" is pressed. */
const CLIENTS_SHOWN = 12

gsap.registerPlugin(Flip, ScrollTrigger)

/** One small model per service, in the order the services are listed. */
const SERVICE_MODELS: ModelKind[] = ['frame', 'plan', 'collaboration', 'tank']

const logos = clientLogos as ClientLogo[]
const architectLogos = logos.filter((logo) => logo.category === 'architect')
const builderLogos = logos.filter((logo) => logo.category === 'builder')

function canShowModel() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false
  try {
    const gl = document.createElement('canvas').getContext('webgl2')
    gl?.getExtension('WEBGL_lose_context')?.loseContext()
    return gl !== null
  } catch {
    return false
  }
}

/** Scrolls to the section named in the address, unless the visitor has already started moving. */
function scrollToHash() {
  const id = window.location.hash.slice(1)
  if (!id) return
  const signals = ['wheel', 'touchstart', 'keydown', 'mousedown'] as const
  let done = false
  const stop = () => {
    done = true
    signals.forEach((s) => window.removeEventListener(s, stop))
    window.removeEventListener('load', go)
  }
  // Fonts and images can move the section as they arrive, so this runs again when they have.
  const go = () => {
    if (!done) document.getElementById(id)?.scrollIntoView({ behavior: 'instant' })
  }
  signals.forEach((s) => window.addEventListener(s, stop, { passive: true }))
  window.addEventListener('load', go)
  const frame = requestAnimationFrame(go)
  document.fonts?.ready.then(go)
  const timer = window.setTimeout(() => {
    go()
    stop()
  }, 1200)
  return () => {
    cancelAnimationFrame(frame)
    window.clearTimeout(timer)
    stop()
  }
}

function App() {
  const [scrolled, setScrolled] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [clientTab, setClientTab] = useState<ClientTab>('Architects')
  const [allClients, setAllClients] = useState(false)
  const [logosPaused, setLogosPaused] = useState(false)
  const [workFilter, setWorkFilter] = useState<(typeof workFilters)[number]>('All')
  const [lightbox, setLightbox] = useState<ProjectItem | null>(null)
  const [lightboxOrigin, setLightboxOrigin] = useState<DOMRect | null>(null)
  const flipState = useRef<ReturnType<typeof Flip.getState> | null>(null)
  const progressRef = useRef<HTMLDivElement>(null)
  const headerRef = useRef<HTMLElement>(null)
  // The 3D hero needs motion and WebGL. Everyone else gets the photo hero.
  const [hero, setHero] = useState<'model' | 'photos'>(() => (canShowModel() ? 'model' : 'photos'))
  const [onPhoto, setOnPhoto] = useState(false)
  const showPhotos = useCallback(() => setHero('photos'), [])

  useSectionMotion()

  // The photo hero is much shorter, so everything below it starts at a new scroll position.
  useEffect(() => {
    ScrollTrigger.refresh()
  }, [hero])

  // A link like /#contact arrives before the section exists, so go to it once the page is built.
  useEffect(() => scrollToHash(), [hero])

  useEffect(() => {
    // Scroll progress writes straight to the DOM. Keeping it out of React state avoids
    // re-rendering the whole page on every scroll event.
    const onScroll = () => {
      setScrolled(window.scrollY > 24)
      const doc = document.documentElement
      const max = doc.scrollHeight - window.innerHeight
      const progress = max > 0 ? window.scrollY / max : 0
      if (progressRef.current) {
        progressRef.current.style.transform = `scaleX(${progress})`
      }
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    const close = () => setMenuOpen(false)
    window.addEventListener('hashchange', close)
    return () => window.removeEventListener('hashchange', close)
  }, [])

  useEffect(() => {
    if (!menuOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false)
    }
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = ''
      window.removeEventListener('keydown', onKey)
    }
  }, [menuOpen])

  // Filtering: on desktop the remaining cards glide to their new places (Flip).
  // Phones and reduced motion change the filter instantly.
  const changeFilter = (filter: (typeof workFilters)[number]) => {
    if (window.matchMedia('(min-width: 1024px) and (prefers-reduced-motion: no-preference)').matches) {
      flipState.current = Flip.getState('.work-grid .project')
    }
    setWorkFilter(filter)
  }

  useLayoutEffect(() => {
    const state = flipState.current
    if (!state) return
    flipState.current = null
    Flip.from(state, {
      duration: 0.6,
      ease: 'power2.inOut',
      onEnter: (els) => gsap.fromTo(els, { opacity: 0 }, { opacity: 1, duration: 0.4 }),
    })
  }, [workFilter])

  // An open photo is a step in the browser's history, so Back closes it.
  const openLightbox = (project: ProjectItem, origin: DOMRect) => {
    window.history.pushState({ photo: project.id }, '')
    setLightboxOrigin(origin)
    setLightbox(project)
  }

  const closing = useRef(false)
  const closeLightbox = useCallback(() => {
    if (closing.current) return
    if (window.history.state?.photo) {
      closing.current = true
      window.history.back()
    } else {
      setLightbox(null)
    }
  }, [])

  useEffect(() => {
    const onPop = (e: PopStateEvent) => {
      closing.current = false
      setLightboxOrigin(null)
      setLightbox(featuredProjects.find((p) => p.id === e.state?.photo) ?? null)
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(firm.mapsQuery)}`
  const whatsappUrl = firm.whatsapp
    ? `https://wa.me/${firm.whatsapp}?text=${encodeURIComponent('Hello Bourna Consultants — enquiry from the website.')}`
    : null

  const filteredProjects =
    workFilter === 'All'
      ? featuredProjects
      : featuredProjects.filter((p) => p.type === workFilter)
  const clientNames = clientTab === 'Architects' ? architectClients : builderClients

  const onCareers = window.location.pathname.replace(/\/$/, '') === '/careers'
  const sectionHref = (href: string) =>
    href.startsWith('#') && onCareers ? `/${href}` : href

  return (
    <>
      <div ref={progressRef} className="scroll-progress" aria-hidden="true" />

      <header
        ref={headerRef}
        className={[
          'site-header',
          !onCareers && hero === 'photos' ? 'is-hero-light' : '',
          !onCareers && hero === 'model' && !onPhoto ? 'is-on-paper' : '',
          onCareers || scrolled ? 'is-scrolled' : '',
          menuOpen ? 'is-menu-open' : '',
        ]
          .filter(Boolean)
          .join(' ')}
      >
        <div className="header-inner">
          <a
            className={['logo-link', onCareers || scrolled ? 'is-visible' : 'is-hidden'].join(' ')}
            href={onCareers ? '/' : '#top'}
            aria-label={firm.name}
            aria-hidden={!onCareers && !scrolled}
            tabIndex={onCareers || scrolled ? 0 : -1}
          >
            <Wordmark variant="dark" className="logo-mark" />
          </a>
          <button
            className={['menu-toggle', menuOpen ? 'is-open' : ''].join(' ')}
            type="button"
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((v) => !v)}
          >
            <span />
          </button>
          <nav className={menuOpen ? 'nav is-open' : 'nav'} aria-label="Primary">
            {nav.map((item) => (
              <a
                key={item.href}
                href={sectionHref(item.href)}
                aria-current={item.href === '/careers' && onCareers ? 'page' : undefined}
                onClick={() => setMenuOpen(false)}
              >
                {item.label}
              </a>
            ))}
            <a className="nav-cta" href={sectionHref('#contact')} onClick={() => setMenuOpen(false)}>
              Get in touch
            </a>
          </nav>
        </div>
      </header>

      {menuOpen && (
        <button
          type="button"
          className="nav-backdrop"
          aria-label="Close menu"
          onClick={() => setMenuOpen(false)}
        />
      )}

      <main id="top">
        {onCareers ? (
          <Careers />
        ) : (
          <>
        {hero === 'model' ? (
          <HeroModel scrolled={scrolled} onPhoto={setOnPhoto} onFail={showPhotos} />
        ) : (
          <HeroPhotos scrolled={scrolled} />
        )}

        <section className="stats" aria-label="Practice highlights">
          <div className="wrap stats-grid">
            <div className="stat">
              <strong>
                {firm.years}+
                <span className="stat-dim" aria-hidden="true" />
              </strong>
              <span className="stat-label">Years in practice</span>
            </div>
            <div className="stat">
              <strong>
                {firm.projects.toLocaleString('en-IN')}+
                <span className="stat-dim" aria-hidden="true" />
              </strong>
              <span className="stat-label">Projects completed</span>
              <span className="stat-note">{firm.projectsNote}</span>
            </div>
            <div className="stat">
              <strong>
                Chennai
                <span className="stat-dim" aria-hidden="true" />
              </strong>
              <span className="stat-label">Projects across Tamil Nadu and beyond</span>
            </div>
          </div>
        </section>

        <section className="section about" id="about">
          <div className="wrap">
            <h2 className="section-title">A practice built on structural judgement.</h2>
            <p className="section-lead">
              From West Mambalam, Bourna has supported architects and builders with independent
              structural design for nearly four decades.
            </p>

            <div className="about-grid">
              <div className="about-photo">
                <img
                  src={principal.photo}
                  alt={`${principal.name}, ${principal.title}`}
                  loading="lazy"
                  decoding="async"
                />
              </div>
              <div className="about-copy">
                <p className="about-role">{principal.title}</p>
                <h3>{principal.name}</h3>
                <p className="about-cred">{principal.credentials}</p>
                {principal.bio.map((para, i) => (
                  <p key={i}>{para}</p>
                ))}
                <p className="signature-callout">{principal.signatureLine}</p>
                <ul className="specialty-list">
                  {principal.specialties.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>

        <section className="section practice" id="practice">
          <div className="wrap">
            <h2 className="section-title">Nearly four decades of continuous work.</h2>
            <p className="section-lead">
              The same engineer has led the practice since 1988.
            </p>
            <ol className="timeline">
              {timeline.map((item) => (
                <li key={item.year} className="timeline-item">
                  <span className="timeline-year">{item.year}</span>
                  <div>
                    <h3>{item.title}</h3>
                    <p>{item.text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="section services" id="services">
          <div className="wrap">
            <div className="services-head">
              <h2 className="section-title">Design that holds the building together.</h2>
              <p className="section-lead">
                End-to-end structural consultancy for promoters, architects, and institutions —
                with drawings certified by the Chief Consultant.
              </p>
            </div>
            <div className="services-list">
              {services.map((service) => (
                <article className="service-item" key={service.title}>
                  <ServiceModel kind={SERVICE_MODELS[services.indexOf(service) % SERVICE_MODELS.length]} />
                  <h3>{service.title}</h3>
                  <p>{service.text}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="section work" id="work">
          <div className="wrap">
            <div className="work-head">
              <div>
                <h2 className="section-title">Cinemas, colleges, homes and offices.</h2>
              </div>
              <p className="work-note">
                Open any project for a larger view.
              </p>
            </div>

            <div className="work-filters" role="group" aria-label="Filter projects by type">
              {workFilters.map((filter) => (
                <button
                  key={filter}
                  type="button"
                  className={['filter-chip', workFilter === filter ? 'is-active' : ''].join(' ')}
                  aria-pressed={workFilter === filter}
                  onClick={() => changeFilter(filter)}
                >
                  {filter}
                </button>
              ))}
            </div>

            <ProjectRow projects={filteredProjects} filter={workFilter} onOpen={openLightbox} />
          </div>
        </section>

        <section className="section clients" id="clients">
          <div className="wrap">
            <h2 className="section-title">Trusted by architects and builders.</h2>
            <p className="section-lead">
              Practices and promoters Bourna has worked with over the years.
            </p>
          </div>

          <div className={logosPaused ? 'marquees is-paused' : 'marquees'}>
            <LogoMarquee label="Architects" logos={architectLogos} direction="left" />
            <LogoMarquee label="Builders & promoters" logos={builderLogos} direction="right" />
          </div>

          <div className="wrap">
            <button
              type="button"
              className="text-btn marquee-pause"
              onClick={() => setLogosPaused((v) => !v)}
            >
              {logosPaused ? 'Play logos' : 'Pause logos'}
            </button>
          </div>

          <div className="wrap">
            <div className="work-filters client-filters" role="group" aria-label="Client type">
              {(['Architects', 'Builders'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  className={['filter-chip', clientTab === tab ? 'is-active' : ''].join(' ')}
                  aria-pressed={clientTab === tab}
                  onClick={() => {
                    setClientTab(tab)
                    setAllClients(false)
                  }}
                >
                  {tab === 'Builders' ? 'Builders & promoters' : tab}
                </button>
              ))}
            </div>

            <ul className="client-cloud" id="client-names">
              {(allClients ? clientNames : clientNames.slice(0, CLIENTS_SHOWN)).map((name) => (
                <li key={name}>{name}</li>
              ))}
            </ul>
            <button
              type="button"
              className="btn btn-outline client-more"
              aria-expanded={allClients}
              aria-controls="client-names"
              onClick={() => setAllClients((v) => !v)}
            >
              {allClients
                ? 'Show fewer'
                : `Show all ${clientNames.length} ${clientTab === 'Builders' ? 'builders' : 'architects'}`}
            </button>
          </div>
        </section>

        <section className="section contact" id="contact">
          <div className="wrap">
            <h2 className="section-title">Discuss your next structure.</h2>
            <p className="section-lead">
              Reach the office in West Mambalam for structural design enquiries and collaboration.
            </p>

            <div className="contact-grid">
              <dl className="contact-details">
                <div className="contact-item">
                  <dt>Phone</dt>
                  <dd>
                    <a href={firm.phoneHref}>{firm.phone}</a>
                  </dd>
                  <dd>
                    <a href={firm.landlineHref}>{firm.landline}</a>
                  </dd>
                </div>
                <div className="contact-item">
                  <dt>Email</dt>
                  <dd>
                    <a href={`mailto:${firm.email}`}>{firm.email}</a>
                  </dd>
                </div>
                <div className="contact-item">
                  <dt>Office hours</dt>
                  <dd>{firm.officeHours}</dd>
                </div>
                <div className="contact-item">
                  <dt>Office</dt>
                  <dd>
                    <a href={mapsUrl} target="_blank" rel="noreferrer">
                      {firm.address}
                    </a>
                  </dd>
                </div>
              </dl>

              <div className="contact-panel">
                <p>
                  {whatsappUrl ? 'Call, email or WhatsApp us.' : 'Call or email us.'} We respond during
                  office hours.
                </p>
                <div className="contact-actions">
                  <a className="btn btn-solid" href={firm.phoneHref}>
                    Call office
                  </a>
                  {whatsappUrl ? (
                    <a className="btn btn-outline" href={whatsappUrl} target="_blank" rel="noreferrer">
                      WhatsApp
                    </a>
                  ) : (
                    <a className="btn btn-outline" href={`mailto:${firm.email}`}>
                      Email us
                    </a>
                  )}
                  <a className="btn btn-outline" href={firm.profilePdf} download>
                    Download profile (PDF)
                  </a>
                </div>
              </div>
            </div>
          </div>
        </section>
          </>
        )}
      </main>

      <footer className="site-footer">
        <div className="wrap footer-inner">
          <span>
            <strong>{firm.name}</strong>
          </span>
          <span>© {new Date().getFullYear()} · Structural consultancy, Chennai</span>
          <a href="/careers">Careers</a>
        </div>
      </footer>

      {lightbox && (
        <ProjectLightbox project={lightbox} onClose={closeLightbox} origin={lightboxOrigin} />
      )}
    </>
  )
}

export default App
